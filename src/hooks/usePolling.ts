import { getCurrentInstance, onMounted, onUnmounted, ref, type Ref } from 'vue'

export interface UsePollingOptions {
  /** 轮询间隔（毫秒），默认 5000 */
  intervalMs?: number
  /** 是否启用轮询（响应式）；false 时暂停。缺省 = 恒启用 */
  enabled?: Ref<boolean> | (() => boolean)
  /** 是否立即执行一次（默认 false） */
  immediate?: boolean
  /**
   * 是否在创建后自动启动（默认 true）。
   * V6 QA P1 回归修复：历史上调用方只创建未 start()，轮询从未真正运行（死代码）。
   * 默认自动启动杜绝再犯；特殊场景（需手动控制时机）显式传 false 后调用 start()。
   */
  autoStart?: boolean
}

/**
 * 轮询 hook（订单状态轮询等场景）。
 *
 * - 自动启动：默认创建即运行（autoStart 默认 true）；
 * - 节流：上一次任务未完成时跳过本次触发（in-flight guard），杜绝请求堆积；
 * - 页面隐藏（document.hidden）时统一暂停（tick 内兜底，组件/store 上下文均生效）；
 *   组件上下文中恢复可见立即补一次并复位定时器；卸载自动停止；
 * - Pinia store 上下文（无组件实例）安全使用：跳过生命周期绑定，由 document.hidden 兜底暂停。
 */
export function usePolling(fn: () => void | Promise<void>, options: UsePollingOptions = {}) {
  const { intervalMs = 5000, enabled, immediate = false, autoStart = true } = options

  const isPolling = ref(false)
  let timer: ReturnType<typeof setInterval> | null = null
  let inFlight = false
  let started = false

  const isEnabled = () => (typeof enabled === 'function' ? enabled() : enabled?.value ?? true)

  async function tick(): Promise<void> {
    if (!isEnabled()) return
    // 页面隐藏统一暂停（node 环境无 document：单测守卫）
    if (typeof document !== 'undefined' && document.hidden) return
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

  // 仅组件上下文绑定生命周期（可见恢复立即补一次 + 卸载自动停）。
  // store 上下文无组件实例 → 跳过绑定（不产生 Vue 警告），暂停由 tick 内 document.hidden 兜底。
  if (getCurrentInstance()) {
    onMounted(() => {
      document.addEventListener('visibilitychange', onVisibilityChange)
    })
    onUnmounted(() => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      stop()
    })
  }

  if (autoStart) start()

  return { start, stop, isPolling, tick }
}
