/**
 * 7 天无理由退货纯函数（v6 N-02 / US-15 / D.4）。
 * - 准入：仅 RETAIL（便利店零售）且 supports7DayReturn 且 已签收 ≤ 7 天；
 * - 状态机：APPLIED → REVIEWING → APPROVED → RETURNING → RECEIVED → REFUNDED；
 *   分支：APPLIED → CANCELLED（用户撤销）/ REVIEWING → REJECTED；
 * - 催办冷却 5 分钟；退货地址常量（电话为占位号，非 11 位手机号）。
 */

export const RETURN_WINDOW_MS = 7 * 24 * 3600 * 1000
export const RETURN_WINDOW_DAYS = 7
export const RETURN_URGE_COOLDOWN_MS = 5 * 60 * 1000

/** 退货地址（常量；占位电话，非真实手机号） */
export const RETURN_WAREHOUSE = {
  name: '校园便利店退货仓 · 东区物流中心 3 号仓',
  receiver: '退货组',
  phone: '021-0000-3001',
} as const

/** 申请原因（5 选 1） */
export const RETURN_REASONS = [
  '不想要了',
  '商品与描述不符',
  '数量不对',
  '临时有事',
  '其他',
] as const

export type ReturnPickup = 'PICKUP' | 'SELF_SEND'

export const RETURN_PICKUP_TEXT: Record<ReturnPickup, string> = {
  PICKUP: '上门取件',
  SELF_SEND: '自寄',
}

export type ReturnStatus =
  | 'APPLIED'
  | 'REVIEWING'
  | 'APPROVED'
  | 'RETURNING'
  | 'RECEIVED'
  | 'REFUNDED'
  | 'CANCELLED'
  | 'REJECTED'

export const RETURN_STATUS_TEXT: Record<ReturnStatus, string> = {
  APPLIED: '申请已提交',
  REVIEWING: '商家审核中',
  APPROVED: '审核通过，等待退回',
  RETURNING: '退货中（待寄回 / 已取件）',
  RECEIVED: '商家已签收',
  REFUNDED: '退款已到账',
  CANCELLED: '已撤销申请',
  REJECTED: '审核未通过',
}

export interface ReturnEligibleOrder {
  id: number
  status: string
  /** 店铺快照（RETAIL + supports7DayReturn 才有资格） */
  shop?: {
    category?: string | null
    supports7DayReturn?: boolean
  } | null
  /** 签收时间（毫秒；来自时间轴 DELIVERED） */
  deliveredAt?: number | null
}

export interface ReturnEligibility {
  ok: boolean
  /** FOOD = 食品类不支持；WINDOW = 超过 7 天；STATUS = 未签收；UNKNOWN = 信息缺失 */
  reason?: 'FOOD' | 'WINDOW' | 'STATUS' | 'UNKNOWN'
  /** 已签收天数 */
  daysSince?: number
  /** 剩余可申请天数 */
  daysLeft?: number
}

/** 准入判定（7 天边界：6d23h 可申请，7d1h 不可） */
export function canApplyReturn(
  order: ReturnEligibleOrder | null | undefined,
  nowMs: number = Date.now(),
): ReturnEligibility {
  if (!order) return { ok: false, reason: 'UNKNOWN' }
  const shop = order.shop
  if (!shop || shop.category !== 'RETAIL' || shop.supports7DayReturn !== true) {
    return { ok: false, reason: 'FOOD' }
  }
  if (!['DELIVERED', 'COMPLETED'].includes(order.status)) {
    return { ok: false, reason: 'STATUS' }
  }
  const deliveredAt = order.deliveredAt
  if (typeof deliveredAt !== 'number' || !Number.isFinite(deliveredAt)) {
    return { ok: false, reason: 'UNKNOWN' }
  }
  const elapsed = nowMs - deliveredAt
  if (elapsed < 0) {
    return { ok: false, reason: 'UNKNOWN' }
  }
  const daysSince = Math.floor(elapsed / (24 * 3600 * 1000))
  if (elapsed > RETURN_WINDOW_MS) {
    return { ok: false, reason: 'WINDOW', daysSince, daysLeft: 0 }
  }
  const daysLeft = Math.ceil((RETURN_WINDOW_MS - elapsed) / (24 * 3600 * 1000))
  return { ok: true, daysSince, daysLeft }
}

export interface ReturnItem {
  skuId: number
  skuName: string
  qty: number
  priceCents: number
}

export interface ReturnRecord {
  /** 本地 id（路由参数） */
  id: string
  orderId: number
  status: ReturnStatus
  items: ReturnItem[]
  reason: string
  note: string
  pickup: ReturnPickup
  appliedAt: number
  reviewedAt: number | null
  approvedAt: number | null
  shippedAt: number | null
  receivedAt: number | null
  refundedAt: number | null
  cancelledAt: number | null
  urgedAt: number | null
  urgeCount: number
}

export interface CreateReturnInput {
  orderId: number
  items: ReturnItem[]
  reason: string
  note?: string
  pickup?: ReturnPickup
  nowMs?: number
  id?: string
}

const NEXT_STATUS: Record<string, ReturnStatus | undefined> = {
  APPLIED: 'REVIEWING',
  REVIEWING: 'APPROVED',
  APPROVED: 'RETURNING',
  RETURNING: 'RECEIVED',
  RECEIVED: 'REFUNDED',
}

/** 下一状态（终态/分支返回 undefined） */
export function nextReturnStatus(status: ReturnStatus): ReturnStatus | undefined {
  return NEXT_STATUS[status]
}

/** 模拟推进：推进一步并写时间戳（终态原样返回） */
export function advanceReturn(rec: ReturnRecord, nowMs: number): ReturnRecord {
  const next = NEXT_STATUS[rec.status]
  if (!next) return rec
  const out: ReturnRecord = { ...rec, status: next }
  if (next === 'REVIEWING') out.reviewedAt = nowMs
  if (next === 'APPROVED') out.approvedAt = nowMs
  if (next === 'RETURNING') out.shippedAt = nowMs
  if (next === 'RECEIVED') out.receivedAt = nowMs
  if (next === 'REFUNDED') out.refundedAt = nowMs
  return out
}

/** 撤销（仅 APPLIED 可撤销） */
export function cancelReturn(rec: ReturnRecord, nowMs: number): ReturnRecord {
  if (rec.status !== 'APPLIED') return rec
  return { ...rec, status: 'CANCELLED', cancelledAt: nowMs }
}

/** 催办冷却剩余毫秒（0 = 可催办） */
export function urgeRemainMsOf(rec: Pick<ReturnRecord, 'urgedAt'>, nowMs: number): number {
  if (rec.urgedAt === null || !Number.isFinite(rec.urgedAt)) return 0
  const remain = rec.urgedAt + RETURN_URGE_COOLDOWN_MS - nowMs
  return remain > 0 ? remain : 0
}

/** 催办（冷却中不改动；成功 +1 次数） */
export function urgeReturn(
  rec: ReturnRecord,
  nowMs: number,
): { record: ReturnRecord; ok: boolean; remainMs: number } {
  const remain = urgeRemainMsOf(rec, nowMs)
  if (remain > 0) return { record: rec, ok: false, remainMs: remain }
  return {
    record: { ...rec, urgedAt: nowMs, urgeCount: rec.urgeCount + 1 },
    ok: true,
    remainMs: 0,
  }
}

export interface ReturnTimelineNode {
  key: string
  label: string
  at: number | null
  done: boolean
  active: boolean
  note: string
}

const STATUS_INDEX: Record<ReturnStatus, number> = {
  APPLIED: 0,
  REVIEWING: 1,
  APPROVED: 2,
  RETURNING: 2,
  RECEIVED: 3,
  REFUNDED: 4,
  CANCELLED: -1,
  REJECTED: -1,
}

/** 进度时间轴（5 节点：申请提交 → 商家审核 → 退货中 → 商家签收 → 退款到账） */
export function returnTimelineOf(rec: ReturnRecord, pickup?: ReturnPickup): ReturnTimelineNode[] {
  const current = STATUS_INDEX[rec.status] ?? 0
  const nodes: Array<{ key: string; label: string; at: number | null; note: string }> = [
    { key: 'APPLIED', label: '申请提交', at: rec.appliedAt, note: `原因：${rec.reason || '未填写'}` },
    { key: 'REVIEWING', label: '商家审核', at: rec.reviewedAt, note: '商家 24 小时内审核' },
    {
      key: 'RETURNING',
      label: '退货中',
      at: rec.shippedAt ?? rec.approvedAt,
      note: (pickup ?? rec.pickup) === 'PICKUP' ? '上门取件已预约' : '自寄至退货仓',
    },
    { key: 'RECEIVED', label: '商家签收', at: rec.receivedAt, note: '快递/取件员送达退货仓' },
    { key: 'REFUNDED', label: '退款到账', at: rec.refundedAt, note: '原路退回 1–3 个工作日' },
  ]
  return nodes.map((n, idx) => ({
    ...n,
    done: current >= 0 && idx <= current,
    active: current >= 0 && idx === current,
  }))
}

/** 创建退货单（纯函数） */
export function createReturnOf(input: CreateReturnInput): ReturnRecord {
  const nowMs = typeof input.nowMs === 'number' ? input.nowMs : Date.now()
  const id = input.id ?? `rt-${nowMs.toString(36)}-${Math.floor(Math.random() * 1000)}`
  return {
    id,
    orderId: input.orderId,
    status: 'APPLIED',
    items: input.items.map((it) => ({ ...it })),
    reason: input.reason,
    note: (input.note ?? '').trim(),
    pickup: input.pickup ?? 'PICKUP',
    appliedAt: nowMs,
    reviewedAt: null,
    approvedAt: null,
    shippedAt: null,
    receivedAt: null,
    refundedAt: null,
    cancelledAt: null,
    urgedAt: null,
    urgeCount: 0,
  }
}
