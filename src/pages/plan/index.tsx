import { Button, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useEffect, useMemo, useState } from 'react'
import RichText from '../../components/rich-text'

import {
  calculatePremium,
  createDefaultSelections,
  getSelectedPlan,
  hasRichTextContent,
  INSURANCE_DRAFT_KEY,
  InsuranceDraft,
  ProductItem,
  ProductPlan,
  ProductConfig,
  ProductDocument,
  SelectedPlanMap
} from '../../services/product'

import { fetchDictionary } from '../../services/api'
import { useProductConfig } from '../../hooks/use-product'
import { openProductDocument } from '../../services/product-document'
import { buildProductUrl, getInsureLoginUrl } from '../../services/product-entry'
import { hasAuthSession } from '../../services/session'
import ProductDocuments from '../../components/product-documents'
import { fitPlanDetailHtml } from './detail-html'

import './index.css'

type DetailState = { product: ProductItem; plan: ProductPlan } | null

export default function PlanPage() {
  const { config, loading, error, reload, shareUser } = useProductConfig('plan')
  if (!config) return <View className='plan-page product-load-state ui-state'>
    <View className={loading ? 'ui-state-spinner' : 'ui-state-mark'}>{loading ? '' : '!'}</View>
    <Text className='ui-state-title'>{loading ? '正在加载产品方案…' : '产品方案暂时无法加载'}</Text>
    {!loading && <><Text className='ui-state-copy'>{error || '产品信息暂不可用，请稍后重试'}</Text><Button className='ui-primary-button' hoverClass='ui-button-hover' onClick={reload}>重新加载</Button></>}
  </View>
  return <PlanContent key={config.id} productConfig={config} shareUser={shareUser} />
}

function PlanContent({ productConfig, shareUser }: { productConfig: ProductConfig; shareUser?: string }) {
  const [selections, setSelections] = useState<SelectedPlanMap>(() => createDefaultSelections(productConfig))
  const [detail, setDetail] = useState<DetailState>(null)
  const [morePlans, setMorePlans] = useState<ProductItem | null>(null)
  const [feeVisible, setFeeVisible] = useState(false)
  const [insureConfirmVisible, setInsureConfirmVisible] = useState(false)
  const [activeNotice, setActiveNotice] = useState<ProductDocument | null>(null)
  const [agreementTypeLabels, setAgreementTypeLabels] = useState<ReadonlyMap<string, string>>()
  const [signedIn, setSignedIn] = useState(hasAuthSession)
  const totalPremium = useMemo(() => calculatePremium(productConfig, selections), [productConfig, selections])
  const productDocuments = productConfig.intro.documents ?? []
  useDidShow(() => setSignedIn(hasAuthSession()))
  useEffect(() => {
    if (!signedIn) {
      setAgreementTypeLabels(undefined)
      return
    }
    let active = true
    void fetchDictionary('pro_agreement_type').then(rows => {
      if (active) setAgreementTypeLabels(new Map(rows.map(row => [row.dictValue, row.dictLabel])))
    }).catch(() => {
      // 字典不可用时仍按标题匹配客户告知书。
    })
    return () => { active = false }
  }, [signedIn])
  const noticeAgreement = (['客户告知书', '投保须知'] as const)
    .map((type) => productConfig.intro.agreements.find((item) => (item.title.includes(type.replace('书', '')) || (item.agreementTypeLabel || agreementTypeLabels?.get(item.agreementType ?? '')) === type) && (item.content.length > 0 || Boolean(item.url))))
    .find(Boolean)
  const choosePlan = (product: ProductItem, planId: string) => {
    setSelections((current) => ({
      ...current,
      [product.id]: !product.required && current[product.id] === planId ? null : planId
    }))
  }

  const continueInsuring = () => {
    const missingMainProduct = productConfig.products.find((product) => product.required && !selections[product.id])
    if (missingMainProduct) {
      Taro.showToast({ title: `请选择${missingMainProduct.name}方案`, icon: 'none' })
      return
    }

    if (!productConfig.products.some((product) => getSelectedPlan(product, selections))) {
      Taro.showToast({ title: '请至少选择一项保障方案', icon: 'none' })
      return
    }
    setInsureConfirmVisible(true)
  }

  const confirmInsuring = () => {
    setInsureConfirmVisible(false)
    const isAuthenticated = hasAuthSession()
    const savedDraft = isAuthenticated ? Taro.getStorageSync<InsuranceDraft>(INSURANCE_DRAFT_KEY) : undefined
    const validSavedValues = savedDraft?.formValues && typeof savedDraft.formValues === 'object' && !Array.isArray(savedDraft.formValues) && Object.values(savedDraft.formValues).every((value) => typeof value === 'string')
    const samePlans = validSavedValues && savedDraft?.productId === productConfig.id && productConfig.products.every((product) => savedDraft.selectedPlans?.[product.id] === selections[product.id])
    const draft: InsuranceDraft = { productId: productConfig.id, productConfig, shareUser, selectedPlans: selections, totalPremium, formValues: samePlans ? savedDraft.formValues || {} : {} }
    Taro.setStorageSync(INSURANCE_DRAFT_KEY, draft)
    const url = isAuthenticated
      ? buildProductUrl('/pages/insure/index', productConfig.id, shareUser)
      : getInsureLoginUrl({ productId: productConfig.id, shareUser })
    void Taro.navigateTo({ url })
  }

  const openCustomerNotice = (notice: ProductDocument) => {
    if (notice.contentType === 'text') setActiveNotice(notice)
    else void openProductDocument(notice).catch(() => Taro.showToast({ title: '文件打开失败，请重试', icon: 'none' }))
  }

  return (
    <View className='plan-page'>
      {hasRichTextContent(productConfig.subtitle) && <View className='plan-hero'>
        <View className='plan-hero-glow' />
        <RichText className='plan-hero-subtitle' nodes={productConfig.subtitle} />
      </View>}

      <View className='product-sections'>
        {productConfig.products.map((product, productIndex) => {
          const selectedPlan = getSelectedPlan(product, selections)
          const selectedMorePlan = selectedPlan && !product.plans.slice(0, 2).some((plan) => plan.id === selectedPlan.id)
          return (
            <View className='insurance-card' key={product.id}>
              <View className='insurance-heading'>
                <Text className='insurance-number'>{String(productIndex + 1).padStart(2, '0')}</Text>
                <Text className='insurance-title'>{product.name}</Text>
                <Text className='insurance-company'>承保：{product.company}</Text>
              </View>

              <View className='plan-tabs'>
                {product.plans.slice(0, 2).map((plan) => (
                  <View className={`plan-tab ${selectedPlan?.id === plan.id ? 'plan-tab-active' : ''}`} key={plan.id} onClick={() => choosePlan(product, plan.id)}>
                    <Text>{plan.name}</Text>
                  </View>
                ))}
                {product.plans.length > 2 && <View className={`plan-tab ${selectedMorePlan ? 'plan-tab-active' : ''}`} onClick={() => {
                  if (!product.required && selectedMorePlan) choosePlan(product, selectedPlan.id)
                  else setMorePlans(product)
                }}><Text>{selectedMorePlan ? selectedPlan.name : '更多方案'}</Text></View>}
              </View>

              {selectedPlan ? (
                <View className='protection-area'>
                  {selectedPlan.protections.map((item) => (
                    <View className='protection-row' key={item.name}>
                      <Text className='protection-name'>{item.name}</Text>
                      <Text className='protection-amount'>{item.amount}</Text>
                    </View>
                  ))}
                  <View className='detail-link' onClick={() => setDetail({ product, plan: selectedPlan })}>
                    <Text>查看详情</Text><Text className='detail-arrow'>›</Text>
                  </View>
                </View>
              ) : (
                <View className='unselected-tip'>未选择本险种，不计入合计保费</View>
              )}
            </View>
          )
        })}

        {productDocuments.length > 0 && <ProductDocuments documents={productDocuments} typeLabels={agreementTypeLabels} />}

        {productConfig.servicePhone && <View className='service-line'>
          <Text>保险顾问服务热线：</Text>
          <Text className='service-phone' onClick={() => Taro.makePhoneCall({ phoneNumber: productConfig.servicePhone })}>{productConfig.servicePhone}</Text>
        </View>}
      </View>

      <View className='plan-action-bar'>
        <View className='premium-area'>
          <View className='premium-amount'><Text className='currency'>¥</Text><Text className={`premium-value${totalPremium.toFixed(2).length > 6 ? ' premium-value-long' : ''}`}>{totalPremium.toFixed(2)}</Text></View>
          <Text className='premium-detail' onClick={() => setFeeVisible(true)}>查看明细 ›</Text>
        </View>
        <Button className='insure-now-button' onClick={continueInsuring}>立即投保</Button>
      </View>

      {insureConfirmVisible && (
        <View className='sheet-mask insure-confirm-mask' catchMove onClick={() => setInsureConfirmVisible(false)}>
          <View className='insure-confirm-dialog' ariaRole='dialog' ariaLabel='温馨提示' onClick={(event) => event.stopPropagation()}>
            <Text className='insure-confirm-close' onClick={() => setInsureConfirmVisible(false)}>×</Text>
            <Text className='insure-confirm-title'>温馨提示，您已进入投保流程</Text>
            <Text className='insure-confirm-copy'>请仔细阅读投保须知、保险条款、免责声明等重要内容。为保障您的合法权益，您的操作轨迹将被记录。</Text>
            {noticeAgreement && <Text className='insure-confirm-notice-link' onClick={() => openCustomerNotice(noticeAgreement)}>《{noticeAgreement.title || '客户告知书'}》</Text>}
            <Button className='insure-confirm-submit' hoverClass='ui-button-hover' onClick={confirmInsuring}>我已阅读并同意，下一步</Button>
          </View>
        </View>
      )}

      {activeNotice && (
        <View className='notice-sheet-mask' onClick={() => setActiveNotice(null)}>
          <View className='insure-notice-modal' onClick={(event) => event.stopPropagation()}>
            <View className='insure-notice-header'>
              <Text className='insure-notice-title'>{activeNotice.title || '客户告知书'}</Text>
              <View className='insure-notice-close' onClick={() => setActiveNotice(null)}>×</View>
            </View>
            <ScrollView className='insure-notice-content' scrollY>
              {activeNotice.content.length
                ? activeNotice.content.map((html, index) => <RichText key={index} className='insure-notice-text' nodes={html} />)
                : <Text className='insure-notice-text'>暂无内容</Text>}
            </ScrollView>
            <Button className='insure-notice-button' onClick={() => setActiveNotice(null)}>我知道了</Button>
          </View>
        </View>
      )}

      {morePlans && <View className='sheet-mask' onClick={() => setMorePlans(null)}>
        <View className='detail-sheet detail-sheet-scrollable' onClick={(event) => event.stopPropagation()}>
          <View className='sheet-header'><Text className='sheet-title'>{morePlans.name} · 更多方案</Text><View className='sheet-close' onClick={() => setMorePlans(null)}>×</View></View>
          <ScrollView className='sheet-content' scrollY>
            {morePlans.plans.slice(2).map((plan) => <Button key={plan.id} className='extra-plan-option' onClick={() => { choosePlan(morePlans, plan.id); setMorePlans(null) }}><Text>{plan.name}</Text><Text>¥{plan.premium.toFixed(2)}</Text></Button>)}
          </ScrollView>
        </View>
      </View>}

      {detail && (
        <View className='sheet-mask' onClick={() => setDetail(null)}>
          <View className='detail-sheet detail-sheet-scrollable' onClick={(event) => event.stopPropagation()}>
            <View className='sheet-header'>
              <View className='sheet-heading'>
                <Text className='sheet-title'>{detail.product.name} - {detail.plan.name}</Text>
                <Text className='sheet-subtitle'>责任保障详情</Text>
              </View>
              <View className='sheet-close' onClick={() => setDetail(null)}>×</View>
            </View>
            <ScrollView className='sheet-content' scrollY>
              <RichText className='detail-summary' nodes={hasRichTextContent(detail.plan.description) ? fitPlanDetailHtml(detail.plan.description) : '暂无方案详情'} />
            </ScrollView>
            <Button className='sheet-button' onClick={() => setDetail(null)}>我知道了</Button>
          </View>
        </View>
      )}

      {feeVisible && (
        <View className='sheet-mask' onClick={() => setFeeVisible(false)}>
          <View className='detail-sheet fee-sheet' onClick={(event) => event.stopPropagation()}>
            <View className='sheet-header'>
              <Text className='sheet-title'>缴费明细</Text>
              <View className='sheet-close' onClick={() => setFeeVisible(false)}>×</View>
            </View>
            {productConfig.products.map((product) => {
              const plan = getSelectedPlan(product, selections)
              return plan ? <View className='fee-line' key={product.id}><View><Text>{product.name}</Text><Text className='fee-line-note'>{plan.name} · 全额缴纳</Text></View><Text>¥{plan.premium.toFixed(2)}</Text></View> : null
            })}
            <View className='fee-line fee-line-total'><Text>总计</Text><Text>¥{totalPremium.toFixed(2)}</Text></View>
          </View>
        </View>
      )}

    </View>
  )
}
