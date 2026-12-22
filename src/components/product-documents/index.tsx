import { Button, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useRef, useState } from 'react'
import RichText from '../rich-text'

import { getDocumentImageUrl, getDocumentPdfUrl, openProductDocument } from '../../services/product-document'
import type { ProductDocument } from '../../services/product-types'
import { fitRichTextHtml } from '../../services/rich-text-html'
import ProductFilePreview from './file-preview'

import './index.css'

type HorizontalBounds = Pick<Taro.NodesRef.BoundingClientRectCallbackResult, 'left' | 'right'>

export default function ProductDocuments({ documents, typeLabels }: { documents: ProductDocument[]; typeLabels?: ReadonlyMap<string, string> }) {
  const [selectedType, setSelectedType] = useState(documents[0]?.agreementType || '')
  const [previewDocument, setPreviewDocument] = useState<ProductDocument | null>(null)
  const [openingLinkId, setOpeningLinkId] = useState<string | null>(null)
  const openingLink = useRef(false)
  const tabSelection = useRef(0)
  const groupsByType = new Map<string, ProductDocument[]>()
  for (const document of documents) {
    const type = document.agreementType || ''
    const group = groupsByType.get(type)
    if (group) group.push(document)
    else groupsByType.set(type, [document])
  }
  const groups = [...groupsByType]
  const activeType = groupsByType.has(selectedType) ? selectedType : groups[0]?.[0]
  if (activeType === undefined) return null
  const selected = groupsByType.get(activeType)
  if (!selected) return null

  const selectTab = (type: string, tabId: string) => {
    setSelectedType(type)
    const selection = ++tabSelection.current
    Taro.nextTick(() => {
      if (selection !== tabSelection.current) return

      const query = Taro.createSelectorQuery()
      const tabs = query.select('#product-document-tabs')
      tabs.fields({ rect: true, scrollOffset: true })
      tabs.node()
      query.select(`#${tabId}`).boundingClientRect()
      query.exec((results) => {
        if (selection !== tabSelection.current) return

        const viewport = results[0] as (HorizontalBounds & { scrollLeft: number }) | null
        const scrollView = results[1]?.node as Taro.ScrollViewContext | undefined
        const tab = results[2] as HorizontalBounds | null
        if (!viewport || !tab || !scrollView?.scrollTo) return

        const { scrollLeft } = viewport
        if (tab.left < viewport.left) {
          scrollView.scrollTo({ left: Math.max(0, Math.floor(scrollLeft + tab.left - viewport.left)), animated: false })
        } else if (tab.right > viewport.right) {
          scrollView.scrollTo({ left: Math.ceil(scrollLeft + tab.right - viewport.right), animated: false })
        }
      })
    })
  }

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
          <ScrollView id='product-document-tabs' className='product-document-tabs' scrollX enhanced>
            <View className='product-document-tabs-track'>
              {groups.map(([type, group], index) => {
                const tabId = `product-document-tab-${index}`
                const label = group.find(document => document.agreementTypeLabel)?.agreementTypeLabel
                  || typeLabels?.get(type) || group.find(document => document.title)?.title || '产品文件'
                return (
                  <Button
                    id={tabId}
                    key={type}
                    className={`product-document-tab${type === activeType ? ' product-document-tab-active' : ''}`}
                    ariaLabel={label}
                    onClick={() => selectTab(type, tabId)}
                  >{label}</Button>
                )
              })}
            </View>
          </ScrollView>
        </View>
        <View key={activeType} className='product-document-content'>
          {selected.map((document) => {
            const openEntries = document.contentType === 'link' && document.links?.length
              ? document.links.map((link, index) => ({ ...document, id: `${document.id}:${index}`, title: link.title, url: link.url }))
              : [document]
            return (
              <View key={document.id} className='product-document-item'>
                {document.contentType === 'text' ? (
                  <>
                    {selected.length > 1 && document.title && <Text className='product-document-title'>{document.title}</Text>}
                    {document.content.length
                      ? document.content.map((content, index) => <RichText key={index} className='product-document-text' nodes={fitRichTextHtml(content)} />)
                      : <Text className='product-document-empty'>暂无内容</Text>}
                  </>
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
            )
          })}
        </View>
      </View>
      {previewDocument && <ProductFilePreview key={previewDocument.id} document={previewDocument} onClose={() => setPreviewDocument(null)} />}
    </>
  )
}
