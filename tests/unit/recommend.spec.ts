import { describe, expect, it } from 'vitest'
import {
  categoryWeightsOf,
  diversify,
  mulberry32,
  reasonLabelOf,
  recommend,
  scoreCandidate,
  timeSlotOf,
  topCategoryOf,
} from '@/utils/recommend'
import type { RecommendCandidate, RecommendContext } from '@/types/recommend'

const candidate = (over: Partial<RecommendCandidate> = {}): RecommendCandidate => ({
  id: 1,
  skuId: 1,
  name: '测试品',
  imageUrl: null,
  priceCents: 1000,
  originalPriceCents: null,
  monthlySales: 100,
  repurchaseRate: 0.5,
  category: 'food',
  shopCategory: 'FOOD',
  shopId: 1,
  shopName: '测试店',
  sellable: 10,
  status: 'ON',
  ...over,
})

const ctx = (over: Partial<RecommendContext> = {}): RecommendContext => ({
  timeSlot: 'lunch',
  categoryWeights: {},
  orderedSkuIds: [],
  ...over,
})

describe('timeSlotOf：时段推导', () => {
  it('边界：早 6-10 / 午 10-14 / 晚 14-20 / 夜 20-次日 6', () => {
    expect(timeSlotOf(5)).toBe('night')
    expect(timeSlotOf(6)).toBe('breakfast')
    expect(timeSlotOf(9)).toBe('breakfast')
    expect(timeSlotOf(10)).toBe('lunch')
    expect(timeSlotOf(13)).toBe('lunch')
    expect(timeSlotOf(14)).toBe('dinner')
    expect(timeSlotOf(19)).toBe('dinner')
    expect(timeSlotOf(20)).toBe('night')
    expect(timeSlotOf(23)).toBe('night')
    expect(timeSlotOf(-1)).toBe('night') // 负数小时归一
  })
})

describe('categoryWeightsOf：权重归一', () => {
  it('归一化 sum=1', () => {
    const w = categoryWeightsOf({ FOOD: 3, RETAIL: 1 })
    expect(w.FOOD).toBeCloseTo(0.75)
    expect(w.RETAIL).toBeCloseTo(0.25)
  })

  it('空/全零/脏数据返回空表', () => {
    expect(categoryWeightsOf({})).toEqual({})
    expect(categoryWeightsOf({ FOOD: 0 })).toEqual({})
    expect(categoryWeightsOf({ FOOD: Number.NaN })).toEqual({})
  })
})

describe('scoreCandidate：打分加权', () => {
  const stats = { maxSales: 200, jitter: 0 }

  it('品类偏好显著抬分（最高档 30）', () => {
    const c = candidate({ category: 'food', shopCategory: 'FOOD' })
    const low = scoreCandidate(c, ctx({ categoryWeights: { RETAIL: 1 } }), stats)
    const high = scoreCandidate(c, ctx({ categoryWeights: { FOOD: 1 } }), stats)
    expect(high - low).toBeCloseTo(30)
  })

  it('时段匹配 +20', () => {
    const c = candidate({ category: 'milkTea' })
    const lunch = scoreCandidate(c, ctx({ timeSlot: 'lunch' }), stats)
    const night = scoreCandidate(c, ctx({ timeSlot: 'night' }), stats)
    expect(night - lunch).toBeCloseTo(20)
  })

  it('月售归一 ≤15 且与 maxSales 成正比', () => {
    const c = candidate({ monthlySales: 200 })
    const full = scoreCandidate(c, ctx(), { maxSales: 200, jitter: 0 })
    const half = scoreCandidate(c, ctx(), { maxSales: 400, jitter: 0 })
    expect(full - half).toBeCloseTo(7.5)
  })

  it('扰动在 0~5 区间', () => {
    const base = scoreCandidate(candidate(), ctx(), { maxSales: 100, jitter: 0 })
    const jittered = scoreCandidate(candidate(), ctx(), { maxSales: 100, jitter: 1 })
    expect(jittered - base).toBeCloseTo(5)
  })
})

describe('reasonLabelOf / topCategoryOf：理由标签', () => {
  it('优先「最近买过」', () => {
    const c = candidate({ skuId: 7 })
    expect(reasonLabelOf(c, ctx({ orderedSkuIds: [7] }))).toBe('最近买过')
  })

  it('最高权重门店品类命中 → 「你常看X」', () => {
    const c = candidate({ category: 'milkTea', shopCategory: 'RETAIL' })
    expect(reasonLabelOf(c, ctx({ categoryWeights: { FOOD: 0.1, RETAIL: 0.9 } }))).toBe('你常看便利零售')
  })

  it('时段匹配 → 「午餐热销」', () => {
    const c = candidate({ category: 'food' })
    expect(reasonLabelOf(c, ctx({ timeSlot: 'lunch' }))).toBe('午餐热销')
  })

  it('高回购（非时段品类）→ 98%人回购；兜底人气推荐', () => {
    // salad 不在 breakfast 时段清单 → 时段不命中，落到回购判断
    const c = candidate({ category: 'salad', repurchaseRate: 0.95 })
    expect(reasonLabelOf(c, ctx({ timeSlot: 'breakfast' }))).toBe('98%人回购')
    const c2 = candidate({ category: 'salad', repurchaseRate: 0.5 })
    expect(reasonLabelOf(c2, ctx({ timeSlot: 'breakfast' }))).toBe('人气推荐')
  })

  it('时段优先级高于回购（水饮在早餐时段 → 早餐热销）', () => {
    const c = candidate({ category: 'water', repurchaseRate: 0.95 })
    expect(reasonLabelOf(c, ctx({ timeSlot: 'breakfast' }))).toBe('早餐热销')
  })

  it('topCategoryOf 空表返回 null', () => {
    expect(topCategoryOf({})).toBeNull()
  })
})

describe('diversify：店铺多样性', () => {
  it('每店最多 maxPerShop 个且保序', () => {
    const items = [
      { shopId: 1, id: 1 },
      { shopId: 1, id: 2 },
      { shopId: 2, id: 3 },
      { shopId: 1, id: 4 },
    ]
    expect(diversify(items, 2).map((i) => i.id)).toEqual([1, 2, 3])
  })
})

describe('recommend：主流程', () => {
  const candidates = [
    candidate({ id: 1, skuId: 1, category: 'food', monthlySales: 300, repurchaseRate: 0.9, shopId: 1 }),
    candidate({ id: 2, skuId: 2, category: 'milkTea', shopCategory: 'RETAIL', monthlySales: 500, repurchaseRate: 0.8, shopId: 1 }),
    candidate({ id: 3, skuId: 3, category: 'food', monthlySales: 100, repurchaseRate: 0.2, shopId: 2 }),
    candidate({ id: 4, skuId: 4, category: 'food', monthlySales: 200, repurchaseRate: 0.5, shopId: 2, sellable: 0, status: 'ON' }),
  ]

  it('确定性：同种子结果恒定', () => {
    const a = recommend(candidates, ctx(), { seed: 42 })
    const b = recommend(candidates, ctx(), { seed: 42 })
    expect(a.map((i) => i.id)).toEqual(b.map((i) => i.id))
  })

  it('售罄项置底且理由「已售罄」、分数 -1', () => {
    const result = recommend(candidates, ctx(), { seed: 1 })
    const last = result[result.length - 1]
    expect(last?.id).toBe(4)
    expect(last?.reasonLabel).toBe('已售罄')
    expect(last?.score).toBe(-1)
  })

  it('曝光去重：seenIds 排除后仅剩售罄项', () => {
    const seen = new Set([1, 2, 3])
    const result = recommend(candidates, ctx(), { seed: 1, seenIds: seen })
    expect(result.map((i) => i.id)).toEqual([4])
  })

  it('多样性：每店最多 maxPerShop 个', () => {
    const result = recommend(candidates, ctx(), { seed: 1, maxPerShop: 1 })
    const shops = result.filter((i) => i.score >= 0).map((i) => i.shopId)
    expect(new Set(shops).size).toBe(shops.length)
  })

  it('limit 截断', () => {
    const result = recommend(candidates, ctx(), { seed: 1, limit: 2 })
    expect(result.length).toBe(2)
  })

  it('品类偏好改变排序（足迹联动）', () => {
    const noPref = recommend(candidates, ctx(), { seed: 1 })
    const retailFan = recommend(candidates, ctx({ categoryWeights: { RETAIL: 1 } }), { seed: 1 })
    expect(noPref[0]?.id).not.toBe(retailFan[0]?.id)
  })

  it('mulberry32 同种子恒定、不同种子不同', () => {
    const r1 = mulberry32(7)
    const r2 = mulberry32(7)
    expect(r1()).toBe(r2())
    const r3 = mulberry32(8)
    expect(r3()).not.toBe(r1())
  })
})

describe('recommend：偏好加权（v4.1 P2）', () => {
  const candidates = [
    candidate({ id: 1, skuId: 1, category: 'milkTea', tags: ['sweet'], monthlySales: 300, repurchaseRate: 0.8, shopId: 1 }),
    candidate({ id: 2, skuId: 2, category: 'rice', tags: ['spicy', 'peanut'], monthlySales: 400, repurchaseRate: 0.85, shopId: 2 }),
    candidate({ id: 3, skuId: 3, category: 'salad', tags: [], monthlySales: 200, repurchaseRate: 0.7, shopId: 1 }),
  ]

  it('常吃品类加分 +15：奶茶粉场景奶茶升序', () => {
    const noPref = recommend(candidates, ctx(), { seed: 1 })
    const milkTeaFan = recommend(
      candidates,
      ctx({ preferences: { favoriteCategories: ['milkTea'], avoid: [] } }),
      { seed: 1 },
    )
    // 同种子下分数差恒定：奶茶候选分数 +15
    const scoreOf = (list: { skuId: number; score: number }[], skuId: number) =>
      list.find((i) => i.skuId === skuId)?.score ?? 0
    expect(scoreOf(milkTeaFan, 1) - scoreOf(noPref, 1)).toBeCloseTo(15)
  })

  it('忌口冲突降权 −20', () => {
    const noPref = recommend(candidates, ctx(), { seed: 1 })
    const peanutAvoid = recommend(
      candidates,
      ctx({ preferences: { favoriteCategories: [], avoid: ['peanut'] } }),
      { seed: 1 },
    )
    const scoreOf = (list: { skuId: number; score: number }[], skuId: number) =>
      list.find((i) => i.skuId === skuId)?.score ?? 0
    expect(scoreOf(peanutAvoid, 2) - scoreOf(noPref, 2)).toBeCloseTo(-20)
  })

  it('空偏好恢复原排序（确定性一致）', () => {
    const a = recommend(candidates, ctx(), { seed: 7 })
    const b = recommend(candidates, ctx({ preferences: { favoriteCategories: [], avoid: [] } }), { seed: 7 })
    expect(a.map((i) => i.id)).toEqual(b.map((i) => i.id))
  })

  it('理由标签：常吃品类优先「合你口味」', () => {
    const c = candidate({ id: 9, skuId: 9, category: 'milkTea', tags: ['sweet'], shopCategory: 'FOOD' })
    expect(
      reasonLabelOf(c, ctx({ preferences: { favoriteCategories: ['milkTea'], avoid: [] } })),
    ).toBe('合你口味')
  })
})
