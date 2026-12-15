import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { ReactNode } from 'react'

import './index.css'

const itemNumbers = ['①', '②', '③', '④', '⑤']

function NoticeSection({ number, title, children }: { number: string; title: string; children?: ReactNode }) {
  return (
    <View className='claim-notice-section'>
      <Text className='claim-notice-number'>{number}</Text>
      <View className='claim-notice-section-content'>
        <Text className='claim-notice-section-title'>{title}</Text>
        {children && <View className='claim-notice-section-body'>{children}</View>}
      </View>
    </View>
  )
}

function NoticeList({ items }: { items: string[] }) {
  return (
    <View className='claim-notice-paragraph'>
      <Text>{items.map((item, index) => `${itemNumbers[index]} ${item}`).join('　')}</Text>
    </View>
  )
}

function PhoneNumber({ number }: { number: string }) {
  const call = () => {
    void Taro.makePhoneCall({ phoneNumber: number.replace(/-/g, '') }).catch((error) => {
      if (!error?.errMsg?.includes('cancel')) {
        void Taro.showToast({ title: '暂时无法拨打，请稍后重试', icon: 'none' })
      }
    })
  }

  return <Text className='claim-notice-phone' onClick={call}>{number}</Text>
}

export default function ClaimNoticePage() {
  return (
    <View className='claim-notice-page'>
      <View className='claim-notice-hero'>
        <Text className='claim-notice-hero-title'>保险理赔须知</Text>
        <Text className='claim-notice-hero-copy'>发生事故后请按以下流程及时报案并备齐材料</Text>
      </View>

      <View className='claim-notice-card'>
        <NoticeSection number='一' title='发生事故后需第一时间拨打保险公司客服电话报案'>
          <View className='claim-notice-paragraph'>
            <Text>报案人须知道保单号和伤者信息（姓名、身份证号码、联系电话、就诊医院、事故经过）。</Text>
          </View>
          <View className='claim-notice-paragraph'>
            <Text>人保财险：<PhoneNumber number='95518' />；人保财险境内 24 小时救援电话：<PhoneNumber number='400-069-0991' /></Text>
          </View>
          <View className='claim-notice-paragraph'>
            <Text>平安财险：<PhoneNumber number='95511' />；中华联合：<PhoneNumber number='95585' />；众安财险：<PhoneNumber number='1010-9955' /></Text>
          </View>
          <View className='claim-notice-paragraph'>
            <Text>平台协赔电话：<PhoneNumber number='400-8558-087' />；人工协助电话同微信（仅限紧急情况）：<PhoneNumber number='16633300009' />。</Text>
          </View>
        </NoticeSection>
        <NoticeSection number='二' title='及时采集并保存伤者发生事故时的现场照片和视频、伤者受伤部位及全身照片。' />
        <NoticeSection number='三' title='就诊需到二级及二级以上公立医院治疗，医疗费用赔付仅限符合当地社保范围内用药。' />
        <NoticeSection number='四' title='医院需要准备的完整手续（如涉及多个医院，每个医院的手续都要求齐全）'>
          <View className='claim-notice-paragraph'><Text>如门诊治疗需要：</Text></View>
          <NoticeList items={['门诊发票原件', '诊断证明（盖诊断证明专用章）', '门诊病历', '检查报告单和影片等']} />
          <View className='claim-notice-paragraph'><Text>如住院治疗需要：</Text></View>
          <NoticeList items={['住院发票原件', '诊断证明（盖诊断证明专用章）', '住院病例', '费用清单', '医保报销分割单']} />
        </NoticeSection>
        <NoticeSection number='五' title='其他手续'>
          <NoticeList items={['伤者本人的身份证正反面', '伤者本人的银行卡和开户行信息', '旅游证明：国家旅游局旅游合同或上下游交易确认件（盖章）']} />
        </NoticeSection>
        <NoticeSection number='六' title='以上为一般案件需要的理赔手续，具体以受理案件的理赔要求为准。' />
        <NoticeSection number='七' title='注意事项'>
          <View className='claim-notice-paragraph'><Text>① 若伤者住院可选择普通病房。单人病房、豪华病房专人看护等不在赔付范围内。</Text></View>
          <View className='claim-notice-paragraph'><Text>② 医院之外购买的药品、器械、辅助用具、自费药、护工费和交通费不在理赔范围内。</Text></View>
          <View className='claim-notice-paragraph'><Text>③ 保险责任内如有救护车费用，请选择 120 或 999 急救专用车，并留存正规发票。</Text></View>
        </NoticeSection>
      </View>

      <View className='claim-notice-footer'>
        <Text>以诚为准 服务至上</Text>
        <Text>理赔有道 安心守护</Text>
      </View>
    </View>
  )
}
