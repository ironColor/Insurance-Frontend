import { Text, View } from '@tarojs/components'

import './index.css'

const questions = [
  {
    question: '怎么给孩子投保学平险？',
    answer: ['如您需购买保险产品，请扫描宣传单二维码，根据菜单指引进行投保。']
  },
  {
    question: '付款后怎么查询订单/查询不到怎么办？',
    answer: ['请您使用「正方形」小程序，在首页「订单/保单」入口进行查询。']
  },
  {
    question: '信息填错了怎么办？',
    answer: [
      '未支付时，可直接扫描宣传单二维码重新投保。',
      '已支付时，请在首页「订单/保单」进入订单列表，找到对应订单办理退款后，再重新投保。'
    ]
  },
  {
    question: '购买了学平险和监责险，出险后应该选择哪个保单申请理赔？',
    answer: ['若您出险的事故当事人仅包含学生本人，可以选择学平险保单理赔。若学生造成了其他第三者的人身伤害或财产损失，可以选择监护人责任险保单理赔。']
  },
  {
    question: '怎么查询保单？',
    answer: ['投保成功后，向您投保时预留的手机号发送短信通知。']
  }
]

export default function FaqPage() {
  return (
    <View className='faq-page'>
      <View className='faq-header'>
        <Text className='faq-title'>常见问题</Text>
        <Text className='faq-subtitle'>查看投保、订单查询和理赔相关解答。</Text>
      </View>

      <View className='faq-list'>
        {questions.map(({ question, answer }) => (
          <View className='faq-card' key={question}>
            <Text className='faq-mark'>问</Text>
            <View className='faq-content'>
              <Text className='faq-question'>{question}</Text>
              {answer.map((paragraph) => (
                <Text className='faq-answer' key={paragraph}>{paragraph}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}
