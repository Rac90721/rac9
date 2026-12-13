import { describe, expect, it } from 'vitest'
import { buildTimeGrid, dayLabelOf, snapToSlotWindow } from '@/utils/timeslot'
import type { DeliverySlot } from '@/types/browse'

/** 造两个窗口：今天（已过）与明天（可选） */
function makeSlots(): DeliverySlot[] {
  const today = '2026-12-13'
  const tomorrow = '2026-12-14'
  const base = {
    campusQuota: 6,
    campusReserved: 1,
    campusStatus: 'OPEN',
    shopQuota: 10,
    shopReserved: 2,
    shopStatus: 'OPEN',
  }
  return [
    { campusSlotId: 1, shopSlotId: 11, bizDate: today, timeWindow: '10:00-10:30', ...base },
    { campusSlotId: 2, shopSlotId: 12, bizDate: tomorrow, timeWindow: '11:00-11:30', ...base },
    { campusSlotId: 3, shopSlotId: 13, bizDate: tomorrow, timeWindow: '11:30-12:00', ...base },
  ]
}

describe('buildTimeGrid：15 分钟颗粒 + 跨天边界', () => {
  it('核心边界：今天 23:50 → 今天窗口全部禁用、明天可选（验收重点）', () => {
    const now = new Date('2026-12-13T23:50:00')
    const grid = buildTimeGrid(makeSlots(), now)
    // 今天 10:00 窗的 2 个刻度均已过期
    const todayOptions = grid.filter((o) => o.bizDate === '2026-12-13')
    expect(todayOptions).toHaveLength(2)
    expect(todayOptions.every((o) => !o.available)).toBe(true)
    // 明天 4 个刻度全部可选
    const tomorrowOptions = grid.filter((o) => o.bizDate === '2026-12-14')
    expect(tomorrowOptions).toHaveLength(4)
    expect(tomorrowOptions.every((o) => o.available)).toBe(true)
  })

  it('每 30 分钟窗拆 2 个 15 分钟刻度（起点、+15 分）', () => {
    const now = new Date('2026-12-13T08:00:00')
    const grid = buildTimeGrid(makeSlots(), now)
    const window1 = grid.filter((o) => o.window === '11:00-11:30')
    expect(window1.map((o) => o.time)).toEqual(['11:00', '11:15'])
  })

  it('满员窗口：其下刻度全部禁用', () => {
    const slots = makeSlots()
    slots[1] = { ...slots[1]!, campusQuota: 1, campusReserved: 1 } // 满员
    const now = new Date('2026-12-13T08:00:00')
    const grid = buildTimeGrid(slots, now)
    const full = grid.filter((o) => o.window === '11:00-11:30')
    expect(full.every((o) => !o.available)).toBe(true)
  })
})

describe('snapToSlotWindow：15 分钟 → 30 分钟窗映射', () => {
  it('刻度命中所在窗口', () => {
    const slots = makeSlots()
    expect(snapToSlotWindow({ bizDate: '2026-12-14', time: '11:00' }, slots)?.timeWindow).toBe(
      '11:00-11:30',
    )
    expect(snapToSlotWindow({ bizDate: '2026-12-14', time: '11:15' }, slots)?.timeWindow).toBe(
      '11:00-11:30',
    )
    expect(snapToSlotWindow({ bizDate: '2026-12-14', time: '11:30' }, slots)?.timeWindow).toBe(
      '11:30-12:00',
    )
  })

  it('无匹配返回 null', () => {
    expect(snapToSlotWindow({ bizDate: '2026-12-14', time: '23:45' }, makeSlots())).toBeNull()
    expect(snapToSlotWindow({ bizDate: '2026-12-15', time: '11:00' }, makeSlots())).toBeNull()
  })
})

describe('dayLabelOf：跨天标签', () => {
  const now = new Date('2026-12-13T23:50:00')

  it('今天/明天/后天', () => {
    expect(dayLabelOf('2026-12-13', now)).toBe('今天')
    expect(dayLabelOf('2026-12-14', now)).toBe('明天')
    expect(dayLabelOf('2026-12-15', now)).toBe('后天')
  })

  it('更远日期显示 MM-DD', () => {
    expect(dayLabelOf('2026-12-20', now)).toBe('12-20')
  })
})
