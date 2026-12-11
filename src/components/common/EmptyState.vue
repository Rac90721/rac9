<template>
  <div class="empty-state">
    <div class="empty-state__icon" :style="{ width: `${iconSize}px`, height: `${iconSize}px` }">
      <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="60" fill="var(--app-color-bg-page)" />
        <!-- 默认：文档 -->
        <g v-if="icon === 'default'" stroke="var(--app-color-text-4)" stroke-width="4" fill="none" stroke-linecap="round">
          <rect x="42" y="32" width="36" height="52" rx="6" />
          <path d="M48 48h24M48 60h24M48 72h16" />
        </g>
        <!-- 购物车 -->
        <g v-else-if="icon === 'cart'" stroke="var(--app-color-text-4)" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M38 44h44l-4 36a6 6 0 0 1-6 5H48a6 6 0 0 1-6-5l-4-36z" />
          <path d="M44 48v-8a16 16 0 0 1 32 0v8" />
        </g>
        <!-- 订单 -->
        <g v-else-if="icon === 'order'" stroke="var(--app-color-text-4)" stroke-width="4" fill="none" stroke-linecap="round">
          <path d="M40 34h40a4 4 0 0 1 4 4v48a4 4 0 0 1-4 4H40a4 4 0 0 1-4-4V38a4 4 0 0 1 4-4z" />
          <path d="M44 46h32M44 58h32M44 70h20" />
        </g>
        <!-- 搜索 -->
        <g v-else stroke="var(--app-color-text-4)" stroke-width="4" fill="none" stroke-linecap="round">
          <circle cx="52" cy="52" r="18" />
          <path d="M66 66l18 18" />
        </g>
      </svg>
    </div>
    <p class="empty-state__desc">{{ description }}</p>
    <div v-if="$slots.default" class="empty-state__action">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  description?: string
  /** 内置本地 SVG 插画（不依赖网络图） */
  icon?: 'default' | 'cart' | 'order' | 'search'
  /** 图标尺寸（px，参与 vw 换算） */
  iconSize?: number
}

withDefaults(defineProps<Props>(), {
  description: '暂无数据',
  icon: 'default',
  iconSize: 96,
})
</script>

<style scoped lang="scss">
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--app-space-8) var(--app-space-4);

  &__icon {
    margin-bottom: var(--app-space-3);
  }

  &__desc {
    max-width: 80%;
    margin: 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-md);
    text-align: center;
    word-break: break-all;
  }

  &__action {
    margin-top: var(--app-space-4);
  }
}
</style>
