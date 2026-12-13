<template>
  <!-- 无 Key 降级：SVG 模拟地图（骑手经纬度投影平滑移动） -->
  <RouteMap
    v-if="isFallback"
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

  <!-- 真地图分支（Key 就绪后实现：容器挂载点 + AMap 实例 + Riding 骑行规划 + Marker 平滑移动） -->
  <div v-else class="amap-route__container">
    <!-- TODO: useAmap.loadAmap() → 初始化地图（见 hooks/useAmap.ts 头部启用说明） -->
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import RouteMap from '@/components/business/RouteMap.vue'
import { useAmap } from '@/hooks/useAmap'
import { distanceMeters } from '@/utils/geo'
import { estimateEtaSeconds } from '@/utils/amap'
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
  /** 路线信息（降级模式为直线距离 + 骑行估算；未来真地图为路径距离/时长） */
  (e: 'routeInfo', info: { distanceM?: number; durationSeconds?: number } | null): void
}>()

const { isFallback } = useAmap()

/** 骑手 → 终点直线距离 + 骑行时长估算（降级模式 routeInfo 口径） */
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
</script>

<style scoped lang="scss">
.amap-route {
  &__container {
    width: 100%;
    height: 220px;
    border-radius: var(--app-radius-lg);
    background: var(--app-color-bg-page);
  }
}
</style>
