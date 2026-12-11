/**
 * 会话令牌存取（内存缓存 + localStorage 持久化）。
 * 独立于 Pinia：request 拦截器与 user store 都依赖它，避免循环引用。
 * 会话有效期由后端控制（12h，可吊销）；失效以 401 为准，前端收到 401 后清除并跳登录。
 */
const TOKEN_KEY = 'campus_delivery_token'

let cached: string | null = null

export function getToken(): string | null {
  if (cached !== null) return cached
  cached = localStorage.getItem(TOKEN_KEY)
  return cached
}

export function setToken(token: string): void {
  cached = token
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  cached = null
  localStorage.removeItem(TOKEN_KEY)
}
