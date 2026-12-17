<template>
  <section class="pay-breakdown">
    <header class="pay-breakdown__head" role="button" @click="expanded = !expanded">
      <h3 class="pay-breakdown__title">价格构成</h3>
      <span class="pay-breakdown__toggle">{{ expanded ? '收起' : '展开' }}</span>
    </header>

    <div v-show="expanded" class="pay-breakdown__body">
      <div class="pay-breakdown__row">
        <span class="pay-breakdown__label">商品原价</span>
        <span class="pay-breakdown__value">
          <Money :cents="itemAmountCents" size="sm" />
        </span>
      </div>

      <div v-if="discountCents > 0" class="pay-breakdown__row pay-breakdown__row--discount">
        <span class="pay-breakdown__label">优惠（满减 · 红包）</span>
        <span class="pay-breakdown__value pay-breakdown__value--discount">
          -<Money :cents="discountCents" size="sm" :show-symbol="false" />
        </span>
      </div>

      <div class="pay-breakdown__row">
        <span class="pay-breakdown__label">打包费</span>
        <span class="pay-breakdown__value">
          <Money :cents="packingFeeCents" size="sm" />
        </span>
      </div>

      <div class="pay-breakdown__row">
        <span class="pay-breakdown__label">配送费</span>
        <span class="pay-breakdown__value">
          <Money :cents="deliveryFeeCents" size="sm" />
        </span>
      </div>

      <div class="pay-breakdown__row pay-breakdown__row--total">
        <span class="pay-breakdown__label">实付</span>
        <span class="pay-breakdown__value pay-breakdown__value--total">
          <Money :cents="totalCents" size="lg" color="price" />
        </span>
      </div>

      <!-- 对比行：不用券要付多少、本单省多少 -->
      <p v-if="discountCents > 0" class="pay-breakdown__compare">
        不用券要付 ¥{{ withoutCouponText }}，本单省 ¥{{ savingText }}
      </p>

      <!-- 券可用原因一句话 -->
      <p v-if="couponReason" class="pay-breakdown__reason">券为什么能用：{{ couponReason }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import Money from '@/components/common/Money.vue'
import { formatCents } from '@/utils/format'
import { promotionTagOf } from '@/utils/coupon'

/**
 * 实付明细卡（v5 · N2）：把「这单的钱怎么算的 / 券为什么能用」摊开讲清楚。
 * 金额全部由订单既有字段（item_amount_cents / packing_fee_cents / delivery_fee_cents / total_cents）
 * 推导，**不改接口契约**；优惠额 = 三项之和 − 实付（≥0）。
 */
interface Props {
  /** 商品金额（分） */
  itemAmountCents: number
  /** 打包费（分） */
  packingFeeCents: number
  /** 配送费（分） */
  deliveryFeeCents: number
  /** 实付（分，口径 = 接口 total_cents / payAmount） */
  totalCents: number
  /** 券可用原因文案（缺省按商品金额推导演示规则） */
  couponHint?: string | null
}

const props = withDefaults(defineProps<Props>(), {
  couponHint: null,
})

const expanded = ref(true)

/** 优惠额（分）：三项之和与实付的差额（负数当 0，防脏数据） */
const discountCents = computed(() => {
  const sum = props.itemAmountCents + props.packingFeeCents + props.deliveryFeeCents
  const diff = sum - props.totalCents
  return Number.isFinite(diff) && diff > 0 ? diff : 0
})

/** 不用券要付（分）= 商品 + 打包 + 配送 */
const withoutCouponCents = computed(
  () => props.itemAmountCents + props.packingFeeCents + props.deliveryFeeCents,
)

const withoutCouponText = computed(() => formatCents(withoutCouponCents.value, { showSymbol: false }))
const savingText = computed(() => formatCents(discountCents.value, { showSymbol: false }))

/** 券可用原因：优先用传入文案；否则按商品金额推演示规则（满 x 减 y · 已满足） */
const couponReason = computed<string>(() => {
  if (props.couponHint) return props.couponHint
  if (discountCents.value <= 0) return ''
  const tag = promotionTagOf(props.itemAmountCents)
  if (!tag) return ''
  return `${tag.text} · 已满足`
})
</script>

<style scoped lang="scss">
.pay-breakdown {
  padding: var(--app-space-3) var(--app-space-4);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-xl);
  box-shadow: var(--app-shadow-card-2);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    cursor: pointer;
  }

  &__title {
    margin: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__toggle {
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
  }

  &__body {
    margin-top: var(--app-space-2);
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 0;
    font-size: var(--app-font-sm);

    &--discount {
      color: var(--app-color-price);
    }

    &--total {
      margin-top: 4px;
      padding-top: var(--app-space-2);
      border-top: 1px dashed var(--app-color-border);
    }
  }

  &__label {
    color: var(--app-color-text-2);
  }

  &__value {
    color: var(--app-color-text-1);
    font-variant-numeric: tabular-nums;

    &--discount {
      color: var(--app-color-price);
      font-weight: var(--app-font-weight-bold);
    }

    &--total {
      font-weight: var(--app-font-weight-price);
    }
  }

  &__compare,
  &__reason {
    margin: var(--app-space-2) 0 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
    line-height: 1.5;
  }

  &__reason {
    color: var(--app-color-primary-deep);
  }
}
</style>
