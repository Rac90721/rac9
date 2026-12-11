/**
 * 地理工具（纯函数，可单测）。
 * 防御目标：后端返回的坐标可能为空、为 "0,0"、格式错误或越界——
 * 任何异常输入返回 null/undefined，绝不让无效坐标流入地图 SDK / 计算逻辑导致白屏。
 * 坐标系：GCJ-02（高德/腾讯直接可用；数据字典 §1.6）。
 */

export interface LngLat {
  lng: number
  lat: number
}

/** 中国境内经纬度合法范围（GCJ-02 口径，含南海） */
const LNG_MIN = 73
const LNG_MAX = 135
const LAT_MIN = 3
const LAT_MAX = 54

/**
 * 校验经纬度是否合法：
 * - 排除 NaN / Infinity / null
 * - 排除 (0, 0) 空值占位
 * - 限定中国境内范围
 */
export function isValidLngLat(lng: number, lat: number): boolean {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return false
  if (lng === 0 && lat === 0) return false
  return lng >= LNG_MIN && lng <= LNG_MAX && lat >= LAT_MIN && lat <= LAT_MAX
}

/**
 * 解析 "lng,lat" 字符串（orders.delivery_point_geo 形态）。
 * 容忍首尾空格；格式错误/越界/空值返回 null。
 */
export function parseGeoString(geo: string | null | undefined): LngLat | null {
  if (typeof geo !== 'string' || geo.trim() === '') return null
  const parts = geo.split(',')
  if (parts.length !== 2) return null
  const lng = Number(parts[0]?.trim())
  const lat = Number(parts[1]?.trim())
  if (!isValidLngLat(lng, lat)) return null
  return { lng, lat }
}

const EARTH_RADIUS_M = 6_371_000

/**
 * 球面距离（米，Haversine 公式）。
 * 任一端点非法返回 null（调用方按「无距离」降级展示）。
 */
export function distanceMeters(a: LngLat, b: LngLat): number | null {
  if (!isValidLngLat(a.lng, a.lat) || !isValidLngLat(b.lng, b.lat)) return null
  const rad = (deg: number) => (deg * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h))))
}

/** 距离文案：约 850m / 约 1.2km；无效距离返回 undefined（UI 隐藏） */
export function formatDistance(meters: number | null | undefined): string | undefined {
  if (meters === null || meters === undefined || !Number.isFinite(meters) || meters < 0) {
    return undefined
  }
  if (meters >= 1000) return `约 ${(meters / 1000).toFixed(1)}km`
  return `约 ${Math.round(meters)}m`
}
