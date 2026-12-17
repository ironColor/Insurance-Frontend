import { Button, ScrollView, Text, View } from '@tarojs/components'
import { useEffect, useRef, useState } from 'react'
import RichText from '../rich-text'

import { fetchDictionary } from '../../services/api'
import { getDocumentImageUrl, getDocumentPdfUrl, openProductDocument } from '../../services/product-document'
import type { ProductDocument } from '../../services/product-types'
import ProductFilePreview from './file-preview'

import './index.css'

export default function ProductDocuments({ documents }: { documents: ProductDocument[] }) {
  const [selectedId, setSelectedId] = useState(documents[0]?.id || '')
  const [typeLabels, setTypeLabels] = useState<ReadonlyMap<string, string>>()
  const [previewDocument, setPreviewDocument] = useState<ProductDocument | null>(null)
  const [openingLinkId, setOpeningLinkId] = useState<string | null>(null)
  const openingLink = useRef(false)
  const hasDocumentTypes = documents.some(document => document.agreementType)

  useEffect(() => {
    if (!hasDocumentTypes) return
    let active = true
    void fetchDictionary('pro_agreement_type').then(rows => {
      if (active) setTypeLabels(new Map(rows.map(row => [row.dictValue, row.dictLabel])))
    }).catch(() => {
      // 字典暂不可用时仍可查看正文或打开文件。
    })
    return () => { active = false }
  }, [hasDocumentTypes])

  const selected = documents.find(document => document.id === selectedId) || documents[0]
  if (!selected) return null
  const openEntries = selected.contentType === 'link' && selected.links?.length
    ? selected.links.map((link, index) => ({ ...selected, id: `${selected.id}:${index}`, title: link.title, url: link.url }))
    : [selected]

  const openDocument = async (document: ProductDocument) => {
    if (openingLink.current) return
    if (document.contentType === 'file' || getDocumentPdfUrl(document) || getDocumentImageUrl(document)) {
      setPreviewDocument(document)
      return
    }

    openingLink.current = true
    setOpeningLinkId(document.id)
    try {
      await openProductDocument(document)
    } catch {
      // 网页服务会显示打开失败状态，返回后仍可重试。
    } finally {
      openingLink.current = false
      setOpeningLinkId(null)
    }
  }

  return (
    <>
      <View className='product-documents'>
        <View className='product-document-tabs-sticky'>
          <ScrollView className='product-document-tabs' scrollX scrollIntoView={`product-document-tab-${documents.indexOf(selected)}`} scrollWithAnimation>
            <View className='product-document-tabs-track'>
              {documents.map((document, index) => {
                const label = typeLabels?.get(document.agreementType ?? '') || '产品文件'
                return (
                  <Button
                    id={`product-document-tab-${index}`}
                    key={document.id}
                    className={`product-document-tab${document.id === selected.id ? ' product-document-tab-active' : ''}`}
                    ariaLabel={label}
                    onClick={() => setSelectedId(document.id)}
                  >{label}</Button>
                )
              })}
            </View>
          </ScrollView>
        </View>
        <View key={selected.id} className='product-document-content'>
          {selected.contentType === 'text' ? (
            selected.content.length
              ? selected.content.map((content, index) => <RichText key={index} className='product-document-text' nodes={content} />)
              : <Text className='product-document-empty'>暂无内容</Text>
          ) : (
            <View className='product-document-open-list'>
              {openEntries.map((entry) => (
                <Button key={entry.id} className='product-document-open' loading={openingLinkId === entry.id} disabled={openingLinkId !== null} onClick={() => void openDocument(entry)}>
                  {entry.fileName || entry.title}
                </Button>
              ))}
            </View>
          )}
        </View>
      </View>
      {previewDocument && <ProductFilePreview key={previewDocument.id} document={previewDocument} onClose={() => setPreviewDocument(null)} />}
    </>
  )
}
