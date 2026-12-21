import { Image, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { hasAuthSession } from '../../services/session'

import aboutIcon from './icons/about.png'
import claimsIcon from './icons/claims.png'
import faqIcon from './icons/faq.png'
import ordersIcon from './icons/orders.png'

import './index.css'

const shortcuts = [
  { title: '订单/保单', icon: ordersIcon, url: '/pages/orders/index', loginUrl: '/pages/login/index?afterLogin=orders' },
  { title: '理赔须知', icon: claimsIcon, url: '/pages/claim-notice/index' },
  { title: '关于我们', icon: aboutIcon, url: '/pages/about/index' },
  { title: '常见问题', icon: faqIcon, url: '/pages/faq/index' }
]

export default function ServiceShortcuts() {
  return (
    <View className='service-shortcuts'>
      {shortcuts.map(({ title, icon, url, loginUrl }) => (
        <View
          key={title}
          className='service-shortcut'
          hoverClass='service-shortcut-pressed'
          onClick={() => {
            void Taro.navigateTo({ url: loginUrl && !hasAuthSession() ? loginUrl : url })
          }}
        >
          <View className='service-shortcut-icon'>
            <Image className='service-shortcut-image' src={icon} mode='aspectFit' />
          </View>
          <Text className='service-shortcut-name'>{title}</Text>
        </View>
      ))}
    </View>
  )
}
