import { Image, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'

import aboutIcon from './icons/about.png'
import claimsIcon from './icons/claims.png'
import faqIcon from './icons/faq.png'
import ordersIcon from './icons/orders.png'

import './index.css'

const shortcuts = [
  { title: '订单保单', icon: ordersIcon, url: '/pages/orders/index' },
  { title: '理赔须知', icon: claimsIcon, url: '/pages/claim-notice/index' },
  { title: '关于我们', icon: aboutIcon },
  { title: '常见问题', icon: faqIcon }
]

export default function ServiceShortcuts() {
  return (
    <View className='service-shortcuts'>
      {shortcuts.map(({ title, icon, url }) => (
        <View
          key={title}
          className='service-shortcut'
          hoverClass='service-shortcut-pressed'
          onClick={() => {
            if (url) {
              void Taro.navigateTo({ url })
              return
            }
            void Taro.showToast({ title: `${title}功能建设中`, icon: 'none' })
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
