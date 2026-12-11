/**
 * axios 请求层封装。
 *
 * 设计（对齐 docs/前端数据字典.md §1 全局约定）：
 * 1. 统一 baseURL（VITE_API_BASE_URL，开发走 vite proxy /api → 127.0.0.1:8080）、超时 15s。
 * 2. 请求拦截：自动注入 Authorization: Bearer <token>。
 * 3. 响应拦截：2xx 直接拆包（axios response.data），并统一深度 camelize（snake→camel）。
 * 4. 失败归一化：网络错误/超时/取消/HTTP 错误 → ApiError{httpStatus, code, message, details}。
 *    判定口径：以 HTTP 状态码为准（后端成功响应无包络，无 code 字段；
 *    错误响应才是 { code, message, details }）。
 * 5. 全局 Toast（Vant showFailToast）；config.silent=true 可静默（取消/401 除外，见下）。
 * 6. 401 统一清除令牌并回调外部跳转（redirect 由 handler 自行计算，本层不依赖 router）。
 * 7. 请求取消：get/post 等方法透传 config.signal（AbortController），取消不弹 Toast。
 */
import axios, { AxiosError, type AxiosInstance } from 'axios'
import { showFailToast } from 'vant'
import { camelizeKeys } from '@/utils/camelize'
import { clearToken, getToken } from '@/utils/auth-token'
import { ApiError, errorMessage, normalizeError } from '@/utils/error'
import { axiosMockAdapter } from '../../mock/axios-mock-adapter'
import type { RequestConfig } from '@/types/api'

/**
 * API 模式：
 * - dev：VITE_DEV_MOCK=true → vite 中间件 mock（vite.config 插件）
 * - 生产：VITE_API_MODE=mock → axios adapter 层 mock（纯静态托管如 Gitee Pages）
 *          VITE_API_MODE=real → 真实网络请求（后端公网就绪后切换）
 */
const apiMode = import.meta.env.VITE_API_MODE ?? 'real'

const instance: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 15_000,
  adapter: apiMode === 'mock' ? axiosMockAdapter : undefined,
})

// ---------- 请求拦截：注入 token ----------
instance.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// ---------- 401 跳转注册器（main.ts 注册，避免 request → router → pages → api 循环依赖） ----------
let unauthorizedHandler: (() => void) | null = null
/** 401 Toast 节流：并发多个请求同时 401 只提示一次 */
const UNAUTHORIZED_TOAST_THROTTLE_MS = 5_000
let last401ToastAt = 0

/** 注册 401 处理器（应在应用入口注册一次） */
export function onUnauthorized(handler: () => void): void {
  unauthorizedHandler = handler
}

// ---------- 响应拦截 ----------
instance.interceptors.response.use(
  // 2xx：拆包 + camelize
  (response) => {
    const config = response.config as RequestConfig
    const data = config.raw ? response.data : camelizeKeys(response.data)
    // 拦截器返回值即 request<T, T> 的 resolve 值（已拆包）
    return data as never
  },
  // 非 2xx / 网络错误 / 取消
  (error: AxiosError) => {
    const config = error.config as RequestConfig | undefined
    const apiError = normalizeError(error)

    if (apiError.httpStatus === 401) {
      // 会话失效：清令牌 + 通知外部（清用户信息 + 跳登录，main.ts 注册）+ 提示
      // 多接口并发 401 时 5s 节流，只弹一次「登录已过期」
      clearToken()
      const now = Date.now()
      if (now - last401ToastAt > UNAUTHORIZED_TOAST_THROTTLE_MS) {
        last401ToastAt = now
        showFailToast(errorMessage(apiError))
      }
      unauthorizedHandler?.()
    } else if (!apiError.isCanceled && !config?.silent) {
      showFailToast(errorMessage(apiError))
    }

    return Promise.reject(apiError)
  },
)

// ---------- 泛型方法（返回 Promise<T>，已拆包 data） ----------
export function request<T>(config: RequestConfig): Promise<T> {
  return instance.request<unknown, T>(config)
}

export function get<T>(
  url: string,
  params?: Record<string, unknown>,
  config?: RequestConfig,
): Promise<T> {
  return instance.request<unknown, T>({ url, method: 'GET', params, ...config })
}

export function post<T>(url: string, data?: unknown, config?: RequestConfig): Promise<T> {
  return instance.request<unknown, T>({ url, method: 'POST', data, ...config })
}

export function put<T>(url: string, data?: unknown, config?: RequestConfig): Promise<T> {
  return instance.request<unknown, T>({ url, method: 'PUT', data, ...config })
}

export function patch<T>(url: string, data?: unknown, config?: RequestConfig): Promise<T> {
  return instance.request<unknown, T>({ url, method: 'PATCH', data, ...config })
}

export function del<T>(url: string, config?: RequestConfig): Promise<T> {
  return instance.request<unknown, T>({ url, method: 'DELETE', ...config })
}

export { ApiError }
