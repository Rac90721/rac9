import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { STATIONS, stationBoardOf, stationHintOf, stationIndexOf } from '@/utils/station'

const NOW = dayjs('2026-12-17T11:00:00').valueOf()

describe('STATIONS：固定 5 站（v5 签名件 2）', () => {
  it('站数 = 5，key/label 齐全且唯一', () => {
    expect(STATIONS).toHaveLength(5)
    expect(new Set(STATIONS.map((s) => s.key)).size).toBe(5)
    for (const station of STATIONS) {
      expect(station.label.trim()).not.toBe('')
    }
  })
})

describe('stationIndexOf：订单状态 → 当前站索引', () => {
  it('PENDING_PAYMENT / PENDING_ACCEPT / PREPARING → 0（档口备餐）', () => {
    expect(stationIndexOf('PENDING_PAYMENT')).toBe(0)
    expect(stationIndexOf('PENDING_ACCEPT')).toBe(0)
    expect(stationIndexOf('PREPARING')).toBe(0)
  })

  it('READY_FOR_PICKUP → 1（已出餐）', () => {
    expect(stationIndexOf('READY_FOR_PICKUP')).toBe(1)
  })

  it('DELIVERING：PICKED_UP → 2（骑手取餐）/ ON_WAY → 3（在路上）/ 未知按 2', () => {
    expect(stationIndexOf('DELIVERING', 'PICKED_UP')).toBe(2)
    expect(stationIndexOf('DELIVERING', 'ON_WAY')).toBe(3)
    expect(stationIndexOf('DELIVERING')).toBe(2)
  })

  it('DELIVERED → 4（到楼）；CANCELLED → -1（无 active 站，整体置灰）', () => {
    expect(stationIndexOf('DELIVERED')).toBe(4)
    expect(stationIndexOf('CANCELLED')).toBe(-1)
  })
})

describe('stationBoardOf：站牌视图', () => {
  it('PREPARING：5 站，activeIndex=0，1 个 active、0 个 done，其余 todo', () => {
    const view = stationBoardOf({ status: 'PREPARING', nowMs: NOW })
    expect(view.stations).toHaveLength(5)
    expect(view.activeIndex).toBe(0)
    expect(view.cancelled).toBe(false)
    expect(view.stations.filter((s) => s.state === 'active')).toHaveLength(1)
    expect(view.stations[0].state).toBe('active')
    expect(view.stations.slice(1).every((s) => s.state === 'todo')).toBe(true)
  })

  it('DELIVERING + ON_WAY：0/1/2 已完成，第 3 站 active，第 4 站 todo', () => {
    const view = stationBoardOf({ status: 'DELIVERING', taskStatus: 'ON_WAY', nowMs: NOW })
    expect(view.activeIndex).toBe(3)
    expect(view.stations.map((s) => s.state)).toEqual(['done', 'done', 'done', 'active', 'todo'])
  })

  it('每站时间戳恒为 HH:mm（含推演时刻）', () => {
    const view = stationBoardOf({ status: 'PREPARING', nowMs: NOW, pickupMinutes: 7, rideMinutes: 12 })
    for (const station of view.stations) {
      expect(station.time).toMatch(/^\d{2}:\d{2}$/)
    }
    // 起点站 = 当前时刻；终点站 = now + 备餐 7 + 配送 12 = 11:19
    expect(view.stations[0].time).toBe('11:00')
    expect(view.stations[4].time).toBe('11:19')
  })

  it('订单节点实际时刻优先于推演（times 生效）', () => {
    const view = stationBoardOf({
      status: 'READY_FOR_PICKUP',
      nowMs: NOW,
      times: { preparedAt: dayjs('2026-12-17T10:42:00').valueOf() },
    })
    expect(view.stations[1].time).toBe('10:42')
  })

  it('当前站带一句人话提示（非当前站为空）', () => {
    const view = stationBoardOf({ status: 'DELIVERING', taskStatus: 'ON_WAY', nowMs: NOW })
    expect(view.stations[3].hint).toContain('骑手正在路上')
    expect(view.stations[0].hint).toBe('')
    expect(stationHintOf(view)).toContain('骑手正在路上')
  })

  it('CANCELLED：全 todo、activeIndex = -1、无 active 站（页面整块置灰）', () => {
    const view = stationBoardOf({ status: 'CANCELLED', nowMs: NOW })
    expect(view.cancelled).toBe(true)
    expect(view.activeIndex).toBe(-1)
    expect(view.stations.every((s) => s.state === 'todo')).toBe(true)
    expect(stationHintOf(view)).toBe('订单已取消')
  })
})
