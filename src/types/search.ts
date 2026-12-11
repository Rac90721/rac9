/**
 * 搜索域类型（批次 2-1）。
 * 商家搜索走后端 GET /shops?keyword=；商品搜索为前端本地索引
 * （后端无商品搜索接口，试点规模全量菜单内存索引，见《后端终极催办清单》）。
 */

/** 热门搜索词（前端本地配置；后端补热词接口后切换数据源） */
export interface HotKeyword {
  id: number
  text: string
}

/** 商品搜索结果项（本地索引结构） */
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
}

/** 关键词高亮分割片段 */
export interface TextPart {
  text: string
  highlight: boolean
}
