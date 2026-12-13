import { describe, expect, it } from 'vitest'
import { buildShopPromotions } from '@/utils/promotion'

describe('buildShopPromotions：商家营销标签', () => {
  it('餐饮店（有满减 + 收配送费）：满减标签 + 首单立减', () => {
    expect(buildShopPromotions({ minOrderCents: 1000, deliveryFeeCents: 200 })).toEqual([
      '满20减2',
      '首单立减',
    ])
  })

  it('高起送店：满30减5 + 首单立减', () => {
    expect(buildShopPromotions({ minOrderCents: 2000, deliveryFeeCents: 200 })).toEqual([
      '满30减5',
      '首单立减',
    ])
  })

  it('免配送费店（便利店）：免配送费 + 首单立减（无满减）', () => {
    expect(buildShopPromotions({ minOrderCents: 0, deliveryFeeCents: 0 })).toEqual([
      '免配送费',
      '首单立减',
    ])
  })

  it('低起送收配送费：仅首单立减', () => {
    expect(buildShopPromotions({ minOrderCents: 500, deliveryFeeCents: 200 })).toEqual(['首单立减'])
  })
})
