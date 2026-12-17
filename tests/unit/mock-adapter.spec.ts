import { describe, expect, it } from 'vitest'
import type { InternalAxiosRequestConfig } from 'axios'
import { axiosMockAdapter, buildMockPath, mergeParams } from '../../mock/axios-mock-adapter'
import { createMockState, handle } from '../e2e/mock/handlers'

describe('buildMockPath：生产 Mock 的路径解析（线上失效根因回归测试）', () => {
  it('相对 baseURL + 相对 url 拼接为完整路径', () => {
    expect(buildMockPath('/api/v1', '/shops')).toEqual({ path: '/api/v1/shops', query: {} })
  })

  it('url 携带 query：pathname 剥离参数，query 正确提取', () => {
    expect(buildMockPath('/api/v1', '/shops?keyword=%E4%BE%BF%E5%88%A9')).toEqual({
      path: '/api/v1/shops',
      query: { keyword: '便利' },
    })
  })

  it('baseURL 缺失时仅用 url', () => {
    expect(buildMockPath(undefined, '/shops')).toEqual({ path: '/shops', query: {} })
  })

  it('两者均缺失不抛错（线上白屏回归防护）', () => {
    expect(buildMockPath(undefined, undefined)).toEqual({ path: '/', query: {} })
  })
})

describe('mergeParams：axios config.params 并入 query（v5 F3 修复回归）', () => {
  it('对象 params 逐键合并（覆盖同名 query 键）', () => {
    expect(mergeParams({ keyword: '' }, { keyword: '炸鸡', status: 'DELIVERING' })).toEqual({
      keyword: '炸鸡',
      status: 'DELIVERING',
    })
  })

  it('undefined / null 键跳过，数字与布尔转字符串', () => {
    expect(
      mergeParams({}, { shopId: 3, onlyOn: true, keyword: undefined, status: null }),
    ).toEqual({ shopId: '3', onlyOn: 'true' })
  })

  it('数组按 join(",") 序列化，空数组不落键', () => {
    expect(mergeParams({}, { ids: [1, 2, 3], empty: [] })).toEqual({ ids: '1,2,3' })
  })

  it('URLSearchParams / string 形式也可以合并', () => {
    expect(mergeParams({ a: '1' }, new URLSearchParams('b=2'))).toEqual({ a: '1', b: '2' })
    expect(mergeParams({}, '?c=3&d=%E5%A5%B6%E8%8C%B6')).toEqual({ c: '3', d: '奶茶' })
  })

  it('嵌套对象走 JSON 序列化；params 为 null 时原样返回 query', () => {
    expect(mergeParams({}, { filter: { min: 1 } })).toEqual({ filter: '{"min":1}' })
    expect(mergeParams({ keyword: '奶茶' }, null)).toEqual({ keyword: '奶茶' })
    expect(mergeParams({ keyword: '奶茶' }, undefined)).toEqual({ keyword: '奶茶' })
  })

  it('带 params 的 GET 与 dev-mock 口径等价：搜「炸鸡」命中 1 家档口', () => {
    // dev-mock 路径：query 直接在 URL 上
    const devQuery = { keyword: '炸鸡' }
    const devResult = handle('GET', '/api/v1/shops', devQuery, undefined, createMockState())
    // adapter 路径：query 空、条件在 config.params 上 → 必须合并后等价
    const { path, query } = buildMockPath('/api/v1', '/shops')
    const mockResult = handle(
      'GET',
      path,
      mergeParams(query, { keyword: '炸鸡' }),
      undefined,
      createMockState(),
    )
    expect(mockResult).toEqual(devResult)
    expect(Array.isArray(mockResult)).toBe(true)
    // v6：56 家店命中「炸鸡」≥6 且 ≤20（原恒 3 家 / 恒 1 家）
    const friedCount = (mockResult as Array<{ name: string }>).length
    expect(friedCount).toBeGreaterThanOrEqual(6)
    expect(friedCount).toBeLessThanOrEqual(20)
  })
})

describe('axiosMockAdapter：真实 adapter 链路（config.params 生效）', () => {
  function configOf(params: Record<string, unknown>): InternalAxiosRequestConfig {
    return {
      baseURL: '/api/v1',
      url: '/shops',
      method: 'get',
      params,
    } as unknown as InternalAxiosRequestConfig
  }

  it('GET /shops + params.keyword=炸鸡 → ≥6 家；无 params → 全部 ≥52 家（v6：56）', async () => {
    const filtered = await axiosMockAdapter(configOf({ keyword: '炸鸡' }))
    const fried = (filtered.data as Array<{ name: string }>).length
    expect(fried).toBeGreaterThanOrEqual(6)
    expect(fried).toBeLessThanOrEqual(20)

    const all = await axiosMockAdapter(configOf({}))
    expect((all.data as Array<{ name: string }>).length).toBeGreaterThanOrEqual(52)
  })

  it('GET /orders + params.status 过滤生效（无匹配返回空列表）', async () => {
    const empty = await axiosMockAdapter({
      baseURL: '/api/v1',
      url: '/orders',
      method: 'get',
      params: { status: 'CANCELLED' },
    } as unknown as InternalAxiosRequestConfig)
    const payload = empty.data as { items: unknown[]; nextCursor: null }
    expect(payload.items).toEqual([])
  })
})
