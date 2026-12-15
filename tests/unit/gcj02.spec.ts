import { describe, expect, it } from 'vitest'
import { gcj02ToWgs84, wgs84ToGcj02 } from '@/utils/gcj02'

describe('gcj02 纠偏（Leaflet+OSM 叠加前置）', () => {
  it('境外坐标原样返回（不做纠偏）', () => {
    expect(gcj02ToWgs84(-0.1276, 51.5072)).toEqual({ lng: -0.1276, lat: 51.5072 })
    expect(wgs84ToGcj02(-0.1276, 51.5072)).toEqual({ lng: -0.1276, lat: 51.5072 })
  })

  it('非法坐标原样返回（geo.ts 校验兜底）', () => {
    expect(gcj02ToWgs84(Number.NaN, 22.5)).toEqual({ lng: Number.NaN, lat: 22.5 })
    expect(wgs84ToGcj02(Number.POSITIVE_INFINITY, 22.5)).toEqual({ lng: Number.POSITIVE_INFINITY, lat: 22.5 })
  })

  it('境内往返一致：wgs→gcj→wgs 误差 < 1e-4 度（≈11m，远小于地图标记视觉粒度）', () => {
    const wgs = { lng: 113.93712, lat: 22.54683 } // 校园交付点附近（WGS）
    const gcj = wgs84ToGcj02(wgs.lng, wgs.lat)
    const back = gcj02ToWgs84(gcj.lng, gcj.lat)
    expect(Math.abs(back.lng - wgs.lng)).toBeLessThan(1e-4)
    expect(Math.abs(back.lat - wgs.lat)).toBeLessThan(1e-4)
  })

  it('境内偏移量级合理（数百米：0.002~0.01 度）', () => {
    const gcj = { lng: 113.93712, lat: 22.54683 } // 后端 seed 交付点（GCJ-02）
    const wgs = gcj02ToWgs84(gcj.lng, gcj.lat)
    const dLng = Math.abs(wgs.lng - gcj.lng)
    const dLat = Math.abs(wgs.lat - gcj.lat)
    expect(dLng).toBeGreaterThan(0.002)
    expect(dLng).toBeLessThan(0.01)
    expect(dLat).toBeGreaterThan(0.001)
    expect(dLat).toBeLessThan(0.01)
  })

  it('确定性：同输入同输出', () => {
    const a = gcj02ToWgs84(113.93712, 22.54683)
    const b = gcj02ToWgs84(113.93712, 22.54683)
    expect(a).toEqual(b)
  })
})
