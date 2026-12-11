<template>
  <div
    class="bottom-bar"
    :class="{ 'bottom-bar--border': border }"
    :style="{
      height: `calc(${contentHeight} + ${safeAreaInsetBottom ? 'var(--app-safe-bottom)' : '0px'})`,
      paddingBottom: safeAreaInsetBottom ? 'var(--app-safe-bottom)' : '0',
    }"
  >
    <div class="bottom-bar__left">
      <slot />
    </div>
    <div v-if="$slots.right" class="bottom-bar__right">
      <slot name="right" />
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  /** 自动追加底部安全区（iPhone 刘海屏） */
  safeAreaInsetBottom?: boolean
  /** 内容区高度（不含安全区；px，参与 vw 换算） */
  height?: number | string
  /** 顶部分割线 */
  border?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  safeAreaInsetBottom: true,
  height: 56,
  border: true,
})

const contentHeight = typeof props.height === 'number' ? `${props.height}px` : props.height
</script>

<style scoped lang="scss">
.bottom-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: var(--van-sticky-z-index, 99);
  display: flex;
  align-items: center;
  padding-right: var(--app-space-4);
  padding-left: var(--app-space-4);
  background: var(--app-color-bg-card);
  box-shadow: var(--app-shadow-nav);
  box-sizing: border-box;

  &--border {
    border-top: 1px solid var(--app-color-border);
  }

  &__left {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: center;
  }

  &__right {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    margin-left: var(--app-space-3);
  }
}
</style>
