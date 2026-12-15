/**
 * 搜索域类型（批次 1：接真实后端 V4/V6 契约）。
 * - 商家搜索：GET /shops?keyword=（既有）
 * - 商品搜索：GET /search/products?keyword=&limit=（V4 真实端点，替代本地全量菜单索引）
 * - 店内搜索：GET /shops/{id}/products/search?keyword=&limit=（V4 真实端点）
 * - 热词：GET /search/hot → { keywords:[{keyword,score}] }（失败/空回退 HOT_KEYWORDS 常量）
 */

/** 热门搜索词（后端 /search/hot 响应项；camelize 后） */
export interface HotKeyword {
  keyword: string
  score: number
}

/** 热词响应体 */
export interface HotWordsResult {
  keywords: HotKeyword[]
}

/** 商品搜索结果项（后端 snake_case 经统一 camelize） */
export interface ProductSearchItem {
  skuId: number
  skuName: string
  productId: number
  productName: string
  priceCents: number
  shopId: number
  shopName: string
  /** 可售量（0/停售项过滤不展示） */
  sellable: number
  status: string
  /** 商品图（V6 后端新增键，non_null；旧后端/无图时为 undefined，展示层走占位兜底） */
  imageUrl?: string | null
}

/** 商品搜索响应体（跨店 /search/products 与店内 /shops/{id}/products/search 同形状） */
export interface SearchProductsResult {
  items: ProductSearchItem[]
  nextCursor: string | null
}

/** 搜索联想响应体 */
export interface SuggestResult {
  suggestions: string[]
}

/** 关键词高亮分割片段 */
export interface TextPart {
  text: string
  highlight: boolean
}
