import { Button, Image, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'

import { openPdfPreview, type PdfPreview } from './pdf-renderer'

function logPreviewError(stage: string, error: unknown) {
  const detail = error instanceof Error ? error.message : (error as { errMsg?: string } | null)?.errMsg
  console.warn('PDF 弹层预览失败', stage, detail?.replace(/\bhttps?:\/\/\S+/gi, '[链接]').slice(0, 200))
}

export default function ProductPdfPreview({ url, onStatusChange }: { url: string; onStatusChange?: (failed: boolean) => void }) {
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(0)
  const [pageImage, setPageImage] = useState('')
  const [failed, setFailed] = useState(false)
  const preview = useRef<PdfPreview | null>(null)

  useEffect(() => { onStatusChange?.(failed) }, [failed, onStatusChange])

  useEffect(() => {
    let active = true
    let stage = '下载'
    let requestTask: Taro.RequestTask<ArrayBuffer> | undefined
    const download = Taro.downloadFile({ url })
    void download.then(async ({ statusCode, tempFilePath }) => {
      if (!active) return
      if (statusCode !== 200) throw new Error(`PDF 下载失败（${statusCode}）`)
      stage = '读取文件'
      let data: ArrayBuffer
      try {
        const buffer = Taro.getFileSystemManager().readFileSync(tempFilePath)
        if (typeof buffer === 'string' || buffer.byteLength === 0) throw new Error('PDF 内容为空')
        data = buffer
      } catch (error) {
        // 开发者工具下载得到的是 http://tmp/... 临时路径，文件系统 API 读不到；
        // 真机是 wxfile://... 路径。这里改用 request 直接取二进制兜底。
        requestTask = Taro.request<ArrayBuffer>({ url, responseType: 'arraybuffer', timeout: 60000 })
        const response = await requestTask
        if (!active) return
        if (response.statusCode !== 200 || !(response.data instanceof ArrayBuffer) || response.data.byteLength === 0) throw error
        data = response.data
      }
      stage = '加载 PDF'
      const file = await openPdfPreview(data)
      if (active) {
        preview.current = file
        setTotalPages(file.pageCount)
      } else {
        file.close()
      }
    }).catch(error => {
      if (!active) return
      logPreviewError(stage, error)
      setFailed(true)
    })
    return () => {
      active = false
      download.abort?.()
      requestTask?.abort?.()
      preview.current?.close()
      preview.current = null
    }
  }, [url])

  useEffect(() => {
    const file = preview.current
    if (!totalPages || !file || failed) return
    try {
      // 开发者工具的本地文件服务对 USER_DATA_PATH 图片会返回 500，直接转成 data URI 显示。
      const base64 = Taro.arrayBufferToBase64(file.render(page))
      if (!base64) throw new Error('PDF 页面图片为空')
      setPageImage(`data:image/png;base64,${base64}`)
    } catch (error) {
      logPreviewError('生成页面图片', error)
      setFailed(true)
    }
  }, [page, totalPages, failed])

  const changePage = (index: number) => {
    setPageImage('')
    setPage(index)
  }

  if (failed) return <Text className='product-file-preview__status'>PDF 暂时无法在这里预览，可在微信中打开原文件。</Text>
  return (
    <>
      <ScrollView key={page} className='product-file-preview__body' scrollY>
        {pageImage ? (
          <Image className='product-file-preview__image' src={pageImage} mode='widthFix' onError={() => setFailed(true)} />
        ) : <Text className='product-file-preview__status'>正在加载 PDF…</Text>}
      </ScrollView>
      {totalPages > 1 && (
        <View className='product-file-preview__pagination'>
          <Button className='product-file-preview__page-button' disabled={!pageImage || page === 0} onClick={() => changePage(page - 1)}>上一页</Button>
          <Text>{page + 1} / {totalPages}</Text>
          <Button className='product-file-preview__page-button' disabled={!pageImage || page + 1 === totalPages} onClick={() => changePage(page + 1)}>下一页</Button>
        </View>
      )}
    </>
  )
}
