import { Button, Image, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'

import { openPdfPreview, type PdfPreview } from './pdf-renderer'

let pageImageSequence = 0

function logPreviewError(stage: string, error: unknown) {
  const detail = error instanceof Error ? error.message : (error as { errMsg?: string } | null)?.errMsg
  console.warn('PDF 弹层预览失败', stage, detail?.replace(/\bhttps?:\/\/\S+/gi, '[链接]').slice(0, 200))
}

export default function ProductPdfPreview({ url }: { url: string }) {
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(0)
  const [pageImage, setPageImage] = useState('')
  const [failed, setFailed] = useState(false)
  const preview = useRef<PdfPreview | null>(null)

  useEffect(() => {
    let active = true
    let stage = '下载'
    const download = Taro.downloadFile({ url })
    void download.then(async ({ statusCode, tempFilePath }) => {
      if (!active) return
      if (statusCode !== 200) throw new Error(`PDF 下载失败（${statusCode}）`)
      stage = '读取文件'
      const data = Taro.getFileSystemManager().readFileSync(tempFilePath)
      if (typeof data === 'string' || data.byteLength === 0) throw new Error('PDF 内容为空')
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
      preview.current?.close()
      preview.current = null
    }
  }, [url])

  useEffect(() => {
    const file = preview.current
    if (!totalPages || !file || failed) return
    const fs = Taro.getFileSystemManager()
    const filePath = `${Taro.env.USER_DATA_PATH}/product-pdf-${Date.now()}-${++pageImageSequence}.png`
    try {
      fs.writeFileSync(filePath, file.render(page))
      setPageImage(filePath)
    } catch (error) {
      logPreviewError('生成页面图片', error)
      setFailed(true)
    }
    return () => { fs.unlink({ filePath, fail() {} }) }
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
