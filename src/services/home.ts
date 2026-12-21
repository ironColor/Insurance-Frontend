import { apiRequest } from './api'

export type HomeBanner = {
  bannerId?: number | string
  bannerUrl?: string
  linkUrl?: string
  productId?: number | string
  productName?: string
  sort?: number
  status?: string
}

export type InsuranceCompany = {
  insCompanyId?: number | string
  companyName?: string
  companyNickName?: string
  companyEngName?: string
  logoUrl?: string
  linkUrl?: string | null
  sort?: number
  status?: string
}

export type HomeProduct = {
  productId: string
  productName: string
  productTitle: string
  logoUrl: string
}

/** 首页两个入口均使用接口的 int64 主键；不要把字符串长 ID 转为 Number。 */
export function homeProductId(value: unknown): string | undefined {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0 ? String(value) : undefined
  if (typeof value !== 'string') return undefined
  const id = value.trim()
  return /^[1-9]\d*$/.test(id) ? id : undefined
}

const HOME_PRODUCT_PAGE_SIZE = 10
const HOME_PRODUCT_IDS = [
  '2134851334824087553', // 学平险（幼儿）平安保险02
  '2134834800741249025' // 学平险（幼儿）平安保险
]

export async function fetchHomeProducts(): Promise<HomeProduct[]> {
  const products = new Map<string, HomeProduct>()
  for (let pageNum = 1; products.size < HOME_PRODUCT_IDS.length; pageNum++) {
    const page = await apiRequest<{ rows?: unknown; total?: number | string }>('/home/productList', 'GET', {
      pageNum, pageSize: HOME_PRODUCT_PAGE_SIZE, status: '0'
    }, 'raw')
    const total = typeof page?.total === 'string' && /^\d+$/.test(page.total) ? Number(page.total) : page?.total
    if (!Array.isArray(page?.rows) || typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) {
      throw new Error('产品列表返回格式异常，请重试')
    }

    for (const item of page.rows) {
      if (!item || String(item.status) === '1') continue
      const productId = homeProductId(item.productId)
      if (!productId || !HOME_PRODUCT_IDS.includes(productId)) continue
      products.set(productId, {
        productId,
        productName: typeof item.productName === 'string' ? item.productName.trim() : '',
        productTitle: typeof item.productTitle === 'string' ? item.productTitle.trim() : '',
        logoUrl: typeof item.logoUrl === 'string' ? resolveMediaUrl(item.logoUrl.trim()) : ''
      })
    }
    if (page.rows.length === 0 || pageNum * HOME_PRODUCT_PAGE_SIZE >= total) break
  }
  return HOME_PRODUCT_IDS.flatMap(id => {
    const product = products.get(id)
    return product ? [product] : []
  })
}

export function resolveMediaUrl(url?: string): string {
  const value = url?.trim()
  if (!value) return ''
  // 这两个自有资源域名已验证支持 HTTPS；兼容后台保存的旧 HTTP 地址。
  // 不替换未知站点的协议，避免破坏第三方链接或签名查询参数。
  if (/^http:\/\/(?:www\.zfxbaoxian\.com|isms-cloud\.oss-cn-beijing\.aliyuncs\.com)(?=[/?#]|$)/i.test(value)) {
    return value.replace(/^http:/i, 'https:')
  }
  if (/^https?:\/\//i.test(value)) return value
  if (value.startsWith('//')) return `https:${value}`
  return `https://www.zfxbaoxian.com/${value.replace(/^\/+/, '')}`
}

export async function fetchHomeData(): Promise<{ banners: HomeBanner[]; companies: InsuranceCompany[] }> {
  const [banners, companies] = await Promise.all([
    apiRequest<HomeBanner[]>('/home/bannerList', 'GET'),
    apiRequest<InsuranceCompany[]>('/home/companyList', 'GET')
  ])
  return {
    banners: (banners || []).filter((item) => item.status !== '1').sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0)),
    companies: (companies || []).filter((item) => item.status !== '1').sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
  }
}
