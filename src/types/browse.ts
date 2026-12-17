/**
 * 浏览域类型（严格对齐 docs/前端数据字典.md §3.1，字段为 camelize 后形态）。
 * 注意：后端 jackson non_null 序列化，null 字段会整体消失，全部按可空处理。
 */

/** GET /delivery-points 元素 */
export interface DeliveryPoint {
  id: number
  campusId: number
  name: string
  /** GCJ-02 经度 */
  lng: number
  /** GCJ-02 纬度 */
  lat: number
  coordSys: string
  /** 交付说明，可空 */
  note?: string | null
  status: string
}

/** GET /shops 元素 */
export interface Shop {
  id: number
  campusId: number
  name: string
  status: string
  /** 打包费（分） */
  packingFeeCents: number
  /** 配送费（分） */
  deliveryFeeCents: number
  /** 起送额（分），0 = 无门槛 */
  minOrderCents: number
  /** 是否可送（仅传了 deliveryPointId 时返回） */
  deliverable?: boolean
  /** 不可送原因（与 deliverable 成对出现） */
  reason?: string | null

  // ---- V3 后端已返回（清单 #10/#11/#12/#17 已解决）----
  /** 门店封面图（seed 暂为 NULL，上传后生效） */
  imageUrl?: string | null
  /** 门店分类（FOOD/RETAIL，分类 tab 数据源） */
  category?: string | null
  /** 门店经度 GCJ-02（距离计算用；NULL 时前端降级「距离未知」） */
  lng?: number | null
  /** 门店纬度 GCJ-02 */
  lat?: number | null
  /** 档口联系电话 */
  phone?: string | null

  // ---- V4 后端超集（rac9 适配后新增，有值才渲染）----
  /** 商家公告 */
  announcement?: string | null
  /** 预计送达时长（分钟） */
  etaMinutes?: number | null

  // ---- 仍无数据源：预留，有值才渲染 ----
  /** 评分（0~5） */
  rating?: number | null
  /** 月售单量 */
  monthlySales?: number | null
  /** 预计送达时长（分钟） */
  etaMinutes?: number | null
  /** 与交付点/用户距离（米）；前端已改为按 lng/lat 实时计算，此字段不再使用 */
  distanceM?: number | null

  // ---- v6 增量（8 类目 / 命中 / 退货准入）----
  /** 8 类目：快餐/面食/奶茶/炸鸡/水果/零食/饮品/便利店 */
  kind?: string | null
  /** 店铺标签（关键词命中 / 菜品风格） */
  tags?: string[]
  /** 是否支持 7 天无理由退货（便利店零售） */
  supports7DayReturn?: boolean
}

/** GET /shops 查询参数（date/timeWindow 为后端废弃死参数，前端不传） */
export interface ShopListParams {
  keyword?: string
  deliveryPointId?: number
  /** v6：8 类目精确过滤 */
  kind?: string
  /** v6：FOOD / RETAIL */
  category?: string
  /** v6：可选分页（简化契约：page 存在时返回该页切片） */
  page?: number
  pageSize?: number
}

/**
 * GET /shops/{id}/delivery-slots 元素（V3 后端新增，清单 P0-2）。
 * 聚合校区配额与门店配额；门店侧 LEFT JOIN——shopSlotId 键缺失 = 该门店此时段未开放。
 */
export interface DeliverySlot {
  campusSlotId: number
  /** yyyy-MM-dd */
  bizDate: string
  /** HH:mm-HH:mm */
  timeWindow: string
  campusQuota: number
  campusReserved: number
  campusStatus: string
  shopSlotId?: number
  shopQuota?: number
  shopReserved?: number
  shopStatus?: string
}

/** GET /campuses 元素（V3 新增，清单 #18） */
export interface Campus {
  id: number
  name: string
  status: string
}

/** 商品类目（后端枚举 FOOD/RETAIL） */
export type ProductCategory = 'FOOD' | 'RETAIL'

/** GET /shops/{id}/menu → products 元素 */
export interface ShopProduct {
  id: number
  name: string
  category: ProductCategory
  status: string
  /** 商品描述（V4 后端新增；NULL 时键消失） */
  description?: string | null
}

/** GET /shops/{id}/menu → skus 元素 */
export interface ShopSku {
  id: number
  productId: number
  name: string
  /** 售价（分） */
  priceCents: number
  /** 实时可售量 = 在库 − 有效预占；0 = 售罄 */
  sellable: number
  /** ON / SOLD_OUT / OFF（接口已排除 OFF，SOLD_OUT 会出现） */
  status: string
  /** 规格图（V4 后端新增；NULL 时键消失，前端走占位） */
  imageUrl?: string | null
}

/** GET /shops/{id}/menu 响应 */
export interface MenuData {
  shop: {
    id: number
    name: string
    status: string
    /** 店招图（后端 menu 响应含 image_url；三期批次 A 足迹封面快照用） */
    imageUrl?: string | null
    /** 门店品类（后端 menu 响应含 category；批次 B 推荐引擎品类偏好数据源） */
    category?: string | null
    packingFeeCents: number
    deliveryFeeCents: number
    minOrderCents: number
    // ---- 二期 1-2 预留（后端暂无公告/评分/月售字段，有值才展示）----
    /** 商家公告 */
    announcement?: string | null
    /** 综合评分（0~5） */
    rating?: number | null
    /** 月售单量 */
    monthlySales?: number | null
    /** v6：8 类目 / 坐标 / 退货准入（档口小地图 + RETAIL 标） */
    kind?: string | null
    lng?: number | null
    lat?: number | null
    supports7DayReturn?: boolean
  }
  products: ShopProduct[]
  skus: ShopSku[]
  /**
   * SKU 分组（二期 1-2：杯型/辣度/加料等多组联动）。
   * 后端当前无分组字段——有值时按分组渲染弹窗，缺失时降级为单组「规格」。
   */
  skuGroups?: SkuGroup[] | null
  /** 加料项（店铺级，带价格追加；后端暂无，空数组时不渲染加料区） */
  toppings?: Topping[] | null
  /**
   * 栏目分组元数据（批次 G2：v5/D 裁决 V5-8）。
   * 仅当店铺存在 ACTIVE 且至少挂 1 个 ON 商品的栏目时返回；无栏目键消失（non_null）。
   * 有值时档口页按栏目分组渲染；键消失回退 category 粗粒度分组。
   */
  sections?: Array<{ id: number; name: string; sort: number; productIds: number[] }> | null
}

/**
 * 加料项（预留：后端 SKU 暂无加料概念，数据字典 §7 待补字段）。
 * 有数据时规格弹窗渲染加料区，计价走 utils/price 纯函数。
 */
export interface Topping {
  id: number
  name: string
  priceCents: number
}

/** 规格组（预留多规格组模型：后端现状每个商品只有一组规格） */
export interface SkuGroup {
  name: string
  skus: ShopSku[]
}

/** 菜单分组视图（商品按 category 分组） */
export interface MenuGroup {
  category: string
  products: Array<{
    product: ShopProduct
    skus: ShopSku[]
  }>
}
