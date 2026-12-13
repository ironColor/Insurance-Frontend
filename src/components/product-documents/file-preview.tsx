import { Button, Image, ScrollView, Text, View } from '@tarojs/components'
import { useRef, useState } from 'react'

import { getDocumentImageUrl, getDocumentPdfUrl, openProductDocument } from '../../services/product-document'
import type { ProductDocument } from '../../services/product-types'
import ProductPdfPreview from './pdf-preview'

import './file-preview.css'

export default function ProductFilePreview({ document, onClose }: { document: ProductDocument; onClose: () => void }) {
  const [imageFailed, setImageFailed] = useState(false)
  const [pdfFailed, setPdfFailed] = useState(false)
  const [opening, setOpening] = useState(false)
  const openingOriginal = useRef(false)
  const imageUrl = getDocumentImageUrl(document)
  const pdfUrl = getDocumentPdfUrl(document)
  const visibleImageUrl = imageFailed ? null : imageUrl
  const title = document.fileName || document.title || '产品文件'
  const status = imageFailed
    ? '图片暂时无法在这里预览，可在微信中打开原文件。'
    : '可在微信中打开并查看文件。'

  const openOriginal = async () => {
    if (openingOriginal.current) return
    openingOriginal.current = true
    setOpening(true)
    try {
      const original = document.contentType === 'link' ? { ...document, contentType: 'file' as const } : document
      await openProductDocument(original)
    } catch {
      // 文件服务已给出失败提示，可留在弹层内重试。
    } finally {
      openingOriginal.current = false
      setOpening(false)
    }
  }

  const close = () => {
    if (!openingOriginal.current) onClose()
  }

  return (
    <View className='product-file-preview'>
      <View className='product-file-preview__backdrop' catchMove onClick={close} />
      <View className={`product-file-preview__panel${pdfUrl || visibleImageUrl ? ' product-file-preview__panel--expanded' : ''}`} ariaRole='dialog' ariaLabel='文件预览'>
        <View className='product-file-preview__header'>
          <Text className='product-file-preview__title'>{title}</Text>
          <Button className='product-file-preview__close' disabled={opening} onClick={close}>关闭</Button>
        </View>
        {pdfUrl ? <ProductPdfPreview url={pdfUrl} onStatusChange={setPdfFailed} /> : visibleImageUrl ? (
          <ScrollView className='product-file-preview__body' scrollY>
            <Image className='product-file-preview__image' src={visibleImageUrl} mode='widthFix' onError={() => setImageFailed(true)} />
          </ScrollView>
        ) : <Text className='product-file-preview__status'>{status}</Text>}
        {(!pdfUrl || pdfFailed) && <View className='product-file-preview__footer'>
          <Button className='product-file-preview__open' disabled={opening} loading={opening} onClick={() => void openOriginal()}>在微信中打开</Button>
        </View>}
      </View>
    </View>
  )
}
