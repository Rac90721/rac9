import { onMounted, onUnmounted, ref, type Ref } from 'vue'

export interface UsePollingOptions {
  /** 轮询间隔（毫秒），默认 5000 */
  intervalMs?: number
  /** 是否启用轮询（响应式）；false 时暂停。缺省 = 恒启用 */
  enabled?: Ref<boolean> | (() => boolean)
  /** 是否立即执行一次（默认 false） */
  immediate?: boolean
}

/**
 * 轮询 hook（订单状态轮询等场景）。
 *
 * - 节流：上一次任务未完成时跳过本次触发（in-flight guard），杜绝请求堆积；
 * - 页面隐藏（visibilitychange → hidden）时暂停，恢复可见时立即补一次并复位定时器；
 * - 组件卸载自动停止。
 */
export function usePolling(fn: () => void | Promise<void>, options: UsePollingOptions = {}) {
  const { intervalMs = 5000, enabled, immediate = false } = options

  const isPolling = ref(false)
  let timer: ReturnType<typeof setInterval> | null = null
  let inFlight = false
  let started = false

  const isEnabled = () => (typeof enabled === 'function' ? enabled() : enabled?.value ?? true)

  async function tick(): Promise<void> {
    if (!isEnabled()) return
    // 节流：上一次未完成则跳过本次
    if (inFlight) return
    inFlight = true
    try {
      await fn()
    } finally {
      inFlight = false
    }
  }

  function start(): void {
    if (started) return
    started = true
    isPolling.value = true
    if (immediate) void tick()
    timer = setInterval(() => void tick(), intervalMs)
  }

  function stop(): void {
    started = false
    isPolling.value = false
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  /** 页面隐藏暂停 / 可见恢复（补一次刷新并复位周期，避免后台计时漂移） */
  function onVisibilityChange(): void {
    if (!started) return
    if (document.hidden) {
      if (timer) {
        clearInterval(timer)
        timer = null
      }
    } else {
      void tick()
      timer = setInterval(() => void tick(), intervalMs)
    }
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onUnmounted(() => {
    stop()
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })

  return { start, stop, isPolling, tick }
}
