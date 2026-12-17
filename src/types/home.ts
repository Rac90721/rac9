/**
 * 首页运营配置类型（金刚区 / Banner）。
 * 数据源：前端本地配置（constants/home-config.ts）——
 * 后端无金刚区分类（shop.category 仅 FOOD/RETAIL）与 Banner 接口，
 * 待后端补齐后切换为接口数据（见《后端终极催办清单》）。
 */

/** 金刚区图标名（对应 CategoryIcons 组件内 SVG 图标集） */
export type HomeIconName =
  | 'all'
  | 'food'
  | 'noodle'
  | 'milkTea'
  | 'fried'
  | 'fruit'
  | 'snack'
  | 'drink'

export interface HomeCategory {
  key: string
  text: string
  icon: HomeIconName
  /** 图标底渐变（两个色值） */
  gradient: [string, string]
  /** 点击跳搜索页时的默认关键词 */
  keyword: string
}

/** 限时秒杀商品（批次 3；四期 C：库存进度与防超卖） */
export interface FlashSaleItem {
  id: number
  name: string
  imageUrl: string
  /** 原价（分，划线展示） */
  originalPriceCents: number
  /** 秒杀价（分） */
  flashPriceCents: number
  shopId: number
  /** 秒杀总库存（四期 C） */
  totalStock: number
  /** 已抢数量（四期 C；soldCount >= totalStock 即售罄） */
  soldCount: number
}

/** 猜你喜欢单品（批次 3 双列瀑布流；批次 B 扩展引擎输出字段，旧种子用法兼容） */
export interface GuessLikeItem {
  id: number
  name: string
  imageUrl: string
  priceCents: number
  /** 推荐理由（如「98% 的人回购」） */
  reason: string
  shopId: number
  /** v6 R2 D-01：可直接加购的 SKU（引擎/后端推荐给出；静态补齐缺省回落 id） */
  skuId?: number
  /** 可售量（加购上限） */
  sellable?: number
  /** 来源店铺名（批次 B：引擎输出带店名） */
  shopName?: string
  /** 划线原价（批次 B：有优惠时展示） */
  originalPriceCents?: number | null
  /** 月售（批次 B：卡片热度展示） */
  monthlySales?: number | null
  /** 售罄标记（批次 B：置灰不可点） */
  soldOut?: boolean
}

export interface HomeBannerItem {
  id: string
  title: string
  subtitle: string
  /** 网络高清图（AppImage 渲染，失败走渐变插画兜底） */
  imageUrl?: string
  /** 背景渐变 */
  gradient: [string, string]
  /** 点击跳转路径（vue-router path） */
  link: string
  /** 目标页是否已上线（未上线时点击仅提示） */
  available?: boolean
}
