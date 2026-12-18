<template>
  <div class="map-card" :class="{ 'map-card--passive': passive }">
    <div class="map-card__head">
      <div class="map-card__head-left">
        <span class="map-card__title">{{ title }}</span>
        <span v-if="subtitle" class="map-card__sub app-ellipsis">{{ subtitle }}</span>
      </div>
      <button v-if="hasLocation" class="map-card__expand" type="button" @click="expanded = true">
        查看大图
      </button>
    </div>

    <!-- 地图主体（有坐标才画；无坐标降级示意卡） -->
    <div v-if="hasLocation" class="map-card__map" :style="{ height: `${height}px` }">
      <AmapRoute
        :mode="mode"
        :start-lng-lat="startLngLat ?? null"
        :end-lng-lat="endLngLat ?? null"
        :point="point ?? null"
        :rider-lng-lat="riderLngLat ?? null"
        :sharing="sharing"
        :stale="stale"
        :show-rider="showRider"
        :status-text="statusText"
      />
    </div>
    <div v-else class="map-card__empty">
      <van-icon name="location-o" size="20" color="var(--app-color-text-3)" />
      <span>暂无位置信息</span>
    </div>

    <div v-if="address" class="map-card__addr">
      <van-icon name="shop-o" size="12" color="var(--app-color-text-3)" />
      <span class="app-ellipsis">{{ address }}</span>
    </div>

    <!-- 大图弹层 -->
    <van-popup v-model:show="expanded" position="bottom" round>
      <div class="map-card__popup">
        <div class="map-card__popup-head">
          <span class="map-card__popup-title">{{ title }}</span>
          <button class="map-card__popup-close" type="button" @click="expanded = false">关闭</button>
        </div>
        <div class="map-card__popup-map">
          <AmapRoute
            v-if="expanded"
            :mode="mode"
            :start-lng-lat="startLngLat ?? null"
            :end-lng-lat="endLngLat ?? null"
            :point="point ?? null"
            :rider-lng-lat="riderLngLat ?? null"
            :sharing="sharing"
            :stale="stale"
            :show-rider="showRider"
          />
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import AmapRoute from '@/components/business/AmapRoute.vue'
import type { LngLat } from '@/utils/geo'
import type { LocationPoint } from '@/types/tracking'

interface Props {
  title?: string
  subtitle?: string | null
  address?: string | null
  /** 地图高度（px；档口小地图 ≥140） */
  height?: number
  mode?: 'order' | 'shop' | 'track'
  startLngLat?: LngLat | null
  endLngLat?: LngLat | null
  point?: LocationPoint | null
  riderLngLat?: LngLat | null
  sharing?: boolean
  stale?: boolean
  showRider?: boolean
  statusText?: string
  /**
   * v9：被动展示模式（嵌在滚动列表里的档口小地图用）。
   * 内嵌地图禁用指针事件（触摸/滚轮全部穿透给列表滚动，Leaflet 不再吞手势）；
   * 「查看大图」按钮与大图弹层仍可点击/交互（弹层地图不受影响）。
   */
  passive?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  title: '位置',
  subtitle: null,
  address: null,
  height: 160,
  mode: 'order',
  startLngLat: null,
  endLngLat: null,
  point: null,
  riderLngLat: null,
  sharing: false,
  stale: false,
  showRider: false,
  statusText: '',
  passive: false,
})

const hasLocation = computed(() => props.startLngLat !== null || props.endLngLat !== null)
const expanded = ref(false)
</script>

<style scoped lang="scss">
.map-card {
  padding: var(--app-space-3);
  border-radius: var(--app-radius-xl);
  background: var(--app-grad-card);
  box-shadow: var(--app-shadow-card-2);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__head-left {
    display: flex;
    align-items: baseline;
    gap: var(--app-space-2);
    min-width: 0;
  }

  &__title {
    flex-shrink: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__sub {
    min-width: 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__expand {
    flex-shrink: 0;
    padding: 2px 10px;
    border: 1px solid var(--app-color-primary-soft);
    border-radius: var(--app-radius-pill);
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
    cursor: pointer;
  }

  &__map {
    border-radius: var(--app-radius-lg);
    overflow: hidden;

    :deep(.amap-route__container) {
      height: 100%;
    }
  }

  // v9：passive 模式——内嵌小地图不接手势（穿透给外层列表滚动）；弹层地图不受影响
  &--passive &__map {
    pointer-events: none;

    :deep(.leaflet-container),
    :deep(.leaflet-container *) {
      pointer-events: none !important;
    }
  }

  &__empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--app-space-2);
    height: 96px;
    border-radius: var(--app-radius-lg);
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
    background: var(--app-color-bg-page);
  }

  &__addr {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: var(--app-space-2);
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
  }

  &__popup {
    padding: var(--app-space-3);
    padding-bottom: calc(var(--app-space-4) + var(--app-safe-bottom));
  }

  &__popup-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__popup-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__popup-close {
    border: none;
    color: var(--app-color-primary);
    font-size: var(--app-font-sm);
    background: transparent;
    cursor: pointer;
  }

  &__popup-map {
    height: 320px;
    border-radius: var(--app-radius-lg);
    overflow: hidden;

    :deep(.amap-route__container) {
      height: 100%;
    }
  }
}
</style>
