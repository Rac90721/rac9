/**
 * Dev 环境 API Mock 插件（无后端时完整演示用）。
 *
 * 启用：.env.development 中 VITE_DEV_MOCK=true（默认开启，本机无 MySQL/Redis 无法起后端）。
 * 联调真实后端：将 VITE_DEV_MOCK 改为 false，请求恢复走 vite proxy → 127.0.0.1:8080。
 *
 * 实现：vite dev server 中间件拦截 /api/v1/**（在 proxy 之前），
 * 复用 tests/e2e/mock/handlers.ts 的处理器与状态机（与 E2E 同一套数据）。
 * WebSocket 升级请求放行（mock 不提供 WS，跟踪页由轮询快照兜底）。
 */
import type { IncomingMessage } from 'node:http'
import { loadEnv, type Plugin } from 'vite'
import { createMockState, handle, type MockState } from '../tests/e2e/mock/handlers'

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      try {
        resolve(raw ? JSON.parse(raw) : undefined)
      } catch {
        resolve(undefined)
      }
    })
  })
}

export function devMockPlugin(): Plugin {
  let enabled = false
  return {
    name: 'dev-api-mock',
    apply: 'serve',
    config(_config, env) {
      // 注意：config 钩子的 env 是 ConfigEnv（{mode, command}），
      // 环境变量需手动 loadEnv（仅加载 VITE_ 前缀）
      const vars = loadEnv(env.mode, process.cwd())
      enabled = vars.VITE_DEV_MOCK === 'true'
    },
    configureServer(server) {
      if (!enabled) return
      const state: MockState = createMockState()
      // 注意：直接注册（非返回函数）——vite 内部中间件（含 proxy）在其之后，
      // 保证 mock 在 proxy 之前接管 /api/v1 请求
      server.middlewares.use('/api/v1', async (req, res, next) => {
        // WebSocket 握手放行（mock 不提供推送，跟踪页轮询兜底）
        if (req.headers.upgrade?.toLowerCase() === 'websocket') {
          next()
          return
        }
        const url = new URL(req.url ?? '', 'http://localhost')
        const body = await readBody(req)
        const query: Record<string, string> = {}
        for (const key of url.searchParams.keys()) {
          const value = url.searchParams.get(key)
          if (value !== null) query[key] = value
        }
        // connect 挂载路径会剥离前缀：req.url 为 /shops 等相对路径，拼回完整路径匹配 handlers
        const json = handle(req.method ?? 'GET', `/api/v1${url.pathname}`, query, body, state)
        if (json === undefined) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ code: 'NOT_FOUND', message: `[dev-mock] 未覆盖: ${req.method} ${url.pathname}` }))
          return
        }
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(json))
      })
    },
  }
}

export default devMockPlugin
