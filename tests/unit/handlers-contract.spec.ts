import { beforeEach, describe, expect, it } from 'vitest'
import { createMockState, handle, type MockState } from '../../tests/e2e/mock/handlers'

/**
 * mock handlers 契约回归（批次 G1/G2）。
 * 重点防「路径索引错位」类 bug：/api/v1/merchant/orders/{id}/actions 的 id 在 split('/')[5]，
 * 曾错取 [4]（'orders'）→ NaN → 商家动作全静默失效。
 */
describe('mock handlers：商家端 G1 契约', () => {
  let state: MockState

  beforeEach(() => {
    state = createMockState()
  })

  it('栏目列表：GET /merchant/shops/1/sections 返回本店栏目（sort 升序）', () => {
    const sections = handle('GET', '/api/v1/merchant/shops/1/sections', {}, undefined, state) as Array<{
      sectionId: number
      name: string
      sort: number
      status: string
    }>
    expect(sections.length).toBe(2)
    expect(sections[0]?.name).toBe('招牌套餐')
    expect(sections[1]?.name).toBe('饮品')
  })

  it('栏目新建/编辑/删除闭环', () => {
    const created = handle(
      'POST',
      '/api/v1/merchant/shops/1/sections',
      {},
      { name: '新品区', sort: 9 },
      state,
    ) as { sectionId: number }
    expect(created.sectionId).toBeGreaterThan(900)

    const updated = handle(
      'PUT',
      `/api/v1/merchant/shops/1/sections/${created.sectionId}`,
      {},
      { name: '今日新品', status: 'INACTIVE' },
      state,
    ) as { name: string; status: string }
    expect(updated.name).toBe('今日新品')
    expect(updated.status).toBe('INACTIVE')

    const deleted = handle(
      'DELETE',
      `/api/v1/merchant/shops/1/sections/${created.sectionId}`,
      {},
      undefined,
      state,
    ) as { deleted: boolean }
    expect(deleted.deleted).toBe(true)
  })

  it('时段维护：PUT /merchant/slots/201 修改后学生端 delivery-slots 同步', () => {
    const row = handle('PUT', '/api/v1/merchant/slots/201', {}, { quota: 5, status: 'FROZEN' }, state) as {
      quota: number
      status: string
    }
    expect(row.quota).toBe(5)
    expect(row.status).toBe('FROZEN')

    const slots = handle('GET', '/api/v1/shops/1/delivery-slots', {}, undefined, state) as Array<{
      shop_slot_id: number
      shop_quota: number
      shop_status: string
    }>
    const first = slots.find((s) => s.shop_slot_id === 201)
    expect(first?.shop_quota).toBe(5)
    expect(first?.shop_status).toBe('FROZEN')
  })

  it('对账单：GET /merchant/statements 返回指标行', () => {
    const rows = handle('GET', '/api/v1/merchant/statements', { date: '2026-12-15' }, undefined, state) as Array<{
      orders: number
      receivable_cents: number
    }>
    expect(rows[0]?.orders).toBe(12)
    expect(rows[0]?.receivable_cents).toBe(23400)
  })

  it('回归：商家订单动作 id 解析正确（[5] 而非 [4]）', () => {
    const result = handle(
      'POST',
      '/api/v1/merchant/orders/501/actions',
      {},
      { action: 'ACCEPT' },
      state,
    ) as { orderId: number; status: string }
    expect(result.orderId).toBe(501)
    expect(result.status).toBe('PREPARING')
  })

  it('回归：取餐码 orderId 解析正确', () => {
    const result = handle('GET', '/api/v1/merchant/orders/501/pickup-code', {}, undefined, state) as {
      orderId: number
      pickupCode: string
    }
    expect(result.orderId).toBe(501)
    expect(result.pickupCode).toBe('48291357')
  })
})

describe('mock handlers：G2 契约', () => {
  let state: MockState

  beforeEach(() => {
    state = createMockState()
  })

  it('菜单 sections：1 号店有栏目元数据（G2 分组演示）', () => {
    const menu = handle('GET', '/api/v1/shops/1/menu', {}, undefined, state) as {
      sections?: Array<{ id: number; name: string; product_ids: number[] }>
    }
    expect(menu.sections?.length).toBe(2)
    expect(menu.sections?.[0]?.name).toBe('招牌套餐')
  })

  it('协议文本：type=privacy 返回隐私政策', () => {
    const agreement = handle('GET', '/api/v1/agreements', { type: 'privacy' }, undefined, state) as {
      type: string
      title: string
      content: string
    }
    expect(agreement.type).toBe('privacy')
    expect(agreement.title).toContain('隐私政策')
    expect(agreement.content.length).toBeGreaterThan(50)
  })

  it('图片上传：POST /uploads 返回 {id, url}', () => {
    const result = handle('POST', '/api/v1/uploads', {}, undefined, state) as {
      id: number
      url: string
    }
    expect(result.id).toBeGreaterThan(0)
    expect(result.url).toMatch(/^https?:\/\//)
  })
})
