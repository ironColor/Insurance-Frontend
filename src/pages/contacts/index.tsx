import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'

import './index.css'

type Contact = {
  city: string
  region: string
  name: string
  phone: string
}

const contacts: Contact[] = [
  // { city: '北京', region: '华北', name: '王经理', phone: '010-6688-1234' },
  // { city: '上海', region: '华东', name: '李经理', phone: '021-5566-2345' },
  // { city: '广州', region: '华南', name: '陈经理', phone: '020-3344-3456' },
  // { city: '深圳', region: '华南', name: '刘经理', phone: '0755-2233-4567' },
  { city: '河北保定', region: '华北', name: '甄经理', phone: '16633300009' },
  { city: '贵州', region: '西南', name: '叶经理', phone: '18798010075' },
  { city: '重庆', region: '西南', name: '马经理', phone: '13778772337' }
]

export default function ContactsPage() {
  const call = (phone: string) => {
    void Taro.makePhoneCall({ phoneNumber: phone.replace(/-/g, '') }).catch((error) => {
      if (!error?.errMsg?.includes('cancel')) {
        void Taro.showToast({ title: '暂时无法拨打，请稍后重试', icon: 'none' })
      }
    })
  }

  return (
    <View className='contacts-page'>
      <View className='contacts-header'>
        <Text className='contacts-title'>联系我们</Text>
        <Text className='contacts-subtitle'>选择对应地区联系人，点击电话即可直接咨询</Text>
      </View>

      <View className='contacts-list'>
        {contacts.map((contact, index) => (
          <View className='contact-card' key={contact.phone}>
            <View className='contact-index'>
              <Text>{index + 1}</Text>
            </View>
            <View className='contact-info'>
              <View className='contact-city-row'>
                <Text className='contact-city'>{contact.city}</Text>
                <Text className='contact-region'>{contact.region}</Text>
              </View>
              <Text className='contact-line'>联系人：{contact.name}</Text>
              <View className='contact-line'>
                <Text>电话：</Text>
                <Text className='contact-phone' onClick={() => call(contact.phone)}>{contact.phone}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}
