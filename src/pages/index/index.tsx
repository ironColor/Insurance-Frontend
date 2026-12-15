import { Button, Image, RichText, ScrollView, Swiper, SwiperItem, Text, Video, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useEffect, useState } from 'react'

import { getHeaderLayout } from '../../components/location-header'
import navigationHome from '../../assets/images/navigation-home.svg'
import { useProductConfig } from '../../hooks/use-product'
import { defaultProductAgreements } from '../../services/default-product-agreements'
import { hasRichTextContent, type ProductDocument } from '../../services/product'
import { openProductDocument } from '../../services/product-document'
import { buildProductUrl } from '../../services/product-entry'

import './index.css'

export default function ProductIntroPage() {
  const { config, loading, error, reload, shareUser } = useProductConfig('intro')
  const [agreementAccepted, setAgreementAccepted] = useState(false)
  const [activeAgreement, setActiveAgreement] = useState<ProductDocument | null>(null)
  const [videoFailed, setVideoFailed] = useState(false)
  const [headerLayout] = useState(getHeaderLayout)
  useDidShow(() => setAgreementAccepted(false))
  useEffect(() => {
    setVideoFailed(false)
    setAgreementAccepted(false)
    setActiveAgreement(null)
  }, [config?.id])

  if (!config) {
    return (
      <View className='product-intro-state ui-state'>
        <View className={loading ? 'ui-state-spinner' : 'ui-state-mark'}>{loading ? '' : '!'}</View>
        <Text className='product-intro-state-title ui-state-title'>{loading ? '正在加载产品信息…' : '产品信息加载失败'}</Text>
        {!loading && <Text className='ui-state-copy'>{error}</Text>}
        {!loading && (
          <View className='product-intro-state-actions ui-state-actions'>
            <Button className='product-intro-state-button product-intro-state-primary ui-primary-button' hoverClass='ui-button-hover' onClick={reload}>重新加载</Button>
            <Button className='product-intro-state-button product-intro-state-secondary ui-secondary-button' hoverClass='ui-button-hover' onClick={() => Taro.reLaunch({ url: '/pages/home/index' })}>返回首页</Button>
          </View>
        )}
      </View>
    )
  }

  const pageConfig = config.intro
  const hasVideo = pageConfig.media.mode === 'video' && Boolean(pageConfig.media.videoUrl) && !videoFailed
  const images = pageConfig.media.images || []
  const hasImages = pageConfig.media.mode === 'images' && images.length > 0
  const agreements = pageConfig.agreements.length ? pageConfig.agreements : defaultProductAgreements
  const products = config.products || []
  const highlightProduct = products.find((product) => product.required) || products[0]
  const highlightPlan = highlightProduct
    ? highlightProduct.plans.find((plan) => plan.id === highlightProduct.defaultPlanId) || highlightProduct.plans[0]
    : undefined
  const highlightItems = (highlightPlan?.protections || [])
    .filter((item) => {
      const amount = item.amount.trim()
      return Boolean(amount) && amount !== '-' && amount !== '—' && amount !== '无'
    })
    .slice(0, 4)

  const callService = () => {
    const phoneNumber = config.servicePhone.replace(/[\s-]/g, '')
    if (!/^\+?\d{5,20}$/.test(phoneNumber)) {
      void Taro.showToast({ title: '客服暂时无法接通，请稍后重试', icon: 'none' })
      return
    }
    void Taro.makePhoneCall({ phoneNumber })
  }

  const showAgreement = (agreement: ProductDocument) => {
    if (agreement.contentType === 'text') setActiveAgreement(agreement)
    else void openProductDocument(agreement).catch(() => Taro.showToast({ title: '协议打开失败，请重试', icon: 'none' }))
  }

  const startInsuring = () => {
    if (!agreementAccepted) return
    void Taro.navigateTo({ url: buildProductUrl('/pages/plan/index', config.id, shareUser) })
  }

  return (
    <View className='product-intro-page'>
      <View className='custom-navigation'>
        <View className='navigation-safe-area' style={{ height: `${headerLayout.statusBarHeight}px` }} />
        <View className='intro-navigation-row' style={{ height: `${headerLayout.navigationHeight}px`, paddingRight: `${headerLayout.rightPadding}px` }}>
          <Button className='intro-home-button' hoverClass='intro-home-button-pressed' ariaLabel='返回首页' onClick={() => Taro.reLaunch({ url: '/pages/home/index' })}>
            <Image className='intro-home-icon' src={navigationHome} mode='aspectFit' />
            <Text className='intro-home-label'>首页</Text>
          </Button>
        </View>
      </View>

      <View className='page-content'>
        {hasRichTextContent(pageConfig.letterContent) && <View className='letter-card'>
          <RichText className='letter-content' nodes={pageConfig.letterContent} />
        </View>}

        <View className='media-card'>
          {hasVideo ? (
            <Video
              className='intro-video'
              src={pageConfig.media.videoUrl || ''}
              autoplay
              controls
              objectFit='cover'
              showFullscreenBtn
              showPlayBtn
              showCenterPlayBtn
              onError={() => setVideoFailed(true)}
            />
          ) : hasImages ? (
            <Swiper
              className='intro-swiper'
              circular
              autoplay
              interval={pageConfig.media.interval || 3000}
              indicatorDots
              indicatorColor='rgba(255, 255, 255, 0.45)'
              indicatorActiveColor='#ffffff'
            >
              {images.map((imageUrl, index) => (
                <SwiperItem key={`${imageUrl}-${index}`}>
                  <Image className='intro-image' src={imageUrl} mode='aspectFill' onClick={() => Taro.previewImage({ urls: images, current: imageUrl })} />
                </SwiperItem>
              ))}
            </Swiper>
          ) : (
            <View className='media-placeholder'>
              <Text className='media-placeholder-text'>{videoFailed ? '视频加载失败，请稍后重试' : '暂无产品介绍视频或图片'}</Text>
              {videoFailed && <Text className='media-retry' onClick={() => setVideoFailed(false)}>重新加载视频</Text>}
            </View>
          )}
        </View>

        {highlightProduct && highlightPlan && highlightItems.length > 0 && (
          <View className='highlight-card'>
            <View className='highlight-header'>
              <View className='highlight-heading'>
                <Text className='highlight-title'>保障亮点</Text>
                <Text className='highlight-subtitle'>{highlightProduct.name} · {highlightPlan.name}</Text>
              </View>
              <Text className='highlight-badge'>示例方案</Text>
            </View>
            <View className='highlight-grid'>
              {highlightItems.map((item, index) => (
                <View className={`highlight-item${highlightItems.length === 1 ? ' highlight-item-full' : ''}`} key={`${item.name}-${index}`}>
                  <Text className='highlight-name'>{item.name}</Text>
                  <Text className='highlight-amount'>{item.amount}</Text>
                </View>
              ))}
            </View>
            <Text className='highlight-note'>不同方案保障额度不同，具体以方案页为准</Text>
          </View>
        )}

        {(config.servicePhone || pageConfig.serviceTime) && (
          <View className='service-card'>
            {config.servicePhone && <View className='service-row service-row-phone' onClick={callService}>
              <View className='service-icon-wrap'><Text className='service-icon service-icon-phone'>☎</Text></View>
              <View className='service-info'>
                <Text className='service-label'>客服电话</Text>
                <View className='service-value-row'>
                  <Text className='service-value service-phone'>{config.servicePhone}</Text>
                  <Text className='service-action'>· 点击可拨打</Text>
                </View>
              </View>
            </View>}
            {config.servicePhone && pageConfig.serviceTime && <View className='service-divider' />}
            {pageConfig.serviceTime && <View className='service-row'>
              <View className='service-icon-wrap'><Text className='service-icon'>◷</Text></View>
              <View className='service-info'>
                <Text className='service-label'>工作时间</Text>
                <Text className='service-value'>{pageConfig.serviceTime}</Text>
              </View>
            </View>}
          </View>
        )}
      </View>

      <View className='fixed-action-bar'>
        <View className='agreement-area'>
          <View className={`agreement-checkbox ${agreementAccepted ? 'agreement-checkbox-checked' : ''}`} onClick={() => setAgreementAccepted((value) => !value)}>
            {agreementAccepted && <Text className='agreement-checkmark'>✓</Text>}
          </View>
          <Text className='agreement-prefix'>我已阅读并同意</Text>
          <View className='agreement-links'>
            {agreements.map((agreement, index) => (
              <Text key={agreement.id} className='agreement-link' onClick={() => showAgreement(agreement)}>
                《{agreement.title}》{index < agreements.length - 1 ? '、' : ''}
              </Text>
            ))}
          </View>
        </View>
        <Button className={`start-button ${agreementAccepted ? 'start-button-enabled' : ''}`} disabled={!agreementAccepted} onClick={startInsuring}>开始投保</Button>
        <Text className='company-slogan'>诚安达保险公司为您的孩子提供安心保障</Text>
      </View>

      {activeAgreement && (
        <View className='agreement-modal-mask'>
          <View className='agreement-modal'>
            <View className='agreement-modal-header'>
              <Text className='agreement-modal-title'>{activeAgreement.title}</Text>
              <View className='agreement-modal-close' onClick={() => setActiveAgreement(null)}><Text>×</Text></View>
            </View>
            <ScrollView className='agreement-modal-content' scrollY>
              {activeAgreement.content.length > 0
                ? activeAgreement.content.map((html, index) => <RichText key={index} className='agreement-modal-text' nodes={html} />)
                : <Text className='agreement-modal-text'>协议暂时无法查看，请联系客服。</Text>}
            </ScrollView>
            <Button className='agreement-modal-button' onClick={() => setActiveAgreement(null)}>我知道了</Button>
          </View>
        </View>
      )}
    </View>
  )
}
