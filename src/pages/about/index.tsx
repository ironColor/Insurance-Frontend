import { Button, Image, MovableArea, MovableView, Text, View } from '@tarojs/components'
import { useState } from 'react'

import companyLogo from '../../assets/images/login-logo.jpg'

import './index.css'

const companyName = '诚安达保险销售服务股份有限公司'

const introduction = [
  `${companyName}是由中国保监会批准设立，可在全国（港澳台除外）范围内经营保险业务的专业保险代理公司，注册资本金为9281.25万元。`,
  '公司成立于2006年1月26日，总部设在河北保定，毗邻雄安新区，目前已在河北、山东、辽宁、河南、江西、重庆、湖北、云南、内蒙古、贵州、陕西、四川、安徽等13个省（市）开设百余家分支机构。',
  '公司以 “诚达四海，德泽五洲，平安六合，惠益八方” 为核心理念，规范经营，诚信待人，得到保险监管部门、合作公司以及股东和员工的高度认可，在行业内树立了良好的口碑。',
  '追求客户、公司、合作伙伴和谐共赢，树立行业标杆，成为具备行业价值的金融中介集团上市公司。',
  '专注内在品质，以客户为中心提供各类贴合需求的保险服务，让每一个家庭拥有贴心、周全的保障。'
]

type AboutImage = {
  title: string
  src: string
}

const credentials: AboutImage[] = [
  { title: '保险中介许可证', src: '/pages/about/images/insurance-license.jpg' },
  { title: '营业执照', src: '/pages/about/images/business-license.jpg' },
  { title: '信息系统安全等级保护备案证明（第三级）', src: '/pages/about/images/security-filing-certificate.jpg' }
]

const activities: AboutImage[] = [
  { title: '公益活动现场', src: '/pages/about/images/charity-event.jpg' },
  { title: '精准扶贫捐款', src: '/pages/about/images/charity-donation.jpg' },
  { title: '学习用品捐赠', src: '/pages/about/images/student-supplies.jpg' },
  { title: '公益活动合影', src: '/pages/about/images/charity-group.jpg' }
]

export default function AboutPage() {
  const [preview, setPreview] = useState<AboutImage | null>(null)

  return (
    <View className='about-page'>
      <View className='about-hero'>
        <Image className='about-logo' src={companyLogo} mode='aspectFill' />
        <Text className='about-company-name'>{companyName}</Text>
      </View>

      <View className='about-section'>
        <Text className='about-section-title'>公司简介</Text>
        <View className='about-introduction'>
          {introduction.map((paragraph) => (
            <Text className='about-paragraph' key={paragraph}>{paragraph}</Text>
          ))}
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

      <View className='about-section'>
        <Text className='about-section-title'>活动风采</Text>
        <View className='about-grid'>
          {activities.map((activity) => (
            <Button
              key={activity.src}
              className='about-image-button about-activity'
              hoverClass='about-image-pressed'
              ariaLabel={`查看${activity.title}照片`}
              onClick={() => setPreview(activity)}
            >
              <Image className='about-activity-image' src={activity.src} mode='aspectFill' lazyLoad />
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
