import { describe, expect, it } from 'vitest'
import { flashProgressOf, flashRemainingOf, isFlashSoldOut } from '@/utils/flash'
import type { FlashSaleItem } from '@/types/home'

const item = (over: Partial<FlashSaleItem> = {}): FlashSaleItem => ({
  id: 1,
  name: '测试',
  imageUrl: 'https://x/a.jpg',
  originalPriceCents: 1000,
  flashPriceCents: 800,
  shopId: 1,
  totalStock: 100,
  soldCount: 40,
  ...over,
})

describe('flashRemainingOf / flashProgressOf / isFlashSoldOut', () => {
  it('剩余与进度', () => {
    expect(flashRemainingOf(item())).toBe(60)
    expect(flashProgressOf(item())).toBeCloseTo(0.4)
    expect(isFlashSoldOut(item())).toBe(false)
  })

  it('售罄判定', () => {
    expect(isFlashSoldOut(item({ soldCount: 100 }))).toBe(true)
    expect(isFlashSoldOut(item({ soldCount: 150 }))).toBe(true) // 超卖数据也判售罄
  })

  it('脏数据钳位（负数/零库存）', () => {
    expect(flashRemainingOf(item({ totalStock: -5, soldCount: 3 }))).toBe(0)
    expect(flashProgressOf(item({ totalStock: 0 }))).toBe(1)
  })
})
