import { Button, Image, MovableArea, MovableView, Text, View } from '@tarojs/components'
import { useState } from 'react'

import './index.css'

const introduction = '正方体保险小程序，是诚安达保险销售服务股份有限公司打造的保险服务平台。诚安达为监管批准设立的全国性专业保险代理公司，注册资本9281.25万元，2006年成立，总部坐落河北保定，毗邻雄安新区，现已在13个省（市）布局百余家分支机构。公司坚守“诚达四海，德泽五洲，平安六合，惠益八方”的核心理念，合规经营、诚信服务，收获行业多方认可。平台以客户需求为本，提供多样化保险服务，守护每一个家庭的安心保障，携手伙伴同心共赢，向着成为有行业价值的金融中介集团稳步前行。'

type AboutImage = {
  title: string
  src: string
}

const credentials: AboutImage[] = [
  { title: '保险中介许可证', src: '/pages/about/images/insurance-license.jpg' },
  { title: '营业执照', src: '/pages/about/images/business-license.jpg' },
  { title: '信息系统安全等级保护备案证明（第三级）', src: '/pages/about/images/security-filing-certificate.jpg' }
]

export default function AboutPage() {
  const [preview, setPreview] = useState<AboutImage | null>(null)

  return (
    <View className='about-page'>
      <View className='about-section'>
        <Text className='about-section-title'>公司简介</Text>
        <View className='about-introduction'>
          <Text className='about-paragraph'>{introduction}</Text>
        </View>
      </View>

      <View className='about-section'>
        <Text className='about-section-title'>经营资质证照</Text>
        <View className='about-grid'>
          {credentials.map((credential) => (
            <Button
              key={credential.src}
              className='about-image-button about-credential'
              hoverClass='about-image-pressed'
              ariaLabel={`查看${credential.title}大图`}
              onClick={() => setPreview(credential)}
            >
              <Image className='about-credential-image' src={credential.src} mode='aspectFit' />
              <Text className='about-credential-title'>{credential.title}</Text>
              <Text className='about-credential-action'>查看大图</Text>
            </Button>
          ))}
        </View>
      </View>

      {preview && (
        <View className='about-preview'>
          <View className='about-preview-header'>
            <Text className='about-preview-title'>{preview.title}</Text>
            <Button className='about-preview-close' onClick={() => setPreview(null)}>关闭</Button>
          </View>
          <MovableArea className='about-preview-area'>
            <MovableView className='about-preview-movable' direction='all' scale scaleMin={1} scaleMax={5}>
              <Image className='about-preview-image' src={preview.src} mode='aspectFit' ariaLabel={preview.title} />
            </MovableView>
          </MovableArea>
        </View>
      )}
    </View>
  )
}
