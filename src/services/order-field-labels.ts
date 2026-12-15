import type { ServerOrder } from './order'
import { orderFieldLabels, parseOrderDetail, type OrderFieldLabel } from './order-detail'
import { fetchProductBlocks } from './product'

/** 历史字段标签缺失时，只补充当前产品的字段中文名称，不读取默认值或覆盖订单快照。 */
export async function fetchOrderFieldLabels(order: ServerOrder): Promise<OrderFieldLabel[]> {
  if (!parseOrderDetail(order).hasMissingLabels || order.productId == null) return []
  const productId = String(order.productId).trim()
  if (!productId || (typeof order.productId === 'number' && !Number.isSafeInteger(order.productId))) return []
  const blocks = await fetchProductBlocks(productId)
  if (!Array.isArray(blocks) || blocks.some((block) => block?.productId != null && String(block.productId) !== productId)) return []
  return orderFieldLabels(blocks)
}
