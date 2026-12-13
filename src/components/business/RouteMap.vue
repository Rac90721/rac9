<template>
  <div class="route-map">
    <!-- 静态校园路线示意图（降级模式；骑手点按经纬度投影在路线上平滑移动） -->
    <svg viewBox="0 0 320 132" xmlns="http://www.w3.org/2000/svg" class="route-map__svg">
      <!-- 背景装饰：校园色块 -->
      <rect x="8" y="8" width="304" height="116" rx="12" fill="var(--app-color-info-soft)" />

      <!-- 路线：连续模式为斜直线（档口 → 交付点），三档模式为曲线示意 -->
      <path
        v-if="hasProjection"
        d="M 44 86 L 276 46"
        fill="none"
        stroke="var(--app-color-border)"
        stroke-width="5"
        stroke-linecap="round"
        stroke-dasharray="1 10"
      />
      <path
        v-else
        d="M 44 66 C 120 20, 200 112, 276 66"
        fill="none"
        stroke="var(--app-color-border)"
        stroke-width="5"
        stroke-linecap="round"
        stroke-dasharray="1 10"
      />

      <!-- 档口节点 -->
      <g>
        <circle cx="44" :cy="hasProjection ? 86 : 66" r="10" fill="#fff" stroke="var(--app-color-info)" stroke-width="3" />
        <text x="44" :y="hasProjection ? 112 : 102" text-anchor="middle" font-size="11" fill="var(--app-color-text-2)">档口</text>
      </g>

      <!-- 交付点节点 -->
      <g>
        <circle cx="276" :cy="hasProjection ? 46 : 66" r="10" fill="#fff" stroke="var(--app-color-primary)" stroke-width="3" />
        <text x="276" :y="hasProjection ? 32 : 102" text-anchor="middle" font-size="11" fill="var(--app-color-text-2)">交付点</text>
      </g>

      <!-- 骑手点：连续坐标模式（经纬度投影 + CSS transition 平滑滑动）或三档定位 -->
      <g
        v-if="showRider"
        class="route-map__rider"
        :class="{ 'route-map__rider--animated': hasProjection }"
        :style="riderStyle"
      >
        <circle class="route-map__pulse" cx="0" cy="0" r="14" :fill="stale ? 'var(--app-color-text-4)' : 'var(--app-color-primary)'" opacity="0.25" />
        <circle cx="0" cy="0" r="8" :fill="stale ? 'var(--app-color-text-4)' : 'var(--app-color-primary)'" stroke="#fff" stroke-width="2.5" />
        <text x="0" y="26" text-anchor="middle" font-size="10" :fill="stale ? 'var(--app-color-text-4)' : 'var(--app-color-primary)'">骑手</text>
      </g>
    </svg>

    <!-- 底部状态行 -->
    <div class="route-map__footer">
      <template v-if="!sharing">
        <van-icon name="info-o" color="var(--app-color-text-4)" />
        <span class="route-map__hint">骑手取餐后开启位置共享</span>
      </template>
      <template v-else>
        <span class="route-map__hint" :class="{ 'route-map__hint--stale': stale }">
          <template v-if="statusText">{{ statusText }}</template>
          <template v-else-if="stale">骑手位置更新有延迟</template>
          <template v-else-if="distanceText">{{ distanceText }} · 配送中</template>
          <template v-else>骑手配送中</template>
        </span>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { projectPointToRoute } from '@/utils/amap'
import type { LngLat } from '@/utils/geo'
import type { LocationPoint } from '@/types/tracking'

interface Props {
  /** 骑手位置点（null = 无位置） */
  point?: LocationPoint | null
  /** 位置是否过期（置灰骑手点） */
  stale?: boolean
  /** 骑手距交付点距离文案（"约 850m"） */
  distanceText?: string
  /** 位置状态文案（优先显示；如「骑手位置暂时不可用」） */
  statusText?: string
  /** 是否共享位置（false 显示「未共享」占位） */
  sharing?: boolean
  /** 任务状态：ACCEPTED 靠档口 / PICKED_UP 途中 / DELIVERED 终点（三档定位模式） */
  taskStatus?: string
  /** 骑手实时经纬度（批次 B-3 连续模式：投影到路线平滑移动） */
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

const showRider = computed(() => props.sharing && props.point !== null && props.point !== undefined)

/** 连续模式投影：骑手经纬度 → 路线进度（SVG 路线：44,86 → 276,46） */
const projection = computed(() => {
  if (!showRider.value || !props.riderLngLat || !props.startLngLat || !props.endLngLat) return null
  return projectPointToRoute({
    point: props.riderLngLat,
    start: props.startLngLat,
    end: props.endLngLat,
    width: 232,
    height: 40,
  })
})

const hasProjection = computed(() => projection.value !== null)

/**
 * 骑手 marker 定位：g 固定于画布原点 (0,0)，circle/text 相对 g 绘制，
 * 通过 translate 平移到目标绝对坐标。
 * 连续模式：直线路线起点(44,86) → 终点(276,46) 按投影进度插值；
 * 三档模式：曲线示意路线（y=54），x 按任务状态三档定位。
 */
const riderStyle = computed(() => {
  if (projection.value) {
    const x = 44 + projection.value.progress * 232
    const y = 86 - projection.value.progress * 40
    return { transform: `translate(${x}px, ${y}px)` }
  }
  const offsets: Record<string, number> = { ACCEPTED: 60, PICKED_UP: 118, DELIVERED: 232 }
  const x = offsets[props.taskStatus] ?? 60
  return { transform: `translate(${x}px, 54px)` }
})
</script>

<style scoped lang="scss">
.route-map {
  &__svg {
    display: block;
    width: 100%;
  }

  &__rider {
    // g 原点在画布 (0,0)，translate 平移到目标绝对坐标
    transform: translate(0, 0);

    &--animated {
      // 平滑移动：与轮询节奏（10s）匹配的过渡，非瞬移
      transition: transform 0.9s cubic-bezier(0.3, 0.6, 0.4, 1);
    }
  }

  &__pulse {
    animation: route-pulse 1.6s ease-in-out infinite;
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--app-space-2) var(--app-space-4) var(--app-space-3);
  }

  &__hint {
    margin-left: 4px;
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);

    &--stale {
      color: var(--app-color-text-3);
    }
  }
}

@keyframes route-pulse {
  0%,
  100% {
    opacity: 0.15;
  }

  50% {
    opacity: 0.4;
  }
}
</style>
