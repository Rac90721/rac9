<template>
  <div
    class="shop-card"
    :class="{
      'shop-card--disabled': !deliverable || isResting,
    }"
    role="button"
    @click="onClick"
  >
    <div class="shop-card__img">
      <AppImage :src="image" :alt="shop.name">
        <template #fallback>
          <div class="shop-card__placeholder">{{ firstChar }}</div>
        </template>
      </AppImage>
      <span v-if="isResting" class="shop-card__badge">休息中</span>
      <span v-else-if="!deliverable" class="shop-card__badge">{{ reason || '暂不可送' }}</span>
      <!-- v6：便利店零售「7天无理由」标 -->
      <span v-if="supports7DayReturn" class="shop-card__badge shop-card__badge--return">7天无理由</span>
    </div>

    <div class="shop-card__info">
      <div class="shop-card__name-row">
        <span class="shop-card__name app-ellipsis">{{ shop.name }}</span>
      </div>

      <!-- 评分/月售：后端暂无字段，有值才渲染 -->
      <div v-if="rating !== null || monthlySales !== null" class="shop-card__meta">
        <span v-if="rating !== null" class="shop-card__rating">★ {{ rating.toFixed(1) }}</span>
        <span v-if="monthlySales !== null" class="shop-card__sales">月售 {{ monthlySales }}</span>
      </div>

      <!-- 营销标签行（批次 3：横向滚动，红底白字） -->
      <div v-if="mergedPromotions.length > 0" class="shop-card__promotions">
        <span v-for="tag in mergedPromotions" :key="tag" class="shop-card__promotion-tag">
          {{ tag }}
        </span>
      </div>

      <div class="shop-card__fees">
        <template v-if="minOrderCents > 0">
          <Money :cents="minOrderCents" size="sm" precision="0" />
          <span class="shop-card__fee-text"> 起送 · </span>
        </template>
        <template v-if="packingFeeCents !== undefined">
          <Money :cents="packingFeeCents" size="sm" precision="0" />
          <span class="shop-card__fee-text"> 打包 · </span>
        </template>
        <template v-if="deliveryFeeCents !== undefined">
          <Money :cents="deliveryFeeCents" size="sm" precision="0" />
          <span class="shop-card__fee-text"> 配送</span>
        </template>
        <span v-if="etaText" class="shop-card__eta">{{ etaText }}</span>
      </div>

      <!-- v5 签名件：到楼时刻（「到楼 11:52」），与门店 ETA/交付点联动 -->
      <div v-if="hasEtaClock" class="shop-card__eta-row">
        <EtaClock
          class="shop-card__eta"
          compact
          :eta-minutes="etaMinutes"
          :delivery-point-name="deliveryPointName"
        />
      </div>
    </div>

    <div v-if="distanceText" class="shop-card__distance">{{ distanceText }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import AppImage from '@/components/common/AppImage.vue'
import Money from '@/components/common/Money.vue'
import EtaClock from '@/components/business/EtaClock.vue'

interface Props {
  /** 最小展示契约：不绑死 Shop 全量类型 */
  shop: { id: number; name: string }
  /** 门店图；空或加载失败 → 首字渐变占位（懒加载 loading=lazy） */
  image?: string
  /** 营业状态；非 OPEN 视为休息（置灰 + 角标） */
  status?: string
  packingFeeCents?: number
  deliveryFeeCents?: number
  /** 0 = 无起送门槛，不展示 */
  minOrderCents?: number
  /** 是否可送（缺省 true）；false 时整卡置灰但仍可点击 */
  deliverable?: boolean
  /** 不可送原因（如「无可用配送时段」） */
  reason?: string | null
  /** 评分（后端暂无字段，有值才渲染） */
  rating?: number | null
  /** 月售（后端暂无字段，有值才渲染） */
  monthlySales?: number | null
  /** 预计送达文案（后端暂无字段，有值才渲染） */
  etaText?: string | null
  /** 距离文案（门店无坐标，由父级计算后传入；后端暂无字段） */
  distanceText?: string | null
  /** 满减标签文案（如「满20减2」，由 promotionTagOf 计算传入；红底白字） */
  promotionText?: string | null
  /** 营销标签数组（批次 3：满减/免配送费/首单立减等，横向滚动展示） */
  promotions?: string[]
  /** v5：预计送达分钟数（驱动「到楼时刻」签名件） */
  etaMinutes?: number | null
  /** v5：交付点名称（如「3 号楼」，显示在到楼时刻里） */
  deliveryPointName?: string | null
  /** v6：便利店零售支持 7 天无理由退货（卡片标） */
  supports7DayReturn?: boolean
  onClick?: () => void
}

const props = withDefaults(defineProps<Props>(), {
  image: undefined,
  status: 'OPEN',
  packingFeeCents: undefined,
  deliveryFeeCents: undefined,
  minOrderCents: 0,
  deliverable: true,
  reason: null,
  rating: null,
  monthlySales: null,
  etaText: null,
  distanceText: null,
  promotionText: null,
  promotions: () => [],
  etaMinutes: null,
  deliveryPointName: null,
  supports7DayReturn: false,
  onClick: undefined,
})

/** 有 ETA 或交付点时才渲染到楼时刻（避免空壳） */
const hasEtaClock = computed(
  () => props.etaMinutes !== null || (props.deliveryPointName ?? '').trim() !== '',
)

/** 合并标签：兼容旧 promotionText 单标签 + 新 promotions 数组（去重保序） */
const mergedPromotions = computed(() => {
  const tags = [...props.promotions]
  if (props.promotionText) tags.unshift(props.promotionText)
  return Array.from(new Set(tags))
})

const firstChar = computed(() => props.shop.name.trim().charAt(0) || '店')

const isResting = computed(() => props.status !== 'OPEN')
</script>

<style scoped lang="scss">
.shop-card {
  display: flex;
  align-items: center;
  padding: var(--app-space-3) var(--app-space-4);
  background: var(--app-grad-card);
  border-radius: var(--app-radius-xl);
  box-shadow: var(--app-shadow-card-2);
  cursor: pointer;

  &:active {
    opacity: 0.85;
  }

  &--disabled {
    filter: grayscale(0.9);
    opacity: 0.7;
  }

  &__img {
    position: relative;
    flex-shrink: 0;
    width: 96px;
    height: 96px;
    margin-right: var(--app-space-3);

    img {
      width: 100%;
      height: 100%;
      border-radius: var(--app-radius-img);
      object-fit: cover;
    }
  }

  // 首字渐变占位（无图 / 加载失败）
  &__placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    border-radius: var(--app-radius-img);
    color: #fff;
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-warning));
  }

  &__badge {
    position: absolute;
    right: -4px;
    bottom: -4px;
    padding: 2px 6px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
    background: var(--app-color-bg-page);
    border: 1px solid var(--app-color-border);
    white-space: nowrap;

    &--return {
      inset: -4px auto auto -4px;
      color: var(--app-color-primary-deep);
      border-color: var(--app-color-primary-soft);
      background: var(--app-color-primary-soft);
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name-row {
    display: flex;
    align-items: center;
    margin-bottom: var(--app-space-1);
  }

  &__name {
    flex: 1;
    min-width: 0;
    margin-right: var(--app-space-1);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__promotions {
    display: flex;
    gap: 4px;
    margin-top: 2px;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__promotion-tag {
    flex-shrink: 0;
    padding: 1px 6px;
    border-radius: var(--app-radius-sm);
    color: #fff;
    font-size: var(--app-font-xs);
    background: linear-gradient(90deg, var(--app-color-price), var(--app-color-primary));
  }

  &__meta {
    display: flex;
    align-items: center;
    margin-bottom: 2px;
    font-size: var(--app-font-xs);
  }

  &__rating {
    color: var(--app-color-warning);
  }

  &__sales {
    margin-left: var(--app-space-2);
    color: var(--app-color-text-3);
  }

  &__fees {
    display: flex;
    align-items: center;
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__fee-text {
    color: var(--app-color-text-3);
    margin-right: 2px;
  }

  &__eta {
    margin-left: var(--app-space-2);
    color: var(--app-color-text-3);
  }

  &__eta-row {
    margin-top: var(--app-space-2);
  }

  &__distance {
    flex-shrink: 0;
    margin-left: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }
}
</style>
