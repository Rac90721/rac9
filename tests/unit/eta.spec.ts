import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import {
  DEFAULT_PREP_MINUTES,
  arriveAt,
  estimateEtaMinutes,
  etaMinutesFromWindow,
  etaTextOf,
  normalizeClockTime,
} from '@/utils/eta'

const NOW = dayjs('2026-12-17T11:00:00').valueOf()

describe('arriveAt：现在 + etaMinutes → 到楼时刻（v5 签名件 1）', () => {
  it('0 分钟 = 当前时刻', () => {
    expect(arriveAt(NOW, 0)).toBe('11:00')
  })

  it('15 分钟 → 11:15', () => {
    expect(arriveAt(NOW, 15)).toBe('11:15')
  })

  it('45 分钟 → 11:45', () => {
    expect(arriveAt(NOW, 45)).toBe('11:45')
  })

  it('跨小时进位', () => {
    expect(arriveAt(dayjs('2026-12-17T11:50:00').valueOf(), 15)).toBe('12:05')
  })

  it('非法入参（NaN / null / 负数）返回 null，不抛错', () => {
    expect(arriveAt(Number.NaN, 10)).toBeNull()
    expect(arriveAt(NOW, null)).toBeNull()
    expect(arriveAt(NOW, Number.NaN)).toBeNull()
    expect(arriveAt(NOW, -5)).toBeNull()
  })
})

describe('etaTextOf：文案（含楼栋 / 兜底时刻 / 全空）', () => {
  it('有 etaMinutes + 交付点 → 「11:52 送到 · 3 号楼」', () => {
    const nowMs = dayjs('2026-12-17T11:37:00').valueOf()
    const result = etaTextOf({ nowMs, etaMinutes: 15, point: '3 号楼' })
    expect(result.time).toBe('11:52')
    expect(result.text).toBe('11:52 送到 · 3 号楼')
    expect(result.text).toMatch(/\d{2}:\d{2}/)
  })

  it('无交付点 → 只写「送到」', () => {
    const result = etaTextOf({ nowMs: NOW, etaMinutes: 12, point: null })
    expect(result.text).toBe('11:12 送到')
  })

  it('etaMinutes 缺失时用 fallbackTime 兜底（订单时段末 / 承诺时间）', () => {
    const result = etaTextOf({ nowMs: NOW, etaMinutes: null, fallbackTime: '11:30', point: '3 号楼' })
    expect(result.time).toBe('11:30')
    expect(result.text).toBe('11:30 送到 · 3 号楼')
  })

  it('两者都缺失 → 仍返回结构，时间为 --:--（页面不整块消失）', () => {
    const result = etaTextOf({ nowMs: NOW, etaMinutes: null, fallbackTime: null })
    expect(result.time).toBe('--:--')
    expect(result.text).toBe('--:-- 送到')
  })
})

describe('normalizeClockTime：HH:mm 归一', () => {
  it('接受 H:mm 并补零；非法返回 null', () => {
    expect(normalizeClockTime('9:05')).toBe('09:05')
    expect(normalizeClockTime('11:52')).toBe('11:52')
    expect(normalizeClockTime('25:00')).toBeNull()
    expect(normalizeClockTime('11:60')).toBeNull()
    expect(normalizeClockTime('11点')).toBeNull()
    expect(normalizeClockTime(null)).toBeNull()
  })
})

describe('estimateEtaMinutes：备餐 + 骑行', () => {
  it('默认备餐 7 分钟；无距离时只返回备餐分钟', () => {
    expect(DEFAULT_PREP_MINUTES).toBe(7)
    expect(estimateEtaMinutes()).toBe(7)
    expect(estimateEtaMinutes({ distanceM: null })).toBe(7)
  })

  it('有距离按 250 m/min 折算骑行分钟（1000m → 4 分钟）', () => {
    expect(estimateEtaMinutes({ prepMinutes: 7, distanceM: 1000 })).toBe(11)
  })

  it('非法距离不产生 NaN', () => {
    expect(estimateEtaMinutes({ distanceM: Number.NaN })).toBe(7)
    expect(estimateEtaMinutes({ distanceM: -100 })).toBe(7)
  })
})

describe('etaMinutesFromWindow：时段 → 剩余分钟', () => {
  it('时段末端未到：按分钟差返回', () => {
    const nowMs = dayjs('2026-12-17T11:00:00').valueOf()
    expect(etaMinutesFromWindow('11:00-11:30', nowMs)).toBe(30)
  })

  it('末端已过 → 0（页面按已超时处理）', () => {
    const nowMs = dayjs('2026-12-17T12:00:00').valueOf()
    expect(etaMinutesFromWindow('11:00-11:30', nowMs)).toBe(0)
  })

  it('非法时段返回 null', () => {
    expect(etaMinutesFromWindow('', NOW)).toBeNull()
    expect(etaMinutesFromWindow('11:00', NOW)).toBeNull()
    expect(etaMinutesFromWindow('11:00-xx', NOW)).toBeNull()
    expect(etaMinutesFromWindow(null, NOW)).toBeNull()
  })

  it('跨零点时段（23:40-00:20）末端顺延到次日', () => {
    const nowMs = dayjs('2026-12-17T23:50:00').valueOf()
    expect(etaMinutesFromWindow('23:40-00:20', nowMs)).toBe(30)
  })
})
