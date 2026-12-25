import { Button, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useMemo, useState } from 'react'

import { useOrder } from '../../hooks/use-order'
import { amountYuan } from '../../services/order'
import { coveragePeriod, DEFAULT_COVERAGE_PERIOD, parseOrderDetail } from '../../services/order-detail'
import { orderActionBlockReason } from '../../services/order-safety'
import { getInsuranceDraft } from '../../services/order-draft'
import { calculatePremium, getSelectedPlan, InsuranceDraft, isProductConfigSnapshot } from '../../services/product'
import { buildProductUrl, decodeEntryValue } from '../../services/product-entry'

import './index.css'

function isConfirmableDraft(draft: InsuranceDraft | null | undefined, productId?: string): draft is InsuranceDraft {
  if (!productId || !draft || draft.productId !== productId || !isProductConfigSnapshot(draft.productConfig) || draft.productConfig.id !== productId) return false
  if (typeof draft.totalPremium !== 'number' || !Number.isFinite(draft.totalPremium) || draft.totalPremium < 0) return false
  if (!draft.selectedPlans || typeof draft.selectedPlans !== 'object' || Array.isArray(draft.selectedPlans) || !draft.formValues || typeof draft.formValues !== 'object' || Array.isArray(draft.formValues) || Object.values(draft.formValues).some((value) => typeof value !== 'string')) return false
  const selectedIds = Object.keys(draft.selectedPlans).filter((id) => draft.selectedPlans[id] != null)
  if (!selectedIds.length || selectedIds.some((id) => !draft.productConfig.products.some((product) => product.id === id))) return false
  try {
    const totalPremium = calculatePremium(draft.productConfig, draft.selectedPlans)
    return Number.isSafeInteger(Math.round(draft.totalPremium * 100)) && Math.round(draft.totalPremium * 100) === Math.round(totalPremium * 100)
  } catch {
    return false
  }
}

export default function OrderConfirmPage() {
  const { orderNo, productId } = useRouter().params
  return orderNo ? <ExistingOrderConfirmation /> : <DraftOrderConfirmation productId={decodeEntryValue(productId)} />
}

function ExistingOrderConfirmation() {
  const { order, loading, error, loginRequired, reload, fieldLabels, isCurrent } = useOrder({ includeFieldLabels: true })
  const [feeVisible, setFeeVisible] = useState(false)
  if (!order) return (
    <View className='confirm-empty ui-state'>
      <View className={error && !loading ? 'ui-state-mark' : 'ui-state-spinner'}>{error && !loading ? '!' : ''}</View>
      <Text className='ui-state-title'>{error && !loading ? '订单暂时无法加载' : '正在读取订单信息'}</Text>
      {error && !loading && <>
        <Text className='ui-state-copy'>{error}</Text>
        <Button className='ui-primary-button' hoverClass='ui-button-hover' onClick={loginRequired ? () => Taro.navigateTo({ url: '/pages/login/index?returnToPayment=1' }) : reload}>
          {loginRequired ? '去登录' : '重新查询'}
        </Button>
      </>}
    </View>
  )

  const { productName, plans, sections, fees } = parseOrderDetail(order, fieldLabels)
  let amount: number | undefined
  try { amount = amountYuan(order.payAmount) } catch { /* 金额缺失时允许刷新订单。 */ }
  const blockReason = orderActionBlockReason(order, 'pay') || (amount === undefined ? '应付金额暂时无法确认，请重新查询订单。' : '')
  const period = coveragePeriod(order.policyEffectiveDate, order.policyExpiryDate) || DEFAULT_COVERAGE_PERIOD
  const pay = () => {
    if (!isCurrent()) { void reload(); return }
    void Taro.navigateTo({ url: `/pages/payment/index?orderNo=${encodeURIComponent(order.orderNo)}` })
  }

  return (
    <View className='confirm-page'>
      <View className='confirm-status'><Text>{blockReason || '待支付，请确认订单内容'}</Text></View>
      <View className='confirm-card'>
        <Text className='confirm-card-title'>{productName || order.productName || order.productTitle || '保险订单'}</Text>
        <View className='summary-row'><Text>订单号</Text><Text className='summary-value' selectable>{order.orderNo}</Text></View>
        {plans.map((plan, index) => (
          <View className='plan-summary' key={index}>
            <View className='summary-row'><Text>产品名称</Text><Text>{plan.name}</Text></View>
            <View className='summary-row'><Text>承保公司</Text><Text>{plan.company}</Text></View>
            <View className='summary-row'><Text>保障计划</Text><Text>{plan.plans}</Text></View>
            <View className='summary-row'><Text>缴费方式</Text><Text>全额缴纳</Text></View>
            <View className='summary-row'><Text>保障期间</Text><Text>{plan.coverage || period}</Text></View>
          </View>
        ))}
        {plans.length === 0 && <>
          <View className='summary-row'><Text>保障期间</Text><Text>{period}</Text></View>
          <View className='summary-row'><Text>暂无保障方案信息</Text></View>
        </>}
      </View>

      {sections.map((section, index) => (
        <View className='confirm-card info-card' key={index}>
          <Text className='confirm-card-title'>{section.name}</Text>
          {section.fields.map(field => <View className='summary-row' key={field.name}><Text>{field.label}</Text><Text className='summary-value'>{field.value}</Text></View>)}
        </View>
      ))}

      <View className='confirm-action-bar'>
        <View className='confirm-total confirm-total-draft'>
          <View className='confirm-total-amount'>
            <Text className='confirm-currency'>{amount === undefined ? '' : '¥'}</Text>
            <Text className={amount !== undefined && amount.toFixed(2).length > 6 ? 'confirm-amount-long' : ''}>{amount?.toFixed(2) ?? '待确认'}</Text>
          </View>
          <Button className='confirm-detail-link' hoverClass='ui-button-hover' onClick={() => setFeeVisible(true)}>查看明细 ›</Button>
        </View>
        {blockReason
          ? <Button className='ui-secondary-button' hoverClass='ui-button-hover' onClick={reload}>重新查询</Button>
          : <Button className='pay-button pay-button-draft' onClick={pay}>立即支付</Button>}
      </View>

      {feeVisible && (
        <View className='confirm-overlay' onClick={() => setFeeVisible(false)}>
          <View className='confirm-detail-sheet' onClick={(event) => event.stopPropagation()}>
            <View className='confirm-sheet-header'><Text>缴费明细</Text><Text onClick={() => setFeeVisible(false)}>×</Text></View>
            {fees.length > 0 ? fees.map((fee, index) => (
              <View className='confirm-sheet-group' key={`${fee.groupName}-${fee.planName}-${index}`}>
                <Text className='confirm-sheet-product'>{fee.groupName} · {fee.planName}</Text>
                <View className='confirm-sheet-line'><Text>全额缴纳</Text><Text>{fee.premium === undefined ? '待确认' : `¥${fee.premium.toFixed(2)}`}</Text></View>
              </View>
            )) : (
              <View className='confirm-sheet-group'>
                <Text className='confirm-sheet-product'>订单金额</Text>
                <View className='confirm-sheet-line'><Text>全额缴纳</Text><Text>{amount === undefined ? '待确认' : `¥${amount.toFixed(2)}`}</Text></View>
              </View>
            )}
            <View className='confirm-sheet-total'><Text>总计</Text><Text>{amount === undefined ? '待确认' : `¥${amount.toFixed(2)}`}</Text></View>
          </View>
        </View>
      )}
    </View>
  )
}

function DraftOrderConfirmation({ productId }: { productId?: string }) {
  const [feeVisible, setFeeVisible] = useState(false)
  const [draft, setDraft] = useState<InsuranceDraft | null>(null)
  const [loaded, setLoaded] = useState(false)

  useDidShow(() => {
    const storedDraft = getInsuranceDraft()
    setLoaded(true)
    if (!isConfirmableDraft(storedDraft, productId)) {
      setDraft(null)
      void Taro.reLaunch({
        url: '/pages/home/index',
        success: () => { void Taro.showToast({ title: '产品信息已失效，请重新选择', icon: 'none' }) }
      })
      return
    }
    setDraft(storedDraft)
  })

  const snapshot = draft?.productConfig
  const productConfig = isConfirmableDraft(draft, productId) && isProductConfigSnapshot(snapshot) ? snapshot : null
  const selectedProducts = useMemo(() => productConfig?.products.flatMap((product) => {
    const plan = getSelectedPlan(product, draft?.selectedPlans || {})
    return plan ? [{ product, plan }] : []
  }) || [], [draft, productConfig])

  const pay = () => {
    if (draft !== getInsuranceDraft() || !isConfirmableDraft(draft, productId) || !selectedProducts.length) {
      void Taro.showToast({ title: '保障方案已失效，请重新选择', icon: 'none' })
      return
    }
    void Taro.navigateTo({ url: buildProductUrl('/pages/payment/index', draft.productId, draft.shareUser) })
  }

  if (!loaded) return <View className='confirm-empty ui-state'><View className='ui-state-spinner' /><Text className='ui-state-title'>正在读取订单信息</Text></View>

  if (!draft || !productConfig) {
    return <View className='confirm-empty ui-state'><View className='ui-state-mark'>!</View><Text className='ui-state-title'>产品信息已失效，请重新选择产品</Text><Button className='ui-primary-button' hoverClass='ui-button-hover' onClick={() => Taro.reLaunch({ url: '/pages/home/index' })}>返回首页</Button></View>
  }

  return (
    <View className='confirm-page'>
      <View className='confirm-status'><View className='status-dot' /><Text>信息已完成，请确认订单内容</Text></View>

      <View className='confirm-card'>
        <Text className='confirm-card-title'>{productConfig.title}</Text>
        {selectedProducts.map(({ product, plan }) => (
          <View className='plan-summary' key={product.id}>
            <View className='plan-summary-head'><Text>{product.name}</Text><Text className='plan-summary-price'>¥{plan.premium.toFixed(2)}</Text></View>
            <View className='summary-row'><Text>产品名称</Text><Text>{product.name}</Text></View>
            <View className='summary-row'><Text>承保公司</Text><Text>{product.company}</Text></View>
            <View className='summary-row'><Text>保障计划</Text><Text>{plan.name}</Text></View>
            <View className='summary-row'><Text>缴费方式</Text><Text>全额缴纳</Text></View>
            <View className='summary-row'><Text>保障期间</Text><Text>{coveragePeriod(product.guaranteeTimeBegin, product.guaranteeTimeEnd) || DEFAULT_COVERAGE_PERIOD}</Text></View>
          </View>
        ))}
      </View>

      {productConfig.fieldGroups.map((group) => (
        <View className='confirm-card info-card' key={group.id}>
          <Text className='confirm-card-title'>{group.name}</Text>
          {group.fields.filter((field) => draft.formValues[field.id]).map((field) => (
            <View className='summary-row' key={field.id}>
              <Text>{field.name}</Text>
              <Text className='summary-value'>{draft.formValues[field.id]}</Text>
            </View>
          ))}
        </View>
      ))}

      <View className='confirm-tip'>请确认投保人、被保险人与方案信息无误。</View>

      <View className='confirm-action-bar'>
        <View className='confirm-total confirm-total-draft'>
          <View className='confirm-total-amount'>
            <Text className='confirm-currency'>¥</Text>
            <Text className={draft.totalPremium.toFixed(2).length > 6 ? 'confirm-amount-long' : ''}>{draft.totalPremium.toFixed(2)}</Text>
          </View>
          <Button className='confirm-detail-link' hoverClass='ui-button-hover' onClick={() => setFeeVisible(true)}>查看明细 ›</Button>
        </View>
        <Button className='pay-button pay-button-draft' onClick={pay}>立即支付</Button>
      </View>

      {feeVisible && (
        <View className='confirm-overlay' onClick={() => setFeeVisible(false)}>
          <View className='confirm-detail-sheet' onClick={(event) => event.stopPropagation()}>
            <View className='confirm-sheet-header'><Text>缴费明细</Text><Text onClick={() => setFeeVisible(false)}>×</Text></View>
            {selectedProducts.map(({ product, plan }) => (
              <View className='confirm-sheet-group' key={product.id}>
                <Text className='confirm-sheet-product'>{product.name} · {plan.name}</Text>
                <View className='confirm-sheet-line'><Text>全额缴纳</Text><Text>¥{plan.premium.toFixed(2)}</Text></View>
              </View>
            ))}
            <View className='confirm-sheet-total'><Text>总计</Text><Text>¥{draft.totalPremium.toFixed(2)}</Text></View>
          </View>
        </View>
      )}
    </View>
  )
}
