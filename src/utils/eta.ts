/**
 * 「到楼时刻」纯函数（v5 签名件 1 · 可单测）。
 *
 * 差异点：大平台给「约 35 分钟」这种模糊区间；校园场景的交付点是**固定楼栋**，
 * 所以直接给可执行的时刻 —— 「11:52 送到 · 3 号楼」。
 * 全部入参非法时返回 null / '--:--'，不抛错（页面永远渲染 `.eta-clock`）。
 */
import dayjs from 'dayjs'

/** 备餐默认分钟（档口出餐） */
export const DEFAULT_PREP_MINUTES = 7
/** 骑行均速（米/分钟）：15km/h ≈ 250 m/min（与 utils/amap 同口径） */
const RIDE_METERS_PER_MINUTE = 250

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/**
 * 现在 + etaMinutes → 到楼时刻（`HH:mm`）；任一入参非法/负值 → null。
 */
export function arriveAt(nowMs: number, etaMinutes: number | null | undefined): string | null {
  if (!isFiniteNumber(nowMs)) return null
  if (!isFiniteNumber(etaMinutes) || etaMinutes < 0) return null
  return dayjs(nowMs + Math.round(etaMinutes) * 60_000).format('HH:mm')
}

/** `HH:mm` 归一（非法 / 空 → null；`H:mm` 也接受） */
export function normalizeClockTime(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const matched = value.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!matched) return null
  const hour = Number(matched[1])
  const minute = Number(matched[2])
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export interface EtaTextInput {
  /** 当前时刻（毫秒）；缺省取 Date.now() */
  nowMs?: number
  /** 预计送达分钟数（相对现在）；null/undefined → 用 fallbackTime */
  etaMinutes?: number | null
  /** 交付点名称（如「3 号楼」）；空 → 文案不带楼栋 */
  point?: string | null
  /** 兜底时刻（`HH:mm`，如订单时段末 / 承诺时间） */
  fallbackTime?: string | null
}

export interface EtaText {
  /** 到楼时刻 `HH:mm`，全无数据时 `--:--` */
  time: string
  /** 完整文案（含楼栋时：「11:52 送到 · 3 号楼」） */
  text: string
}

/**
 * 到楼时刻文案：优先 etaMinutes 推演 → fallbackTime → `--:--`（仍返回结构，页面不乱）。
 */
export function etaTextOf(input: EtaTextInput): EtaText {
  const nowMs = isFiniteNumber(input.nowMs) ? input.nowMs : Date.now()
  const time =
    arriveAt(nowMs, input.etaMinutes) ?? normalizeClockTime(input.fallbackTime) ?? '--:--'
  const point = typeof input.point === 'string' ? input.point.trim() : ''
  return { time, text: point ? `${time} 送到 · ${point}` : `${time} 送到` }
}

export interface EstimateEtaInput {
  /** 备餐分钟（默认 7） */
  prepMinutes?: number
  /** 直线距离（米）；非法/缺省视为无距离信息 */
  distanceM?: number | null
}

/**
 * 估算总 ETA（分钟）= 备餐 + 骑行。
 * 无有效距离时直接返回备餐分钟（校园默认 7+12=19 分钟的场景由页面传 rideMinutes）。
 */
export function estimateEtaMinutes(input: EstimateEtaInput = {}): number {
  const prep = isFiniteNumber(input.prepMinutes) && input.prepMinutes >= 0 ? input.prepMinutes : DEFAULT_PREP_MINUTES
  const distance = input.distanceM
  if (!isFiniteNumber(distance) || distance <= 0) return Math.round(prep)
  return Math.round(prep + Math.max(1, distance / RIDE_METERS_PER_MINUTE))
}

/**
 * 时段（`HH:mm-HH:mm`）→ 距末端的剩余分钟（`nowMs` 基准）。
 * - 时段非法 → null
 * - 末端已过 → 0（页面按「已超时」处理）
 * - 跨零点（末 < 起）按次日末端处理
 */
export function etaMinutesFromWindow(
  timeWindow: string | null | undefined,
  nowMs: number | null | undefined,
): number | null {
  if (typeof timeWindow !== 'string') return null
  const parts = timeWindow.split('-')
  if (parts.length !== 2) return null
  const start = normalizeClockTime(parts[0])
  const end = normalizeClockTime(parts[1])
  if (!start || !end) return null

  const base = isFiniteNumber(nowMs) ? nowMs : Date.now()
  const [endHour, endMinute] = end.split(':').map(Number)
  const endAt = dayjs(base).hour(endHour).minute(endMinute).second(0).millisecond(0)
  let endMs = endAt.valueOf()
  const [startHour, startMinute] = start.split(':').map(Number)
  const startMs = dayjs(base).hour(startHour).minute(startMinute).second(0).millisecond(0).valueOf()
  // 跨零点时段（如 23:30-00:30）：末端顺延到次日
  if (endMs < startMs) endMs += 24 * 60 * 60_000
  const diffMinutes = Math.round((endMs - base) / 60_000)
  return diffMinutes > 0 ? diffMinutes : 0
}
