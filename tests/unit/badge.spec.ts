import { describe, expect, it } from 'vitest'
import { computeBadges, unlockedBadgeCountOf } from '@/utils/badge'
import type { BadgeStats } from '@/types/badge'

const stats = (over: Partial<BadgeStats> = {}): BadgeStats => ({
  orderCount: 0,
  footprintCount: 0,
  streak: 0,
  groupCount: 0,
  couponUsedCount: 0,
  reviewCount: 0,
  ...over,
})

describe('computeBadges：六徽章解锁判定', () => {
  it('零数据：全部未解锁，进度为 0', () => {
    const badges = computeBadges(stats())
    expect(badges).toHaveLength(7)
    expect(badges.every((b) => !b.unlocked)).toBe(true)
    expect(unlockedBadgeCountOf(badges)).toBe(0)
  })

  it('恰好达标解锁（阈值边界）', () => {
    const badges = computeBadges(stats({ orderCount: 1, orderCountB: 0, streak: 7, groupCount: 3, couponUsedCount: 5, reviewCount: 5, footprintCount: 20 }))
    const byKey = Object.fromEntries(badges.map((b) => [b.key, b]))
    expect(byKey['order1']?.unlocked).toBe(true)
    expect(byKey['order10']?.unlocked).toBe(false)
    expect(byKey['streak7']?.unlocked).toBe(true)
    expect(byKey['group3']?.unlocked).toBe(true)
    expect(byKey['coupon5']?.unlocked).toBe(true)
    expect(byKey['review5']?.unlocked).toBe(true)
    expect(byKey['footprint20']?.unlocked).toBe(true)
  })

  it('差 1 未解锁 + 进度钳位', () => {
    const badges = computeBadges(stats({ orderCount: 9, streak: 6 }))
    const byKey = Object.fromEntries(badges.map((b) => [b.key, b]))
    expect(byKey['order10']?.unlocked).toBe(false)
    expect(byKey['order10']?.progress).toBe(9)
    expect(byKey['streak7']?.progress).toBe(6)
  })

  it('超阈值数据进度钳位到 target', () => {
    const badges = computeBadges(stats({ orderCount: 99 }))
    const order10 = badges.find((b) => b.key === 'order10')
    expect(order10?.progress).toBe(10)
    expect(order10?.unlocked).toBe(true)
  })
})

describe('unlockedBadgeCountOf', () => {
  it('统计已点亮数', () => {
    const badges = computeBadges(stats({ orderCount: 10, streak: 7 }))
    expect(unlockedBadgeCountOf(badges)).toBe(3) // order1 + order10 + streak7
  })
})
