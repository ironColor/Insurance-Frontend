import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { loadSourceModule } from './source-module'
import { hasRichTextContent } from '../src/services/product-normalize'
import type { ProductDocument } from '../src/services/product-types'

function introPage(agreements: ProductDocument[], documents: ProductDocument[] = [], letterContent = '') {
  const defaults = loadSourceModule<typeof import('../src/services/default-product-agreements')>('src/services/default-product-agreements.ts', {
    '../assets/agreements/user-service.html?raw': readFileSync('src/assets/agreements/user-service.html', 'utf8'),
    '../assets/agreements/privacy-policy.html?raw': readFileSync('src/assets/agreements/privacy-policy.html', 'utf8')
  })
  const slots: unknown[] = []; let cursor = 0; let mounted = false; let onShow = () => {}; const effects: (() => void)[] = []
  const calls: string[] = []
  const jsx = (type: unknown, props: Record<string, unknown>) => ({ type, props })
  const config = { id: 'P', title: '测试产品', intro: { location: '部门不作为定位', letterTitle: '测试产品', letterContent, media: { mode: 'images' }, agreements, documents } }
  const { default: Page } = loadSourceModule<{ default(): any }>('src/pages/index/index.tsx', {
    react: {
      useState(value: unknown) { const idx = cursor++; if (!(idx in slots)) slots[idx] = typeof value === 'function' ? value() : value; return [slots[idx], (next: any) => { slots[idx] = typeof next === 'function' ? next(slots[idx]) : next }] },
      useEffect(fn: () => void) { if (!mounted) effects.push(fn) }
    },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    '@tarojs/taro': { useDidShow(fn: () => void) { onShow = fn }, navigateTo: async ({ url }: { url: string }) => { calls.push(url) }, reLaunch: async ({ url }: { url: string }) => { calls.push(url) } },
    '@tarojs/components': Object.fromEntries('Button Image RichText ScrollView Swiper SwiperItem Text Video View'.split(' ').map(name => [name, name])),
    '../../hooks/use-product': { useProductConfig: () => ({ config }) },
    '../../components/current-region': 'CurrentRegion',
    '../../assets/images/navigation-home.svg': 'navigation-home.svg',
    '../../components/location-header': { getHeaderLayout: () => ({ statusBarHeight: 24, navigationHeight: 44, rightPadding: 105 }) },
    '../../services/default-product-agreements': defaults, '../../services/product': { hasRichTextContent }, '../../services/product-document': {}, '../../services/product-entry': { buildProductUrl: () => '/plan' }, './index.css': {}
  })
  const find = (name: string): any[] => {
    cursor = 0; const tree = Page(); mounted = true; effects.splice(0).forEach(effect => effect())
    function walk(node: any): any[] {
      if (Array.isArray(node)) return node.flatMap(walk)
      if (!node?.props) return []
      return [...(node.props.className?.split(' ').includes(name) ? [node.props] : []), ...walk(node.props.children)]
    }
    return walk(tree)
  }
  return { find, calls, onShow: () => onShow(), defaults: defaults.defaultProductAgreements }
}

test('产品首页顶部仅呈现已配置的介绍，空白富文本不占用卡片位置', () => {
  const withIntro = introPage([], [], '<p>产品介绍正文</p>')
  assert.doesNotMatch(JSON.stringify(withIntro.find('page-content')), /测试产品/)
  assert.equal(withIntro.find('letter-content')[0].nodes, '<p>产品介绍正文</p>')
  const withoutIntro = introPage([], [], '<p><br></p>')
  assert.equal(withoutIntro.find('letter-card').length, 0)
  assert.equal(withoutIntro.find('media-card').length, 1)
})

test('无后台协议：展示两份附件，可独立读全文，只有手动勾选可投保，返回后重置', () => {
  const page = introPage([])
  assert.deepEqual(page.find('agreement-link').map(p => p.children[1]), ['用户服务协议', '隐私协议'])
  for (const [i, agreement] of page.defaults.entries()) {
    page.find('agreement-link')[i].onClick()
    assert.equal(page.find('agreement-modal-title')[0].children, agreement.title)
    assert.equal(page.find('agreement-modal-text')[0].nodes, agreement.content[0])
    page.find('agreement-modal-button')[0].onClick()
    const start = page.find('start-button')[0]; assert.equal(start.disabled, true); start.onClick()
    assert.deepEqual(page.calls, [])
  }
  page.find('agreement-checkbox')[0].onClick(); assert.equal(page.find('start-button')[0].disabled, false)
  page.find('start-button')[0].onClick(); assert.deepEqual(page.calls, ['/plan'])
  page.onShow(); assert.equal(page.find('start-button')[0].disabled, true)
})

test('有后台产品资料和协议时，介绍页只展示配置的协议，取消勾选后禁用投保', () => {
  const page = introPage(
    [{ id: 'custom', title: '产品专属协议', contentType: 'text', content: ['<p>专属条款测试</p>'] }],
    [{ id: 'material', title: '特别约定', contentType: 'text', content: ['<p>产品资料测试</p>'] }]
  )
  assert.equal(page.find('product-documents').length, 0)
  assert.deepEqual(page.find('agreement-link').map(p => p.children[1]), ['产品专属协议'])
  page.find('agreement-link')[0].onClick(); assert.equal(page.find('agreement-modal-text')[0].nodes, '<p>专属条款测试</p>')
  page.find('agreement-modal-close')[0].onClick(); assert.equal(page.find('start-button')[0].disabled, true)
  page.find('agreement-checkbox')[0].onClick(); page.find('agreement-checkbox')[0].onClick()
  assert.equal(page.find('start-button')[0].disabled, true)
})

const locateWith = (platform: Record<string, unknown>) =>
  loadSourceModule<typeof import('../src/services/current-region')>('src/services/current-region.ts', { '@tarojs/taro': platform }).getCurrentRegion

test('定位：仅把授权的模糊坐标交给地址解析，只返回省市区，直辖市不重复', async () => {
  const getCurrentRegion = locateWith({
    getFuzzyLocation: async ({ type }: { type: string }) => { assert.equal(type, 'gcj02'); return { latitude: 40, longitude: 116 } },
    request: async (options: { url: string; data: { key: string; location: string; get_poi: number }; header?: unknown }) => {
      assert.equal(options.url, 'https://apis.map.qq.com/ws/geocoder/v1/')
      assert.deepEqual({ ...options.data }, { key: 'mock-key', location: '40,116', get_poi: 0 })
      assert.equal(options.header, undefined)
      return { statusCode: 200, data: { status: 0, result: { address_component: { province: '北京市', city: '北京市', district: '海淀区', street: '不应展示' } } } }
    }
  })
  assert.equal(await getCurrentRegion('mock-key', () => true), '北京市海淀区')
})

test('定位：未配置不弹授权；拒绝、卸载或坐标无效不外发，解析失败返回未定位', async () => {
  const active = () => true
  let asked = 0; let sent = 0
  const fuzzy = async () => { asked++; return { latitude: 40, longitude: 116 } }
  const request = async () => { sent++; return { statusCode: 200, data: { status: 110 } } }
  assert.equal(await locateWith({ getFuzzyLocation: fuzzy, request })('', active), null)
  assert.equal(asked, 0)
  assert.equal(await locateWith({ request })('mock-key', active), null)
  assert.equal(await locateWith({ getFuzzyLocation: async () => { throw Error('未授权') }, request })('mock-key', active), null)
  assert.equal(await locateWith({ getFuzzyLocation: async () => ({ latitude: NaN, longitude: 116 }), request })('mock-key', active), null)
  let mounted = true
  assert.equal(await locateWith({ getFuzzyLocation: async () => { mounted = false; return fuzzy() }, request })('mock-key', () => mounted), null)
  assert.equal(sent, 0)
  assert.equal(await locateWith({ getFuzzyLocation: fuzzy, request })('mock-key', active), null)
  assert.equal(sent, 1)
})
