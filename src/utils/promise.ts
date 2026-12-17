/**
 * 准时宝（超时必赔）判定纯函数（v5 R2 D-01 修复 · 可单测）。
 *
 * 修复的误报：旧实现只看「承诺送达窗的结束时刻（HH:mm）与**今天此刻**」比较，
 * 忽略订单的 `bizDate`（业务日期，通常次日）与订单状态 → 下午/晚间打开详情必现
 * 「已赔付 ¥3.00 · 已到账」的假凭证（时段不同结论还会翻转）。
 *
 * 口径（与 PRD US-11 对齐）：
 * - 赔付只看**已送达**的订单：`DELIVERED` 且（送达时刻 > 承诺窗末端）→ `late`（已赔付）
 * - 已送达但准时（送达时刻 ≤ 窗末端）→ `protecting`（准时送达，无赔付）
 * - 进行中 / 待支付 / 已取消一律 `protecting`（保障中，绝不提前报「已赔付」）
 * - 业务日期或时段缺失 → `unknown`（页面按「保障中」展示，不承诺也不报错）
 * 时间一律以 `bizDate` 为基准（不是今天），同屏与「配送时段 11:00-11:30」自洽。
 */
import dayjs from 'dayjs'

/** 超时阈值（分钟）：超过承诺窗末端 10 分钟触发赔付 */
export const LATE_THRESHOLD_MINUTES = 10
/** 赔付金额（分，¥3） */
export const COMPENSATE_CENTS = 300

export type PromiseState = 'protecting' | 'late' | 'unknown'

export interface PromiseInput {
  /** 业务日期 `YYYY-MM-DD` */
  bizDate?: string | null
  /** 承诺送达窗 `HH:mm-HH:mm`（优先生效） */
  promiseWindow?: string | null
  /** 配送时段 `HH:mm-HH:mm`（承诺窗缺失时的兜底） */
  timeWindow?: string | null
  /** 订单状态（PENDING_PAYMENT / … / DELIVERED / CANCELLED） */
  status: string
  /** 实际送达时刻（时间轴 DELIVERED 节点；可空） */
  deliveredAt?: number | string | null
  /** 当前时刻（毫秒），默认 Date.now() */
  now?: number
}

/** 取生效的时段字符串（承诺窗 > 配送时段） */
export function promiseWindowOf(input: Pick<PromiseInput, 'promiseWindow' | 'timeWindow'>): string | null {
  const promise = (input.promiseWindow ?? '').trim()
  if (promise) return promise
  const time = (input.timeWindow ?? '').trim()
  return time || null
}

/** `HH:mm` 归一（非法 → null） */
export function clockOf(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const matched = value.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!matched) return null
  const hour = Number(matched[1])
  const minute = Number(matched[2])
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/** 业务日期 + `HH:mm` → 时间戳（任一非法 → null） */
export function atBizClock(bizDate: string | null | undefined, clock: string | null | undefined): number | null {
  if (!bizDate) return null
  const normalized = clockOf(clock)
  if (!normalized) return null
  const base = dayjs(`${bizDate.trim()}T00:00:00`)
  if (!base.isValid()) return null
  const [hour, minute] = normalized.split(':').map(Number)
  return base.hour(hour).minute(minute).second(0).millisecond(0).valueOf()
}

/** 承诺窗起始 / 结束时刻（毫秒；时段非法返回 null） */
export function promiseWindowRange(input: Pick<PromiseInput, 'bizDate' | 'promiseWindow' | 'timeWindow'>): {
  startMs: number | null
  endMs: number | null
} {
  const window = promiseWindowOf(input)
  if (!window) return { startMs: null, endMs: null }
  const parts = window.split('-')
  if (parts.length !== 2) return { startMs: null, endMs: null }
  return {
    startMs: atBizClock(input.bizDate, parts[0]),
    endMs: atBizClock(input.bizDate, parts[1]),
  }
}

function toMs(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Date.parse(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** 从订单时间轴里取送达时刻（`DELIVERED` 节点；无则 null） */
export function deliveredAtOfTimeline(
  timeline: ReadonlyArray<{ action: string; createdAt: string }> | null | undefined,
): number | null {
  if (!timeline || timeline.length === 0) return null
  let latest: number | null = null
  for (const event of timeline) {
    if (event.action !== 'DELIVERED') continue
    const at = toMs(event.createdAt)
    if (at !== null && (latest === null || at > latest)) latest = at
  }
  return latest
}

/**
 * 准时宝状态：`late`（已赔付）/ `protecting`（保障中）/ `unknown`（无业务日期或时段）。
 * 只有已送达的订单才可能判 `late` —— 从根上消除「下午下单即显示已赔付」。
 */
export function promiseStateOf(input: PromiseInput): PromiseState {
  const endMs = promiseWindowRange(input).endMs
  if (endMs === null) return 'unknown'
  if (input.status !== 'DELIVERED') return 'protecting'
  const deliveredMs = toMs(input.deliveredAt)
  const compareMs = deliveredMs ?? (Number.isFinite(input.now) ? (input.now as number) : Date.now())
  return compareMs > endMs ? 'late' : 'protecting'
}

/** 是否已超时赔付（`promiseStateOf` 的布尔快捷方式） */
export function isPromiseLate(input: PromiseInput): boolean {
  return promiseStateOf(input) === 'late'
}
