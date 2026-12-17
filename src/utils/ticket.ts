/**
 * 服务工单纯函数（v5 N3 · 可单测；数据落 store/ticket.ts 的 localStorage）。
 *
 * 口径：本地 mock 演示级 —— 工单号本地生成（GD + yyMMdd + 4 位序号），
 * 受理即承诺 30 分钟首响；催办 5 分钟节流；超过承诺时效标记「已超时，可升级处理」。
 */
import dayjs from 'dayjs'

/** 承诺时效（分钟） */
export const TICKET_PROMISE_MINUTES = 30
/** 催办节流（毫秒） */
export const URGE_COOLDOWN_MS = 5 * 60_000

export type TicketStatus = 'PROCESSING' | 'RESOLVED'

export interface TicketNode {
  key: string
  label: string
  /** 节点时刻（毫秒） */
  at: number
  note: string
}

export interface Ticket {
  /** 本地 id（路由参数） */
  id: string
  /** 工单号：GD + yyMMdd + 4 位序号 */
  ticketNo: string
  orderId: number
  /** 工单类型（售后类型 / 咨询） */
  type: string
  reason: string
  status: TicketStatus
  createdAt: number
  /** 承诺首响截止时刻 */
  deadlineAt: number
  /** 当前处理人 */
  handler: string
  nodes: TicketNode[]
  /** 最近一次催办时刻（毫秒）；null = 未催办 */
  urgedAt: number | null
  /** 催办次数 */
  urgeCount: number
}

export interface CreateTicketInput {
  orderId: number
  type: string
  reason: string
  nowMs?: number
  /** 序号（store 按当日已有数量递增；缺省由 nowMs 派生） */
  seq?: number
}

/** 工单号：GD + yyMMdd + 4 位序号（如 GD2612170001） */
export function ticketNoOf(seq: number, nowMs: number = Date.now()): string {
  const datePart = dayjs(nowMs).format('YYMMDD')
  const safeSeq = Number.isFinite(seq) && seq > 0 ? Math.floor(seq) : 1
  return `GD${datePart}${String(safeSeq % 10000).padStart(4, '0')}`
}

/** 催办冷却剩余毫秒（0 = 可以催办） */
export function urgeRemainMs(ticket: Pick<Ticket, 'urgedAt'>, nowMs: number = Date.now()): number {
  if (ticket.urgedAt === null || !Number.isFinite(ticket.urgedAt)) return 0
  const remain = ticket.urgedAt + URGE_COOLDOWN_MS - nowMs
  return remain > 0 ? remain : 0
}

/** 是否已超过承诺时效（未解决 + 过了 deadline） */
export function isOverdue(
  ticket: Pick<Ticket, 'status' | 'deadlineAt'>,
  nowMs: number = Date.now(),
): boolean {
  if (ticket.status === 'RESOLVED') return false
  return nowMs > ticket.deadlineAt
}

/** 构造新工单（受理即两节点：已提交 → 已受理） */
export function createTicketOf(input: CreateTicketInput): Ticket {
  const nowMs = typeof input.nowMs === 'number' && Number.isFinite(input.nowMs) ? input.nowMs : Date.now()
  const type = (input.type || 'OTHER').trim() || 'OTHER'
  const reason = (input.reason || '').trim()
  const seq = typeof input.seq === 'number' && input.seq > 0 ? input.seq : 1
  return {
    id: `${nowMs}-${seq}`,
    ticketNo: ticketNoOf(seq, nowMs),
    orderId: Number.isFinite(input.orderId) ? input.orderId : 0,
    type,
    reason,
    status: 'PROCESSING',
    createdAt: nowMs,
    deadlineAt: nowMs + TICKET_PROMISE_MINUTES * 60_000,
    handler: '校园客服 · 小满',
    nodes: [
      {
        key: 'created',
        label: '已提交',
        at: nowMs,
        note: reason ? `问题描述：${reason}` : '已提交服务请求',
      },
      {
        key: 'accepted',
        label: '已受理',
        at: nowMs + 30_000,
        note: `客服 小满 已受理，${TICKET_PROMISE_MINUTES} 分钟内首次回复`,
      },
    ],
    urgedAt: null,
    urgeCount: 0,
  }
}

/** 催办后追加节点（不改 deadline，只记录） */
export function urgedTicketOf(ticket: Ticket, nowMs: number = Date.now()): Ticket {
  const nodes = ticket.nodes.some((n) => n.key === 'urged')
    ? ticket.nodes.map((n) =>
        n.key === 'urged' ? { ...n, at: nowMs, note: `已催办 ${ticket.urgeCount + 1} 次，客服将优先处理` } : n,
      )
    : [
        ...ticket.nodes,
        { key: 'urged', label: '已催办', at: nowMs, note: '已催办，客服将优先处理' },
      ]
  return { ...ticket, nodes, urgedAt: nowMs, urgeCount: ticket.urgeCount + 1 }
}
