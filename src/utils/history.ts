/**
 * 历史记录纯函数（三期批次 A，全部可单测）。
 * - upsert：去重 + 短时窗口（只刷时间不增次）
 * - cap：上限截断（超出丢最旧）
 * - groupByDay：今天/昨天/近7天/更早 时间分组
 */
import dayjs from 'dayjs'
import type { DayGroupLabel } from '@/types/history'

/** 同一条目在窗口内的重复访问只刷新时间（默认 30s，防抖记录防膨胀） */
export const DEDUPE_WINDOW_MS = 30_000

export interface UpsertableEntry {
  lastVisitAt?: string
  visitCount?: number
  lastAt?: string
  count?: number
}

/**
 * 去重追加：按 keyOf 定位既有条目——
 * - 存在且距上次 < windowMs：仅刷新时间（count 不增）
 * - 存在但超窗 / 不存在：时间刷新 + count+1，插入最前
 * 返回新数组（不修改入参）。
 */
export function upsertEntry<T extends UpsertableEntry>(
  list: T[],
  item: T,
  keyOf: (entry: T) => unknown,
  now: number,
  windowMs: number = DEDUPE_WINDOW_MS,
): T[] {
  const key = keyOf(item)
  const index = list.findIndex((e) => keyOf(e) === key)
  const nowIso = dayjs(now).toISOString()
  if (index >= 0) {
    const existing = list[index]!
    const lastAt = existing.lastVisitAt ?? existing.lastAt ?? ''
    const lastMs = dayjs(lastAt).valueOf()
    const withinWindow = Number.isFinite(lastMs) && now - lastMs < windowMs
    const updated: T = {
      ...existing,
      lastVisitAt: existing.lastVisitAt !== undefined ? nowIso : undefined,
      lastAt: existing.lastAt !== undefined ? nowIso : undefined,
      visitCount:
        existing.visitCount !== undefined ? existing.visitCount + (withinWindow ? 0 : 1) : undefined,
      count: existing.count !== undefined ? existing.count + (withinWindow ? 0 : 1) : undefined,
    }
    const next = [...list]
    next.splice(index, 1)
    next.unshift(updated)
    return next
  }
  return [item, ...list]
}

/** 上限截断（超出丢最旧，保持时间序；恒返回新数组，保证 ref 赋值触发响应） */
export function capList<T>(list: T[], max: number): T[] {
  return list.slice(0, Math.min(max, list.length))
}

export interface DayGroup<T> {
  label: DayGroupLabel
  items: T[]
}

/**
 * 按时间分组：今天 / 昨天 / 近7天 / 更早（返回的分组恒全量覆盖输入）。
 * 时间字段优先 lastVisitAt，其次 lastAt/orderedAt。
 */
export function groupByDay<T>(
  items: T[],
  timeOf: (item: T) => string | undefined,
  now: number = Date.now(),
): DayGroup<T>[] {
  const startOfToday = dayjs(now).startOf('day')
  const startOfYesterday = startOfToday.subtract(1, 'day')
  const startOfWeek = startOfToday.subtract(6, 'day')
  const buckets: Record<DayGroupLabel, T[]> = { 今天: [], 昨天: [], 近7天: [], 更早: [] }
  for (const item of items) {
    const t = timeOf(item)
    const ms = t ? dayjs(t).valueOf() : Number.NaN
    if (!Number.isFinite(ms)) {
      buckets['更早'].push(item)
      continue
    }
    if (ms >= startOfToday.valueOf()) buckets['今天'].push(item)
    else if (ms >= startOfYesterday.valueOf()) buckets['昨天'].push(item)
    else if (ms >= startOfWeek.valueOf()) buckets['近7天'].push(item)
    else buckets['更早'].push(item)
  }
  return (['今天', '昨天', '近7天', '更早'] as DayGroupLabel[])
    .map((label) => ({ label, items: buckets[label] }))
    .filter((g) => g.items.length > 0)
}

/** 各类计数汇总（页面顶部统计） */
export function historyCountsOf(counts: Record<string, number>): { label: string; count: number }[] {
  return Object.entries(counts).map(([label, count]) => ({ label, count }))
}
