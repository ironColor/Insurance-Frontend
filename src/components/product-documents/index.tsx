import { Button, RichText, ScrollView, Text, View } from '@tarojs/components'
import { useRef, useState } from 'react'

import type { ProductDocument } from '../../services/product-types'
import { openProductDocument } from '../../services/product-document'

import './index.css'

export default function ProductDocuments({ documents }: { documents: ProductDocument[] }) {
  const [selectedId, setSelectedId] = useState(documents[0]?.id || '')
  const [openingId, setOpeningId] = useState<string | null>(null)
  const opening = useRef(false)
  const selected = documents.find(document => document.id === selectedId) || documents[0]
  if (!selected) return null

  const preview = async (document: ProductDocument) => {
    if (opening.current) return
    opening.current = true
    setOpeningId(document.id)
    try {
      await openProductDocument(document)
    } catch {
      // 打开服务已提示失败，保留文件名供再次点击。
    } finally {
      opening.current = false
      setOpeningId(null)
    }
  }

  return (
    <View className='product-documents'>
      <ScrollView className='product-document-tabs' scrollX scrollIntoView={`product-document-tab-${documents.indexOf(selected)}`} scrollWithAnimation>
        <View className='product-document-tabs-track'>
          {documents.map((document, index) => (
            <Button
              id={`product-document-tab-${index}`}
              key={document.id}
              className={`product-document-tab${document.id === selected.id ? ' product-document-tab-active' : ''}`}
              ariaLabel={document.title}
              onClick={() => setSelectedId(document.id)}
            >{document.title}</Button>
          ))}
        </View>
      </ScrollView>
      <View key={selected.id} className='product-document-content'>
        {selected.contentType === 'text' ? (
          selected.content.length
            ? selected.content.map((content, index) => <RichText key={index} className='product-document-text' nodes={content} />)
            : <Text className='product-document-empty'>暂无内容</Text>
        ) : (
          <Button className='product-document-open' loading={openingId === selected.id} disabled={openingId !== null} onClick={() => void preview(selected)}>
            {selected.fileName || selected.title}
          </Button>
        )}
      </View>
    </View>
  )
}
