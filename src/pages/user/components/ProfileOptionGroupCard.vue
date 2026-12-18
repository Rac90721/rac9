<template>
  <section class="opt-group" :class="{ 'opt-group--open': open }">
    <button
      class="opt-group__header"
      type="button"
      :data-opt-group="group.key"
      :aria-expanded="open ? 'true' : 'false'"
      @click="emit('toggle')"
    >
      <span class="opt-group__icon">
        <van-icon :name="group.icon" size="17" />
      </span>
      <span class="opt-group__body">
        <span class="opt-group__title">{{ group.label }}</span>
        <!-- 一级副标：一行小字提示本栏内容（内容相关一眼可见，单行省略不换行） -->
        <span class="opt-group__desc">{{ group.desc }}</span>
      </span>
      <span class="opt-group__summary">{{ group.summary }}</span>
      <van-icon
        class="opt-group__arrow"
        :class="{ 'opt-group__arrow--open': open }"
        name="arrow-down"
        size="13"
      />
    </button>

    <!-- 展开面板容器（data-opt-panel = 一级栏目 key；收起时不渲染） -->
    <div v-if="open" class="opt-group__panel" :data-opt-panel="group.key">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProfileOptionGroup } from '@/pages/user/composables/useProfileOptions'

/**
 * 可折叠一级选项栏卡片（v10 定稿 · 方案 A 手风琴）：
 * - 整行 header 可点（图标 + 标题 + 一级副标 + 右侧摘要「共 N 项」+ 旋转 chevron），aria-expanded 同步；
 * - 展开后渲染面板（data-opt-panel），二级内容（紧凑单列行）由默认插槽传入。
 */
defineProps<{ group: ProfileOptionGroup; open: boolean }>()

const emit = defineEmits<{ (e: 'toggle'): void }>()
</script>

<style scoped lang="scss">
.opt-group {
  border-radius: var(--app-radius-xl);
  background: var(--app-grad-card);
  box-shadow: var(--app-shadow-card-2);
  overflow: hidden;
  transition: box-shadow var(--app-dur-press) ease;

  &--open {
    box-shadow: var(--app-shadow-card);
  }
}

.opt-group__header {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 62px;
  padding: 10px var(--app-space-4);
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.opt-group__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  color: var(--app-color-primary-deep);
  background: var(--app-color-primary-soft);
  transition:
    color var(--app-dur-enter) ease,
    background var(--app-dur-enter) ease;
}

.opt-group--open .opt-group__icon {
  color: #fff;
  background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-primary-deep));
}

.opt-group__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.opt-group__title {
  max-width: 100%;
  color: var(--app-color-text-1);
  font-size: var(--app-font-md);
  font-weight: var(--app-font-weight-bold);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.opt-group__desc {
  max-width: 100%;
  color: var(--app-color-text-3);
  font-size: var(--app-font-xs);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.opt-group__summary {
  flex-shrink: 0;
  color: var(--app-color-text-3);
  font-size: var(--app-font-xs);
  white-space: nowrap;
}

.opt-group__arrow {
  flex-shrink: 0;
  color: var(--app-color-text-3);
  transition: transform var(--app-dur-enter) ease;
}

.opt-group__arrow--open {
  transform: rotate(180deg);
}

.opt-group__panel {
  margin: 0 var(--app-space-2) var(--app-space-2);
  padding: 2px 0;
  border-radius: var(--app-radius-lg);
  background: var(--app-bg-warm);
  animation: opt-group-panel-in var(--app-dur-enter) ease;
}

@keyframes opt-group-panel-in {
  0% {
    opacity: 0;
    transform: translateY(-4px);
  }

  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
