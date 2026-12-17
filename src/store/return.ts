import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  advanceReturn,
  cancelReturn,
  createReturnOf,
  urgeRemainMsOf,
  urgeReturn,
  type CreateReturnInput,
  type ReturnRecord,
} from '@/utils/return'

const RETURNS_KEY = 'rac9-returns-v1'

function readRecords(): ReturnRecord[] {
  try {
    const raw = localStorage.getItem(RETURNS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (r): r is ReturnRecord =>
        typeof r === 'object' && r !== null && typeof (r as ReturnRecord).id === 'string',
    )
  } catch {
    return []
  }
}

/**
 * 7 天无理由退货 store（v6 N-02 / D-07：localStorage `rac9-returns-v1` 为唯一状态源）。
 * handlers 的 /returns* 仅作为契约镜像（刷新即失）；本 store 刷新仍在。
 */
export const useReturnStore = defineStore('return', () => {
  const records = ref<ReturnRecord[]>(readRecords())

  function persist(): void {
    try {
      localStorage.setItem(RETURNS_KEY, JSON.stringify(records.value.slice(0, 100)))
    } catch {
      // Quota 兜底
    }
  }

  function reload(): void {
    records.value = readRecords()
  }

  const list = computed(() => records.value)

  function listOfOrder(orderId: number): ReturnRecord[] {
    return records.value.filter((r) => r.orderId === orderId)
  }

  function latestOfOrder(orderId: number): ReturnRecord | null {
    const list = listOfOrder(orderId)
    return list.length > 0 ? list[0]! : null
  }

  function byId(id: string): ReturnRecord | null {
    return records.value.find((r) => r.id === id) ?? null
  }

  function create(input: CreateReturnInput): ReturnRecord {
    const id = input.id ?? `rt-${Date.now().toString(36)}-${records.value.length + 1}`
    const record = createReturnOf({ ...input, id })
    records.value = [record, ...records.value]
    persist()
    return record
  }

  function update(record: ReturnRecord): void {
    records.value = records.value.map((r) => (r.id === record.id ? record : r))
    persist()
  }

  /** 模拟推进：推进一步（末态不变） */
  function advance(id: string, nowMs: number = Date.now()): ReturnRecord | null {
    const found = byId(id)
    if (!found) return null
    const next = advanceReturn(found, nowMs)
    update(next)
    return next
  }

  /** 催办：冷却 5 分钟；返回 ok / 剩余毫秒 */
  function urge(id: string, nowMs: number = Date.now()): { ok: boolean; remainMs: number } {
    const found = byId(id)
    if (!found) return { ok: false, remainMs: 0 }
    const result = urgeReturn(found, nowMs)
    if (result.ok) update(result.record)
    return { ok: result.ok, remainMs: result.remainMs }
  }

  function urgeRemainMs(id: string, nowMs: number = Date.now()): number {
    const found = byId(id)
    return found ? urgeRemainMsOf(found, nowMs) : 0
  }

  /** 撤销（仅 APPLIED） */
  function cancel(id: string, nowMs: number = Date.now()): ReturnRecord | null {
    const found = byId(id)
    if (!found) return null
    const next = cancelReturn(found, nowMs)
    update(next)
    return next
  }

  /** 重置演示数据（设置页） */
  function reset(): void {
    records.value = []
    persist()
  }

  return {
    records,
    list,
    reload,
    listOfOrder,
    latestOfOrder,
    byId,
    create,
    advance,
    urge,
    urgeRemainMs,
    cancel,
    reset,
  }
})
