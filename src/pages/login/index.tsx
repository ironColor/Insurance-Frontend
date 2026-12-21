import { Button, Checkbox, CheckboxGroup, Image, Label, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import RichText from '../../components/rich-text'

import loginLogo from '../../assets/images/square-insurance-logo.jpg'
import { loginWithWechat } from '../../services/auth'
import { defaultProductAgreements } from '../../services/default-product-agreements'
import { cachePhone, clearUserProfile, fetchUserProfile } from '../../services/profile'
import { getLoginActionUrl, getLoginDestination } from '../../services/product-entry'
import { hasAuthSession } from '../../services/session'
import type { ProductDocument } from '../../services/product-types'

import './index.css'

export default function LoginPage() {
  const [agreementAccepted, setAgreementAccepted] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)
  const [activeAgreement, setActiveAgreement] = useState<{ title: string; document: ProductDocument } | null>(null)
  const [statusBarHeight] = useState(() => Taro.getWindowInfo().statusBarHeight ?? 0)
  const loginPending = useRef(false)
  const pageActive = useRef(true)
  const loginSequence = useRef(0)
  const params = useRouter().params
  const actionUrl = getLoginActionUrl(params)

  const finishLogin = () => {
    // 仅返回页面栈内的确认订单页或支付页，页面重新显示时查询最新订单。
    const returnRoute = params.returnToPayment === '1' ? Taro.getCurrentPages().slice(-2, -1)[0]?.route : undefined
    if (returnRoute === 'pages/payment/index' || returnRoute === 'pages/order-confirm/index') {
      void Taro.navigateBack()
    } else if (actionUrl && actionUrl !== '/pages/mine/index') {
      void Taro.redirectTo({ url: actionUrl })
    } else {
      void Taro.reLaunch({ url: actionUrl || getLoginDestination() })
    }
  }

  useEffect(() => {
    pageActive.current = true
    if (hasAuthSession()) {
      finishLogin()
    }
    return () => {
      pageActive.current = false
      loginSequence.current += 1
    }
  }, [])

  const remindAgreement = () => {
    Taro.showToast({ title: '请先阅读并同意用户服务协议和隐私协议', icon: 'none' })
  }

  const showAgreement = (type: 'privacy' | 'service') => {
    setActiveAgreement(type === 'privacy'
      ? { title: '隐私协议', document: defaultProductAgreements[1] }
      : { title: '用户协议', document: defaultProductAgreements[0] })
  }

  const goBack = () => {
    if (Taro.getCurrentPages().length > 1) {
      void Taro.navigateBack()
    } else {
      void Taro.reLaunch({ url: '/pages/home/index' })
    }
  }

  const handleAuthorization = async (event: {
    detail: {
      errMsg: string
      code?: string
    }
  }) => {
    if (!pageActive.current || loginPending.current) return
    if (!agreementAccepted) {
      remindAgreement()
      return
    }

    const { errMsg, code } = event.detail

    if (errMsg !== 'getPhoneNumber:ok' || !code) {
      const cancelled = /deny|cancel/i.test(errMsg)
      Taro.showToast({
        title: cancelled ? '已取消手机号授权' : '手机号授权失败，请重试',
        icon: 'none'
      })
      if (cancelled) goBack()
      return
    }

    loginPending.current = true
    setLoggingIn(true)
    const run = ++loginSequence.current
    const isActiveRun = () => pageActive.current && loginSequence.current === run

    try {
      const result = await loginWithWechat(code)
      if (!isActiveRun()) return
      clearUserProfile()
      cachePhone(result.phone, result.userId)
      if (result.userId) {
        try {
          await fetchUserProfile(isActiveRun)
          if (!isActiveRun()) return
        } catch (error) {
          if (!isActiveRun()) return
          console.error('获取用户资料失败', error)
        }
      }

      await Taro.showToast({
        title: '微信授权成功',
        icon: 'success',
        duration: 900
      })
      if (!isActiveRun()) return

      finishLogin()
    } catch (error) {
      if (!isActiveRun()) return
      console.error('微信登录失败', error)
      Taro.showToast({
        title: error instanceof Error ? error.message : '登录失败，请稍后重试',
        icon: 'none'
      })
    } finally {
      if (isActiveRun()) {
        loginPending.current = false
        setLoggingIn(false)
      }
    }
  }

  return (
    <View className='login-page'>
      <View className='login-header' style={{ paddingTop: `${statusBarHeight}px` }}>
        <Button className='login-back' ariaLabel='返回' hoverClass='none' onClick={goBack}>
          <View className='login-back-arrow' />
        </Button>
      </View>

      <View className='login-visual'>
        <View className='brand-block'>
          <Image className='brand-logo' src={loginLogo} mode='aspectFit' />
          <Text className='login-headline'>正方形保险</Text>
          <Text className='login-description'>专业 · 稳健 · 安心保障</Text>
        </View>

        <View className='login-skyline'>
          <View className='login-building' />
          <View className='login-building' />
          <View className='login-building' />
          <View className='login-building' />
          <View className='login-building' />
        </View>
      </View>

      <View className='login-actions'>
        <Button
          className='login-action wechat-login-button'
          disabled={loggingIn}
          loading={loggingIn}
          openType={agreementAccepted && !loggingIn ? 'getPhoneNumber' : undefined}
          hoverClass='wechat-login-button-hover'
          onClick={() => {
            if (!loginPending.current && !agreementAccepted) remindAgreement()
          }}
          onGetPhoneNumber={handleAuthorization}
        >
          {loggingIn ? '登录中…' : '一键登录'}
        </Button>
        <Button className='login-action account-login-button' disabled hoverClass='none'>
          账号登录
        </Button>
      </View>

      <CheckboxGroup
        className='login-agreement'
        onChange={(event) => {
          if (!loginPending.current) setAgreementAccepted(event.detail.value.includes('agreement'))
        }}
      >
        <Label className='login-agreement-checkbox-label'>
          <Checkbox
            className='login-agreement-checkbox'
            value='agreement'
            checked={agreementAccepted}
            disabled={loggingIn}
            color='#23719f'
            ariaLabel='已阅读并同意用户服务协议和隐私协议'
          />
        </Label>
        <View className='login-agreement-copy'>
          <Text>我已阅读并同意</Text>
          <Text className='agreement-link' onClick={() => showAgreement('privacy')}>《隐私协议》</Text>
          <Text>和</Text>
          <Text className='agreement-link' onClick={() => showAgreement('service')}>《用户服务协议》</Text>
        </View>
      </CheckboxGroup>

      {activeAgreement && (
        <View className='login-agreement-mask' catchMove onClick={() => setActiveAgreement(null)}>
          <View className='login-agreement-dialog' onClick={(event) => event.stopPropagation()}>
            <View className='login-agreement-header'>
              <Text className='login-agreement-title'>{activeAgreement.title}</Text>
              <Button className='login-agreement-close' ariaLabel='关闭协议' onClick={() => setActiveAgreement(null)}>×</Button>
            </View>
            <ScrollView key={activeAgreement.title} className='login-agreement-content' scrollY>
              {activeAgreement.document.content.map((html, index) => (
                <RichText key={index} className='login-agreement-text' nodes={html} />
              ))}
            </ScrollView>
            <Button className='login-agreement-dismiss' onClick={() => setActiveAgreement(null)}>我知道了</Button>
          </View>
        </View>
      )}
    </View>
  )
}
