<template>
  <span class="user-page__opt-badge" :class="{ 'user-page__opt-badge--active': active }">
    {{ text }}
  </span>
</template>

<script setup lang="ts">
/**
 * 我的页选项未读徽标（v10 共用；v11 配色改 danger-soft + 价格红 + 红点，达 AA 对比）：
 * - active=true：有未读 → 柔红底 + 价格红字 + 前置 5px 红点（文案含未读数字，如「未读 2 条」）
 * - active=false：无未读 → 中性灰底（--app-surface-mute）+ 次级字（「全部已读」）
 */
withDefaults(defineProps<{ text: string; active?: boolean }>(), { active: false })
</script>

<style scoped lang="scss">
.user-page__opt-badge {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 1px 8px;
  border-radius: var(--app-radius-pill);
  color: var(--app-color-text-2);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  background: var(--app-surface-mute);
  box-shadow: none;

  &--active {
    color: var(--app-color-price);
    background: var(--app-color-danger-soft);

    // 前置红点（装饰；文字文案不变）
    &::before {
      content: '';
      flex-shrink: 0;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: var(--app-color-danger);
    }
  }
}
</style>
