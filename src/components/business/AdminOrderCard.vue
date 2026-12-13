<template>
  <div class="admin-order-card" :class="{ 'admin-order-card--timeout': expired }">
    <div class="admin-order-card__head">
      <span class="admin-order-card__no">{{ order.orderNo }}</span>
      <OrderStatusTag :status="order.status" />
    </div>

    <div class="admin-order-card__meta">
      {{ order.deliveryPointName }} · {{ order.bizDate }} {{ order.timeWindow }}
    </div>

    <div class="admin-order-card__foot">
      <div class="admin-order-card__left">
        <Money :cents="order.totalCents" size="md" color="price" />
        <span v-if="isPendingAccept" class="admin-order-card__countdown">
          <template v-if="expired">接单超时</template>
          <template v-else>剩余 {{ countdownText }}</template>
        </span>
      </div>
      <div class="admin-order-card__actions">
        <van-button
          v-for="action in actions"
          :key="action.key"
          size="small"
          round
          :plain="action.type === 'plain'"
          :type="action.type === 'primary' ? 'primary' : action.type === 'danger' ? 'danger' : 'default'"
          :loading="actioning === action.key"
          @click="emit('action', action, order)"
        >
          {{ action.text }}
        </van-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import dayjs from 'dayjs'
import Money from '@/components/common/Money.vue'
import OrderStatusTag from '@/components/common/OrderStatusTag.vue'
import { useCountdown } from '@/hooks/useCountdown'
import { merchantActionsOf, type MerchantActionMeta } from '@/constants/enums'
import type { MerchantOrder } from '@/types/merchant'

interface Props {
  order: MerchantOrder
  /** 当前执行中的动作 key（按钮 loading） */
  actioning?: string | null
}

const props = withDefaults(defineProps<Props>(), { actioning: null })

const emit = defineEmits<{
  (e: 'action', action: MerchantActionMeta, order: MerchantOrder): void
  (e: 'detail', order: MerchantOrder): void
}>()

const actions = computed(() => merchantActionsOf(props.order.status))

const isPendingAccept = computed(() => props.order.status === 'PENDING_ACCEPT')

// 接单倒计时：后端列表未返回 accept_deadline → 按 createdAt + 3 分钟本地估算（催办清单已登记）
const deadline = computed(() =>
  isPendingAccept.value
    ? dayjs(props.order.createdAt).add(3, 'minute').format('YYYY-MM-DDTHH:mm:ss')
    : undefined,
)
const { text: countdownText, expired } = useCountdown(deadline)
</script>

<style scoped lang="scss">
.admin-order-card {
  padding: var(--app-space-4);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-lg);
  cursor: pointer;

  &--timeout {
    filter: grayscale(0.9);
    opacity: 0.7;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__no {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__meta {
    margin-bottom: var(--app-space-3);
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__left {
    display: flex;
    align-items: baseline;
    gap: var(--app-space-2);
  }

  &__countdown {
    color: var(--app-color-warning);
    font-size: var(--app-font-sm);
    font-variant-numeric: tabular-nums;
  }

  &__actions {
    display: flex;
    gap: var(--app-space-2);
  }
}
</style>
