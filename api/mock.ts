/**
 * Vercel Serverless Function：生产环境的 API Mock。
 *
 * 背景：dev 环境的 mock 是 vite 中间件（仅 serve 模式生效），生产静态站无 Node 服务；
 * 为使「无后端独立演示」在云端成立，将 /api/v1/* 重写到本函数，
 * 复用 tests/e2e/mock/handlers.ts 的处理器与状态机（与 dev mock / E2E 同一套数据）。
 * 后端公网上线后：删除本文件 + 移除 vercel.json 第一条 rewrite 即可（前端零改动）。
 *
 * 注意：Serverless 无状态——每次函数实例冷启动会重置订单状态机（演示可接受）。
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createMockState, handle } from '../tests/e2e/mock/handlers'

export default function handler(req: VercelRequest, res: VercelResponse): void {
  // vercel.json rewrite 将原始路径透传在 __path 参数中
  const rawPath = typeof req.query.__path === 'string' ? req.query.__path : ''
  const path = `/api/v1/${rawPath}`

  const query: Record<string, string> = {}
  for (const [key, value] of Object.entries(req.query)) {
    if (key !== '__path' && typeof value === 'string') query[key] = value
  }

  const state = createMockState()
  const json = handle(req.method ?? 'GET', path, query, req.body, state)

  if (json === undefined) {
    res.status(404).json({ code: 'NOT_FOUND', message: `[prod-mock] 未覆盖: ${req.method} ${path}` })
    return
  }
  res.status(200).json(json)
}
