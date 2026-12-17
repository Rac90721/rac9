import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import {
  COMPENSATE_CENTS,
  LATE_THRESHOLD_MINUTES,
  atBizClock,
  deliveredAtOfTimeline,
  isPromiseLate,
  promiseStateOf,
  promiseWindowOf,
  promiseWindowRange,
} from '@/utils/promise'

/** 业务日期次日，承诺窗 11:00-11:30（与 mock 订单一致） */
const BIZ = '2026-12-18'
const TODAY_AFTERNOON = dayjs('2026-12-17T14:23:00').valueOf()

describe('promiseWindowOf / atBizClock：业务日期 + 时段 → 时间戳', () => {
  it('承诺窗优先，缺失回退配送时段；都为空 → null', () => {
    expect(promiseWindowOf({ promiseWindow: '11:00-11:30', timeWindow: '12:00-12:30' })).toBe('11:00-11:30')
    expect(promiseWindowOf({ promiseWindow: null, timeWindow: '12:00-12:30' })).toBe('12:00-12:30')
    expect(promiseWindowOf({ promiseWindow: '', timeWindow: '' })).toBeNull()
  })

  it('业务日期 11:30 → 该日 11:30 的时间戳（不是今天）', () => {
    expect(atBizClock(BIZ, '11:30')).toBe(dayjs('2026-12-18T11:30:00').valueOf())
    expect(atBizClock('2026-12-18', '9:05')).toBe(dayjs('2026-12-18T09:05:00').valueOf())
  })

  it('非法日期 / 非法时刻 / 缺参 → null', () => {
    expect(atBizClock(null, '11:30')).toBeNull()
    expect(atBizClock(BIZ, '25:00')).toBeNull()
    expect(atBizClock(BIZ, 'abc')).toBeNull()
    expect(atBizClock('not-a-date', '11:30')).toBeNull()
  })

  it('窗口起止（秒/毫秒归零）', () => {
    expect(promiseWindowRange({ bizDate: BIZ, promiseWindow: '11:00-11:30' })).toEqual({
      startMs: dayjs('2026-12-18T11:00:00').valueOf(),
      endMs: dayjs('2026-12-18T11:30:00').valueOf(),
    })
    expect(promiseWindowRange({ bizDate: null, timeWindow: '11:00-11:30' })).toEqual({
      startMs: null,
      endMs: null,
    })
  })
})

describe('promiseStateOf：D-01 误报修复（未送达绝不报「已赔付」）', () => {
  const base = { bizDate: BIZ, promiseWindow: '11:00-11:30', timeWindow: '11:00-11:30' }

  it('下午打开（今日 14:23）持单未送达 → protecting（原实现误报 late）', () => {
    expect(promiseStateOf({ ...base, status: 'PENDING_ACCEPT', now: TODAY_AFTERNOON })).toBe('protecting')
    expect(isPromiseLate({ ...base, status: 'PENDING_ACCEPT', now: TODAY_AFTERNOON })).toBe(false)
  })

  it('进行中各态（待支付/备餐/待取餐/配送中）均为 protecting', () => {
    for (const status of ['PENDING_PAYMENT', 'PREPARING', 'READY_FOR_PICKUP', 'DELIVERING']) {
      expect(promiseStateOf({ ...base, status, now: TODAY_AFTERNOON })).toBe('protecting')
    }
  })

  it('已取消 → protecting（不承诺赔付）', () => {
    expect(promiseStateOf({ ...base, status: 'CANCELLED', now: TODAY_AFTERNOON })).toBe('protecting')
  })

  it('已送达且送达时刻晚于承诺窗末端 → late（已赔付）', () => {
    const deliveredAt = dayjs('2026-12-18T11:52:00').valueOf()
    expect(promiseStateOf({ ...base, status: 'DELIVERED', deliveredAt })).toBe('late')
    expect(isPromiseLate({ ...base, status: 'DELIVERED', deliveredAt })).toBe(true)
  })

  it('已送达但准时（送达 ≤ 窗末端）→ protecting（准时送达无赔付）', () => {
    const deliveredAt = dayjs('2026-12-18T11:12:00').valueOf()
    expect(promiseStateOf({ ...base, status: 'DELIVERED', deliveredAt })).toBe('protecting')
  })

  it('已送达但无送达时刻：按当前时刻与业务日期窗口比较（隔日必为 late）', () => {
    expect(promiseStateOf({ ...base, status: 'DELIVERED', now: TODAY_AFTERNOON })).toBe('protecting')
    const nextDay = dayjs('2026-12-19T09:00:00').valueOf()
    expect(promiseStateOf({ ...base, status: 'DELIVERED', now: nextDay })).toBe('late')
  })

  it('缺业务日期或时段 → unknown（页面按保障中展示，不报错）', () => {
    expect(promiseStateOf({ status: 'DELIVERING', bizDate: null, promiseWindow: '11:00-11:30' })).toBe('unknown')
    expect(promiseStateOf({ status: 'DELIVERING', bizDate: BIZ, promiseWindow: null, timeWindow: null })).toBe('unknown')
  })

  it('常量口径：超时阈值 10 分钟、赔付 ¥3', () => {
    expect(LATE_THRESHOLD_MINUTES).toBe(10)
    expect(COMPENSATE_CENTS).toBe(300)
  })
})

describe('deliveredAtOfTimeline：从时间轴取送达时刻', () => {
  it('取 DELIVERED 节点的 created_at（多条取最新）', () => {
    const timeline = [
      { action: 'CREATE', createdAt: '2026-12-18T10:00:00' },
      { action: 'DELIVERED', createdAt: '2026-12-18T11:52:00' },
      { action: 'DELIVERED', createdAt: '2026-12-18T11:58:00' },
    ]
    expect(deliveredAtOfTimeline(timeline)).toBe(dayjs('2026-12-18T11:58:00').valueOf())
  })

  it('无送达节点 / 空 / null → null', () => {
    expect(deliveredAtOfTimeline([{ action: 'CREATE', createdAt: '2026-12-18T10:00:00' }])).toBeNull()
    expect(deliveredAtOfTimeline([])).toBeNull()
    expect(deliveredAtOfTimeline(null)).toBeNull()
  })
})
