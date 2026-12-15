/**
 * GCJ-02（国测局坐标系）↔ WGS-84 纠偏纯函数（批次 5：Leaflet + OSM 零 Key 真地图）。
 *
 * 后端位置上报（骑手/商家/交付点）均为 GCJ-02；OSM 瓦片为 WGS-84，
 * 叠加前必须纠偏（否则偏差数百米）。算法为公开的标准偏移公式，全部可单测。
 */

const PI = Math.PI
const A = 6378245.0 // 长半轴
// 第一偏心率平方（double 精度内的最近可表示值）
const EE = 0.006693421622965943

/** 中国境外不做纠偏（算法仅对境内坐标有效） */
function outOfChina(lng: number, lat: number): boolean {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271
}

function transformLat(x: number, y: number): number {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320.0 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0
  return ret
}

function transformLng(x: number, y: number): number {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0
  return ret
}

/** 基准偏移量（GCJ 与 WGS 的差值） */
function delta(lng: number, lat: number): { lng: number; lat: number } {
  let dLat = transformLat(lng - 105.0, lat - 35.0)
  let dLng = transformLng(lng - 105.0, lat - 35.0)
  const radLat = (lat / 180.0) * PI
  let magic = Math.sin(radLat)
  magic = 1 - EE * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI)
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI)
  return { lng: dLng, lat: dLat }
}

export interface Wgs84LngLat {
  lng: number
  lat: number
}

/** GCJ-02 → WGS-84（OSM 瓦片叠加用；境外/非法坐标原样返回，由 geo.ts 校验兜底） */
export function gcj02ToWgs84(lng: number, lat: number): Wgs84LngLat {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return { lng, lat }
  if (outOfChina(lng, lat)) return { lng, lat }
  const d = delta(lng, lat)
  return { lng: lng - d.lng, lat: lat - d.lat }
}

/** WGS-84 → GCJ-02（上报后端/国内地图叠加用） */
export function wgs84ToGcj02(lng: number, lat: number): Wgs84LngLat {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return { lng, lat }
  if (outOfChina(lng, lat)) return { lng, lat }
  const d = delta(lng, lat)
  return { lng: lng + d.lng, lat: lat + d.lat }
}
