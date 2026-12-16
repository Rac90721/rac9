/**
 * 个性化推荐类型（批次 4：接真实后端 V5 契约）。
 * GET /users/me/recommendations?scene=order_page（需 STUDENT 登录；仅支持 order_page 场景）
 * 响应为数组（TOP 6）：分数降序 → 距离升序 → shop_id 升序。
 */

export interface RecommendShop {
  id: number
  name: string
  imageUrl: string | null
  lng: number | null
  lat: number | null
  category: string | null
  phone: string | null
  status: string
  packingFeeCents: number
  deliveryFeeCents: number
  minOrderCents: number
  rating: number | null
  monthlySales: number | null
}

export interface RecommendProduct {
  id: number
  name: string
  category: string | null
  description: string | null
}

export interface RecommendSku {
  id: number
  name: string
  priceCents: number
  sellable: number
  status: string
  imageUrl: string | null
}

export interface RecommendItem {
  /** 推荐理由（wire 枚举，如「最近常买」） */
  reason: string
  /** 推荐理由中文文案（如「你 3 天前买过」） */
  reasonText: string
  score: number
  /** 无锚点时键消失 */
  distanceM?: number | null
  shop: RecommendShop
  product: RecommendProduct
  sku: RecommendSku
}

// ==================== 三期批次 B：本地推荐引擎类型 ====================

/** 用餐时段（早 6-10 / 午 10-14 / 晚 14-20 / 夜 20-6） */
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'night'

/** 引擎候选（来源：推荐种子 + 店铺缓存菜单） */
export interface RecommendCandidate {
  id: number
  skuId: number
  name: string
  imageUrl: string | null
  priceCents: number
  originalPriceCents?: number | null
  monthlySales: number
  /** 回购率 0~1 */
  repurchaseRate: number
  /** 品类关键词（food/rice/noodle/set/milkTea/drink/dessert/snack/fruit/salad/bread/water…，时段匹配/细分标签用） */
  category: string
  /** 门店粗品类（后端 shop.category：FOOD/RETAIL——与足迹记录口径一致，品类偏好权重键） */
  shopCategory: string
  /** v4.1 P2：口味/忌口标签（spicy/peanut/cilantro…，偏好加权与忌口冲突判定用） */
  tags?: string[]
  shopId: number
  shopName: string
  sellable: number
  status: string
}

/** 打分上下文（足迹/历史联动 + 当前时段 + v4.1 P2 口味偏好） */
export interface RecommendContext {
  timeSlot: MealSlot
  /** 品类偏好权重（categoryWeightsOf 归一化，sum=1） */
  categoryWeights: Record<string, number>
  /** 下单过的 skuId（「最近买过」标签与加权） */
  orderedSkuIds: number[]
  /** v4.1 P2：口味偏好（空 = 不加权，恢复原排序） */
  preferences?: {
    favoriteCategories: string[]
    avoid: string[]
  }
}

/** 引擎输出项 */
export interface RecommendedItem extends RecommendCandidate {
  reasonLabel: string
  score: number
}
