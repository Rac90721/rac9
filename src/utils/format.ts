/**
 * 展示层格式化工具（金额分→元 / 时间 / 相对时间 / 手机号脱敏）。
 * 后端时间两种格式混用（数据字典 §1.5）：ISO 字符串（无时区）与毫秒时间戳，
 * parseTime 统一兼容；无效输入一律返回 '--' 兜底。
 */
import dayjs, { type Dayjs } from 'dayjs'

// ==================== 金额 ====================

export interface FormatCentsOptions {
  /** 是否带 ¥ 符号 */
  showSymbol?: boolean
  /** 小数位：2 常规 / 0 标签场景 */
  precision?: 2 | 0
}

/**
 * 分 → 元字符串（千分位）。null/undefined/NaN 返回 '--'。
 * 例：formatCents(1005) → '¥10.05'；formatCents(null) → '--'
 */
export function formatCents(
  cents: number | null | undefined,
  options: FormatCentsOptions = {},
): string {
  const { showSymbol = true, precision = 2 } = options
  if (typeof cents !== 'number' || !Number.isFinite(cents)) return '--'
  const abs = Math.abs(cents)
  const yuan = Math.trunc(abs / 100).toLocaleString('en-US')
  const symbol = showSymbol ? '¥' : ''
  const sign = cents < 0 ? '-' : ''
  if (precision === 0) return `${sign}${symbol}${yuan}`
  const dec = String(abs % 100).padStart(2, '0')
  return `${sign}${symbol}${yuan}.${dec}`
}

// ==================== 时间 ====================

/** 统一解析：ISO 字符串（无时区）/ 毫秒时间戳 / Date / Dayjs；无效返回 null */
export function parseTime(value: string | number | Date | Dayjs | null | undefined): Dayjs | null {
  if (value === null || value === undefined || value === '') return null
  const d = dayjs(value)
  return d.isValid() ? d : null
}

/** 格式化时间；无效输入返回 '--' */
export function formatTime(
  value: string | number | Date | Dayjs | null | undefined,
  pattern = 'YYYY-MM-DD HH:mm',
): string {
  const d = parseTime(value)
  return d ? d.format(pattern) : '--'
}

/** 日期（yyyy-MM-dd） */
export function formatDate(value: string | number | Date | Dayjs | null | undefined): string {
  return formatTime(value, 'YYYY-MM-DD')
}

/** 绝对下单时间（批次 3：订单卡补全，MM-DD HH:mm；跨年自动含年份） */
export function formatDateTime(value: string | number | Date | Dayjs | null | undefined): string {
  const d = parseTime(value)
  if (!d) return '--'
  return d.format(d.year() === dayjs().year() ? 'MM-DD HH:mm' : 'YYYY-MM-DD HH:mm')
}

/**
 * 相对时间：刚刚 / n分钟前 / n小时前 / 昨天 HH:mm / n天前 / 超过 7 天显示日期。
 * 未来时间返回 '刚刚' 兜底。
 */
export function relativeTime(
  value: string | number | Date | Dayjs | null | undefined,
  now: Date | number = Date.now(),
): string {
  const d = parseTime(value)
  if (!d) return '--'
  const diffMs = dayjs(now).valueOf() - d.valueOf()
  if (diffMs < 0) return '刚刚'
  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes}分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}小时前`
  const days = Math.floor(hours / 24)
  if (days === 1) return `昨天 ${d.format('HH:mm')}`
  if (days <= 7) return `${days}天前`
  return d.format('YYYY-MM-DD')
}

// ==================== 其他 ====================

/** 手机号脱敏：138****0001；非法输入原样返回 */
export function maskPhone(phone: string): string {
  if (!/^1\d{10}$/.test(phone)) return phone
  return `${phone.slice(0, 3)}****${phone.slice(7)}`
}
