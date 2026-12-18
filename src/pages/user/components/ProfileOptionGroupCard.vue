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
        <van-icon :name="group.icon" size="18" />
      </span>
      <span class="opt-group__body">
        <span class="opt-group__title">{{ group.label }}</span>
        <!-- 一级副标：一行小字提示本栏内容（内容相关一眼可见，单行省略不换行；v11 起右侧只留圆形 chevron） -->
        <span class="opt-group__desc">{{ group.desc }}</span>
      </span>
      <van-icon
        class="opt-group__arrow"
        :class="{ 'opt-group__arrow--open': open }"
        name="arrow-down"
        size="12"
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
 * 可折叠一级选项栏卡片（v10 定稿 · 方案 A 手风琴；v11 美化：白卡 + 28px 软底圆 chevron）：
 * - 整行 header 可点（36 软底图标 + 标题 15/600 + 一级副标 12 + 右侧 28×28 圆形 chevron），aria-expanded 同步；
 * - v11 删除右侧数量摘要（用户要求）：右侧只留软底圆 chevron，展开态转主题色底 + 白箭头 + 180° 旋转；
 * - 展开后渲染面板（data-opt-panel），二级内容（紧凑单列行）由默认插槽传入。
 */
defineProps<{ group: ProfileOptionGroup; open: boolean }>()

const emit = defineEmits<{ (e: 'toggle'): void }>()
</script>

<style scoped lang="scss">
.opt-group {
  border: 1px solid var(--app-surface-border);
  border-radius: var(--app-radius-xl);
  background: var(--app-surface);
  box-shadow: var(--app-shadow-surface);
  overflow: hidden;
  transition:
    box-shadow var(--app-dur-press) ease,
    border-color var(--app-dur-press) ease;

  &--open {
    border-color: var(--app-color-primary-soft);
    box-shadow: var(--app-shadow-surface-open);
  }
}

.opt-group__header {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  min-height: 60px;
  padding: 11px 12px 11px 16px;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;

  // outline 内收 2px：卡片 overflow:hidden 下外扩描边会被裁掉
  &:focus-visible {
    outline: var(--app-focus-ring-width) solid var(--app-color-primary);
    outline-offset: calc(var(--app-focus-ring-offset) * -1);
  }
}

.opt-group__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  color: var(--app-color-primary-deep);
  background: var(--app-color-primary-soft);
  transition:
    color var(--app-dur-enter) ease,
    background var(--app-dur-enter) ease,
    box-shadow var(--app-dur-enter) ease;
}

.opt-group--open .opt-group__icon {
  color: #fff;
  background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-primary-deep));
  box-shadow: 0 3px 8px rgb(31 35 41 / 12%);
  box-shadow: 0 3px 8px color-mix(in srgb, var(--app-color-primary) 24%, transparent);
}

.opt-group__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.opt-group__title {
  max-width: 100%;
  color: var(--app-color-text-title);
  font-size: 15px;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.opt-group__desc {
  max-width: 100%;
  color: var(--app-color-text-3);
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

// 右侧唯一元素：28×28 软底圆 chevron（收起 → primary-deep on primary-soft；展开 → 主题色底 + 白箭头）
.opt-group__arrow {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-right: -2px;
  border-radius: 50%;
  color: var(--app-color-primary-deep);
  background: var(--app-color-primary-soft);
  transition:
    transform 200ms cubic-bezier(0.4, 0, 0.2, 1),
    background-color 200ms ease,
    color 200ms ease;
}

.opt-group__arrow--open {
  transform: rotate(180deg);
}

.opt-group--open .opt-group__arrow {
  color: #fff;
  background: var(--app-color-primary);
}

.opt-group__panel {
  margin: 0 10px 10px;
  padding: 4px 0 2px;
  border-radius: var(--app-radius-lg);
  background: var(--app-bg-warm);
  background: color-mix(in srgb, var(--app-color-primary) 6%, #fff);
  box-shadow: inset 0 0 0 1px rgb(31 35 41 / 3%);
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

// v11 可达性：降低动效时卡片/箭头/图标/面板不做过渡与动画
@media (prefers-reduced-motion: reduce) {
  .opt-group,
  .opt-group--open,
  .opt-group__header,
  .opt-group__icon,
  .opt-group__arrow,
  .opt-group__panel {
    transition: none !important;
    animation: none !important;
  }
}
</style>
