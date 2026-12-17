/**
 * 「出餐站牌」纯函数（v5 签名件 2 · 可单测）。
 *
 * 把订单状态机的黑箱状态（"商家处理中"）翻译成校园食堂叫号牌式的 5 站：
 * 档口备餐 → 已出餐 → 骑手取餐 → 在路上 → 到楼，每站带 `HH:mm` 时间戳。
 * 与 hooks/useDeliveryTrack 的既有节点并存（不删旧时间轴）。
 */
import dayjs from 'dayjs'

export type StationState = 'done' | 'active' | 'todo'

export interface StationNode {
  /** 站点稳定键（用于测试与样式） */
  key: string
  /** 站点名 */
  label: string
  /** `HH:mm` 时间戳（已完成=实际时刻，未到=推演时刻） */
  time: string
  state: StationState
  /** 当前站的一句话人话（非当前站为空串） */
  hint: string
}

/** 站牌定义（固定 5 站） */
export const STATIONS: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'prepare', label: '档口备餐' },
  { key: 'ready', label: '已出餐' },
  { key: 'pickup', label: '骑手取餐' },
  { key: 'onway', label: '在路上' },
  { key: 'arrive', label: '到楼' },
]

export interface StationTimes {
  /** 接单时刻（站 0 起点） */
  acceptedAt?: number | string | null
  /** 出餐时刻（站 1） */
  preparedAt?: number | string | null
  /** 骑手取餐时刻（站 2） */
  pickedAt?: number | string | null
  /** 送达时刻（站 4） */
  deliveredAt?: number | string | null
}

export interface StationBoardInput {
  /** 订单状态：PENDING_PAYMENT/PENDING_ACCEPT/PREPARING/READY_FOR_PICKUP/DELIVERING/DELIVERED/CANCELLED */
  status: string
  /** 配送任务状态（DELIVERING 时区分 2/3 站）：PICKED_UP / ON_WAY */
  taskStatus?: string | null
  /** 当前时刻（毫秒），缺省 Date.now() */
  nowMs?: number
  /** 备餐分钟（默认 7） */
  pickupMinutes?: number
  /** 全程配送分钟（默认 12） */
  rideMinutes?: number
  /** 订单节点实际时刻（有则优先用） */
  times?: StationTimes
}

export interface StationBoardView {
  /** 当前站索引；CANCELLED 时为 -1（无 active 站，全灰） */
  activeIndex: number
  /** 已取消（站牌整体置灰） */
  cancelled: boolean
  stations: StationNode[]
}

function toMs(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Date.parse(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function clampMinutes(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return fallback
  return Math.min(value, 240)
}

/** 状态 → 当前站索引（CANCELLED 返回 -1） */
export function stationIndexOf(status: string, taskStatus?: string | null): number {
  switch (status) {
    case 'READY_FOR_PICKUP':
      return 1
    case 'DELIVERING':
      // 骑手已取餐 = 站 2；在路上 = 站 3（未知任务状态按已取餐处理）
      return taskStatus === 'ON_WAY' ? 3 : 2
    case 'DELIVERED':
      return 4
    case 'CANCELLED':
      return -1
    case 'PENDING_PAYMENT':
    case 'PENDING_ACCEPT':
    case 'PREPARING':
    default:
      return 0
  }
}

const HINTS: Record<number, (time: string) => string> = {
  0: (time) => `档口正在备餐，预计 ${time} 出餐`,
  1: (time) => `已出餐，骑手 ${time} 前到店取餐`,
  2: (time) => `骑手已取餐，预计 ${time} 到楼`,
  3: (time) => `骑手正在路上，预计 ${time} 到楼`,
  4: () => '已送达交付点，请及时取餐',
}

/**
 * 生成站牌视图：固定 5 站 + 每站 `HH:mm` + 当前站高亮。
 * 时间戳口径：已完成站取实际时刻（有 times 时），未到站用推演时刻（now + 备餐/骑行偏移）。
 */
export function stationBoardOf(input: StationBoardInput): StationBoardView {
  const nowMs = typeof input.nowMs === 'number' && Number.isFinite(input.nowMs) ? input.nowMs : Date.now()
  const prep = clampMinutes(input.pickupMinutes, 7)
  const ride = clampMinutes(input.rideMinutes, 12)
  const activeIndex = stationIndexOf(input.status, input.taskStatus)
  const cancelled = input.status === 'CANCELLED'

  // 推演时刻（分钟偏移）：站 0 起点 → 站 1/2 出餐取餐 → 站 3 在途 40% → 站 4 到楼
  const offsets = [0, prep, prep, Math.round(prep + ride * 0.4), prep + ride]
  const estimated = offsets.map((minutes) => nowMs + minutes * 60_000)
  const times = input.times ?? {}
  const actual: Array<number | null> = [
    toMs(times.acceptedAt),
    toMs(times.preparedAt),
    toMs(times.pickedAt),
    null,
    toMs(times.deliveredAt),
  ]

  const stations: StationNode[] = STATIONS.map((station, index) => {
    const at = actual[index] ?? estimated[index]
    const state: StationState = cancelled
      ? 'todo'
      : index < activeIndex
        ? 'done'
        : index === activeIndex
          ? 'active'
          : 'todo'
    return {
      key: station.key,
      label: station.label,
      time: dayjs(at).format('HH:mm'),
      state,
      hint: !cancelled && index === activeIndex ? HINTS[index]?.(dayjs(at).format('HH:mm')) ?? '' : '',
    }
  })

  return { activeIndex, cancelled, stations }
}

/** 当前站气泡文案（无 active 站时给取消说明） */
export function stationHintOf(view: StationBoardView): string {
  if (view.cancelled) return '订单已取消'
  return view.stations[view.activeIndex]?.hint ?? ''
}
