import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import {
  TICKET_PROMISE_MINUTES,
  URGE_COOLDOWN_MS,
  createTicketOf,
  isOverdue,
  ticketNoOf,
  urgedTicketOf,
  urgeRemainMs,
} from '@/utils/ticket'

const NOW = dayjs('2026-12-17T11:00:00').valueOf()

describe('ticketNoOf：工单号 GD + yyMMdd + 序号', () => {
  it('格式 = GD + 6 位日期 + 4 位序号', () => {
    const no = ticketNoOf(1, NOW)
    expect(no).toMatch(/^GD\d{6}\d{4}$/)
    expect(no).toBe('GD2612170001')
  })

  it('序号补零 / 超 4 位按 10000 取模 / 非法序号按 1', () => {
    expect(ticketNoOf(12, NOW)).toBe('GD2612170012')
    expect(ticketNoOf(12345, NOW).endsWith('2345')).toBe(true)
    expect(ticketNoOf(0, NOW)).toBe('GD2612170001')
    expect(ticketNoOf(Number.NaN, NOW)).toBe('GD2612170001')
  })
})

describe('createTicketOf：新建工单（受理即两节点 + 30 分钟承诺）', () => {
  it('节点 ≥2，deadline = createdAt + 30 分钟', () => {
    const ticket = createTicketOf({ orderId: 101, type: 'REFUND', reason: '少送了一份', nowMs: NOW, seq: 3 })
    expect(ticket.nodes.length).toBeGreaterThanOrEqual(2)
    expect(ticket.ticketNo).toBe('GD2612170003')
    expect(ticket.orderId).toBe(101)
    expect(ticket.status).toBe('PROCESSING')
    expect(ticket.deadlineAt - ticket.createdAt).toBe(TICKET_PROMISE_MINUTES * 60_000)
    expect(TICKET_PROMISE_MINUTES).toBe(30)
    expect(ticket.handler).toContain('客服')
    expect(ticket.urgedAt).toBeNull()
    expect(ticket.urgeCount).toBe(0)
  })

  it('空 reason / 非数字 orderId 不抛错（有兜底）', () => {
    const ticket = createTicketOf({ orderId: Number.NaN, type: '', reason: '', nowMs: NOW })
    expect(ticket.orderId).toBe(0)
    expect(ticket.type).toBe('OTHER')
    expect(ticket.nodes[0].note).toBe('已提交服务请求')
  })
})

describe('urgeRemainMs / urgedTicketOf：催办 5 分钟节流', () => {
  it('未催办 → 0（可催）', () => {
    expect(urgeRemainMs({ urgedAt: null }, NOW)).toBe(0)
  })

  it('刚催办 → 剩余接近 5 分钟；冷却结束 → 0', () => {
    expect(URGE_COOLDOWN_MS).toBe(5 * 60_000)
    expect(urgeRemainMs({ urgedAt: NOW }, NOW + 60_000)).toBe(4 * 60_000)
    expect(urgeRemainMs({ urgedAt: NOW }, NOW + URGE_COOLDOWN_MS)).toBe(0)
  })

  it('催办后 urgedAt 更新、次数 +1、追加「已催办」节点（重复催办不重复加节点）', () => {
    const base = createTicketOf({ orderId: 1, type: 'REFUND', reason: 'x', nowMs: NOW })
    const once = urgedTicketOf(base, NOW + 1000)
    expect(once.urgedAt).toBe(NOW + 1000)
    expect(once.urgeCount).toBe(1)
    expect(once.nodes.filter((n) => n.key === 'urged')).toHaveLength(1)

    const twice = urgedTicketOf(once, NOW + URGE_COOLDOWN_MS + 1000)
    expect(twice.urgeCount).toBe(2)
    expect(twice.nodes.filter((n) => n.key === 'urged')).toHaveLength(1)
    expect(twice.nodes[twice.nodes.length - 1].note).toContain('2')
  })
})

describe('isOverdue：超时判定', () => {
  const ticket = createTicketOf({ orderId: 1, type: 'REFUND', reason: 'x', nowMs: NOW })

  it('承诺时效内不超时', () => {
    expect(isOverdue(ticket, NOW + 10 * 60_000)).toBe(false)
  })

  it('超过 30 分钟未解决 → 超时（页面提示「已超时，可升级处理」）', () => {
    expect(isOverdue(ticket, NOW + 31 * 60_000)).toBe(true)
  })

  it('已解决（RESOLVED）永不超时', () => {
    expect(isOverdue({ ...ticket, status: 'RESOLVED' }, NOW + 90 * 60_000)).toBe(false)
  })
})
