import { ApiError, apiRequest } from './api'
import { ProductUnavailableError, normalizeProductBase, normalizeProductConfig, normalizeProductId, normalizeProductScene } from './product-normalize'
import type { ProductConfig } from './product-types'

export type * from './product-types'
export { hasRichTextContent, insuredFieldType, insuredFieldValue, insuredFieldError, calculatePremium, createDefaultSelections, getSelectedPlan, isProductConfigSnapshot, ProductUnavailableError } from './product-normalize'

export const INSURANCE_DRAFT_KEY = 'insurance-order-draft'
export const INSURANCE_ORDERS_KEY = 'insurance-orders'

export type ProductConfigPage = 'intro' | 'plan' | 'insure'

async function fetchProductBase(path: string, id: string) {
  try {
    return normalizeProductBase(await apiRequest<unknown>(`${path}/base`, 'GET'), id)
  } catch (error) {
    if (error instanceof ApiError && (error.code === 404 || error.statusCode === 404)) throw new ProductUnavailableError()
    throw error
  }
}

async function fetchProductDocuments(path: string, classify: '1' | '2' | '3') {
  const endpoint = classify === '1' ? 'forceDoc' : 'doc'
  const rows = await apiRequest<unknown>(`${path}/${endpoint}`, 'GET', { classify })
  if (!Array.isArray(rows) || rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row)
    || (row.classify != null && String(row.classify) !== classify))) {
    throw new Error('产品文件配置格式异常，请稍后重试')
  }
  return rows.map((row) => ({ ...row, classify }))
}

export function fetchProductBlocks(productId: string): Promise<unknown> {
  const id = normalizeProductId(productId)
  return apiRequest<unknown>(`/product/${encodeURIComponent(id)}/block`, 'GET')
}

export async function fetchProductConfig(productId: string, page: ProductConfigPage): Promise<ProductConfig> {
  const id = normalizeProductId(productId)
  const path = `/product/${encodeURIComponent(id)}`
  const base = await fetchProductBase(path, id)
  const [planGroupList, agreements, servicePhoneList, media, productDocuments, forceDocList, blockConfigList] = await Promise.all([
    apiRequest<unknown>(`${path}/plan`, 'GET'),
    fetchProductDocuments(path, '2'),
    page !== 'insure' ? apiRequest<unknown>(`${path}/phone`, 'GET') : undefined,
    page === 'intro' ? apiRequest<unknown>(`${path}/media`, 'GET') : undefined,
    page === 'plan' ? fetchProductDocuments(path, '3') : [],
    page === 'insure' ? fetchProductDocuments(path, '1') : undefined,
    page === 'insure' ? fetchProductBlocks(id) : undefined
  ])
  return normalizeProductConfig({
    ...base, planGroupList, servicePhoneList, media, forceDocList, blockConfigList, docList: [...agreements, ...productDocuments]
  })
}

export async function decodeProductScene(scene: string): Promise<{ productId: string; shareUser?: string }> {
  if (!scene.trim()) throw new Error('产品码参数缺失，请重新扫码')
  try {
    const response = await apiRequest<unknown>(`/product/decodeScene/${encodeURIComponent(scene)}`, 'GET')
    return normalizeProductScene(response)
  } catch (error) {
    if (error instanceof ApiError && (error.code === 404 || error.statusCode === 404)) throw new ProductUnavailableError('该产品码已失效，请联系分享人重新获取')
    throw error
  }
}
