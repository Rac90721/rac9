<template>
  <div class="track-page">
    <van-nav-bar title="配送进度" left-arrow fixed placeholder @click-left="goBack" />

    <LoadingSkeleton v-if="showSkeleton" type="detail" />
    <template v-else-if="showError">
      <AppState
        type="error"
        description="网络异常，请检查网络连接"
        action-text="重新加载"
        @retry="refreshDetail"
      />
    </template>

    <template v-else-if="detail">
      <!-- 顶部状态头（固定）：核心状态 + 预计送达 -->
      <div class="track-page__head">
        <div class="track-page__status-dot" :class="{ 'track-page__status-dot--finished': finished }" />
        <div class="track-page__head-main">
          <div class="track-page__status-text">{{ statusText }}</div>
          <div v-if="distanceEtaText" class="track-page__promise">{{ distanceEtaText }}</div>
          <div v-else-if="promiseWindow" class="track-page__promise">预计 {{ promiseWindow }} 送达</div>
          <div v-else-if="finished" class="track-page__promise">{{ statusText }}</div>
          <!-- v5 签名件：到楼时刻 -->
          <EtaClock
            class="track-page__eta"
            compact
            :now="etaBaseMs"
            :eta-minutes="0"
            :delivery-point-name="detail.order.deliveryPointName ?? null"
          />
        </div>
      </div>

      <!-- ============ 配送模式 ============ -->
      <template v-if="isDelivery">
        <!-- 地图（批次 B-3：AmapRoute 统一入口——无 Key 静默降级 SVG，有 Key 切真地图） -->
        <div class="track-page__section">
          <AmapRoute
            :point="riderPoint"
            :stale="locationStale"
            :status-text="locationStatusText"
            :distance-text="riderDistanceText"
            :sharing="tracking?.sharing ?? false"
            :task-status="tracking?.taskStatus ?? detail.deliveryTask?.status ?? ''"
            :rider-lng-lat="riderLngLat"
            :start-lng-lat="shopLngLat"
            :end-lng-lat="endLngLat"
            @route-info="onRouteInfo"
          />
        </div>

        <!-- v5 签名件 2：出餐站牌（地图正下方，5 站 + 每站 HH:MM + 当前站一句话） -->
        <div class="track-page__section">
          <StationBoard
            :status="detail.order.status"
            :task-status="tracking?.taskStatus ?? detail.deliveryTask?.status ?? null"
            :now-ms="stationBaseMs"
          />
        </div>

        <!-- 骑手信息卡（V3：详情 deliveryTask.rider 已下发学生端；未派单时占位态） -->
        <div class="track-page__section">
          <RiderCard
            :name="rider?.name ?? null"
            :avatar="rider?.avatar ?? null"
            :status-text="riderCardStatus"
            :order-id="detail.order.id"
          />
        </div>

        <!-- 配送进度时间轴 -->
        <div class="track-page__section">
          <div class="track-page__card">
            <div class="track-page__card-title">配送进度</div>
            <div class="track-page__timeline">
              <div
                v-for="(node, index) in deliveryNodes"
                :key="node.key"
                class="track-page__timeline-item"
                :class="{ 'track-page__timeline-item--last': index === deliveryNodes.length - 1 }"
              >
                <div class="track-page__timeline-dot" :class="{ 'track-page__timeline-dot--done': node.done }" />
                <div class="track-page__timeline-body">
                  <div
                    class="track-page__timeline-text"
                    :class="{ 'track-page__timeline-text--pending': !node.done }"
                  >
                    {{ node.text }}
                  </div>
                  <div v-if="node.time" class="track-page__timeline-time">{{ formatTime(node.time) }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 配送信息卡 -->
        <div class="track-page__section">
          <van-cell-group inset>
            <van-cell title="交付点" :value="detail.order.deliveryPointName" />
            <van-cell title="配送时段" :value="`${detail.order.bizDate} ${detail.order.timeWindow}`" />
            <van-cell v-if="showRecvCode" title="收货码（向骑手出示）">
              <template #value>
                <span class="track-page__recv-code">{{ detail.deliveryTask?.recvCode }}</span>
              </template>
            </van-cell>
          </van-cell-group>
        </div>
      </template>

      <!-- ============ 自取模式（批次 3 已启用：takeType=SELF_PICKUP） ============ -->
      <template v-else>
        <div class="track-page__section">
          <div class="track-page__pickup-code-card">
            <div class="track-page__pickup-code-label">取餐方式</div>
            <div class="track-page__pickup-code">到店自取</div>
            <div class="track-page__pickup-code-hint">备餐完成后请到档口报手机尾号取餐</div>
          </div>
        </div>
        <div class="track-page__section">
          <div class="track-page__card">
            <div class="track-page__card-title">备餐进度</div>
            <div class="track-page__timeline">
              <div
                v-for="(node, index) in pickupNodes"
                :key="node.key"
                class="track-page__timeline-item"
                :class="{ 'track-page__timeline-item--last': index === pickupNodes.length - 1 }"
              >
                <div class="track-page__timeline-dot" :class="{ 'track-page__timeline-dot--done': node.done }" />
                <div class="track-page__timeline-body">
                  <div
                    class="track-page__timeline-text"
                    :class="{ 'track-page__timeline-text--pending': !node.done }"
                  >
                    {{ node.text }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- 联系商家悬浮入口（IM 客服，扩展模块） -->
      <ContactFloatButton v-if="detail" :order-id="detail.order.id" />

      <!-- 联系档口（V3 shop.phone：取号 tel 拨出；无号降级提示） -->
      <div class="track-page__section">
        <van-cell-group inset>
          <van-cell title="联系档口" icon="phone-o" is-link @click="onCallShop" />
        </van-cell-group>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useDeliveryTrack } from '@/hooks/useDeliveryTrack'
import { useShopStore } from '@/store/shop'
import { formatTime } from '@/utils/format'
import { promiseWindowRange } from '@/utils/promise'
import { parseGeoString } from '@/utils/geo'
import {
  AmapRoute,
  AppState,
  ContactFloatButton,
  EtaClock,
  LoadingSkeleton,
  RiderCard,
  StationBoard,
} from '@/components'

const route = useRoute()
const router = useRouter()
const shopStore = useShopStore()

const orderId = computed(() => Number(route.params.orderId))

// 门店坐标缓存（地图起点数据源）
void shopStore.ensureLoaded()

const {
  detail,
  loading,
  error,
  tracking,
  refreshDetail,
  isDelivery,
  finished,
  statusText,
  promiseWindow,
  deliveryNodes,
  pickupNodes,
  riderPoint,
  locationStale,
  locationStatusText,
  riderDistanceText,
} = useDeliveryTrack(orderId)

const showSkeleton = computed(() => loading.value && !detail.value)
const showError = computed(() => error.value !== null && !detail.value)

/** 收货码：任务存在且未核销时展示 */
const showRecvCode = computed(() => {
  const task = detail.value?.deliveryTask
  return task !== undefined && task !== null && !!task.recvCode
})

/** 骑手信息（非空防御：任务/骑手可能为空） */
const rider = computed(() => detail.value?.deliveryTask?.rider ?? null)

/** 路线起点：商家坐标（门店缓存，V3 shop.lng/lat；缺失 → null 降级三档定位） */
const shopLngLat = computed(() => {
  const shopId = detail.value?.order.shopId
  return shopId === undefined ? null : shopStore.lngLatOf(shopId)
})

/** 路线终点：交付点坐标（"lng,lat" 字符串解析，非法 → null） */
const endLngLat = computed(() =>
  parseGeoString(detail.value?.order.deliveryPointGeo ?? null),
)

/** 骑手实时经纬度（快照 point 已含 lng/lat） */
const riderLngLat = computed(() => {
  const p = riderPoint.value
  if (!p) return null
  return { lng: p.lng, lat: p.lat }
})

/** AmapRoute 回传的路线信息（降级模式 = 直线距离 + 骑行估算） */
const routeInfo = ref<{ distanceM?: number; durationSeconds?: number } | null>(null)
function onRouteInfo(info: { distanceM?: number; durationSeconds?: number } | null): void {
  routeInfo.value = info
}

/** 顶部距离/时长文案：「距您还有 X 米 · 约 Y 分钟」 */
const distanceEtaText = computed(() => {
  const info = routeInfo.value
  if (!info?.distanceM) return undefined
  const metersText = info.distanceM >= 1000 ? `约 ${(info.distanceM / 1000).toFixed(1)} 公里` : `约 ${info.distanceM} 米`
  const minutes = info.durationSeconds ? Math.max(1, Math.ceil(info.durationSeconds / 60)) : null
  return minutes ? `距您还有 ${metersText} · 约 ${minutes} 分钟送达` : `距您还有 ${metersText}`
})

/** 骑手卡片状态文案 */const riderCardStatus = computed(() => {
  const status = tracking.value?.taskStatus ?? detail.value?.deliveryTask?.status ?? ''
  const text: Record<string, string> = {
    ASSIGNED: '等待骑手确认接单',
    ACCEPTED: '骑手正在前往档口',
    PICKED_UP: '骑手配送中',
    DELIVERED: '已送达',
  }
  return text[status] ?? '等待派单'
})

/** v5 R2 D-13：跟踪页时间与「配送时段」同基准（订单 bizDate 的承诺窗），不再出现两套时刻 */
const promiseRange = computed(() =>
  promiseWindowRange({
    bizDate: detail.value?.order.bizDate ?? null,
    promiseWindow: detail.value?.order.promiseWindow ?? null,
    timeWindow: detail.value?.order.timeWindow ?? null,
  }),
)
/** 到楼时刻基准 = 承诺窗末端（业务日期） */
const etaBaseMs = computed(() => promiseRange.value.endMs ?? Date.now())
/** 站牌推演基准 = 配送时段起点（业务日期） */
const stationBaseMs = computed(() => promiseRange.value.startMs ?? undefined)

async function onCallShop(): Promise<void> {
  // V3 shop.phone 已返回：从门店缓存取号拨出（H5 tel: 链接）；无号降级提示
  const shopId = detail.value?.order.shopId
  if (shopId === undefined) return
  await shopStore.ensureLoaded()
  const phone = shopStore.phoneOf(shopId)
  if (phone) {
    window.location.href = `tel:${phone}`
  } else {
    showToast('档口暂未登记电话，如有问题请申请售后')
  }
}

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.track-page {
  min-height: 100vh;

  // v5 R2 D-05：底部留白，悬浮客服钮不压住「联系档口」与卡片刻度
  padding-bottom: 96px;
  background: var(--app-color-bg-page);

  &__head {
    display: flex;
    align-items: center;
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-bottom: 1px solid var(--app-color-border);
  }

  &__status-dot {
    flex-shrink: 0;
    width: 12px;
    height: 12px;
    margin-right: var(--app-space-3);
    border-radius: 50%;
    background: var(--app-color-primary);
    box-shadow: 0 0 0 4px var(--app-color-primary-soft);
    animation: status-breathe 1.6s ease-in-out infinite;

    &--finished {
      background: var(--app-color-text-4);
      box-shadow: none;
      animation: none;
    }
  }

  &__head-main {
    min-width: 0;
  }

  &__status-text {
    color: var(--app-color-text-1);
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__promise {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__section {
    margin-top: var(--app-space-3);
    padding: 0 var(--app-space-3);
  }

  &__card {
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
  }

  &__card-title {
    margin-bottom: var(--app-space-3);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__timeline-item {
    position: relative;
    display: flex;
    padding-bottom: var(--app-space-4);

    &--last {
      padding-bottom: 0;
    }
  }

  &__timeline-dot {
    flex-shrink: 0;
    width: 10px;
    height: 10px;
    margin: 4px var(--app-space-3) 0 0;
    border-radius: 50%;
    background: var(--app-color-border);

    &--done {
      background: var(--app-color-primary);
      box-shadow: 0 0 0 3px var(--app-color-primary-soft);
    }
  }

  &__timeline-text {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);

    &--pending {
      color: var(--app-color-text-3);
    }
  }

  &__timeline-time {
    margin-top: 2px;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__recv-code {
    color: var(--app-color-primary);
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
    letter-spacing: 2px;
  }

  &__pickup-code-card {
    padding: var(--app-space-6) var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    text-align: center;
  }

  &__pickup-code-label {
    color: var(--app-color-text-2);
    font-size: var(--app-font-md);
  }

  &__pickup-code {
    margin: var(--app-space-3) 0;
    color: var(--app-color-primary);
    font-size: 40px;
    font-weight: var(--app-font-weight-bold);
    letter-spacing: 6px;
  }

  &__pickup-code-hint {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__hint {
    color: var(--app-color-text-4);
    font-size: var(--app-font-sm);
  }
}

@keyframes status-breathe {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.55;
  }
}
</style>
