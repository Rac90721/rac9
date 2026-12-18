<template>
  <span class="user-page__opt-badge" :class="{ 'user-page__opt-badge--active': active }">
    {{ text }}
  </span>
</template>

<script setup lang="ts">
/**
 * 我的页选项未读徽标（v10）：三套方案共用同一视觉。
 * - active=true：有未读 → 主题色实底白字（文案含未读数字，如「未读 2 条」）
 * - active=false：无未读 → 柔底次级字（「全部已读」）
 */
withDefaults(defineProps<{ text: string; active?: boolean }>(), { active: false })
</script>

<style scoped lang="scss">
.user-page__opt-badge {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  max-width: 100%;
  padding: 1px 7px;
  border-radius: var(--app-radius-pill);
  color: var(--app-color-text-2);
  font-size: 10px;
  font-weight: var(--app-font-weight-medium);
  line-height: 16px;
  white-space: nowrap;
  background: var(--app-color-primary-soft);

  &--active {
    color: #fff;
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-primary-deep));
    box-shadow: 0 2px 6px rgb(255 107 53 / 24%);
  }
}
</style>
