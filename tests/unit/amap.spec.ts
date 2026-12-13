import { describe, expect, it } from 'vitest'
import { estimateEtaSeconds, projectPointToRoute, shouldUseFallback } from '@/utils/amap'

describe('shouldUseFallback：无 Key 降级判定', () => {
  it('Key 或安全密钥任一为空 → 降级', () => {
    expect(shouldUseFallback(undefined, undefined)).toBe(true)
    expect(shouldUseFallback('', 'code')).toBe(true)
    expect(shouldUseFallback('key', '')).toBe(true)
    expect(shouldUseFallback('  ', 'code')).toBe(true)
  })

  it('两者齐全 → 不降级', () => {
    expect(shouldUseFallback('key-123', 'sec-456')).toBe(false)
  })
})

describe('projectPointToRoute：经纬度 → 路线投影', () => {
  // seed 数据：商家(113.9352, 22.5489) → 交付点(113.93642, 22.54601)
  const start = { lng: 113.9352, lat: 22.5489 }
  const end = { lng: 113.93642, lat: 22.54601 }

  it('骑手在起点：progress=0', () => {
    const r = projectPointToRoute({ point: start, start, end, width: 232, height: 40 })
    expect(r).not.toBeNull()
    expect(r?.progress).toBe(0)
    expect(r?.x).toBe(0)
  })

  it('骑手在终点：progress=1', () => {
    const r = projectPointToRoute({ point: end, start, end, width: 232, height: 40 })
    expect(r?.progress).toBe(1)
    expect(r?.x).toBe(232)
  })

  it('骑手在路线中段：progress 在 0~1 之间且单调', () => {
    const mid = { lng: (start.lng + end.lng) / 2, lat: (start.lat + end.lat) / 2 }
    const r = projectPointToRoute({ point: mid, start, end, width: 232, height: 40 })
    expect(r?.progress).toBeGreaterThan(0)
    expect(r?.progress).toBeLessThan(1)
    expect(r?.x).toBeCloseTo(r!.progress * 232, 5)
  })

  it('超出路线两端：clamp 到 0/1（沿路线方向延伸）', () => {
    // 沿 start→end 方向再延伸一倍 → 投影参数约 2 → clamp 1
    const beyond = {
      lng: end.lng + (end.lng - start.lng),
      lat: end.lat + (end.lat - start.lat),
    }
    const r = projectPointToRoute({ point: beyond, start, end, width: 232, height: 40 })
    expect(r?.progress).toBe(1)
    // 沿反方向延伸一倍 → 投影参数约 -1 → clamp 0
    const behind = {
      lng: start.lng - (end.lng - start.lng),
      lat: start.lat - (end.lat - start.lat),
    }
    const r2 = projectPointToRoute({ point: behind, start, end, width: 232, height: 40 })
    expect(r2?.progress).toBe(0)
  })

  it('非法坐标返回 null（防白屏）', () => {
    expect(
      projectPointToRoute({ point: { lng: 0, lat: 0 }, start, end, width: 232, height: 40 }),
    ).toBeNull()
    expect(
      projectPointToRoute({ point: end, start: { lng: 999, lat: 22 }, end, width: 232, height: 40 }),
    ).toBeNull()
  })

  it('起终点重合返回 null', () => {
    expect(
      projectPointToRoute({ point: start, start, end: start, width: 232, height: 40 }),
    ).toBeNull()
  })
})

describe('estimateEtaSeconds：骑行时长估算（15km/h）', () => {
  it('常规距离', () => {
    // 500m → 约 120s
    const eta = estimateEtaSeconds(500)
    expect(eta).not.toBeNull()
    expect(eta as number).toBeGreaterThanOrEqual(119)
    expect(eta as number).toBeLessThanOrEqual(121)
  })

  it('非法距离返回 null', () => {
    expect(estimateEtaSeconds(null)).toBeNull()
    expect(estimateEtaSeconds(undefined)).toBeNull()
    expect(estimateEtaSeconds(0)).toBeNull()
    expect(estimateEtaSeconds(-100)).toBeNull()
    expect(estimateEtaSeconds(Number.NaN)).toBeNull()
  })
})
