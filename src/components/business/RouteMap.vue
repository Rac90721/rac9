<template>
  <div class="route-map">
    <!-- 静态校园路线示意图（无真实地图 SDK：SVG 路线 + 骑手点进度动画） -->
    <svg viewBox="0 0 320 132" xmlns="http://www.w3.org/2000/svg" class="route-map__svg">
      <!-- 背景装饰：校园色块 -->
      <rect x="8" y="8" width="304" height="116" rx="12" fill="var(--app-color-info-soft)" />

      <!-- 路线 -->
      <path
        d="M 44 66 C 120 20, 200 112, 276 66"
        fill="none"
        stroke="var(--app-color-border)"
        stroke-width="5"
        stroke-linecap="round"
        stroke-dasharray="1 10"
      />

      <!-- 档口节点 -->
      <g>
        <circle cx="44" cy="66" r="10" fill="#fff" stroke="var(--app-color-info)" stroke-width="3" />
        <text x="44" y="102" text-anchor="middle" font-size="11" fill="var(--app-color-text-2)">档口</text>
      </g>

      <!-- 交付点节点 -->
      <g>
        <circle cx="276" cy="66" r="10" fill="#fff" stroke="var(--app-color-primary)" stroke-width="3" />
        <text x="276" y="102" text-anchor="middle" font-size="11" fill="var(--app-color-text-2)">交付点</text>
      </g>

      <!-- 骑手点：按任务状态三档定位（ACCEPTED 靠档口 / PICKED_UP 途中 / DELIVERED 达终点） -->
      <g v-if="showRider" class="route-map__rider" :style="{ transform: `translate(${riderX}px, 0)` }">
        <circle class="route-map__pulse" cx="0" cy="54" r="14" :fill="stale ? 'var(--app-color-text-4)' : 'var(--app-color-primary)'" opacity="0.25" />
        <circle cx="0" cy="54" r="8" :fill="stale ? 'var(--app-color-text-4)' : 'var(--app-color-primary)'" stroke="#fff" stroke-width="2.5" />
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
  /** 任务状态：ACCEPTED 靠档口 / PICKED_UP 途中 / DELIVERED 终点 */
  taskStatus?: string
}

const props = withDefaults(defineProps<Props>(), {
  point: null,
  stale: false,
  distanceText: undefined,
  statusText: undefined,
  sharing: false,
  taskStatus: '',
})

const showRider = computed(() => props.sharing && props.point !== null && props.point !== undefined)

/** 骑手点在路线上的横向定位（三档示意，无真实比例数据） */
const riderX = computed(() => {
  switch (props.taskStatus) {
    case 'ACCEPTED':
      return 60
    case 'PICKED_UP':
      return 118
    case 'DELIVERED':
      return 232
    default:
      return 60
  }
})
</script>

<style scoped lang="scss">
.route-map {
  &__svg {
    display: block;
    width: 100%;
  }

  &__rider {
    transition: transform 1.2s ease;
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
