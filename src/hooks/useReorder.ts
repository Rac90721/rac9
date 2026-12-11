import { ref } from 'vue'
import { showToast } from 'vant'
import { getOrderDetail } from '@/api/order'
import { useCartStore, type CartLine } from '@/store/cart'

/**
 * 「再来一单」：后端无此接口，前端用订单详情成交快照回填本地购物车。
 * - 成交价可能已变：回填后跳档口页确认，重新走报价以最新价成交；
 * - 详情 items 无 productId/sellable：productId 缺省、sellable 保守置 99，
 *   真实库存校验由报价/建单接口兜底。
 */
export function useReorder() {
  const cart = useCartStore()
  const reordering = ref(false)

  async function reorder(orderId: number): Promise<boolean> {
    if (reordering.value) return false
    reordering.value = true
    try {
      const detail = await getOrderDetail(orderId, { silent: true })
      const lines: CartLine[] = detail.items.map((item) => ({
        shopId: detail.order.shopId,
        skuId: item.skuId,
        skuName: item.skuName,
        productName: item.skuName,
        priceCents: item.unitPriceCents,
        qty: item.qty,
        sellable: 99,
      }))
      cart.replaceWith(lines)
      showToast('已加入购物车，价格可能有变动，请确认')
      return true
    } catch {
      return false
    } finally {
      reordering.value = false
    }
  }

  return { reordering, reorder }
}
