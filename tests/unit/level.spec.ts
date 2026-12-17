import { describe, expect, it } from 'vitest'
import { LEVEL_TABLE, expForAmountCents, levelOf, progressOf } from '@/utils/level'

describe('expForAmountCents：每消费 1 元 = 10 经验（floor(payCents / 10)）', () => {
  it('实付 ¥16.00 → +160 经验', () => {
    expect(expForAmountCents(1600)).toBe(160)
  })

  it('向下取整边界：¥15.99 → 159；¥19.90 → 199', () => {
    expect(expForAmountCents(1599)).toBe(159)
    expect(expForAmountCents(1990)).toBe(199)
    expect(expForAmountCents(1)).toBe(0)
  })

  it('非正数 / 非法值返回 0', () => {
    expect(expForAmountCents(0)).toBe(0)
    expect(expForAmountCents(-100)).toBe(0)
    expect(expForAmountCents(Number.NaN)).toBe(0)
  })
})

describe('levelOf：门槛判定', () => {
  it('新用户 0 经验 = LV1 新芽', () => {
    const lv = levelOf(0)
    expect(lv.level).toBe(1)
    expect(lv.name).toBe('新芽')
  })

  it('边界：199 仍 LV1，200 → LV2 常客', () => {
    expect(levelOf(199).level).toBe(1)
    expect(levelOf(200).level).toBe(2)
    expect(levelOf(200).name).toBe('常客')
  })

  it('边界：499 → LV2；500 → LV3；999 → LV3；1000 → LV4', () => {
    expect(levelOf(499).level).toBe(2)
    expect(levelOf(500).level).toBe(3)
    expect(levelOf(999).level).toBe(3)
    expect(levelOf(1000).level).toBe(4)
  })

  it('边界：1999 → LV4；2000 → LV5；4999 → LV5；5000 → LV6 校园食神', () => {
    expect(levelOf(1999).level).toBe(4)
    expect(levelOf(2000).level).toBe(5)
    expect(levelOf(4999).level).toBe(5)
    expect(levelOf(5000).level).toBe(6)
    expect(levelOf(5000).name).toBe('校园食神')
    expect(levelOf(99999).level).toBe(6)
  })

  it('6 档表门槛严格递增且名称齐全', () => {
    expect(LEVEL_TABLE).toHaveLength(6)
    expect(LEVEL_TABLE.map((d) => d.threshold)).toEqual([0, 200, 500, 1000, 2000, 5000])
    for (const def of LEVEL_TABLE) expect(def.benefit.length).toBeGreaterThan(0)
  })
})

describe('progressOf：进度条 / 还差多少 / 满级', () => {
  it('新用户：LV1，下一级 200，还差 200，进度 0%', () => {
    const p = progressOf(0)
    expect(p.level).toBe(1)
    expect(p.nextThreshold).toBe(200)
    expect(p.nextName).toBe('常客')
    expect(p.toNext).toBe(200)
    expect(p.percent).toBe(0)
    expect(p.maxed).toBe(false)
  })

  it('160 经验（¥16.00 下单后）：LV1 160/200，还差 40，进度 80%', () => {
    const p = progressOf(expForAmountCents(1600))
    expect(p.exp).toBe(160)
    expect(p.level).toBe(1)
    expect(p.toNext).toBe(40)
    expect(p.percent).toBe(80)
  })

  it('跨级输入 600 → LV3，下一级 1000，还差 400，进度 20%', () => {
    const p = progressOf(600)
    expect(p.level).toBe(3)
    expect(p.currentThreshold).toBe(500)
    expect(p.nextThreshold).toBe(1000)
    expect(p.toNext).toBe(400)
    expect(p.percent).toBe(20)
  })

  it('满级 LV6：maxed=true，nextThreshold=null，percent=100', () => {
    const p = progressOf(5200)
    expect(p.level).toBe(6)
    expect(p.maxed).toBe(true)
    expect(p.nextThreshold).toBeNull()
    expect(p.toNext).toBe(0)
    expect(p.percent).toBe(100)
  })

  it('非法经验值回落 0（LV1）', () => {
    expect(progressOf(-5).level).toBe(1)
    expect(progressOf(Number.NaN).exp).toBe(0)
  })
})
