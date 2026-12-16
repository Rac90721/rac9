import { describe, expect, it } from 'vitest'
import {
  easeOutCubic,
  initialTileState,
  isGcj02Source,
  lerpLngLat,
  nextStateOnTileError,
  shouldFallbackToSvg,
  tileSubdomainOf,
  tileUrlOf,
} from '@/utils/map-source'

describe('tileUrlOf / tileSubdomainOf：瓦片源生成', () => {
  it('高德栅格 URL（GCJ-02 国内直连，含子域与样式参数）', () => {
    const url = tileUrlOf('amap', '2', 3, 4, 15)
    expect(url).toBe(
      'https://webrd02.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x=3&y=4&z=15',
    )
  })

  it('OSM 备用 URL（{s} 子域）', () => {
    expect(tileUrlOf('osm', 'a', 3, 4, 15)).toBe('https://a.tile.openstreetmap.org/15/3/4.png')
  })

  it('子域轮换：高德 1~4 循环，OSM 恒 a', () => {
    expect([0, 1, 2, 3, 4].map((i) => tileSubdomainOf(i, 'amap'))).toEqual(['1', '2', '3', '4', '1'])
    expect(tileSubdomainOf(7, 'osm')).toBe('a')
  })
})

describe('isGcj02Source：坐标系跟随瓦片源', () => {
  it('高德=GCJ-02 直绘；OSM=WGS-84 需纠偏', () => {
    expect(isGcj02Source('amap')).toBe(true)
    expect(isGcj02Source('osm')).toBe(false)
  })
})

describe('nextStateOnTileError / shouldFallbackToSvg：失败状态机', () => {
  it('高德 2 次失败不切源，第 3 次切 OSM（重置 osmFails）', () => {
    const s0 = initialTileState()
    const s1 = nextStateOnTileError(s0)
    const s2 = nextStateOnTileError(s1)
    expect(s2).toEqual({ source: 'amap', amapFails: 2, osmFails: 0 })
    const s3 = nextStateOnTileError(s2)
    expect(s3).toEqual({ source: 'osm', amapFails: 3, osmFails: 0 })
    expect(shouldFallbackToSvg(s3)).toBe(false)
  })

  it('OSM 第 3 次失败 → 降级 SVG', () => {
    let state = { source: 'osm' as const, amapFails: 3, osmFails: 0 }
    state = nextStateOnTileError(state)
    state = nextStateOnTileError(state)
    expect(shouldFallbackToSvg(state)).toBe(false)
    state = nextStateOnTileError(state)
    expect(state.osmFails).toBe(3)
    expect(shouldFallbackToSvg(state)).toBe(true)
  })
})

describe('lerpLngLat / easeOutCubic：平滑移动数学', () => {
  const from = { lng: 113.9352, lat: 22.5489 }
  const to = { lng: 113.93642, lat: 22.54601 }

  it('t=0/0.5/1 端点与中点', () => {
    expect(lerpLngLat(from, to, 0)).toEqual(from)
    expect(lerpLngLat(from, to, 1)).toEqual(to)
    const mid = lerpLngLat(from, to, 0.5)
    expect(mid.lng).toBeCloseTo((from.lng + to.lng) / 2)
    expect(mid.lat).toBeCloseTo((from.lat + to.lat) / 2)
  })

  it('t 越界 clamp', () => {
    expect(lerpLngLat(from, to, -1)).toEqual(from)
    expect(lerpLngLat(from, to, 2)).toEqual(to)
  })

  it('缓动单调且端点正确', () => {
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5) // 前快后慢
    expect(easeOutCubic(0.9)).toBeGreaterThan(easeOutCubic(0.5))
  })
})
