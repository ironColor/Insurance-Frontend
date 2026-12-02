import { Button, Text, View, WebView } from '@tarojs/components'
import Taro, { useRouter, useUnload } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'

import { copyDocumentUrl, notifyProductDocumentResult, validDocumentUrl } from '../../services/product-document'

import './index.css'

export default function ProductDocumentPage() {
  const { url: rawUrl, title, requestId, source } = useRouter().params
  const isExternalPage = source === 'company' || source === 'banner'
  let decodedUrl = rawUrl || ''
  let documentTitle = title || (isExternalPage ? '网页' : '产品协议')
  try {
    if (!isExternalPage || !/^https?:\/\//i.test(decodedUrl)) decodedUrl = decodeURIComponent(decodedUrl)
  } catch { /* 保留原值并校验。 */ }
  try { documentTitle = decodeURIComponent(documentTitle) } catch { /* 保留原值。 */ }
  const url = validDocumentUrl(decodedUrl)
  const copyUrl = url || (isExternalPage && /^http:\/\/[^\s/?#]+(?:[/?#][^\s]*)?$/i.test(decodedUrl) ? decodedUrl : null)
  const [failed, setFailed] = useState(false)
  const resultSent = useRef(false)
  const notifyResult = (loaded: boolean) => {
    if (isExternalPage || resultSent.current) return
    resultSent.current = true
    notifyProductDocumentResult(requestId, loaded)
  }

  useEffect(() => {
    void Taro.setNavigationBarTitle({ title: documentTitle })
    if (!url) notifyResult(false)
  }, [documentTitle, url])
  useUnload(() => notifyResult(false))

  if (url && !failed) return <WebView src={url} onLoad={() => notifyResult(true)} onError={() => { setFailed(true); notifyResult(false) }} />
  const failureHint = !isExternalPage || url
    ? '请稍后重试，或复制链接到浏览器查看。'
    : copyUrl ? '可复制链接到浏览器查看。' : '跳转地址无效。'
  return (
    <View className='product-document-state ui-state'>
      <View className='ui-state-mark'>!</View><Text className='product-document-title ui-state-title'>{isExternalPage ? '网页暂时无法打开' : '协议暂时无法打开'}</Text>
      <Text className='ui-state-copy'>{failureHint}</Text>
      {copyUrl && <View className='ui-state-actions'>
        {url && <Button className='ui-primary-button' hoverClass='ui-button-hover' onClick={() => setFailed(false)}>重新加载</Button>}
        <Button className='ui-secondary-button' hoverClass='ui-button-hover' onClick={() => void copyDocumentUrl(copyUrl).catch(() => Taro.showToast({ title: '链接复制失败，请重试', icon: 'none' }))}>{isExternalPage ? '复制链接' : '复制协议链接'}</Button>
      </View>}
    </View>
  )
}
