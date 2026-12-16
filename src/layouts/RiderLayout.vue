<template>
  <div class="rider-layout">
    <!-- 顶部栏 -->
    <header class="rider-layout__bar">
      <div class="rider-layout__brand">
        <span class="rider-layout__logo">骑</span>
        <span class="rider-layout__title">骑手工作台</span>
      </div>
      <div class="rider-layout__actions">
        <div class="rider-layout__voice">
          <van-icon name="volume-o" />
          <span>接单提醒</span>
          <van-switch
            :model-value="riderStore.voiceEnabled"
            size="18"
            @update:model-value="onVoiceToggle"
          />
        </div>
        <button class="rider-layout__logout" type="button" @click="onLogout">退出登录</button>
      </div>
    </header>

    <main class="rider-layout__main">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useRiderStore } from '@/store/rider'
import { useUserStore } from '@/store/user'
import { deleteSession } from '@/api/auth'

const router = useRouter()
const riderStore = useRiderStore()
const userStore = useUserStore()

function onVoiceToggle(value: boolean): void {
  riderStore.toggleVoice()
  void value
}

async function onLogout(): Promise<void> {
  riderStore.stopPolling()
  try {
    await deleteSession({ silent: true })
  } catch {
    // 401 亦清本地（登出为客户端清理语义）
  }
  userStore.clear()
  void router.replace('/login')
}
</script>

<style scoped lang="scss">
.rider-layout {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  &__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-3) var(--app-space-5);
    background: var(--app-color-bg-card);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  }

  &__brand {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
  }

  &__logo {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: var(--app-radius-md);
    color: #fff;
    font-weight: var(--app-font-weight-bold);
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-warning));
  }

  &__title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: var(--app-space-4);
  }

  &__voice {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__logout {
    padding: 6px 16px;
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    background: transparent;
    cursor: pointer;
  }

  &__main {
    padding: var(--app-space-4) var(--app-space-5);
  }
}
</style>
