import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getRiderTasks, riderTaskAction } from '@/api/rider'
import { useRequest } from '@/api/useRequest'
import { usePolling } from '@/hooks/usePolling'
import { playAlertSound } from '@/hooks/useAlertSound'
import { useUserStore } from '@/store/user'
import type { RiderActionInput, RiderEarnings, RiderTaskListItem } from '@/types/rider'

const VOICE_KEY = 'campus_delivery_rider_voice'
const EARNINGS_KEY_PREFIX = 'campus_delivery_rider_earnings'

/**
 * 骑手端状态（四期 A）。
 * - 任务列表 5s 轮询（复用 usePolling：节流 + 页面隐藏暂停）+ 新任务提示音（复用 Web Audio）
 * - 动作走真实接口（乐观锁 expectedVersion，409 冲突自动刷新列表）
 * - 收入统计：演示级本地聚合（送达成功 +1 单；估算 4 元/单；待办 #15 换真实接口）
 */
export const useRiderStore = defineStore('rider', () => {
  const tasks = ref<RiderTaskListItem[]>([])
  const loading = ref(false)
  const voiceEnabled = ref(localStorage.getItem(VOICE_KEY) !== 'off')
  const seenTaskIds = ref<Set<number>>(new Set())
  const initialized = ref(false)

  const { run: runLoad } = useRequest(getRiderTasks, { manual: true })

  async function reload(): Promise<void> {
    loading.value = true
    const data = await runLoad(undefined, { silent: true })
    loading.value = false
    if (!data) return
    const before = seenTaskIds.value
    const next = new Set<number>()
    let hasNew = false
    for (const task of data.tasks) {
      next.add(task.taskId)
      if (initialized.value && !before.has(task.taskId)) hasNew = true
    }
    seenTaskIds.value = next
    tasks.value = data.tasks
    initialized.value = true
    if (hasNew && voiceEnabled.value) playAlertSound()
  }

  /** 动作（真实接口 + 乐观锁）；成功后刷新列表 */
  async function act(taskId: number, body: RiderActionInput): Promise<boolean> {
    const result = await riderTaskAction(taskId, body, { silent: true })
    if (!result) return false
    if (result.status === 'DELIVERED') recordDelivery()
    await reload()
    return true
  }

  function toggleVoice(): void {
    voiceEnabled.value = !voiceEnabled.value
    localStorage.setItem(VOICE_KEY, voiceEnabled.value ? 'on' : 'off')
  }

  // ---------- 收入统计（演示级 mock，待办 #15） ----------

  interface EarningsState {
    deliveries: number[]
    totalCount: number
  }

  function readEarnings(): EarningsState {
    try {
      const raw = localStorage.getItem(`${EARNINGS_KEY_PREFIX}_${currentRiderId()}`)
      const parsed = raw ? (JSON.parse(raw) as Partial<EarningsState>) : {}
      return {
        deliveries: Array.isArray(parsed.deliveries) ? parsed.deliveries : [],
        totalCount: typeof parsed.totalCount === 'number' ? parsed.totalCount : 0,
      }
    } catch {
      return { deliveries: [], totalCount: 0 }
    }
  }

  function writeEarnings(state: EarningsState): void {
    localStorage.setItem(`${EARNINGS_KEY_PREFIX}_${currentRiderId()}`, JSON.stringify(state))
  }

  function currentRiderId(): number {
    // RIDER 登录后 userInfo.userId = 骑手 id（后端 issue("RIDER", riderId…) 口径）
    return useUserStore().userInfo?.userId ?? 0
  }

  /** 送达计数修订号（localStorage 写入无法被 computed 感知 → 显式依赖登记） */
  const deliveryVersion = ref(0)

  function recordDelivery(): void {
    const state = readEarnings()
    const now = Date.now()
    state.deliveries.push(now)
    state.deliveries = state.deliveries.filter((t) => now - t <= 7 * 24 * 60 * 60 * 1000)
    state.totalCount += 1
    writeEarnings(state)
    deliveryVersion.value += 1
  }

  /** 演示估算：4 元/单 */
  const EARN_PER_DELIVERY_CENTS = 400

  const earnings = computed<RiderEarnings>(() => {
    void deliveryVersion.value // 送达后强制重算
    const state = readEarnings()
    const todayStart = new Date().setHours(0, 0, 0, 0)
    const today = state.deliveries.filter((t) => t >= todayStart)
    return {
      todayCount: today.length,
      todayCents: today.length * EARN_PER_DELIVERY_CENTS,
      weekCents: state.deliveries.length * EARN_PER_DELIVERY_CENTS,
      totalCount: state.totalCount,
    }
  })

  // 5s 轮询（页面隐藏自动暂停）；页面挂载时 startPolling() 并触发首次 reload
  const polling = usePolling(() => void reload(), { intervalMs: 5_000, autoStart: false })

  return {
    tasks,
    loading,
    voiceEnabled,
    earnings,
    reload,
    act,
    toggleVoice,
    startPolling: polling.start,
    stopPolling: polling.stop,
  }
})
