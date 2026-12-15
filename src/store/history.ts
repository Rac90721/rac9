import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useUserStore } from '@/store/user'
import { capList, upsertEntry, type UpsertableEntry } from '@/utils/history'
import {
  HISTORY_CAP,
  type HistoryEntryType,
  type HistoryState,
  type OrderedProductEntry,
  type ProductVisitEntry,
  type SearchHistoryEntry,
  type ShopVisitEntry,
} from '@/types/history'

const KEY_PREFIX = 'campus_delivery_history'

export function historyKeyOf(userId: number): string {
  return `${KEY_PREFIX}_${userId}`
}

const EMPTY_STATE: HistoryState = {
  version: 1,
  shops: [],
  products: [],
  searches: [],
  orderedProducts: [],
}

function readState(key: string): HistoryState {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return structuredClone(EMPTY_STATE)
    const parsed = JSON.parse(raw) as Partial<HistoryState>
    if (parsed.version !== 1) return structuredClone(EMPTY_STATE)
    return {
      version: 1,
      shops: Array.isArray(parsed.shops) ? parsed.shops : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
      searches: Array.isArray(parsed.searches) ? parsed.searches : [],
      orderedProducts: Array.isArray(parsed.orderedProducts) ? parsed.orderedProducts : [],
    }
  } catch {
    return structuredClone(EMPTY_STATE)
  }
}

/**
 * 历史记录 store（三期批次 A：我的足迹 + 统一历史管理）。
 * - 四类记录按 userId 隔离持久化（退出登录保留、切换账号自动重载）；
 * - 短时去重（30s 窗口只刷时间）+ 分类上限截断；
 * - revision 计数器：清空/删除后自增，供「猜你喜欢」等消费方感知重算。
 */
export const useHistoryStore = defineStore('history', () => {
  const userStore = useUserStore()

  const shops = ref<ShopVisitEntry[]>([])
  const products = ref<ProductVisitEntry[]>([])
  const searches = ref<SearchHistoryEntry[]>([])
  const orderedProducts = ref<OrderedProductEntry[]>([])
  /** 数据修订号（清空/单项删除自增；批次 B 推荐引擎据此重算） */
  const revision = ref(0)
  let currentKey: string | null = null

  function persist(): void {
    if (currentKey === null) return
    const state: HistoryState = {
      version: 1,
      shops: shops.value,
      products: products.value,
      searches: searches.value,
      orderedProducts: orderedProducts.value,
    }
    localStorage.setItem(currentKey, JSON.stringify(state))
  }

  function loadFor(userId: number): void {
    currentKey = historyKeyOf(userId)
    const state = readState(currentKey)
    shops.value = state.shops
    products.value = state.products
    searches.value = state.searches
    orderedProducts.value = state.orderedProducts
  }

  /** 按当前登录用户装载；未登录时不记录（仅保留内存空态） */
  watch(
    () => userStore.userInfo?.userId ?? null,
    (userId) => {
      if (userId !== null) loadFor(userId)
      else {
        currentKey = null
        shops.value = []
        products.value = []
        searches.value = []
        orderedProducts.value = []
      }
    },
    { immediate: true },
  )

  // ---------- 记录（自动埋点入口，全部防抖去重 + 截断） ----------

  function recordShop(
    entry: Omit<ShopVisitEntry, 'lastVisitAt' | 'visitCount'>,
    tagText?: string | null,
  ): void {
    if (currentKey === null) return
    const item: ShopVisitEntry = {
      ...entry,
      category: entry.category ?? null,
      tagText: tagText ?? null,
      lastVisitAt: new Date().toISOString(),
      visitCount: 1,
    }
    shops.value = capList(upsertEntry(shops.value, item, (e) => e.shopId, Date.now()), HISTORY_CAP.shop)
    persist()
  }

  function recordProduct(entry: Omit<ProductVisitEntry, 'lastVisitAt' | 'visitCount'>): void {
    if (currentKey === null) return
    const item: ProductVisitEntry = { ...entry, lastVisitAt: new Date().toISOString(), visitCount: 1 }
    products.value = capList(
      upsertEntry(products.value, item, (e) => e.skuId, Date.now()),
      HISTORY_CAP.product,
    )
    persist()
  }

  function recordSearch(word: string): void {
    if (currentKey === null) return
    const trimmed = word.trim()
    if (!trimmed) return
    const item: SearchHistoryEntry = { word: trimmed, lastAt: new Date().toISOString(), count: 1 }
    searches.value = capList(
      upsertEntry(searches.value, item, (e) => e.word, Date.now()),
      HISTORY_CAP.search,
    )
    persist()
  }

  function recordOrder(
    orderId: number,
    lines: Array<{
      skuId: number
      skuName: string
      priceCents: number
      qty: number
      shopId: number
      shopName: string
      imageUrl?: string | null
    }>,
  ): void {
    if (currentKey === null) return
    const nowIso = new Date().toISOString()
    const entries = lines.map((line) => ({
      orderId,
      skuId: line.skuId,
      name: line.skuName,
      imageUrl: line.imageUrl ?? null,
      priceCents: line.priceCents,
      shopId: line.shopId,
      shopName: line.shopName,
      qty: line.qty,
      orderedAt: nowIso,
      lastAt: nowIso, // 复用 upsert 的窗口去重语义
      count: 1,
    })) as Array<OrderedProductEntry & UpsertableEntry>
    let next = orderedProducts.value
    for (const entry of entries) {
      next = upsertEntry(next, entry, (e) => e.skuId, Date.now())
    }
    orderedProducts.value = capList(next, HISTORY_CAP.order)
    persist()
  }

  // ---------- 删除 / 清空 ----------

  function removeShop(shopId: number): void {
    shops.value = shops.value.filter((e) => e.shopId !== shopId)
    bump()
  }

  function removeProduct(skuId: number): void {
    products.value = products.value.filter((e) => e.skuId !== skuId)
    bump()
  }

  function removeSearch(word: string): void {
    searches.value = searches.value.filter((e) => e.word !== word)
    bump()
  }

  function removeOrdered(skuId: number): void {
    orderedProducts.value = orderedProducts.value.filter((e) => e.skuId !== skuId)
    bump()
  }

  function clearType(type: HistoryEntryType): void {
    if (type === 'shop') shops.value = []
    else if (type === 'product') products.value = []
    else if (type === 'search') searches.value = []
    else orderedProducts.value = []
    bump()
  }

  function clearAll(): void {
    shops.value = []
    products.value = []
    searches.value = []
    orderedProducts.value = []
    bump()
  }

  function bump(): void {
    revision.value += 1
    persist()
  }

  // ---------- 汇总 ----------

  const counts = computed(() => ({
    shop: shops.value.length,
    product: products.value.length,
    search: searches.value.length,
    order: orderedProducts.value.length,
  }))

  return {
    shops,
    products,
    searches,
    orderedProducts,
    revision,
    counts,
    recordShop,
    recordProduct,
    recordSearch,
    recordOrder,
    removeShop,
    removeProduct,
    removeSearch,
    removeOrdered,
    clearType,
    clearAll,
  }
})
