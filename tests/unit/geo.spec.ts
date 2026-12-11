import { describe, expect, it } from 'vitest'
import { distanceMeters, formatDistance, isValidLngLat, parseGeoString } from '@/utils/geo'

describe('parseGeoString：解析 "lng,lat" 字符串', () => {
  it('正常坐标（seed 交付点）', () => {
    expect(parseGeoString('113.936420,22.546010')).toEqual({ lng: 113.93642, lat: 22.54601 })
  })

  it('容忍首尾空格', () => {
    expect(parseGeoString(' 113.936420 , 22.546010 ')).toEqual({ lng: 113.93642, lat: 22.54601 })
  })

  it('空值返回 null', () => {
    expect(parseGeoString(null)).toBeNull()
    expect(parseGeoString(undefined)).toBeNull()
    expect(parseGeoString('')).toBeNull()
    expect(parseGeoString('   ')).toBeNull()
  })

  it('"0,0" 空值占位返回 null', () => {
    expect(parseGeoString('0,0')).toBeNull()
    expect(parseGeoString('0.0,0.0')).toBeNull()
  })

  it('格式错误返回 null', () => {
    expect(parseGeoString('abc')).toBeNull()
    expect(parseGeoString('113.936')).toBeNull() // 缺一个分量
    expect(parseGeoString('113.936,22.546,99')).toBeNull() // 多分量
    expect(parseGeoString('abc,def')).toBeNull()
    expect(parseGeoString('NaN,NaN')).toBeNull()
    expect(parseGeoString('113.936,NaN')).toBeNull()
  })

  it('越界坐标返回 null', () => {
    expect(parseGeoString('200,22')).toBeNull() // 经度越界
    expect(parseGeoString('100,60')).toBeNull() // 纬度越界
    expect(parseGeoString('-100,22')).toBeNull()
  })
})

describe('isValidLngLat：坐标合法性', () => {
  it('合法边界', () => {
    expect(isValidLngLat(73, 3)).toBe(true)
    expect(isValidLngLat(135, 54)).toBe(true)
    expect(isValidLngLat(113.93642, 22.54601)).toBe(true)
  })

  it('非法输入', () => {
    expect(isValidLngLat(0, 0)).toBe(false)
    expect(isValidLngLat(Number.NaN, 22)).toBe(false)
    expect(isValidLngLat(113, Number.NaN)).toBe(false)
    expect(isValidLngLat(Number.POSITIVE_INFINITY, 22)).toBe(false)
    expect(isValidLngLat(72, 22)).toBe(false)
    expect(isValidLngLat(136, 22)).toBe(false)
    expect(isValidLngLat(113, 2)).toBe(false)
  })
})

describe('distanceMeters：球面距离', () => {
  it('seed 两交付点距离约 600~800m（粗校验）', () => {
    const d = distanceMeters(
      { lng: 113.93642, lat: 22.54601 }, // 东区 3 栋南门
      { lng: 113.9401, lat: 22.55132 }, // 北门交接区
    )
    expect(d).not.toBeNull()
    expect(d as number).toBeGreaterThan(600)
    expect(d as number).toBeLessThan(800)
  })

  it('同点距离为 0', () => {
    expect(distanceMeters({ lng: 113.93642, lat: 22.54601 }, { lng: 113.93642, lat: 22.54601 })).toBe(0)
  })

  it('任一端点非法返回 null（防白屏核心）', () => {
    expect(distanceMeters({ lng: 0, lat: 0 }, { lng: 113.93642, lat: 22.54601 })).toBeNull()
    expect(distanceMeters({ lng: 113.93642, lat: 22.54601 }, { lng: Number.NaN, lat: 22 })).toBeNull()
    expect(distanceMeters({ lng: 999, lat: 22 }, { lng: 113.93642, lat: 22.54601 })).toBeNull()
  })
})

describe('formatDistance：距离文案', () => {
  it('米级', () => {
    expect(formatDistance(850)).toBe('约 850m')
    expect(formatDistance(0)).toBe('约 0m')
  })

  it('千米级', () => {
    expect(formatDistance(1200)).toBe('约 1.2km')
    expect(formatDistance(1000)).toBe('约 1.0km')
  })

  it('无效距离返回 undefined（UI 隐藏）', () => {
    expect(formatDistance(null)).toBeUndefined()
    expect(formatDistance(undefined)).toBeUndefined()
    expect(formatDistance(Number.NaN)).toBeUndefined()
    expect(formatDistance(-1)).toBeUndefined()
  })
})
