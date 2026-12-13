/**
 * 预定时间选择器纯函数（批次 B-4，可单测）。
 * 诚实口径：后端 delivery-slots 为 30 分钟窗口——15 分钟为 UI 颗粒度，
 * 每个 30 分钟窗拆 2 个 15 分钟刻度（起点、+15 分），提交映射回 30 分钟窗。
 */
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import type { DeliverySlot } from '@/types/browse'

// 自定义格式解析（'HH:mm' / 'YYYY-MM-DD HH:mm'）必需
dayjs.extend(customParseFormat)

export interface TimeSlotOption {
  /** 唯一键：YYYY-MM-DD HH:mm */
  key: string
  bizDate: string
  /** HH:mm（15 分钟颗粒） */
  time: string
  available: boolean
  /** 所属后端 30 分钟窗口 */
  window: string
}

/** 窗可用性（与 DeliverySlotSheet.availableOf 同口径） */
function slotAvailable(slot: DeliverySlot): boolean {
  if (slot.campusStatus !== 'OPEN') return false
  if (slot.shopSlotId === undefined || slot.shopStatus !== 'OPEN') return false
  const campusRemain = Math.max(0, slot.campusQuota - slot.campusReserved)
  const shopRemain = Math.max(0, (slot.shopQuota ?? 0) - (slot.shopReserved ?? 0))
  return campusRemain > 0 && shopRemain > 0
}

/**
 * 构建 15 分钟颗粒时间网格（跨天：今天/明天/后天…按 slots 实际日期）。
 * - 每 30 分钟窗拆 2 个刻度（起点、+15 分）
 * - 过期刻度（≤ now）禁用：覆盖「今天 23:50 选明天」边界——今天剩余刻度已过自动禁用，
 *   明天窗口正常可选
 * - 窗口不可用（满员/关闭）→ 其下刻度全部禁用
 */
export function buildTimeGrid(slots: DeliverySlot[], now: Date = new Date()): TimeSlotOption[] {
  const options: TimeSlotOption[] = []
  const sorted = [...slots].sort((a, b) =>
    a.bizDate === b.bizDate ? a.timeWindow.localeCompare(b.timeWindow) : a.bizDate.localeCompare(b.bizDate),
  )
  for (const slot of sorted) {
    const [start] = slot.timeWindow.split('-')
    if (!start) continue
    const available = slotAvailable(slot)
    for (const minuteOffset of [0, 15]) {
      const time = dayjs(start, 'HH:mm').add(minuteOffset, 'minute').format('HH:mm')
      const moment = dayjs(`${slot.bizDate} ${time}`, 'YYYY-MM-DD HH:mm')
      const expired = moment.valueOf() <= dayjs(now).valueOf()
      options.push({
        key: `${slot.bizDate} ${time}`,
        bizDate: slot.bizDate,
        time,
        available: available && !expired,
        window: slot.timeWindow,
      })
    }
  }
  return options
}

/**
 * 15 分钟刻度 → 映射回后端 30 分钟窗口（含该刻度的窗；刻度+15 仍在同一窗内）。
 * 未匹配 → null（调用方提示）。
 */
export function snapToSlotWindow(
  picked: Pick<TimeSlotOption, 'bizDate' | 'time'>,
  slots: DeliverySlot[],
): DeliverySlot | null {
  return (
    slots.find((slot) => {
      if (slot.bizDate !== picked.bizDate) return false
      const [start, end] = slot.timeWindow.split('-')
      if (!start || !end) return false
      return picked.time >= start && picked.time < end
    }) ?? null
  )
}

/** 今天/明天/后天标签（跨天 UI 文案） */
export function dayLabelOf(bizDate: string, now: Date = new Date()): string {
  const target = dayjs(bizDate, 'YYYY-MM-DD')
  const today = dayjs(now)
  const diff = target.startOf('day').diff(today.startOf('day'), 'day')
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === 2) return '后天'
  return target.format('MM-DD')
}
