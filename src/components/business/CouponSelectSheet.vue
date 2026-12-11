<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ maxHeight: '70vh' }"
    @update:show="emit('update:show', $event)"
  >
    <div class="coupon-sheet">
      <div class="coupon-sheet__title">选择优惠券</div>

      <div v-if="coupons.length === 0" class="coupon-sheet__empty">
        <EmptyState icon="cart" description="暂无可用优惠券" />
      </div>

      <div v-else class="coupon-sheet__list">
        <div
          v-for="coupon in coupons"
          :key="coupon.id"
          class="coupon-sheet__item"
          :class="{ 'coupon-sheet__item--disabled': !isApplicable(coupon) }"
          role="button"
          @click="onSelect(coupon)"
        >
          <div class="coupon-sheet__amount">
            <Money :cents="coupon.amountCents" size="md" precision="0" color="price" />
          </div>
          <div class="coupon-sheet__info">
            <div class="coupon-sheet__name">{{ coupon.name }}</div>
            <div class="coupon-sheet__meta">
              <span>{{ coupon.minOrderCents > 0 ? `满${coupon.minOrderCents / 100}元可用` : '无门槛' }}</span>
              <span class="coupon-sheet__dot">·</span>
              <span>有效期至 {{ coupon.expireDate }}</span>
            </div>
            <div v-if="!isApplicable(coupon)" class="coupon-sheet__reason">
              差 {{ formatCents(diffOf(coupon)) }} 可用
            </div>
          </div>
          <van-icon
            v-if="selectedId === coupon.id && isApplicable(coupon)"
            name="success"
            size="18"
            color="var(--app-color-primary)"
          />
        </div>
      </div>
      <div class="coupon-sheet__safe" />
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import EmptyState from '@/components/common/EmptyState.vue'
import Money from '@/components/common/Money.vue'
import { isCouponApplicable } from '@/utils/coupon'
import { formatCents } from '@/utils/format'
import type { Coupon } from '@/types/coupon'

interface Props {
  show: boolean
  /** 全部「已领取未使用」券（含不可用，置灰展示） */
  coupons: Coupon[]
  /** 当前商品小计（分，门槛判定依据） */
  itemAmountCents: number
  /** 当前选中券 id */
  selectedId?: number | null
}

const props = withDefaults(defineProps<Props>(), { selectedId: null })

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'select', coupon: Coupon | null): void
}>()

const isApplicable = (coupon: Coupon) => isCouponApplicable(coupon, props.itemAmountCents)

/** 距门槛差额（分，展示用） */
const diffOf = (coupon: Coupon) => Math.max(0, coupon.minOrderCents - props.itemAmountCents)

const onSelect = (coupon: Coupon) => {
  if (!isApplicable(coupon)) return
  emit('select', coupon)
  emit('update:show', false)
}
</script>

<style scoped lang="scss">
.coupon-sheet {
  padding: var(--app-space-4) var(--app-space-4) 0;

  &__title {
    margin-bottom: var(--app-space-3);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
    text-align: center;
  }

  &__list {
    max-height: 50vh;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    align-items: center;
    padding: var(--app-space-3) 0;
    border-bottom: 1px solid var(--app-color-border);
    cursor: pointer;

    &:last-child {
      border-bottom: none;
    }

    &--disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  }

  &__amount {
    flex-shrink: 0;
    width: 76px;
    text-align: center;
  }

  &__info {
    flex: 1;
    min-width: 0;
    margin-right: var(--app-space-2);
  }

  &__name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__meta {
    display: flex;
    align-items: center;
    margin-top: 2px;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__dot {
    margin: 0 var(--app-space-1);
  }

  &__reason {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__safe {
    height: var(--app-safe-bottom);
  }
}
</style>
