/**
 * E2E API Mock 装配层（Playwright route 拦截）。
 * 核心处理逻辑在 handlers.ts——与 dev 演示 mock（mock/dev-mock.ts）共用同一套数据与状态机。
 *
 * - 覆盖核心链路所需端点；响应严格对齐 V3 后端真实契约。
 * - 有状态：下单后订单列表/详情返回该订单；mock-success 后状态流转为 PENDING_ACCEPT。
 * - 切换真实后端：调用方不执行 setupApiMock 即可（请求经 dev proxy 打到 8080）。
 */
import type { Page } from '@playwright/test'
import { createMockState, handle } from './handlers'

export async function setupApiMock(page: Page): Promise<void> {
  const state = createMockState()
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url())
    let body: unknown = undefined
    try {
      body = route.request().postData() ? JSON.parse(route.request().postData() as string) : undefined
    } catch {
      body = undefined
    }
    const query: Record<string, string> = {}
    for (const key of url.searchParams.keys()) {
      const value = url.searchParams.get(key)
      if (value !== null) query[key] = value
    }
    const json = handle(route.request().method(), url.pathname, query, body, state)
    if (json === undefined) {
      return route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'NOT_FOUND', message: `mock 未覆盖: ${route.request().method()} ${url.pathname}` }),
      })
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(json),
    })
  })
}
