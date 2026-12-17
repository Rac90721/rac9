import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { expForAmountCents, levelOf, progressOf, type LevelProgress } from '@/utils/level'

const LEVEL_KEY = 'rac9-level-v1'

export interface LevelLog {
  orderId: number
  /** 正 = 获得；负 = 退款扣回 */
  exp: number
  at: number
}

interface LevelState {
  exp: number
  highestLevel: number
  logs: LevelLog[]
}

function readState(): LevelState {
  try {
    const raw = localStorage.getItem(LEVEL_KEY)
    if (!raw) return { exp: 0, highestLevel: 1, logs: [] }
    const parsed = JSON.parse(raw) as Partial<LevelState>
    const exp = typeof parsed.exp === 'number' && Number.isFinite(parsed.exp) ? Math.max(0, Math.floor(parsed.exp)) : 0
    const highestLevel = typeof parsed.highestLevel === 'number' ? parsed.highestLevel : levelOf(exp).level
    const logs = Array.isArray(parsed.logs)
      ? parsed.logs.filter(
          (l): l is LevelLog =>
            typeof l === 'object' && l !== null && typeof (l as LevelLog).orderId === 'number',
        )
      : []
    return { exp, highestLevel, logs }
  } catch {
    return { exp: 0, highestLevel: 1, logs: [] }
  }
}

/**
 * 等级 store（v6 N-01 · 演示级本地持久化 `rac9-level-v1`）。
 * - award 按 orderId 幂等（重复支付回调不重复发经验）；
 * - 退款 deduct 扣回经验并记负向 log，但等级不回退（v6 决策）；
 * - 新用户 exp=0 / LV1。
 */
export const useLevelStore = defineStore('level', () => {
  const exp = ref(0)
  const highestLevel = ref(1)
  const logs = ref<LevelLog[]>([])
  const loaded = ref(false)

  function load(): void {
    const state = readState()
    exp.value = state.exp
    highestLevel.value = state.highestLevel
    logs.value = state.logs
    loaded.value = true
  }

  function persist(): void {
    try {
      localStorage.setItem(
        LEVEL_KEY,
        JSON.stringify({ exp: exp.value, highestLevel: highestLevel.value, logs: logs.value }),
      )
    } catch {
      // Quota 兜底：仅本次会话生效
    }
  }

  if (!loaded.value) load()

  const level = computed(() => levelOf(exp.value))
  const progress = computed<LevelProgress>(() => progressOf(exp.value))

  /** 支付/下单完成：按实付发经验（按 orderId 幂等） */
  function award(input: { orderId: number; payCents: number }): {
    gained: number
    duplicated: boolean
    upgraded: boolean
    level: number
    levelName: string
    exp: number
    progress: LevelProgress
  } {
    const before = levelOf(exp.value)
    const exists = logs.value.some((l) => l.orderId === input.orderId && l.exp > 0)
    let gained = 0
    if (!exists) {
      gained = expForAmountCents(input.payCents)
      exp.value += gained
      logs.value = [{ orderId: input.orderId, exp: gained, at: Date.now() }, ...logs.value].slice(0, 100)
      const after = levelOf(exp.value)
      if (after.level > highestLevel.value) highestLevel.value = after.level
      persist()
    }
    const after = levelOf(exp.value)
    return {
      gained,
      duplicated: exists,
      upgraded: after.level > before.level,
      level: after.level,
      levelName: after.name,
      exp: exp.value,
      progress: progressOf(exp.value),
    }
  }

  /** 退款成功：扣回该单经验（不回退等级）；无该单正向 log 时不重复扣 */
  function deduct(orderId: number): { deducted: number } {
    const log = logs.value.find((l) => l.orderId === orderId && l.exp > 0)
    if (!log) return { deducted: 0 }
    const deducted = Math.max(0, Math.min(exp.value, log.exp))
    exp.value -= deducted
    logs.value = [{ orderId, exp: -deducted, at: Date.now() }, ...logs.value].slice(0, 100)
    persist()
    return { deducted }
  }

  /** 重置演示数据（设置页） */
  function reset(): void {
    exp.value = 0
    highestLevel.value = 1
    logs.value = []
    persist()
  }

  return { exp, highestLevel, logs, loaded, level, progress, load, award, deduct, reset }
})
