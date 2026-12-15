/**
 * 历史/足迹接口（三期批次 A：真实接口切换点）。
 *
 * ⚠️ 后端暂无历史域接口（d1d8dd7 源码确认：无 history/footprint 相关端点）——
 * 当前实现委托本地 store（Pinia + localStorage，按 userId 隔离，版本化上限）。
 *
 * TODO（已登记 docs/后端遗留待办清单.md）：
 * 后端补充历史域后，仅需替换本文件实现为真实请求（页面层无感知）：
 *   GET  /users/me/history?type=shop|product|search|order   → 对应类型条目
 *   DELETE /users/me/history/{type}/{key}                    → 单项删除
 *   DELETE /users/me/history                                 → 清空全部
 */
import { useHistoryStore } from '@/store/history'
import type {
  OrderedProductEntry,
  ProductVisitEntry,
  SearchHistoryEntry,
  ShopVisitEntry,
} from '@/types/history'

/** GET 店铺足迹（本地实现：读 store；后端就绪后改真实请求） */
export async function getShopHistory(): Promise<ShopVisitEntry[]> {
  const store = useHistoryStore()
  return [...store.shops]
}

/** GET 商品足迹 */
export async function getProductHistory(): Promise<ProductVisitEntry[]> {
  const store = useHistoryStore()
  return [...store.products]
}

/** GET 搜索词记录 */
export async function getSearchHistory(): Promise<SearchHistoryEntry[]> {
  const store = useHistoryStore()
  return [...store.searches]
}

/** GET 下单商品记录 */
export async function getOrderedProductHistory(): Promise<OrderedProductEntry[]> {
  const store = useHistoryStore()
  return [...store.orderedProducts]
}
