import Taro from '@tarojs/taro'

export type AgreementPdfType = 'user-service' | 'privacy'

/** 打开随包协议 PDF，由独立分包写入本地文件后交给微信原生文档查看器。 */
export function openAgreementPdf(type: AgreementPdfType): void {
  void Taro.navigateTo({ url: `/pages/agreements/index?type=${type}` })
}
