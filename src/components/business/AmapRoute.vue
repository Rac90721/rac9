<template>
  <!-- 三级降级（批次 5）：高德 Key → Leaflet+OSM（零 Key 真地图）→ SVG 模拟 -->
  <!-- 第一级：Leaflet + OSM（无高德 Key 时的真地图；异步加载失败自动落到 SVG） -->
  <div v-if="mode === 'leaflet'" ref="mapEl" class="amap-route__container" />

  <!-- 第三级：SVG 模拟地图（Leaflet 加载失败 / 断网兜底） -->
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
  /** 路线信息（直线距离 + 骑行估算；真地图无骑行规划 API 时同口径） */
  (e: 'routeInfo', info: { distanceM?: number; durationSeconds?: number } | null): void
}>()

const { isFallback: amapFallback } = useAmap()

/** 地图模式：leaflet（零 Key 真地图）/ fallback（SVG）/ amap（高德 Key 就绪） */
const mode = ref<'leaflet' | 'fallback' | 'amap'>(amapFallback.value ? 'leaflet' : 'amap')
const mapEl = ref<HTMLElement | null>(null)
let map: L.Map | null = null
let riderMarker: L.CircleMarker | null = null

/** GCJ-02 → WGS-84（OSM 瓦片叠加前置纠偏；非法坐标原样返回由 Leaflet 容错） */
function wgsOf(geo: LngLat | null | undefined): LngLat | null {
  if (!geo) return null
  const wgs = gcj02ToWgs84(geo.lng, geo.lat)
  return { lng: wgs.lng, lat: wgs.lat }
}

/** 设计 token 运行时解析（SVG 属性不支持 var()，需计算为具体色值） */
function cssVar(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

/** 骑手 → 终点直线距离 + 骑行时长估算（routeInfo 口径） */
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
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map)

    const start = wgsOf(props.startLngLat)
    const end = wgsOf(props.endLngLat)
    const rider = wgsOf(props.riderLngLat)

    // 三 marker（矢量圆形标记：无图标资源依赖，打包零碎图）
    const primaryColor = cssVar('--app-color-primary', '#ff6b35')
    const successColor = cssVar('--app-color-success', '#07c160')
    const priceColor = cssVar('--app-color-price', '#ff3b30')
    if (start) {
      L.circleMarker([start.lat, start.lng], {
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: primaryColor,
        fillOpacity: 1,
      }).addTo(map)
    }
    if (end) {
      L.circleMarker([end.lat, end.lng], {
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: successColor,
        fillOpacity: 1,
      }).addTo(map)
    }
    if (rider) {
      riderMarker = L.circleMarker([rider.lat, rider.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: priceColor,
        fillOpacity: 1,
      }).addTo(map)
    }

    // 虚线路线：商家 → 交付点
    if (start && end) {
      L.polyline(
        [
          [start.lat, start.lng],
          [end.lat, end.lng],
        ],
        { color: primaryColor, weight: 2, dashArray: '6 6', opacity: 0.7 },
      ).addTo(map)
    }

    const bounds: L.LatLngExpression[] = []
    if (start) bounds.push([start.lat, start.lng])
    if (end) bounds.push([end.lat, end.lng])
    if (rider) bounds.push([rider.lat, rider.lng])
    if (bounds.length > 1) map.fitBounds(L.latLngBounds(bounds), { padding: [28, 28] })
    else if (bounds.length === 1) map.setView(bounds[0] as L.LatLngExpression, 16)

    // 延时失效重排（容器尺寸在布局稳定后确定）
    setTimeout(() => map?.invalidateSize(), 300)
  } catch {
    // 异步加载失败（离线/网络受限）→ SVG 兜底
    mode.value = 'fallback'
  }
}

// 骑手点移动：更新 marker 位置（不重建地图）
watch(
  () => props.riderLngLat,
  (geo) => {
    if (!map || !riderMarker) return
    const wgs = wgsOf(geo)
    if (!wgs) return
    riderMarker.setLatLng([wgs.lat, wgs.lng])
  },
)

onMounted(() => {
  if (mode.value === 'leaflet') void mountLeaflet()
})

onUnmounted(() => {
  map?.remove()
  map = null
  riderMarker = null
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
}
</style>
