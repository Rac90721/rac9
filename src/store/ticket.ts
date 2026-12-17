/**
 * 服务工单 store（v5 N3 · 演示级：localStorage 持久，非后端）。
 * 键：`campus_tickets_v5`（换设备 / 清缓存会丢，README 已列入演示级清单）。
 * 纯逻辑（工单号 / 节流 / 超时）在 utils/ticket.ts，本文件只做状态与持久化。
 */
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { createTicketOf, urgedTicketOf, urgeRemainMs, type Ticket } from '@/utils/ticket'

const STORAGE_KEY = 'campus_tickets_v5'

function readTickets(): Ticket[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return (parsed as Ticket[]).filter(
      (t) => typeof t?.id === 'string' && typeof t?.ticketNo === 'string' && Array.isArray(t?.nodes),
    )
  } catch {
    return []
  }
}

function writeTickets(list: Ticket[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // Quota / 隐私模式：静默降级为内存态
  }
}

export interface CreateTicketPayload {
  orderId: number
  type: string
  reason: string
}

export const useTicketStore = defineStore('ticket', () => {
  const tickets = ref<Ticket[]>(readTickets())

  function persist(): void {
    writeTickets(tickets.value)
  }

  /** 新建工单（工单号当日序号递增）；返回新工单（页面据 id 跳转工单页） */
  function createTicket(payload: CreateTicketPayload): Ticket {
    const nowMs = Date.now()
    // 当日已有工单数 → 序号（同日连续递增）
    const sameDay = tickets.value.filter((t) => {
      const at = new Date(t.createdAt)
      const now = new Date(nowMs)
      return (
        at.getFullYear() === now.getFullYear() &&
        at.getMonth() === now.getMonth() &&
        at.getDate() === now.getDate()
      )
    })
    const ticket = createTicketOf({
      orderId: payload.orderId,
      type: payload.type,
      reason: payload.reason,
      nowMs,
      seq: sameDay.length + 1,
    })
    tickets.value = [ticket, ...tickets.value].slice(0, 50)
    persist()
    return ticket
  }

  /** 催办：成功返回 'ok'；冷却中返回剩余毫秒（调用方展示倒计时） */
  function urge(id: string): 'ok' | number {
    const nowMs = Date.now()
    const index = tickets.value.findIndex((t) => t.id === id)
    if (index < 0) return 0
    const target = tickets.value[index]
    const remain = urgeRemainMs(target, nowMs)
    if (remain > 0) return remain
    const next = urgedTicketOf(target, nowMs)
    tickets.value = tickets.value.map((t, i) => (i === index ? next : t))
    persist()
    return 'ok'
  }

  function byId(id: string): Ticket | null {
    return tickets.value.find((t) => t.id === id) ?? null
  }

  function listOf(orderId: number): Ticket[] {
    return tickets.value.filter((t) => t.orderId === orderId)
  }

  /** 最新一张工单（chat / 详情入口用） */
  const latest = computed<Ticket | null>(() => tickets.value[0] ?? null)

  function reload(): void {
    tickets.value = readTickets()
  }

  return { tickets, latest, createTicket, urge, byId, listOf, reload }
})
