/**
 * 地图瓦片源纯函数（四期任务一，全部可单测）。
 * 三级降级：高德栅格（GCJ-02，免 Key 国内直连）→ OSM（WGS-84 备用）→ 累计失败回退 SVG。
 * - 坐标系跟随当前瓦片源：高德用 GCJ-02 直绘；OSM 需 gcj02→wgs84 纠偏（由渲染层按 isGcj02Source 驱动）
 * - 子域名轮换：高德 webrd0{1-4} 分散限流
 * - 失败状态机：任一源 tileerror 累计 ≥3 → 切下一级；OSM 也达 3 次 → 降级 SVG
 */
import type { LngLat } from '@/utils/geo'

export type MapTileSource = 'amap' | 'osm'

export interface TileFailureState {
  source: MapTileSource
  amapFails: number
  osmFails: number
}

export const TILE_FAIL_THRESHOLD = 3

export const initialTileState = (): TileFailureState => ({
  source: 'amap',
  amapFails: 0,
  osmFails: 0,
})

/** 子域名轮换（高德 1~4；OSM 仅 {s}=a/b/c，返回 a） */
export function tileSubdomainOf(index: number, source: MapTileSource): string {
  if (source === 'amap') return String((((index % 4) + 4) % 4) + 1)
  return 'a'
}

/** 瓦片 URL 生成（x/y/z 数字，s 为子域） */
export function tileUrlOf(source: MapTileSource, s: string, x: number, y: number, z: number): string {
  if (source === 'amap') {
    return `https://webrd0${s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x=${x}&y=${y}&z=${z}`
  }
  return `https://${s}.tile.openstreetmap.org/${z}/${x}/${y}.png`
}

/** 当前源坐标系：高德=GCJ-02（后端同源直绘）；OSM=WGS-84（需纠偏） */
export function isGcj02Source(source: MapTileSource): boolean {
  return source === 'amap'
}

/** tileerror 状态机：累计失败 → 切源 → 双源均失败 → 降级 */
export function nextStateOnTileError(state: TileFailureState): TileFailureState {
  if (state.source === 'amap') {
    const amapFails = state.amapFails + 1
    if (amapFails >= TILE_FAIL_THRESHOLD) {
      return { source: 'osm', amapFails, osmFails: 0 }
    }
    return { ...state, amapFails }
  }
  const osmFails = state.osmFails + 1
  return { source: 'osm', amapFails: state.amapFails, osmFails }
}

/** 是否应降级 SVG（OSM 也累计失败达阈值） */
export function shouldFallbackToSvg(state: TileFailureState): boolean {
  return state.source === 'osm' && state.osmFails >= TILE_FAIL_THRESHOLD
}

/** 经纬度线性插值（骑手平滑移动动画；t 越界自动 clamp） */
export function lerpLngLat(from: LngLat, to: LngLat, t: number): LngLat {
  const k = Math.max(0, Math.min(1, t))
  return {
    lng: from.lng + (to.lng - from.lng) * k,
    lat: from.lat + (to.lat - from.lat) * k,
  }
}

/** 缓动函数（easeOutCubic；骑手 3.5s 移动节奏） */
export function easeOutCubic(t: number): number {
  const k = Math.max(0, Math.min(1, t))
  return 1 - Math.pow(1 - k, 3)
}
