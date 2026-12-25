export default defineAppConfig({
  ...(process.env.TARO_APP_TENCENT_MAP_KEY?.trim() ? {
    requiredPrivateInfos: ['getFuzzyLocation'],
    permission: { 'scope.userFuzzyLocation': { desc: '用于在首页显示您所在的服务地区' } }
  } : {}),
  pages: [
    'pages/home/index',
    'pages/login/index',
    'pages/mine/index',
    'pages/claim-notice/index',
    'pages/faq/index',
    'pages/contacts/index',
    'pages/profile/index',
    'pages/avatar/index',
    'pages/index/index',
    'pages/product-document/index',
    'pages/insure/index',
    'pages/order-confirm/index',
    'pages/payment/index',
    'pages/pay-result/index',
    'pages/orders/index',
    'pages/order-detail/index',
    'pages/refund-apply/index',
    'pages/refund-status/index',
    'pages/qr-expired/index'
  ],
  subPackages: [
    { root: 'pages/plan', pages: ['index'] },
    { root: 'pages/agreements', pages: ['index'] },
    { root: 'pages/about', pages: ['index'] }
  ],
  lazyCodeLoading: 'requiredComponents',
  networkTimeout: {
    request: 60000,
    uploadFile: 60000,
    downloadFile: 60000,
    connectSocket: 60000
  },
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#ffffff',
    navigationBarTitleText: '保险服务',
    navigationBarTextStyle: 'black'
  }
})
