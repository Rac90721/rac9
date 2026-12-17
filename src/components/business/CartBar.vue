<template>
  <div class="cart-bar">
    <!-- 购物车图标 + 角标 -->
    <div class="cart-bar__icon-wrap" role="button" @click="emit('cartClick')">
      <div
        class="cart-bar__icon"
        :class="{ 'cart-bar__icon--empty': count === 0, 'cart-bar__icon--bump': bumping }"
      >
        <van-icon name="shopping-cart-o" size="24" :color="count > 0 ? '#fff' : 'var(--app-color-text-4)'" />
      </div>
      <van-badge v-if="count > 0" :content="count > 99 ? '99+' : count" class="cart-bar__badge" />
    </div>

    <!-- 总价 / 起送差 -->
    <div class="cart-bar__info" @click="count > 0 && emit('cartClick')">
      <template v-if="count > 0">
        <Money :cents="totalCents" size="lg" color="price" />
        <span v-if="minOrderCents > 0" class="cart-bar__fee-text">
          另需打包/配送费以结算页为准
        </span>
      </template>
      <template v-else>
        <span class="cart-bar__empty-text">未选购商品</span>
      </template>
    </div>

    <!-- 结算按钮 -->
    <van-button
      class="cart-bar__checkout"
      type="primary"
      round
      :disabled="checkoutDisabled"
      @click="emit('checkout')"
    >
      <template v-if="checkoutDisabled && diffCents > 0">差{{ diffText }}起送</template>
      <template v-else>去结算</template>
    </van-button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Money from '@/components/common/Money.vue'
import { diffToMinOrder } from '@/utils/price'

interface Props {
  count: number
  /** 总价（分） */
  totalCents: number
  /** 起送额（分）；≤0 无门槛 */
  minOrderCents?: number
}

const props = withDefaults(defineProps<Props>(), { minOrderCents: 0 })

const emit = defineEmits<{
  (e: 'cartClick'): void
  (e: 'checkout'): void
}>()

const diffCents = computed(() => diffToMinOrder(props.totalCents, props.minOrderCents))
const checkoutDisabled = computed(() => props.count === 0 || diffCents.value > 0)

const diffText = computed(() => {
  const yuan = diffCents.value / 100
  return Number.isInteger(yuan) ? String(yuan) : yuan.toFixed(2)
})

// 加购时图标弹跳动画（count 增长触发）
const bumping = ref(false)
watch(
  () => props.count,
  (next, prev) => {
    if (next > prev) {
      bumping.value = true
      setTimeout(() => (bumping.value = false), 300)
    }
  },
)
</script>

<style scoped lang="scss">
.cart-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 99;
  display: flex;
  align-items: center;
  padding: var(--app-space-2) var(--app-space-4);
  padding-bottom: calc(var(--app-space-2) + var(--app-safe-bottom));
  min-height: 56px;
  background: var(--app-color-bg-card);
  border-top: 1px solid var(--app-color-border);
  box-shadow: var(--app-shadow-nav);
  box-sizing: border-box;

  &__icon-wrap {
    position: relative;
    flex-shrink: 0;
    margin-right: var(--app-space-3);
  }

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--app-color-primary);
    transition: transform 0.3s ease;

    &--empty {
      background: var(--app-color-bg-page);
    }

    &--bump {
      transform: scale(1.15);
    }
  }

  &__badge {
    position: absolute;
    top: -2px;
    right: -6px;
  }

  &__info {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    align-items: flex-start;

    // 合计价：22/800 价格红（tabular-nums）
    :deep(.money) {
      font-size: var(--app-font-price-xl);
      font-weight: var(--app-font-weight-price);
      font-variant-numeric: tabular-nums;
    }
  }

  &__fee-text {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__empty-text {
    color: var(--app-color-text-3);
    font-size: var(--app-font-md);
  }

  &__checkout {
    flex-shrink: 0;
    min-width: 104px;
    height: 44px;
    margin-left: var(--app-space-3);
    border: none;
    border-radius: var(--app-radius-pill);
    font-weight: var(--app-font-weight-bold);
    background: var(--app-gradient-primary);
    box-shadow: var(--app-shadow-primary);
  }
}
</style>
