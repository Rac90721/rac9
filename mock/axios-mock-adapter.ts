/**
 * 生产环境 API Mock（Axios Adapter 层，纯前端零依赖）。
 *
 * 背景：Gitee Pages 等纯静态托管无 Node 服务，vite 中间件 mock（dev）与
 * Vercel Serverless mock 均不可用；本适配器在 axios 层直接返回 mock 数据，
 * 复用 tests/e2e/mock/handlers.ts 的处理器（dev / E2E / 生产三端同一套数据）。
 *
 * 启用：.env.production 中 VITE_API_MODE=mock（当前无公网后端，默认开启）。
 * 联调真实后端：改为 VITE_API_MODE=real（adapter 不启用，请求走真实网络）。
 */
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { createMockState, handle } from '../tests/e2e/mock/handlers'

/** 与真实后端 15s 超时无关：mock 直接同步返回 */
const mockState = createMockState()

/**
 * 拼接并解析请求路径（纯函数，可单测）。
 * 注意：axios adapter 收到的 config.baseURL 是相对路径（如 '/api/v1'），
 * 不能直接作为 new URL 的 base（相对 base 会抛 TypeError——线上 Mock 失效的根因）；
 * 统一用固定绝对 base 解析出 pathname 与 query。
 */
export function buildMockPath(baseURL: string | undefined, url: string | undefined): {
  path: string
  query: Record<string, string>
} {
  const raw = `${baseURL ?? ''}${url ?? ''}`
  let parsed: URL
  try {
    parsed = new URL(raw, 'http://mock.local')
  } catch {
    parsed = new URL('http://mock.local/')
  }
  const query: Record<string, string> = {}
  parsed.searchParams.forEach((value, key) => {
    query[key] = value
  })
  return { path: parsed.pathname, query }
}

/**
 * 合并 query 与 axios `config.params`（纯函数，可单测）。
 *
 * 背景（v5 F3）：真实请求层把 GET 参数放在 `config.params`，axios 会在真正发请求时
 * 序列化进 URL；而 adapter 直接读 `config.url` —— 不带 params 的 mock 请求于是丢失
 * 了 keyword / status 等条件（搜索永远空、订单状态筛选失效）。
 * 这里把 params 按 axios 默认规则并入 query：对象 → 逐键展开；数组 → `join(',')`；
 * `undefined|null` 跳过；Date → ISO 字符串；其余走 String()。
 */
export function mergeParams(
  query: Record<string, string>,
  params: unknown,
): Record<string, string> {
  const merged: Record<string, string> = { ...query }
  if (params === undefined || params === null) return merged

  // URLSearchParams：直接按已序列化键值对合并
  if (typeof URLSearchParams !== 'undefined' && params instanceof URLSearchParams) {
    params.forEach((value, key) => {
      merged[key] = value
    })
    return merged
  }

  // 字符串：按 query string 解析后合并（覆盖同名键）
  if (typeof params === 'string') {
    const text = params.startsWith('?') ? params.slice(1) : params
    if (!text) return merged
    new URLSearchParams(text).forEach((value, key) => {
      merged[key] = value
    })
    return merged
  }

  if (typeof params !== 'object') return merged

  const put = (key: string, value: unknown): void => {
    if (value === undefined || value === null) return
    if (Array.isArray(value)) {
      const joined = value
        .filter((item) => item !== undefined && item !== null)
        .map((item) => String(item))
        .join(',')
      if (joined !== '') merged[key] = joined
      return
    }
    if (value instanceof Date) {
      merged[key] = value.toISOString()
      return
    }
    if (typeof value === 'object') {
      merged[key] = JSON.stringify(value)
      return
    }
    merged[key] = String(value)
  }

  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    put(key, value)
  }
  return merged
}

export const axiosMockAdapter: AxiosAdapter = async (
  config: InternalAxiosRequestConfig,
): Promise<AxiosResponse> => {
  const { path, query: urlQuery } = buildMockPath(config.baseURL, config.url)
  // F3：把 axios 的 config.params 并入 query（与真实请求 URL 等价）
  const query = mergeParams(urlQuery, config.params)

  let body: unknown = config.data
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      body = undefined
    }
  }

  const json = handle((config.method ?? 'get').toUpperCase(), path, query, body, mockState)

  if (json === undefined) {
    return Promise.reject(
      Object.assign(new Error(`[prod-mock] 未覆盖: ${config.method} ${path}`), {
        isAxiosError: true,
        code: 'ERR_BAD_REQUEST',
        response: {
          status: 404,
          data: { code: 'NOT_FOUND', message: `[prod-mock] 未覆盖: ${config.method} ${path}` },
        },
      }),
    )
  }

  return {
    data: json,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  } as AxiosResponse
}

export default axiosMockAdapter
