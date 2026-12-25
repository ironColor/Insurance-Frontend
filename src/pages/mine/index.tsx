import { Button, Image, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useEffect, useState } from 'react'

import defaultAvatar from '../../assets/images/default-avatar.jpg'
import BottomNavigation from '../../components/bottom-navigation'
import { getHeaderLayout } from '../../components/location-header'
import ServiceShortcuts from '../../components/service-shortcuts'
import { clearAuthSession, hasAuthSession } from '../../services/session'
import { clearUserProfile, fetchUserProfile, getUserProfile, hasProfileUserId } from '../../services/profile'
import { logoutFromServer } from '../../services/auth'
import { openAgreementPdf, type AgreementPdfType } from '../../services/agreement-pdf'
import { clearInsuranceDraft } from '../../services/order-draft'
import { INSURANCE_ORDERS_KEY } from '../../services/product'

import './index.css'

const mineAgreements: { key: AgreementPdfType; title: string }[] = [
  { key: 'user-service', title: '用户服务协议' },
  { key: 'privacy', title: '隐私协议' }
]

export default function MinePage() {
  const [profile, setProfile] = useState(getUserProfile)
  const [headerLayout] = useState(getHeaderLayout)
  useDidShow(() => {
    setProfile(getUserProfile())
    if (hasAuthSession() && hasProfileUserId()) {
      void fetchUserProfile().then(setProfile).catch((error) => {
        if (!hasAuthSession()) Taro.redirectTo({ url: '/pages/login/index?afterLogin=mine' })
        else Taro.showToast({ title: error instanceof Error ? error.message : '个人信息加载失败', icon: 'none' })
      })
    }
  })

  useEffect(() => {
    if (!hasAuthSession()) {
      Taro.redirectTo({ url: '/pages/login/index?afterLogin=mine' })
    }
  }, [])

  const logout = async () => {
    const result = await Taro.showModal({
      title: '提示',
      content: '确定退出登录？',
      cancelText: '取消',
      confirmText: '确定',
      confirmColor: '#2e92c4'
    })

    if (!result.confirm) return

    try {
      await logoutFromServer()
    } catch (error) {
      console.error('服务端退出登录失败', error)
    }
    clearAuthSession()
    clearUserProfile()
    clearInsuranceDraft()
    Taro.removeStorageSync(INSURANCE_ORDERS_KEY)
    Taro.reLaunch({ url: '/pages/home/index' })
  }

  const openAvatar = () => {
    if (!hasProfileUserId()) {
      Taro.showToast({ title: '头像暂时无法修改，请稍后重试', icon: 'none' })
      return
    }
    Taro.navigateTo({ url: '/pages/avatar/index' })
  }

  return (
    <View className='mine-page'>
      <View
        className='profile-hero'
        style={{ paddingTop: `${headerLayout.statusBarHeight + headerLayout.navigationHeight}px` }}
      >
        <View className='mine-identity'>
          <View className='profile-avatar'>
            <Image className='profile-avatar-image' src={profile.avatarUrl || defaultAvatar} mode='aspectFill' />
          </View>
          <View className='profile-copy'>
            <Text className='profile-phone'>{profile.nickname || '我的账户'}</Text>
            <Text className='profile-hero-subtitle'>每一份安心，都为你妥善珍藏</Text>
            <Button className='change-avatar-button' onClick={openAvatar}>修改头像</Button>
          </View>
        </View>
      </View>

      <View className='mine-content'>
        <ServiceShortcuts />

        <View className='mine-account-heading'><Text>账户与帮助</Text><Text>资料与服务支持</Text></View>
        <View className='mine-menu'>
          <View className='mine-menu-row' onClick={() => Taro.navigateTo({ url: '/pages/profile/index' })}>
            <View className='mine-menu-icon'>人</View>
            <Text className='mine-menu-name'>个人信息</Text>
            <Text className='mine-menu-arrow'>›</Text>
          </View>
          <View className='mine-menu-row' onClick={() => Taro.navigateTo({ url: '/pages/contacts/index' })}>
            <View className='mine-menu-icon'>话</View>
            <Text className='mine-menu-name'>联系我们</Text>
            <Text className='mine-menu-arrow'>›</Text>
          </View>
          {mineAgreements.map((agreement) => (
            <View className='mine-menu-row' key={agreement.key} onClick={() => openAgreementPdf(agreement.key)}>
              <View className='mine-menu-icon'>{agreement.key === 'privacy' ? '隐' : '用'}</View>
              <Text className='mine-menu-name'>{agreement.title}</Text>
              <Text className='mine-menu-arrow'>›</Text>
            </View>
          ))}
        </View>

        <Button className='logout-button' hoverClass='logout-button-hover' onClick={logout}>
          退出登录
        </Button>
      </View>

      <BottomNavigation active='mine' />
    </View>
  )
}
