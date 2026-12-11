import { computed, onUnmounted, ref, watch, type Ref } from 'vue'
import { parseTime } from '@/utils/format'

export interface UseCountdownOptions {
  /** 到期回调 */
  onExpire?: () => void
}

/**
 * 支付截止倒计时 hook。
 * 以「截止时间 − 当前时间」实时计算（非递减计数），页面隐藏再恢复也不会漂移；
 * deadline 变化自动重置；expired 后停止 tick。
 */
export function useCountdown(
  deadline: Ref<string | number | Date | null | undefined> | (() => string | number | Date | null | undefined),
  options: UseCountdownOptions = {},
) {
  const getDeadline = typeof deadline === 'function' ? deadline : () => deadline.value

  const remainingMs = ref(0)
  const expired = ref(false)
  let timer: ReturnType<typeof setInterval> | null = null
  let expiredFired = false

  /** mm:ss（剩余 >1 小时显示 HH:mm:ss） */
  const text = computed(() => {
    const total = Math.max(0, Math.floor(remainingMs.value / 1000))
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = total % 60
    const pad = (n: number) => String(n).padStart(2, '0')
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
  })

  function recalc(): void {
    const d = parseTime(getDeadline())
    if (!d) {
      // 无截止时间（如详情加载中）：不视为过期，停止计时等待 deadline 到来
      remainingMs.value = 0
      stop()
      return
    }
    const diff = d.valueOf() - Date.now()
    remainingMs.value = diff
    if (diff <= 0) {
      remainingMs.value = 0
      expired.value = true
      if (!expiredFired) {
        expiredFired = true
        options.onExpire?.()
      }
      stop()
    }
  }

  function start(): void {
    if (timer) return
    recalc()
    if (!expired.value) {
      timer = setInterval(recalc, 1000)
    }
  }

  function stop(): void {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  watch(
    () => getDeadline(),
    () => {
      expiredFired = false
      expired.value = false
      stop()
      start()
    },
  )

  onUnmounted(stop)

  // 启动（组件挂载时立即开始）
  start()

  return { remainingMs, text, expired }
}
