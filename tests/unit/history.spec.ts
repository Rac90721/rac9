import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { capList, groupByDay, upsertEntry } from '@/utils/history'

interface TestEntry {
  id: number
  lastVisitAt: string
  visitCount: number
}

const entry = (id: number, at: string, count = 1): TestEntry => ({
  id,
  lastVisitAt: at,
  visitCount: count,
})

describe('upsertEntry：去重 + 30s 窗口', () => {
  const t0 = dayjs('2026-12-15T12:00:00').valueOf()

  it('新条目插入最前', () => {
    const list = [entry(2, '2026-12-14T10:00:00', 3)]
    const next = upsertEntry(list, entry(1, '2026-12-15T11:00:00'), (e) => e.id, t0)
    expect(next.map((e) => e.id)).toEqual([1, 2])
  })

  it('30s 内重复访问：只刷新时间不增次', () => {
    const list = [entry(1, '2026-12-15T11:59:50', 5)] // 距 t0 10s
    const next = upsertEntry(list, entry(1, '2026-12-15T12:00:00'), (e) => e.id, t0)
    expect(next[0]?.visitCount).toBe(5)
    expect(next[0]?.lastVisitAt).toBe(dayjs(t0).toISOString())
  })

  it('超窗重复访问：时间刷新 + 次数 +1 且移到最前', () => {
    const list = [entry(1, '2026-12-15T11:00:00', 5), entry(2, '2026-12-15T11:30:00')]
    const next = upsertEntry(list, entry(1, '2026-12-15T12:00:00'), (e) => e.id, t0)
    expect(next.map((e) => e.id)).toEqual([1, 2])
    expect(next[0]?.visitCount).toBe(6)
  })

  it('不修改入参数组', () => {
    const list = [entry(1, '2026-12-14T10:00:00', 2)]
    upsertEntry(list, entry(2, '2026-12-15T10:00:00'), (e) => e.id, t0)
    expect(list).toHaveLength(1)
  })
})

describe('capList：上限截断', () => {
  it('超出丢最旧', () => {
    const list = [1, 2, 3, 4, 5]
    expect(capList(list, 3)).toEqual([1, 2, 3])
  })

  it('未超不截断（返回新数组）', () => {
    const list = [1, 2]
    const next = capList(list, 3)
    expect(next).toEqual([1, 2])
    expect(next).not.toBe(list)
  })
})

describe('groupByDay：时间分组', () => {
  const now = dayjs('2026-12-15T15:00:00').valueOf()

  it('今天/昨天/近7天/更早 正确落桶', () => {
    const items = [
      entry(1, '2026-12-15T14:00:00'), // 今天
      entry(2, '2026-12-14T23:59:00'), // 昨天
      entry(3, '2026-12-10T08:00:00'), // 近7天（12-09 00:00 起）
      entry(4, '2026-12-01T08:00:00'), // 更早
    ]
    const groups = groupByDay(items, (e) => e.lastVisitAt, now)
    expect(groups.map((g) => g.label)).toEqual(['今天', '昨天', '近7天', '更早'])
    expect(groups[0]?.items.map((e) => e.id)).toEqual([1])
    expect(groups[1]?.items.map((e) => e.id)).toEqual([2])
    expect(groups[2]?.items.map((e) => e.id)).toEqual([3])
    expect(groups[3]?.items.map((e) => e.id)).toEqual([4])
  })

  it('空时间字段归入更早；空分组被过滤', () => {
    const items = [entry(1, ''), entry(2, 'not-a-date')]
    const groups = groupByDay(items, (e) => e.lastVisitAt, now)
    expect(groups).toHaveLength(1)
    expect(groups[0]?.label).toBe('更早')
  })
})
