import { init, type WrappedPdfiumModule } from '@embedpdf/pdfium'

declare const WXWebAssembly: {
  instantiate(path: string, imports: WebAssembly.Imports): Promise<WebAssembly.WebAssemblyInstantiatedSource>
}

export type PdfPreview = {
  pageCount: number
  render(pageIndex: number): ArrayBuffer
  close(): void
}

let engine: Promise<WrappedPdfiumModule> | undefined

function getEngine(): Promise<WrappedPdfiumModule> {
  if (typeof WXWebAssembly === 'undefined') return Promise.reject(new Error('当前微信版本不支持弹层预览'))
  engine ??= new Promise<WrappedPdfiumModule>((resolve, reject) => {
    void init({
      instantiateWasm(imports: WebAssembly.Imports, receive: (instance: WebAssembly.Instance) => void) {
        void WXWebAssembly.instantiate('/pages/plan/pdfium.wasm.br', imports)
          .then(({ instance }) => receive(instance))
          .catch(reject)
        return {}
      }
    }).then(module => {
      module.FPDF_InitLibrary()
      resolve(module)
    }).catch(reject)
  }).catch(error => {
    engine = undefined
    throw error
  })
  return engine
}

// PDFium 默认输出 BGRA，PNG 编码接口需要 RGBA。
const RENDER_ANNOTATIONS = 0x01
const RENDER_RGBA = 0x10
const PNG_COMPRESSION = 6

export async function openPdfPreview(data: ArrayBuffer): Promise<PdfPreview> {
  const module = await getEngine()
  const pdfium = module.pdfium as typeof module.pdfium & { HEAPU8: Uint8Array }
  let address = pdfium.wasmExports.malloc(data.byteLength)
  if (!address) throw new Error('PDF 内存分配失败')

  let document = 0
  const close = () => {
    if (document) module.FPDF_CloseDocument(document)
    document = 0
    if (address) pdfium.wasmExports.free(address)
    address = 0
  }
  try {
    // 内存分配可能扩大 WebAssembly 内存，使用分配后的视图。
    pdfium.HEAPU8.set(new Uint8Array(data), address)
    document = module.FPDF_LoadMemDocument(address, data.byteLength, '')
    if (!document) throw new Error('PDF 无法读取')
    const pageCount = module.FPDF_GetPageCount(document)
    if (!pageCount) throw new Error('PDF 无法读取')

    return {
      pageCount,
      render(pageIndex) {
        const page = module.FPDF_LoadPage(document, pageIndex)
        if (!page) throw new Error('PDF 页面无法读取')
        let bitmap = 0
        let outputPointer = 0
        let png = 0
        try {
          const pageWidth = module.FPDF_GetPageWidthF(page)
          const pageHeight = module.FPDF_GetPageHeightF(page)
          const scale = Math.min(1.6, 1200 / pageWidth, 1600 / pageHeight)
          const width = Math.ceil(pageWidth * scale)
          const height = Math.ceil(pageHeight * scale)
          if (!(width > 0 && height > 0)) throw new Error('PDF 页面尺寸无效')
          bitmap = module.FPDFBitmap_Create(width, height, 1)
          if (!bitmap) throw new Error('PDF 页面无法渲染')
          module.FPDFBitmap_FillRect(bitmap, 0, 0, width, height, 0xffffffff)
          module.FPDF_RenderPageBitmap(bitmap, page, 0, 0, width, height, 0, RENDER_ANNOTATIONS | RENDER_RGBA)
          const buffer = module.FPDFBitmap_GetBuffer(bitmap)
          outputPointer = pdfium.wasmExports.malloc(4)
          if (!buffer || !outputPointer) throw new Error('PDF 页面图片内存分配失败')
          const length = module.EPDF_PNG_EncodeRGBA(buffer, width, height, module.FPDFBitmap_GetStride(bitmap), PNG_COMPRESSION, outputPointer)
          if (length <= 0) throw new Error('PDF 页面图片编码失败')
          png = new DataView(pdfium.HEAPU8.buffer, outputPointer, 4).getUint32(0, true)
          if (!png || png + length > pdfium.HEAPU8.length) throw new Error('PDF 页面图片数据无效')
          return new Uint8Array(pdfium.HEAPU8.subarray(png, png + length)).buffer
        } finally {
          if (png) pdfium.wasmExports.free(png)
          if (outputPointer) pdfium.wasmExports.free(outputPointer)
          if (bitmap) module.FPDFBitmap_Destroy(bitmap)
          module.FPDF_ClosePage(page)
        }
      },
      close
    }
  } catch (error) {
    close()
    throw error
  }
}
