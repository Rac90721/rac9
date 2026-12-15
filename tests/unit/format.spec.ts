import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { formatCents, formatDateTime, formatTime, maskPhone, parseTime, relativeTime } from '@/utils/format'

describe('formatCents：分转元', () => {
  it('常规金额', () => {
    expect(formatCents(1200)).toBe('¥12.00')
    expect(formatCents(1005)).toBe('¥10.05')
    expect(formatCents(0)).toBe('¥0.00')
  })

  it('千分位', () => {
    expect(formatCents(100000000)).toBe('¥1,000,000.00')
  })

  it('负数（退款场景）', () => {
    expect(formatCents(-1200)).toBe('-¥12.00')
  })

  it('无效值返回 --', () => {
    expect(formatCents(null)).toBe('--')
    expect(formatCents(undefined)).toBe('--')
    expect(formatCents(Number.NaN)).toBe('--')
  })

  it('precision=0 标签场景', () => {
    expect(formatCents(1000, { precision: 0 })).toBe('¥10')
  })

  it('不带符号', () => {
    expect(formatCents(1200, { showSymbol: false })).toBe('12.00')
  })
})

describe('parseTime / formatTime：两种时间格式兼容', () => {
  it('ISO 字符串（无时区，后端 DATETIME 形态）', () => {
    const d = parseTime('2026-12-08T11:00:00.123')
    expect(d).not.toBeNull()
    expect(formatTime('2026-12-08T11:00:00.123')).toBe('2026-12-08 11:00')
  })

  it('毫秒时间戳（位置域形态）', () => {
    const ms = dayjs('2026-12-08 11:00:00').valueOf()
    expect(formatTime(ms)).toBe('2026-12-08 11:00')
  })

  it('Date / Dayjs 输入', () => {
    const date = new Date('2026-12-08T11:00:00')
    expect(formatTime(date)).toBe('2026-12-08 11:00')
    expect(formatTime(dayjs(date))).toBe('2026-12-08 11:00')
  })

  it('无效输入返回 --', () => {
    expect(formatTime(null)).toBe('--')
    expect(formatTime(undefined)).toBe('--')
    expect(formatTime('')).toBe('--')
    expect(formatTime('not-a-date')).toBe('--')
    expect(formatTime(Number.NaN)).toBe('--')
  })
})

describe('relativeTime：相对时间', () => {
  const now = dayjs('2026-12-08 12:00:00').valueOf()

  it('1 分钟内为刚刚', () => {
    expect(relativeTime(now - 30_000, now)).toBe('刚刚')
  })

  it('分钟/小时/天档位', () => {
    expect(relativeTime(now - 5 * 60_000, now)).toBe('5分钟前')
    expect(relativeTime(now - 3 * 3_600_000, now)).toBe('3小时前')
    expect(relativeTime(now - 2 * 24 * 3_600_000, now)).toBe('2天前')
  })

  it('昨天显示昨天 HH:mm', () => {
    expect(relativeTime(now - 24 * 3_600_000, now)).toBe('昨天 12:00')
  })

  it('超过 7 天显示日期', () => {
    expect(relativeTime(now - 10 * 24 * 3_600_000, now)).toBe('2026-11-28')
  })

  it('无效输入返回 --', () => {
    expect(relativeTime(null)).toBe('--')
  })
})

describe('maskPhone：手机号脱敏', () => {
  it('合法手机号', () => {
    expect(maskPhone('13800000001')).toBe('138****0001')
  })

  it('非法输入原样返回', () => {
    expect(maskPhone('12345')).toBe('12345')
    expect(maskPhone('')).toBe('')
  })
})

describe('formatDateTime：绝对下单时间（批次 3）', () => {
  it('本年内：MM-DD HH:mm', () => {
    expect(formatDateTime('2026-12-15T09:30:00')).toBe('12-15 09:30')
  })

  it('跨年自动含年份', () => {
    expect(formatDateTime('2025-11-02T08:05:00')).toBe('2025-11-02 08:05')
  })

  it('非法输入返回 --', () => {
    expect(formatDateTime('')).toBe('--')
    expect(formatDateTime(null)).toBe('--')
    expect(formatDateTime('not-a-date')).toBe('--')
  })
})
