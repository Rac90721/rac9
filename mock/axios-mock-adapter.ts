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

export const axiosMockAdapter: AxiosAdapter = async (
  config: InternalAxiosRequestConfig,
): Promise<AxiosResponse> => {
  const { path, query } = buildMockPath(config.baseURL, config.url)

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
