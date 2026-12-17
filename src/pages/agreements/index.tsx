import { Button, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'

import privacyPdf from '../../assets/agreements/privacy-policy.pdf?base64'
import userServicePdf from '../../assets/agreements/user-service.pdf?base64'

import './index.css'

type AgreementPdf = {
  fileName: string
  base64: string
}

const agreementPdfs: Record<'user-service' | 'privacy', AgreementPdf> = {
  'user-service': { fileName: '用户服务协议.pdf', base64: userServicePdf },
  privacy: { fileName: '隐私协议.pdf', base64: privacyPdf }
}

export default function AgreementPdfPage() {
  const { type } = useRouter().params
  const agreement = agreementPdfs[type === 'privacy' ? 'privacy' : 'user-service']
  const [failed, setFailed] = useState(false)
  const [opening, setOpening] = useState(true)
  const opened = useRef(false)
  const returned = useRef(false)
  const busy = useRef(false)

  const open = async () => {
    if (busy.current) return
    busy.current = true
    setFailed(false)
    setOpening(true)
    try {
      const filePath = `${Taro.env.USER_DATA_PATH}/${agreement.fileName}`
      Taro.getFileSystemManager().writeFileSync(filePath, agreement.base64, 'base64')
      await Taro.openDocument({ filePath, fileType: 'pdf', showMenu: true })
      opened.current = true
    } catch (error) {
      console.error('打开协议 PDF 失败', error)
      setFailed(true)
    } finally {
      busy.current = false
      setOpening(false)
    }
  }

  useEffect(() => {
    void open()
  }, [])

  useDidShow(() => {
    if (!opened.current || returned.current) return
    returned.current = true
    void Taro.navigateBack()
  })

  return (
    <View className='agreement-pdf-page'>
      {failed ? (
        <>
          <Text className='agreement-pdf-title'>协议暂时无法打开</Text>
          <Text className='agreement-pdf-copy'>请稍后重试，或返回上一页再次打开。</Text>
          <View className='agreement-pdf-actions'>
            <Button className='agreement-pdf-retry' hoverClass='agreement-pdf-button-hover' onClick={() => void open()}>重新打开</Button>
            <Button className='agreement-pdf-back' hoverClass='agreement-pdf-button-hover' onClick={() => void Taro.navigateBack()}>返回</Button>
          </View>
        </>
      ) : (
        <Text className='agreement-pdf-copy'>{opening ? '正在打开协议…' : '正在打开协议查看器…'}</Text>
      )}
    </View>
  )
}
