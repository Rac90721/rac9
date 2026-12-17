/**
 * useRequest：通用请求 hook。
 *
 * 特性：
 * - 三态：loading / error / data
 * - 手动触发：manual: true 时不自动执行，由 run() 触发
 * - 依赖刷新：refreshDeps 变化自动重新请求（可配 debounceMs 防抖）
 * - 竞态保护：新请求自动 abort 上一个请求；组件卸载自动取消
 * - 取消语义：被取消的请求不算失败（不写 error、不触发 onError）
 *
 * 约定：api 函数末参必须接受 RequestOptions（{ signal }），
 * 如 getShopList(params, config)。signal 由本 hook 注入用于取消。
 */
import { onMounted, onUnmounted, ref, shallowRef, watch, type WatchSource } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { normalizeError, type ApiError } from '@/utils/error'
import type { RequestOptions } from '@/types/api'

/** api 函数签名：业务参数在前，可选的 RequestOptions 收尾 */
export type ServiceFn<T, P extends unknown[] = []> = (...args: [...P, RequestOptions?]) => Promise<T>

export interface UseRequestOptions<T, P extends unknown[]> {
  /** 手动模式：不自动执行，仅由 run() 触发（默认 false） */
  manual?: boolean
  /**
   * 首次执行参数（可传数组或 getter）。
   * v6 R2 D-07：传 getter 时 refresh/依赖变化会读取最新参数（解决同路由仅改参数不刷新）。
   */
  defaultParams?: P | (() => P)
  /** 依赖变化自动刷新（manual=true 时无效） */
  refreshDeps?: WatchSource | WatchSource[]
  /** 依赖刷新的防抖（毫秒）；run() 手动触发不防抖 */
  debounceMs?: number
  onSuccess?: (data: T) => void
  onError?: (err: ApiError) => void
}

export interface UseRequestReturn<T, P extends unknown[]> {
  data: Readonly<ReturnType<typeof shallowRef<T | undefined>>>
  loading: Readonly<ReturnType<typeof ref<boolean>>>
  error: Readonly<ReturnType<typeof shallowRef<ApiError | null>>>
  /** 手动触发；返回最新数据，失败或被新请求取代时返回 undefined（不向外抛错） */
  run: (...args: P) => Promise<T | undefined>
  /** 用最近一次参数重新请求（无历史参数时用 defaultParams） */
  refresh: () => Promise<T | undefined>
  /** 取消进行中的请求 */
  cancel: () => void
}

export function useRequest<T, P extends unknown[] = []>(
  fn: ServiceFn<T, P>,
  options: UseRequestOptions<T, P> = {},
): UseRequestReturn<T, P> {
  const { manual = false, defaultParams, refreshDeps, debounceMs, onSuccess, onError } = options

  const data = shallowRef<T | undefined>(undefined)
  const loading = ref(false)
  const error = shallowRef<ApiError | null>(null)

  let controller: AbortController | null = null
  let seq = 0
  const defaultsNow = (): P | undefined =>
    typeof defaultParams === 'function' ? (defaultParams as () => P)() : defaultParams
  let lastParams: P | null = defaultsNow() ?? null

  async function execute(params: P): Promise<T | undefined> {
    // 竞态保护：新请求取消上一个
    controller?.abort()
    controller = new AbortController()
    const requestId = ++seq

    loading.value = true
    error.value = null
    lastParams = params

    try {
      const result = await fn(...params, { signal: controller.signal })
      // 仅最新请求可回写状态
      if (requestId === seq) {
        data.value = result
        loading.value = false
        onSuccess?.(result)
      }
      return result
    } catch (err) {
      const apiError = normalizeError(err)
      // 被新请求/卸载取消：不算失败
      if (apiError.isCanceled) return undefined
      if (requestId === seq) {
        error.value = apiError
        loading.value = false
        onError?.(apiError)
      }
      return undefined
    }
  }

  const run = async (...args: P) => execute(args)
  const refresh = async () => execute(defaultsNow() ?? lastParams ?? ([] as unknown as P))
  const cancel = () => {
    controller?.abort()
    loading.value = false
  }

  // 依赖刷新（防抖）
  const debouncedRefresh = useDebounceFn(() => void refresh(), debounceMs ?? 0)
  if (refreshDeps !== undefined) {
    const deps = Array.isArray(refreshDeps) ? refreshDeps : [refreshDeps]
    watch(deps, () => {
      if (!manual) void debouncedRefresh()
    })
  }

  // 自动首拉
  onMounted(() => {
    if (!manual) {
      void execute(defaultsNow() ?? lastParams ?? ([] as unknown as P))
    }
  })

  // 卸载取消
  onUnmounted(() => {
    seq++
    controller?.abort()
  })

  return { data, loading, error, run, refresh, cancel }
}
