import { describe, expect, it } from 'vitest'
import { buildMockPath } from '../../mock/axios-mock-adapter'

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
