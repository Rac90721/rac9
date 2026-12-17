<template>
  <div class="app-tabbar">
    <router-link
      v-for="tab in TABS"
      :key="tab.path"
      :to="tab.path"
      class="app-tabbar__item"
      :class="{ 'app-tabbar__item--active': isActive(tab.path) }"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <!-- 首页 -->
        <g v-if="tab.key === 'home'">
          <path d="M4 11.5 12 4l8 7.5" />
          <path d="M6 10v9a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 19v-9" />
          <path d="M10 20v-5h4v5" />
        </g>
        <!-- 拼单（v6：底栏 5 项含拼单） -->
        <g v-else-if="tab.key === 'group'">
          <circle cx="9" cy="8.5" r="3" />
          <circle cx="16" cy="9.5" r="2.4" />
          <path d="M3.5 19.5c.6-2.8 2.9-4.3 5.5-4.3s4.9 1.5 5.5 4.3" />
          <path d="M14.5 15.6c2 .3 3.6 1.4 4.2 3.4" />
        </g>
        <!-- 神券 -->
        <g v-else-if="tab.key === 'coupon'">
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="M3 11h4l1.5 2 2-3 1.5 1.5L14 9l1.5 2H21" />
        </g>
        <!-- 订单 -->
        <g v-else-if="tab.key === 'order'">
          <rect x="5" y="4" width="14" height="17" rx="2.5" />
          <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4" />
        </g>
        <!-- 我的 -->
        <g v-else>
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5.5 19.5c.8-3 3.4-4.5 6.5-4.5s5.7 1.5 6.5 4.5" />
        </g>
      </svg>
      <span class="app-tabbar__label">{{ tab.text }}</span>
      <!-- 消息未读红点（四期 B：我的 Tab 角标） -->
      <span
        v-if="tab.key === 'mine' && messageStore.unreadCount > 0"
        class="app-tabbar__dot"
      />
    </router-link>
    <!-- iPhone 安全区占位 -->
    <div class="app-tabbar__safe" />
  </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { useMessageStore } from '@/store/message'

const messageStore = useMessageStore()

interface TabDef {
  key: 'home' | 'group' | 'coupon' | 'order' | 'mine'
  path: string
  text: string
}

const TABS: TabDef[] = [
  { key: 'home', path: '/student/home', text: '首页' },
  { key: 'group', path: '/student/group', text: '拼单' },
  { key: 'coupon', path: '/student/coupons-center', text: '神券' },
  { key: 'order', path: '/student/orders', text: '订单' },
  { key: 'mine', path: '/student/user', text: '我的' },
]

const route = useRoute()

function isActive(path: string): boolean {
  return route.path === path
}
</script>

<style scoped lang="scss">
.app-tabbar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 100;
  display: flex;
  background: var(--app-grad-card);
  border-top: 1px solid var(--app-color-border);
  box-shadow: var(--app-shadow-nav);
  padding-bottom: var(--app-safe-bottom);

  &__item {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 52px;
    color: var(--app-color-text-3);
    text-decoration: none;
    transition: color 0.2s ease;

    svg {
      width: 24px;
      height: 24px;
      margin-bottom: 2px;
    }

    &--active {
      color: var(--app-color-primary);

      svg {
        // 激活态图标填充淡主色（描边 + 浅填充）
        fill: var(--app-color-primary-soft);
      }
    }
  }

  &__label {
    font-size: var(--app-font-xs);
    line-height: 1;
  }

  &__dot {
    position: absolute;
    top: 7px;
    left: calc(50% + 12px);
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--app-color-price);
    box-shadow: 0 0 0 2px var(--app-color-bg-card);
  }
}
</style>
