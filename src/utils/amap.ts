/**
 * 地图相关纯函数（可单测）。
 * - shouldUseFallback：无高德 Key 时静默降级判定
 * - projectPointToRoute：骑手经纬度 → 路线进度/SVG 坐标（降级 SVG 地图的平滑移动核心）
 * - estimateEtaSeconds：直线距离 → 骑行时长估算（降级模式的「约 Y 分钟」文案）
 * 坐标合法性全部复用 geo.ts 校验（空值/0,0/越界拦截）。
 */
import { isValidLngLat, type LngLat } from '@/utils/geo'

/** 无 Key 判定：Key 或安全密钥任一为空 → 降级（不发起网络请求、不报错） */
export function shouldUseFallback(
  amapKey: string | undefined,
  securityCode: string | undefined,
): boolean {
  return !amapKey || amapKey.trim() === '' || !securityCode || securityCode.trim() === ''
}

export interface ProjectPointToRouteInput {
  /** 骑手实时点 */
  point: LngLat
  /** 路线起点（商家） */
  start: LngLat
  /** 路线终点（交付点） */
  end: LngLat
  /** 画布宽/高（映射 x/y 用） */
  width: number
  height: number
}

export interface ProjectPointToRouteResult {
  /** 画布 X 坐标（0 ~ width） */
  x: number
  /** 画布 Y 坐标（0 ~ height，沿起点→终点方向线性） */
  y: number
  /** 沿路线进度 0~1（越界自动 clamp） */
  progress: number
}

const M_PER_DEG_LAT = 110_540

/** 等距圆柱投影近似（校园尺度误差可忽略）：经纬度 → 局部平面坐标（米） */
function toPlane(lng: number, lat: number): { x: number; y: number } {
  const rad = (lat * Math.PI) / 180
  const mPerDegLng = 111_320 * Math.cos(rad)
  return { x: lng * mPerDegLng, y: lat * M_PER_DEG_LAT }
}

/**
 * 骑手点投影到「起点→终点」路线：返回画布坐标与进度。
 * 任一坐标非法或起终点重合 → null（调用方降级隐藏骑手点）。
 */
export function projectPointToRoute(input: ProjectPointToRouteInput): ProjectPointToRouteResult | null {
  const { point, start, end, width, height } = input
  if (
    !isValidLngLat(point.lng, point.lat) ||
    !isValidLngLat(start.lng, start.lat) ||
    !isValidLngLat(end.lng, end.lat)
  ) {
    return null
  }

  const p = toPlane(point.lng, point.lat)
  const s = toPlane(start.lng, start.lat)
  const e = toPlane(end.lng, end.lat)
  const dx = e.x - s.x
  const dy = e.y - s.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return null

  // 点在起点→终点向量上的投影参数（clamp 0~1：超出路线两端时吸附端点）
  const t = Math.max(0, Math.min(1, ((p.x - s.x) * dx + (p.y - s.y) * dy) / lenSq))
  return {
    x: t * width,
    y: (1 - t) * height * 0.5, // 路线中线近似：起点在下方、终点在上方（与 SVG 视图一致）
    progress: t,
  }
}

/** 骑行均速 15 km/h（约 4.17 m/s） */
const RIDING_SPEED_MPS = 15_000 / 3600

/**
 * 直线距离 → 骑行时长估算（秒，向上取整）。
 * 非法/零距离 → null（调用方隐藏时长文案）。
 */
export function estimateEtaSeconds(distanceM: number | null | undefined): number | null {
  if (typeof distanceM !== 'number' || !Number.isFinite(distanceM) || distanceM <= 0) return null
  return Math.ceil(distanceM / RIDING_SPEED_MPS)
}
