import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import Taro from '@tarojs/taro'
import * as home from '../src/services/home'
import * as product from '../src/services/product'
import * as productDocument from '../src/services/product-document'
import * as entry from '../src/services/product-entry'
import * as session from '../src/services/session'
import { loadSourceModule } from './source-module'

const bannerId = '9223372036854775806'
const bannerLink = 'https://example.com/campaign?region=a%26b#details'
const firstListId = '9007199254740993'
const listId = '9007199254740995'
const base = 'https://www.zfxbaoxian.com/prod-api/wxmini'
type Request = { url: string; method: string; data?: { pageNum?: number }; header: Record<string, string> }
const ok = (value: unknown) => ({ statusCode: 200, data: JSON.stringify(value) })
const navigations: string[] = []
const notices: string[] = []
const settle = () => new Promise(resolve => setImmediate(resolve))
beforeEach(() => {
  const storage = new Map()
  navigations.length = notices.length = 0
  Object.assign(Taro, {
    getStorageSync: (key: string) => storage.get(key), setStorageSync: (key: string, value: unknown) => storage.set(key, value), removeStorageSync: (key: string) => storage.delete(key),
    navigateTo: async ({ url }: { url: string }) => { navigations.push(url) },
    showToast: async ({ title }: { title: string }) => { notices.push(title) }
  })
  session.saveAuthSession({ token: 'local-test', headerName: 'Wx-Authorization' })
})

test('热门产品仅请求第一页，按接口顺序保留前两条及其长 ID', async () => {
  let requests = 0
  Object.assign(Taro, { request: async (req: Request) => {
    requests++
    assert.equal(req.url, `${base}/home/productList`)
    assert.equal(req.method, 'GET')
    assert.deepEqual(req.data, { pageNum: 1, pageSize: 2, status: '0' })
    assert.equal(req.header['Wx-Authorization'], 'Bearer local-test')
    return { statusCode: 200, data: `{"code":200,"total":13,"rows":[
      {"productId":${firstListId},"productName":"最新产品"},
      {"productId":${listId},"productName":"示例产品","logoUrl":"/test.jpg"},
      {"productId":${bannerId},"productName":"较早产品"}
    ]}` }
  } })
  assert.deepEqual(await home.fetchHomeProducts(), [
    { productId: firstListId, productName: '最新产品', productTitle: '', logoUrl: '' },
    { productId: listId, productName: '示例产品', productTitle: '', logoUrl: 'https://www.zfxbaoxian.com/test.jpg' }
  ])
  assert.equal(requests, 1)
  Object.assign(Taro, { request: async () => ok({ code: 200, data: [] }) })
  await assert.rejects(home.fetchHomeProducts(), /格式异常/)
  Object.assign(Taro, { request: async () => ok({ code: 200, rows: [{ productId: firstListId, status: '1' }, {}] }) })
  assert.deepEqual(await home.fetchHomeProducts(), [])
  Object.assign(Taro, { request: async () => ok({ code: 200, total: 0, rows: [] }) })
  assert.deepEqual(await home.fetchHomeProducts(), [])
})

// Exercise the actual home tap handlers and destination hook with simulated platform requests.
function hooks() {
  const slots: any[] = []; let cursor = 0; let mounted = false; let effects: (() => void)[] = []
  const react = {
    useState(initial: unknown) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], (next: any) => { slots[i] = typeof next === 'function' ? next(slots[i]) : next }] },
    useRef(initial: unknown) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i] },
    useEffect(fn: () => void) { if (!mounted) effects.push(fn) }
  }
  return { react, render<T>(fn: () => T): T { cursor = 0; effects = []; const result = fn(); mounted = true; effects.forEach(effect => effect()); return result } }
}
type Element = { type: string; props: { children?: unknown; className?: string; onClick?: () => void; src?: string; onError?: () => void } }
const jsx = (type: string, props: Element['props']): Element => ({ type, props })
function findAll(node: unknown, className: string): Element[] {
  if (Array.isArray(node)) return node.flatMap(child => findAll(child, className))
  if (!node || typeof node !== 'object' || !('props' in node)) return []
  const element = node as Element
  return [...(element.props.className === className ? [element] : []), ...findAll(element.props.children, className)]
}
function homePage() {
  const h = hooks()
  const page = loadSourceModule<{ default(): Element }>('src/pages/home/index.tsx', {
    react: h.react, 'react/jsx-runtime': { jsx, jsxs: jsx }, '@tarojs/taro': Taro,
    '@tarojs/components': { Button: 'Button', Image: 'Image', ScrollView: 'ScrollView', Swiper: 'Swiper', SwiperItem: 'SwiperItem', Text: 'Text', View: 'View' },
    '../../components/bottom-navigation': 'BottomNavigation', '../../components/location-header': 'LocationHeader', '../../components/service-shortcuts': 'ServiceShortcuts',
    '../../components/rich-text': 'RichText', '../../assets/images/home-insurance-banner.jpg': 'fallback.jpg',
    '../../services/home': home, '../../services/session': session, '../../services/product-entry': entry, './index.css': {}
  })
  return () => h.render(page.default)
}
function webPage(params: Record<string, string>) {
  const h = hooks()
  const { default: page } = loadSourceModule<{ default(): Element }>('src/pages/product-document/index.tsx', {
    react: h.react, 'react/jsx-runtime': { jsx, jsxs: jsx },
    '@tarojs/taro': { ...Taro, useRouter: () => ({ params }), useUnload: () => {}, setNavigationBarTitle: async () => {} },
    '@tarojs/components': { Button: 'Button', Text: 'Text', View: 'View', WebView: 'WebView' },
    '../../services/product-document': productDocument, './index.css': {}
  })
  return () => h.render(page)
}
function homepageResponse(req: Request) {
  if (req.url === `${base}/home/bannerList`) return { statusCode: 200, data: `{"code":200,"data":[
    {"bannerId":1,"productId":${bannerId},"linkUrl":"https://example.com/"},
    {"bannerId":2,"productId":456},
    {"bannerId":3,"productId":null,"linkUrl":" ${bannerLink} "},
    {"bannerId":4}
  ]}` }
  if (req.url === `${base}/home/companyList`) return ok({ code: 200, data: [] })
  throw Error('意外的测试请求: ' + req.url)
}
test('热门产品卡片打开对应介绍页，横幅仍按关联产品或网页跳转', async () => {
  let detailReads = 0
  Object.assign(Taro, { request: async (req: Request) => {
    if (req.url === `${base}/home/productList`) return ok({ code: 200, rows: [{ productId: listId, productName: '列表专属产品' }], total: 1 })
    if (req.url === `${base}/product/${listId}/base`) {
      detailReads++
      return ok({ code: 200, data: { productId: listId, productName: '列表专属产品', status: '0' } })
    }
    if (req.url === `${base}/product/${listId}/plan`) return ok({ code: 200, data: [{ groupId: '1', planList: [{ planId: '2', price: 10 }] }] })
    if (['doc', 'phone', 'media'].some(endpoint => req.url === `${base}/product/${listId}/${endpoint}`)) return ok({ code: 200, data: [] })
    return homepageResponse(req)
  } })
  const render = homePage(); render(); await settle(); const tree = render()
  const cards = findAll(tree, 'product-card'); assert.equal(cards.length, 1)
  cards[0].props.onClick!()
  const banners = findAll(tree, 'hero-banner-image')
  assert.equal(banners.length, 4)
  for (const banner of banners) banner.props.onClick!()
  assert.deepEqual(navigations, [
    `/pages/index/index?productId=${listId}`,
    `/pages/index/index?productId=${bannerId}`,
    '/pages/index/index?productId=456',
    `/pages/product-document/index?source=banner&url=${encodeURIComponent(bannerLink)}&title=${encodeURIComponent('网页')}`
  ])
  assert.deepEqual(notices, ['该产品暂不可用，请选择其他产品'])
  const webTarget = new URL(navigations[3], 'https://local.invalid')
  const webView = webPage(Object.fromEntries(webTarget.searchParams))()
  assert.equal(webView.type, 'WebView')
  assert.equal(webView.props.src, bannerLink)
  const target = new URL(navigations[0], 'https://local.invalid')
  const h = hooks()
  const { useProductConfig } = loadSourceModule<typeof import('../src/hooks/use-product')>('src/hooks/use-product.ts', {
    react: h.react, '@tarojs/taro': { ...Taro, useRouter: () => ({ path: target.pathname, params: Object.fromEntries(target.searchParams) }) },
    '../services/product': product, '../services/product-entry': entry, '../services/session': session
  })
  const renderIntro = () => h.render(() => useProductConfig('intro'))
  renderIntro(); await settle()
  assert.equal(renderIntro().config?.title, '列表专属产品'); assert.equal(detailReads, 1)
})
test('热门产品加载失败时横幅可点击，重试后两张产品卡片均可跳转', async () => {
  const pages: number[] = []
  Object.assign(Taro, { request: async (req: Request) => {
    if (req.url !== `${base}/home/productList`) return homepageResponse(req)
    pages.push(req.data!.pageNum!)
    if (pages.length === 1) return ok({ code: 500, msg: '测试服务繁忙' })
    const rows = [{ productId: firstListId }, { productId: listId }]
    return ok({ code: 200, rows, total: 12 })
  } })
  const render = homePage(); render(); await settle(); let tree = render()
  assert.equal(findAll(tree, 'product-card').length, 0)
  findAll(tree, 'hero-banner-image')[0].props.onClick!(); assert.deepEqual(navigations, [`/pages/index/index?productId=${bannerId}`])
  findAll(tree, 'home-retry')[0].props.onClick!(); await settle(); tree = render()
  assert.deepEqual(pages, [1, 1]); const cards = findAll(tree, 'product-card'); assert.equal(cards.length, 2)
  cards.forEach(card => card.props.onClick!())
  assert.deepEqual(navigations.slice(1), [`/pages/index/index?productId=${firstListId}`, `/pages/index/index?productId=${listId}`])
})

test('合作公司卡片打开后台配置的网页，空地址不跳转，加载失败时可复制原链接', async () => {
  const companyUrl = 'https://example.com/%E4%B8%AD?ref=a%26b&campaign=home#coverage'
  const companyName = '示例保险'
  const copied: string[] = []
  Object.assign(Taro, {
    request: async (req: Request) => {
      if (req.url === `${base}/home/companyList`) return ok({ code: 200, data: [
        { insCompanyId: 1, companyName, linkUrl: ` ${companyUrl} ` },
        { insCompanyId: 2, linkUrl: null },
        { insCompanyId: 3, linkUrl: '   ' }
      ] })
      if (req.url === `${base}/home/productList`) return ok({ code: 200, rows: [], total: 0 })
      return homepageResponse(req)
    },
    setClipboardData: async ({ data }: { data: string }) => { copied.push(data) }
  })
  const render = homePage()
  render()
  await settle()
  const cards = findAll(render(), 'partner-item')
  assert.equal(cards.length, 3)
  assert.equal(cards[1].props.onClick, undefined)
  assert.equal(cards[2].props.onClick, undefined)
  cards[0].props.onClick!()

  const query = `source=company&url=${encodeURIComponent(companyUrl)}&title=${encodeURIComponent(companyName)}`
  assert.deepEqual(navigations, [`/pages/product-document/index?${query}`])
  const renderWebPage = webPage({ source: 'company', url: encodeURIComponent(companyUrl), title: encodeURIComponent(companyName) })
  const webView = renderWebPage()
  assert.equal(webView.type, 'WebView')
  assert.equal(webView.props.src, companyUrl)
  webView.props.onError!()
  const fallback = renderWebPage()
  findAll(fallback, 'ui-secondary-button')[0].props.onClick!()
  await settle()
  assert.deepEqual(copied, [companyUrl])
  findAll(fallback, 'ui-primary-button')[0].props.onClick!()
  assert.equal(renderWebPage().props.src, companyUrl)
})


test('历史 OSS HTTP 图片改用 HTTPS，保留路径、签名和已有 HTTPS 地址', () => {
  const path = '/2026/12/07/banner.png?Expires=123&Signature=a%2Bb%2Fc%3D'
  const host = 'isms-cloud.oss-cn-beijing.aliyuncs.com'
  assert.equal(home.resolveMediaUrl(`http://${host}${path}`), `https://${host}${path}`)
  assert.equal(home.resolveMediaUrl(`  http://${host}/logo.png  `), `https://${host}/logo.png`)
  assert.equal(home.resolveMediaUrl(`https://${host}${path}`), `https://${host}${path}`)
  assert.equal(home.resolveMediaUrl('http://www.zfxbaoxian.com/logo.png'), 'https://www.zfxbaoxian.com/logo.png')
  assert.equal(home.resolveMediaUrl('//cdn.example.com/logo.png'), 'https://cdn.example.com/logo.png')
  assert.equal(home.resolveMediaUrl(' /images/logo.png '), 'https://www.zfxbaoxian.com/images/logo.png')
  assert.equal(home.resolveMediaUrl(undefined), '')
  assert.equal(home.resolveMediaUrl('  '), '')
  assert.equal(home.resolveMediaUrl('http://external.example.com/logo.png'), 'http://external.example.com/logo.png')
  assert.equal(home.resolveMediaUrl(`http://${host}.example.com/logo.png`), `http://${host}.example.com/logo.png`)
})
