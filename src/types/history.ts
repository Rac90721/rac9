/**
 * 历史记录域类型（三期批次 A：我的足迹 + 统一历史管理）。
 * 后端无历史接口 → 演示级本地实现（Pinia + localStorage 按 userId 隔离 + 版本化上限）。
 * 真实接口切换点：api/history.ts（REST 签名预留）。
 */

export type HistoryEntryType = 'shop' | 'product' | 'search' | 'order'

/** 各类型条目上限（防膨胀） */
export const HISTORY_CAP: Record<HistoryEntryType, number> = {
  shop: 200,
  product: 200,
  search: 50,
  order: 200,
}

/** 店铺足迹（去重键 shopId；30s 窗口内重复访问只刷新时间不增次） */
export interface ShopVisitEntry {
  shopId: number
  shopName: string
  coverUrl: string | null
  /** 评分快照（记录时店家的评分） */
  rating: number | null
  /** 门店品类（后端 shop.category，批次 B 推荐引擎品类偏好数据源；旧记录可能缺失） */
  category?: string | null
  /** 距离/标签文案快照（如「约 350m」） */
  tagText: string | null
  /** ISO 时间 */
  lastVisitAt: string
  visitCount: number
}

/** 商品足迹（去重键 skuId） */
export interface ProductVisitEntry {
  productId: number
  skuId: number
  name: string
  imageUrl: string | null
  priceCents: number
  shopId: number
  shopName: string
  lastVisitAt: string
  visitCount: number
}

/** 搜索词记录（与搜索页 utils/search.ts 的历史并存，统一管理入口展示本表） */
export interface SearchHistoryEntry {
  word: string
  lastAt: string
  count: number
}

/** 下单商品（去重键 skuId，记录最近下单来源与数量） */
export interface OrderedProductEntry {
  orderId: number
  skuId: number
  name: string
  imageUrl: string | null
  priceCents: number
  shopId: number
  shopName: string
  qty: number
  orderedAt: string
}

/** 持久化根（localStorage 键 `campus_delivery_history_{userId}`） */
export interface HistoryState {
  /** 结构版本（迁移用） */
  version: 1
  shops: ShopVisitEntry[]
  products: ProductVisitEntry[]
  searches: SearchHistoryEntry[]
  orderedProducts: OrderedProductEntry[]
}

/** 时间分组标签 */
export type DayGroupLabel = '今天' | '昨天' | '近7天' | '更早'
