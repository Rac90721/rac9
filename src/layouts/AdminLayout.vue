<template>
  <div class="admin-layout">
    <!-- 左侧导航 -->
    <aside class="admin-layout__side">
      <div class="admin-layout__logo">
        <span class="admin-layout__logo-icon">校</span>
        <span class="admin-layout__logo-text">商家工作台</span>
      </div>

      <nav class="admin-layout__nav">
        <router-link
          to="/admin/orders"
          class="admin-layout__nav-item"
          :class="{ 'admin-layout__nav-item--active': route.path.startsWith('/admin/orders') }"
        >
          <van-icon name="orders-o" />
          订单工作台
          <van-badge v-if="merchant.processingCount > 0" :content="merchant.processingCount" />
        </router-link>
        <router-link
          to="/admin/menu"
          class="admin-layout__nav-item"
          :class="{ 'admin-layout__nav-item--active': route.path.startsWith('/admin/menu') }"
        >
          <van-icon name="shop-o" />
          菜品管理
        </router-link>
      </nav>

      <div class="admin-layout__side-bottom">
        <!-- 接单提醒开关（首次点击解锁 AudioContext 并试播提示音） -->
        <div class="admin-layout__voice">
          <van-icon name="volume-o" />
          <span>接单提醒</span>
          <van-switch
            :model-value="merchant.voiceEnabled"
            size="18"
            @update:model-value="onVoiceToggle"
          />
        </div>
        <button class="admin-layout__logout" type="button" @click="onLogout">退出登录</button>
      </div>
    </aside>

    <!-- 右侧内容 -->
    <main class="admin-layout__main">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { showConfirmDialog } from 'vant'
import { useMerchantStore } from '@/store/merchant'
import { useUserStore } from '@/store/user'
import { enableAlertSound, playAlertSound } from '@/hooks/useAlertSound'

const route = useRoute()
const router = useRouter()
const merchant = useMerchantStore()
const userStore = useUserStore()

function onVoiceToggle(enabled: boolean): void {
  merchant.toggleVoice()
  if (enabled) {
    // 用户手势解锁自动播放限制，并试播一次提示音
    enableAlertSound()
    playAlertSound()
  }
}

async function onLogout(): Promise<void> {
  try {
    await showConfirmDialog({
      title: '退出登录',
      message: '确定退出商家工作台吗？',
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return
  }
  userStore.clear()
  void router.replace('/login')
}
</script>

<style scoped lang="scss">
.admin-layout {
  display: flex;
  min-height: 100vh;
  background: var(--app-color-bg-page);

  &__side {
    display: flex;
    flex-direction: column;
    width: 200px;
    flex-shrink: 0;
    padding: var(--app-space-4) var(--app-space-3);
    background: var(--app-color-bg-card);
    border-right: 1px solid var(--app-color-border);
    box-sizing: border-box;
  }

  &__logo {
    display: flex;
    align-items: center;
    margin-bottom: var(--app-space-6);
    padding: 0 var(--app-space-2);
  }

  &__logo-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    margin-right: var(--app-space-2);
    border-radius: var(--app-radius-md);
    color: #fff;
    font-weight: var(--app-font-weight-bold);
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-warning));
  }

  &__logo-text {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__nav {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--app-space-2);
  }

  &__nav-item {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    padding: 10px var(--app-space-3);
    border-radius: var(--app-radius-md);
    color: var(--app-color-text-2);
    font-size: var(--app-font-md);
    text-decoration: none;

    :deep(.van-badge) {
      margin-left: auto;
    }

    &--active {
      color: var(--app-color-primary);
      font-weight: var(--app-font-weight-medium);
      background: var(--app-color-primary-soft);
    }
  }

  &__side-bottom {
    display: flex;
    flex-direction: column;
    gap: var(--app-space-3);
  }

  &__voice {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    padding: 0 var(--app-space-2);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);

    .van-switch {
      margin-left: auto;
    }
  }

  &__logout {
    padding: 8px 0;
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-md);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    background: transparent;
    cursor: pointer;

    &:hover {
      color: var(--app-color-danger);
      border-color: var(--app-color-danger);
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
    padding: var(--app-space-6);
  }
}
</style>
