import { computed, type Ref } from 'vue'
import { useRequest } from '@/api/useRequest'
import { getOrderDetail } from '@/api/order'
import { getOrderTracking } from '@/api/tracking'
import { usePolling } from '@/hooks/usePolling'
import { FulfillType, fulfillTypeOf, isOrderFinished } from '@/constants/enums'
import { distanceMeters, formatDistance, parseGeoString } from '@/utils/geo'
import type { OrderDetail } from '@/types/order'
import type { LocationPoint, TrackingSnapshot } from '@/types/tracking'

/** 跟踪时间轴节点（配送/自取共用结构） */
export interface DeliveryTrackNode {
  key: string
  text: string
  /** 格式化后的时间（formatTime）；无对应事件时为 undefined */
  time?: string
  done: boolean
}

/** 任务状态推进顺序（后置态蕴含前置态） */
const TASK_STATE_ORDER = ['ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'DELIVERED'] as const

function taskStateIndex(status: string): number {
  return TASK_STATE_ORDER.indexOf(status as (typeof TASK_STATE_ORDER)[number])
}

/** 在时间轴事件中找指定动作的发生时间（ISO 字符串，交由展示层格式化） */
function eventTimeOf(detail: OrderDetail, action: string): string | undefined {
  const event = detail.timeline.find((t) => t.action === action)
  return event?.createdAt
}

/**
 * 配送跟踪数据 hook：
 * - 详情（交付点/时段/收货码/承诺送达窗/时间轴）+ tracking 快照（位置/任务状态）
 * - 进行中每 10s 轮询 tracking（复用 usePolling：in-flight 节流 + 页面隐藏暂停）；
 *   弱网/500 静默重试——api 层 silent 不弹 Toast，useRequest 失败不抛错，
 *   仅写入 error 状态（页面保留上次数据），下次 tick 自动再试。
 * - 终态自动停轮询（enabled 计算）。
 * - takeType（批次 3）：后端 V4.1 起订单详情含 take_type 快照；缺省/非法值回落 DELIVERY。
 */
export function useDeliveryTrack(orderId: number | Ref<number>) {
  const id = computed(() => (typeof orderId === 'number' ? orderId : orderId.value))

  // ---------- 数据源 ----------
  const { data: detail, loading, error, refresh: refreshDetail } = useRequest(getOrderDetail, {
    defaultParams: () => [id.value],
    refreshDeps: [id],
  })

  const {
    data: tracking,
    error: trackingError,
    run: fetchTracking,
  } = useRequest(getOrderTracking, { manual: true })

  const orderStatus = computed(() => detail.value?.order.status ?? '')
  const finished = computed(() => isOrderFinished(orderStatus.value))

  // 进行中每 10s 轮询位置快照（静默：失败不弹 Toast，下次 tick 自动重试）
  usePolling(() => fetchTracking(id.value, { silent: true }), {
    intervalMs: 10_000,
    enabled: computed(() => detail.value !== undefined && !finished.value),
    immediate: true,
  })

  // ---------- 模式 ----------
  const takeType = computed<FulfillType>(() => fulfillTypeOf(detail.value?.order.takeType))
  const isDelivery = computed(() => takeType.value === FulfillType.DELIVERY)

  // ---------- 核心状态文案 ----------
  const STATUS_TEXT: Record<string, string> = {
    PENDING_PAYMENT: '等待支付',
    PENDING_ACCEPT: '等待商家接单',
    PREPARING: '备餐中',
    READY_FOR_PICKUP: '等待骑手取餐',
    DELIVERING: '骑手配送中',
    DELIVERED: '已送达',
    CANCELLED: '订单已取消',
    TERMINATED: '订单已终止',
  }
  const statusText = computed(() => {
    // 自取单：备好即取餐（无骑手环节）
    if (!isDelivery.value && orderStatus.value === 'READY_FOR_PICKUP') return '备餐完成，请取餐'
    return STATUS_TEXT[orderStatus.value] ?? orderStatus.value
  })

  /** 顶部「预计送达」：promise_window（如 11:00-11:30）；非进行中不展示 */
  const promiseWindow = computed(() => {
    if (finished.value) return undefined
    return detail.value?.order.promiseWindow ?? undefined
  })

  // ---------- 配送时间轴（taskStatus + timeline 事件推导） ----------
  const taskStatus = computed(
    () => tracking.value?.taskStatus ?? detail.value?.deliveryTask?.status ?? '',
  )

  const deliveryNodes = computed<DeliveryTrackNode[]>(() => {
    const idx = taskStateIndex(taskStatus.value)
    return [
      {
        key: 'ASSIGNED',
        text: '已指派骑手',
        time: eventTimeOf(detail.value as OrderDetail, 'ASSIGN_RIDER'),
        done: idx >= 0,
      },
      {
        key: 'ACCEPTED',
        text: '骑手已接单（前往档口）',
        // 后端无 accepted_at 时间字段：仅状态，不展示时间
        done: idx >= 1,
      },
      {
        key: 'PICKED_UP',
        text: '骑手已取餐（配送中）',
        time: eventTimeOf(detail.value as OrderDetail, 'PICKED_UP'),
        done: idx >= 2,
      },
      {
        key: 'DELIVERED',
        text: '送达核销',
        time: eventTimeOf(detail.value as OrderDetail, 'DELIVERED'),
        done: idx >= 3,
      },
    ]
  })

  // ---------- 自取时间轴（批次 3 已启用：订单状态驱动备餐进度） ----------
  const pickupNodes = computed<DeliveryTrackNode[]>(() => {
    const status = orderStatus.value
    const active = status !== 'PENDING_PAYMENT' && status !== 'CANCELLED' && status !== 'TERMINATED'
    const preparing = ['PREPARING', 'READY_FOR_PICKUP', 'DELIVERING', 'DELIVERED'].includes(status)
    const ready = ['READY_FOR_PICKUP', 'DELIVERING', 'DELIVERED'].includes(status)
    return [
      { key: 'ACCEPTED', text: '商家已接单', done: active },
      { key: 'PREPARING', text: '制作中', done: preparing },
      { key: 'READY', text: '待取餐（凭取餐码取餐）', done: ready },
    ]
  })

  // ---------- 骑手位置 ----------
  const riderPoint = computed<LocationPoint | null>(() => tracking.value?.point ?? null)

  /** 位置是否过期（point.stale / ageSeconds>30；point 缺失且 sharing 时顶层 stale） */
  const locationStale = computed(() => {
    const snapshot = tracking.value as TrackingSnapshot | undefined
    if (!snapshot) return false
    if (riderPoint.value) return riderPoint.value.stale || riderPoint.value.ageSeconds > 30
    return snapshot.stale ?? false
  })

  /** 位置状态文案（补充要求 2：友好提示） */
  const locationStatusText = computed(() => {
    const snapshot = tracking.value as TrackingSnapshot | undefined
    if (!snapshot?.sharing) return undefined
    if (!riderPoint.value) return '骑手位置暂时不可用'
    if (locationStale.value) return '骑手位置更新有延迟'
    return undefined
  })

  /** 骑手距交付点距离文案（"约 850m"；坐标异常时 undefined → UI 隐藏） */
  const riderDistanceText = computed(() => {
    const point = riderPoint.value
    const geo = detail.value?.order.deliveryPointGeo
    if (!point || !geo) return undefined
    const target = parseGeoString(geo)
    if (!target) return undefined
    const meters = distanceMeters({ lng: point.lng, lat: point.lat }, target)
    return formatDistance(meters)
  })

  return {
    // 数据源
    detail,
    loading,
    error,
    tracking,
    trackingError,
    refreshDetail,
    // 派生
    takeType,
    isDelivery,
    orderStatus,
    finished,
    statusText,
    promiseWindow,
    deliveryNodes,
    pickupNodes,
    riderPoint,
    locationStale,
    locationStatusText,
    riderDistanceText,
  }
}
