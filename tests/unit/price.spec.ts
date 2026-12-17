import { describe, expect, it } from 'vitest'
import {
  calcCartTotal,
  calcDishTotal,
  calcLineTotal,
  calcSkuTotal,
  calcToppingTotal,
  diffToMinOrder,
  startingPriceCents,
  type SkuChoice,
  type ToppingChoice,
} from '@/utils/price'

describe('calcSkuTotal：规格组计价', () => {
  it('单组单选', () => {
    const choices: SkuChoice[] = [{ groupIndex: 0, skuId: 1, priceCents: 1200 }]
    expect(calcSkuTotal(choices)).toBe(1200)
  })

  it('多组各选一个，金额相加', () => {
    const choices: SkuChoice[] = [
      { groupIndex: 0, skuId: 1, priceCents: 1200 },
      { groupIndex: 1, skuId: 2, priceCents: 300 },
    ]
    expect(calcSkuTotal(choices)).toBe(1500)
  })

  it('同一组重复选择只取最后一次（防重复累计）', () => {
    const choices: SkuChoice[] = [
      { groupIndex: 0, skuId: 1, priceCents: 1200 },
      { groupIndex: 0, skuId: 3, priceCents: 1500 },
    ]
    expect(calcSkuTotal(choices)).toBe(1500)
  })

  it('未选完的组不参与计价（实时价展示语义）', () => {
    const choices: SkuChoice[] = [{ groupIndex: 0, skuId: 1, priceCents: 1200 }]
    expect(calcSkuTotal(choices)).toBe(1200)
  })

  it('空选择为 0；非法价格按 0 处理', () => {
    expect(calcSkuTotal([])).toBe(0)
    expect(calcSkuTotal([{ groupIndex: 0, skuId: 1, priceCents: -100 }])).toBe(0)
  })
})

describe('calcToppingTotal：加料计价', () => {
  const base: ToppingChoice[] = [
    { toppingId: 1, qty: 2, priceCents: 100 },
    { toppingId: 2, qty: 1, priceCents: 50 },
  ]

  it('数量 × 单价求和', () => {
    expect(calcToppingTotal(base)).toBe(250)
  })

  it('qty ≤ 0 的项不计费', () => {
    expect(calcToppingTotal([{ toppingId: 1, qty: 0, priceCents: 100 }])).toBe(0)
    expect(calcToppingTotal([{ toppingId: 1, qty: -1, priceCents: 100 }])).toBe(0)
  })

  it('空加料为 0', () => {
    expect(calcToppingTotal([])).toBe(0)
  })
})

describe('calcDishTotal：菜品合计 = 规格 + 加料', () => {
  it('组合计价', () => {
    const choices: SkuChoice[] = [{ groupIndex: 0, skuId: 1, priceCents: 1200 }]
    const toppings: ToppingChoice[] = [{ toppingId: 1, qty: 3, priceCents: 100 }]
    expect(calcDishTotal(choices, toppings)).toBe(1500)
  })

  it('无加料时等于规格价（后端现状：单组规格无加料）', () => {
    const choices: SkuChoice[] = [{ groupIndex: 0, skuId: 1, priceCents: 1200 }]
    expect(calcDishTotal(choices, [])).toBe(1200)
  })
})

describe('calcCartTotal：购物车汇总（全分）', () => {
  it('多行求和', () => {
    const lines = [
      { priceCents: 1200, qty: 2 },
      { priceCents: 200, qty: 1 },
    ]
    expect(calcCartTotal(lines)).toEqual({ count: 3, totalCents: 2600 })
  })

  it('空车与非法行', () => {
    expect(calcCartTotal([])).toEqual({ count: 0, totalCents: 0 })
    expect(calcCartTotal([{ priceCents: 100, qty: 0 }])).toEqual({ count: 0, totalCents: 0 })
    expect(calcCartTotal([{ priceCents: -100, qty: 2 }])).toEqual({ count: 2, totalCents: 0 })
  })
})

describe('calcLineTotal：行小计', () => {
  it('单价 × 数量', () => {
    expect(calcLineTotal(1200, 2)).toBe(2400)
  })

  it('非法输入返回 0', () => {
    expect(calcLineTotal(1200, 0)).toBe(0)
    expect(calcLineTotal(0, 2)).toBe(0)
    expect(calcLineTotal(-1, 2)).toBe(0)
  })
})

describe('diffToMinOrder：起送差额', () => {
  it('未达标返回正差额', () => {
    expect(diffToMinOrder(800, 1000)).toBe(200)
  })

  it('达标与恰好达标返回 0', () => {
    expect(diffToMinOrder(1000, 1000)).toBe(0)
    expect(diffToMinOrder(1500, 1000)).toBe(0)
  })

  it('无起送门槛（≤0）恒为 0', () => {
    expect(diffToMinOrder(0, 0)).toBe(0)
    expect(diffToMinOrder(100, 0)).toBe(0)
    expect(diffToMinOrder(100, -1)).toBe(0)
  })

  it('非法金额按 0 金额处理', () => {
    expect(diffToMinOrder(-5, 1000)).toBe(1000)
  })
})

describe('startingPriceCents：起售价（v5 F4 修复回归）', () => {
  it('过滤 0 元规格项：珍珠奶茶 0/0/900/1200 → 900', () => {
    const skus = [
      { priceCents: 0 },
      { priceCents: 0 },
      { priceCents: 900 },
      { priceCents: 1200 },
    ]
    expect(startingPriceCents(skus)).toBe(900)
  })

  it('全部为 0 元时回退最小价（不返回负值/NaN）', () => {
    expect(startingPriceCents([{ priceCents: 0 }, { priceCents: 0 }])).toBe(0)
  })

  it('空数组返回 0；单规格即自身价', () => {
    expect(startingPriceCents([])).toBe(0)
    expect(startingPriceCents([{ priceCents: 1300 }])).toBe(1300)
  })

  it('非法价格（NaN/负数）不参与比价', () => {
    expect(
      startingPriceCents([{ priceCents: Number.NaN }, { priceCents: -100 }, { priceCents: 550 }]),
    ).toBe(550)
  })
})
