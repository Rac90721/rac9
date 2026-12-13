/**
 * 商家营销标签生成（纯函数，可单测）。
 * 标签口径：满减标签（按起送额推导）+ 免配送费（配送费 0）+ 首单立减（全店通用）。
 */
import { promotionTagOf } from '@/utils/coupon'

export interface ShopPromotionSource {
  minOrderCents: number
  deliveryFeeCents: number
}

export function buildShopPromotions(shop: ShopPromotionSource): string[] {
  const tags: string[] = []
  const promotion = promotionTagOf(shop.minOrderCents)
  if (promotion) tags.push(promotion.text)
  if (shop.deliveryFeeCents === 0) tags.push('免配送费')
  tags.push('首单立减')
  return tags
}
