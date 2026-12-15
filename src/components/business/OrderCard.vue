<template>
  <div class="order-card" role="button" @click="emit('click', order)">
    <!-- 顶行：档口名 + 状态标签 -->
    <div class="order-card__head">
      <span class="order-card__shop app-ellipsis">{{ shopName ?? `档口 #${order.shopId}` }}</span>
      <OrderStatusTag :status="order.status" />
    </div>

    <!-- 中行：配送时段 + 完整订单号（批次 3：V6 口径，单号全显） -->
    <div class="order-card__meta">
      <span>{{ order.bizDate }} {{ order.timeWindow }}</span>
      <span class="order-card__meta-divider">·</span>
      <span class="order-card__order-no">单号 {{ order.orderNo }}</span>
    </div>

    <!-- 底行：绝对+相对下单时间 + 金额 + 操作按钮（随状态变化） -->
    <div class="order-card__foot">
      <span class="order-card__time">{{ formatDateTime(order.createdAt) }}</span>
      <span class="order-card__relative">{{ relativeTime(order.createdAt) }}</span>
      <Money :cents="order.totalCents" size="lg" color="price" />
      <div v-if="actions.length > 0" class="order-card__actions">
        <van-button
          v-for="action in actions"
          :key="action.key"
          size="mini"
          round
          :plain="action.type === 'plain'"
          :type="action.type === 'primary' ? 'primary' : 'default'"
          @click.stop="onAction(action)"
        >
          {{ action.text }}
        </van-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import Money from '@/components/common/Money.vue'
import OrderStatusTag from '@/components/common/OrderStatusTag.vue'
import { orderActionsOf, type OrderAction } from '@/constants/enums'
import { formatDateTime, relativeTime } from '@/utils/format'
import type { OrderListItem } from '@/types/order'

interface Props {
  order: OrderListItem
  /** 档口名（列表无 shop_name，由页面用门店缓存注入；缺省降级展示 id） */
  shopName?: string | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'click', order: OrderListItem): void
  (e: 'action', payload: { key: OrderAction['key']; order: OrderListItem }): void
}>()

/** 操作按钮由状态机映射（constants/enums.ts orderActionsOf）计算 */
const actions = computed(() => orderActionsOf(props.order.status))

function onAction(action: OrderAction): void {
  emit('action', { key: action.key, order: props.order })
}
</script>

<style scoped lang="scss">
.order-card {
  padding: var(--app-space-3) var(--app-space-4);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-lg);
  cursor: pointer;

  &:active {
    opacity: 0.85;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__shop {
    flex: 1;
    min-width: 0;
    margin-right: var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__meta {
    display: flex;
    align-items: center;
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__meta-divider {
    margin: 0 var(--app-space-1);
  }

  &__foot {
    display: flex;
    align-items: center;
  }

  &__time {
    flex: 1;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__relative {
    margin-right: var(--app-space-2);
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__actions {
    display: flex;
    gap: var(--app-space-2);
    margin-left: var(--app-space-3);
  }
}
</style>
