<template>
  <!-- 三级降级（四期任务一）：高德 JS API（Key 预留）→ Leaflet+国内瓦片（高德栅格 GCJ-02 主源 / OSM 备用）
       → 瓦片双源累计失败 → SVG 示意图（RouteMap），绝不白屏 -->
  <div v-if="mode === 'leaflet'" ref="mapEl" class="amap-route__container" />

  <!-- 第三级：SVG 模拟地图（瓦片失败兜底） -->
  <RouteMap
    v-else-if="mode === 'fallback'"
    :point="point"
    :stale="stale"
    :distance-text="distanceText"
    :status-text="statusText"
    :sharing="sharing"
    :task-status="taskStatus"
    :rider-lng-lat="riderLngLat"
    :start-lng-lat="startLngLat"
    :end-lng-lat="endLngLat"
  />

  <!-- 第一级：高德真地图（Key 就绪后启用，容器挂载点已预留） -->
  <div v-else class="amap-route__container">
    <!-- TODO: useAmap.loadAmap() → 初始化地图（见 hooks/useAmap.ts 头部启用说明） -->
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import RouteMap from '@/components/business/RouteMap.vue'
import { useAmap } from '@/hooks/useAmap'
import { distanceMeters } from '@/utils/geo'
import { estimateEtaSeconds } from '@/utils/amap'
import { gcj02ToWgs84 } from '@/utils/gcj02'
import {
  easeOutCubic,
  initialTileState,
  isGcj02Source,
  lerpLngLat,
  nextStateOnTileError,
  shouldFallbackToSvg,
  tileSubdomainOf,
  tileUrlOf,
  type TileFailureState,
} from '@/utils/map-source'
import type L from 'leaflet'
import type { LngLat } from '@/utils/geo'
import type { LocationPoint } from '@/types/tracking'

interface Props {
  point?: LocationPoint | null
  stale?: boolean
  distanceText?: string
  statusText?: string
  sharing?: boolean
  taskStatus?: string
  /** 骑手实时经纬度（连续模式投影） */
  riderLngLat?: LngLat | null
  /** 路线起点（商家）经纬度 */
  startLngLat?: LngLat | null
  /** 路线终点（交付点）经纬度 */
  endLngLat?: LngLat | null
}

const props = withDefaults(defineProps<Props>(), {
  point: null,
  stale: false,
  distanceText: undefined,
  statusText: undefined,
  sharing: false,
  taskStatus: '',
  riderLngLat: null,
  startLngLat: null,
  endLngLat: null,
})

const emit = defineEmits<{
  /** 路线信息（直线距离 + 骑行估算） */
  (e: 'routeInfo', info: { distanceM?: number; durationSeconds?: number } | null): void
}>()

const { isFallback: amapFallback } = useAmap()

/** 地图模式：leaflet（零 Key 真地图）/ fallback（SVG）/ amap（高德 Key 就绪） */
const mode = ref<'leaflet' | 'fallback' | 'amap'>(amapFallback.value ? 'leaflet' : 'amap')
const mapEl = ref<HTMLElement | null>(null)

let map: L.Map | null = null
let tileLayer: L.TileLayer | null = null
let riderMarker: L.Marker | null = null
let shopMarker: L.Marker | null = null
let endMarker: L.Marker | null = null
let routeLine: L.Polyline | null = null
/** 瓦片失败状态机（高德 → OSM → SVG） */
const tileState = ref<TileFailureState>(initialTileState())
let tileIndex = 0
/** 骑手平滑移动动画中间态 */
let animationFrame = 0
let currentRiderPos: LngLat | null = null

// ---------- 坐标：跟随当前瓦片源（高德=GCJ-02 直绘；OSM=WGS-84 纠偏） ----------
function projectOf(geo: LngLat | null | undefined): LngLat | null {
  if (!geo) return null
  if (isGcj02Source(tileState.value.source)) return geo
  const wgs = gcj02ToWgs84(geo.lng, geo.lat)
  return { lng: wgs.lng, lat: wgs.lat }
}

/** 设计 token 运行时解析（SVG 属性不支持 var()，需计算为具体色值） */
function cssVar(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

// ---------- 内联 SVG divIcon（零 PNG 依赖） ----------
const ICON_SIZE = 30

function shopIconOf(color: string): L.DivIcon {
  return L.divIcon({
    className: 'amap-route__icon amap-route__icon--shop',
    html: `<svg viewBox="0 0 24 24" width="${ICON_SIZE}" height="${ICON_SIZE}">
      <circle cx="12" cy="12" r="11" fill="${color}" stroke="#fff" stroke-width="2"/>
      <path d="M6.5 8.8l2.2 2L11 8l3 2.8 2.2-2L18 10.2V17H6z" fill="#fff"/></svg>`,
    iconSize: [ICON_SIZE, ICON_SIZE],
    iconAnchor: [ICON_SIZE / 2, ICON_SIZE / 2],
  })
}

function endIconOf(color: string): L.DivIcon {
  return L.divIcon({
    className: 'amap-route__icon amap-route__icon--end',
    html: `<svg viewBox="0 0 24 24" width="${ICON_SIZE}" height="${ICON_SIZE}">
      <circle cx="12" cy="12" r="11" fill="${color}" stroke="#fff" stroke-width="2"/>
      <path d="M12 6v12M12 6c2.4 0 4.5 1.8 4.5 4S14.4 14 12 14" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    iconSize: [ICON_SIZE, ICON_SIZE],
    iconAnchor: [ICON_SIZE / 2, ICON_SIZE / 2],
  })
}

function riderIconOf(color: string, isStale: boolean): L.DivIcon {
  const fill = isStale ? '#9aa0a6' : color
  return L.divIcon({
    className: 'amap-route__icon amap-route__icon--rider',
    html: `<svg viewBox="0 0 32 32" width="32" height="32">
      <circle class="amap-route__pulse" cx="16" cy="16" r="14" fill="none" stroke="${fill}" stroke-width="2" opacity="0.5"/>
      <circle cx="16" cy="16" r="8" fill="${fill}" stroke="#fff" stroke-width="2.5"/></svg>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  })
}

// ---------- 路线信息（直线距离 + 骑行估算，三级模式通用） ----------
const routeInfo = computed(() => {
  if (!props.riderLngLat || !props.endLngLat) return null
  const meters = distanceMeters(props.riderLngLat, props.endLngLat)
  if (meters === null) return null
  return { distanceM: meters, durationSeconds: estimateEtaSeconds(meters) ?? undefined }
})

watch(
  routeInfo,
  (info) => {
    emit('routeInfo', info)
  },
  { immediate: true },
)

// ---------- Leaflet 图层 ----------
function buildTileLayer(): L.TileLayer {
  const sub = tileSubdomainOf(tileIndex, tileState.value.source)
  tileIndex += 1
  return L.tileLayer(
    (coords: L.Coords) => tileUrlOf(tileState.value.source, sub, coords.x, coords.y, coords.z),
    { maxZoom: 19 },
  )
}

/** 重建 marker/折线（切源后坐标口径变化需重投影） */
function renderLayers(): void {
  if (!map) return
  shopMarker?.remove()
  endMarker?.remove()
  routeLine?.remove()
  riderMarker?.remove()
  shopMarker = null
  endMarker = null
  routeLine = null
  riderMarker = null
  currentRiderPos = null

  const primaryColor = cssVar('--app-color-primary', '#ff6b35')
  const successColor = cssVar('--app-color-success', '#07c160')
  const priceColor = cssVar('--app-color-price', '#ff3b30')
  const start = projectOf(props.startLngLat)
  const end = projectOf(props.endLngLat)

  const bounds: L.LatLngExpression[] = []
  if (start) {
    shopMarker = L.marker([start.lat, start.lng], { icon: shopIconOf(primaryColor) }).addTo(map)
    bounds.push([start.lat, start.lng])
  }
  if (end) {
    endMarker = L.marker([end.lat, end.lng], { icon: endIconOf(successColor) }).addTo(map)
    bounds.push([end.lat, end.lng])
  }
  if (start && end) {
    routeLine = L.polyline(
      [
        [start.lat, start.lng],
        [end.lat, end.lng],
      ],
      { color: primaryColor, weight: 2, dashArray: '6 6', opacity: 0.7 },
    ).addTo(map)
  }
  // 骑手 marker：sharing 且有坐标才显示
  const rider = props.sharing ? projectOf(props.riderLngLat) : null
  if (rider) {
    riderMarker = L.marker([rider.lat, rider.lng], {
      icon: riderIconOf(priceColor, props.stale),
      zIndexOffset: 500,
    }).addTo(map)
    bounds.push([rider.lat, rider.lng])
    currentRiderPos = rider
  }
  if (bounds.length > 0) {
    map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36] })
  }
}

function switchTileSource(): void {
  if (!map || !tileLayer) return
  map.removeLayer(tileLayer)
  tileLayer = buildTileLayer()
  tileLayer.on('tileerror', onTileError)
  tileLayer.addTo(map)
  renderLayers() // 坐标口径随源切换重投影
}

function onTileError(): void {
  const before = tileState.value
  const next = nextStateOnTileError(before)
  tileState.value = next
  if (shouldFallbackToSvg(next)) {
    // 双源均失败 → 降级 SVG 示意图（绝不白屏）
    mode.value = 'fallback'
    destroyLeaflet()
    return
  }
  if (next.source !== before.source) {
    switchTileSource()
  }
}

function destroyLeaflet(): void {
  cancelAnimationFrame(animationFrame)
  map?.remove()
  map = null
  tileLayer = null
  riderMarker = null
  shopMarker = null
  endMarker = null
  routeLine = null
}

async function mountLeaflet(): Promise<void> {
  try {
    // 异步加载（独立 chunk 不进主包）：leaflet 运行时 + 样式
    const L = (await import('leaflet')).default
    await import('leaflet/dist/leaflet.css')

    const el = mapEl.value
    if (!el) {
      mode.value = 'fallback'
      return
    }

    map = L.map(el, { zoomControl: false, attributionControl: false })
    tileLayer = buildTileLayer()
    tileLayer.on('tileerror', onTileError)
    tileLayer.addTo(map)
    renderLayers()
    setTimeout(() => map?.invalidateSize(), 300)
  } catch {
    // 异步加载失败（离线/网络受限）→ SVG 兜底
    mode.value = 'fallback'
  }
}

// ---------- 骑手平滑移动（3.5s 缓动，非瞬移） ----------
const RIDER_ANIM_MS = 3500

function animateRiderTo(target: LngLat): void {
  if (!riderMarker || !map) return
  const from = currentRiderPos ?? target
  const goal = target
  const startTime = performance.now()
  cancelAnimationFrame(animationFrame)
  const step = (now: number): void => {
    const t = Math.min(1, (now - startTime) / RIDER_ANIM_MS)
    const pos = lerpLngLat(from, goal, easeOutCubic(t))
    currentRiderPos = pos
    riderMarker?.setLatLng([pos.lat, pos.lng])
    if (t < 1) {
      animationFrame = requestAnimationFrame(step)
    }
  }
  animationFrame = requestAnimationFrame(step)
}

watch(
  () => props.riderLngLat,
  (geo) => {
    if (mode.value !== 'leaflet' || !map) return
    if (!props.sharing || !geo) {
      // 停止共享/坐标缺失：移除骑手 marker
      riderMarker?.remove()
      riderMarker = null
      currentRiderPos = null
          return
    }
    const projected = projectOf(geo)
    if (!projected) return
    if (!riderMarker) {
      // 首帧直接落位（无动画），随后 3.5s 缓动
      const priceColor = cssVar('--app-color-price', '#ff3b30')
      riderMarker = L.marker([projected.lat, projected.lng], {
        icon: riderIconOf(priceColor, props.stale),
        zIndexOffset: 500,
      }).addTo(map)
      currentRiderPos = projected
      return
    }
    animateRiderTo(projected)
  },
)

// stale 置灰 / 恢复（不重建动画）
watch(
  () => props.stale,
  (isStale) => {
    if (!riderMarker) return
    const priceColor = cssVar('--app-color-price', '#ff3b30')
    riderMarker.setIcon(riderIconOf(priceColor, isStale))
  },
)

onMounted(() => {
  if (mode.value === 'leaflet') void mountLeaflet()
})

onUnmounted(() => {
  destroyLeaflet()
})
</script>

<style scoped lang="scss">
.amap-route {
  &__container {
    width: 100%;
    height: 220px;
    border-radius: var(--app-radius-lg);
    background: var(--app-color-bg-page);
    overflow: hidden;
    z-index: 0; // Leaflet 瓦片层 z-index 收敛在组件内，不遮罩页面弹层
  }

  // 骑手脉冲环（divIcon 内联 SVG 元素，需穿透 scoped）
  :deep(.amap-route__icon--rider .amap-route__pulse) {
    animation: amap-pulse 1.6s ease-in-out infinite;
    transform-origin: 16px 16px;
  }
}

@keyframes amap-pulse {
  0%,
  100% {
    opacity: 0.15;
    transform: scale(0.9);
  }

  50% {
    opacity: 0.55;
    transform: scale(1);
  }
}
</style>
