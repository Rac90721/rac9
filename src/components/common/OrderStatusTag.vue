<template>
  <span
    class="order-status-tag"
    :class="`order-status-tag--${size}`"
    :style="{ backgroundColor: meta.bg, color: meta.color }"
  >
    {{ meta.text }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { orderStatusTagOf } from '@/constants/enums'

interface Props {
  /** 订单状态（OrderStatus 枚举值；未知状态兜底灰色 + 文案） */
  status: string
  size?: 'md' | 'lg'
}

const props = withDefaults(defineProps<Props>(), { size: 'md' })

const meta = computed(() => orderStatusTagOf(props.status))
</script>

<style scoped lang="scss">
.order-status-tag {
  display: inline-block;
  font-weight: var(--app-font-weight-medium);
  border-radius: var(--app-radius-sm);
  line-height: 1;
  white-space: nowrap;

  &--md {
    padding: 4px 8px;
    font-size: var(--app-font-sm);
  }

  &--lg {
    padding: 6px 10px;
    font-size: var(--app-font-md);
  }
}
</style>
