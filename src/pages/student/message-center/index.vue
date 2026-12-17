<template>
  <div class="message-center">
    <van-nav-bar title="消息中心" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <van-button
          v-if="unreadCount > 0"
          size="mini"
          round
          plain
          type="primary"
          @click="onMarkAllRead"
        >
          全部已读
        </van-button>
      </template>
    </van-nav-bar>

    <!-- 分类筛选 -->
    <van-tabs v-model:active="activeTab" class="message-center__tabs" shrink>
      <van-tab :title="`全部 ${items.length}`" />
      <van-tab :title="`订单 ${countOf('order')}`" />
      <van-tab :title="`拼单 ${countOf('group')}`" />
      <van-tab :title="`优惠券 ${countOf('coupon')}`" />
    </van-tabs>

    <!-- 三态 -->
    <LoadingSkeleton v-if="loading" type="list" :rows="4" />
    <AppState v-else-if="visible.length === 0" type="empty" illustration="order" title="暂无消息" description="订单、拼单与优惠券的新动态都会出现在这里" />

    <div v-else class="message-center__list">
      <div
        v-for="item in visible"
        :key="item.id"
        class="message-center__item"
        :class="{ 'message-center__item--unread': !item.read }"
        role="button"
        @click="onOpen(item)"
      >
        <span class="message-center__dot" />
        <div class="message-center__body">
          <div class="message-center__head">
            <span class="message-center__type">{{ typeTextOf(item.type) }}</span>
            <span class="message-center__title app-ellipsis">{{ item.title }}</span>
            <span class="message-center__time">{{ relativeTime(item.createdAt) }}</span>
          </div>
          <div class="message-center__text app-ellipsis-2">{{ item.body }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useMessageStore } from '@/store/message'
import { filterMessages } from '@/utils/message'
import { relativeTime } from '@/utils/format'
import { MESSAGE_TYPE_TEXT, type MessageItem, type MessageType } from '@/types/message'
import AppState from '@/components/common/AppState.vue'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'

const router = useRouter()
const messageStore = useMessageStore()

const activeTab = ref(0)
const loading = ref(true)

const items = computed(() => messageStore.items)
const unreadCount = computed(() => messageStore.unreadCount)

const TYPES: Array<MessageType | 'all'> = ['all', 'order', 'group', 'coupon']

const visible = computed(() => filterMessages(items.value, TYPES[activeTab.value] ?? 'all'))

function countOf(type: MessageType): number {
  return items.value.filter((m) => m.type === type).length
}

function typeTextOf(type: MessageType): string {
  return MESSAGE_TYPE_TEXT[type]
}

function onOpen(item: MessageItem): void {
  messageStore.markRead(item.id)
  if (item.link) {
    void router.push(item.link)
  } else {
    showToast('该消息无需跳转')
  }
}

async function onMarkAllRead(): Promise<void> {
  try {
    await showConfirmDialog({
      title: '全部已读',
      message: `将 ${unreadCount.value} 条未读消息标记为已读？`,
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return
  }
  messageStore.markAllRead()
  showToast('已全部标记为已读')
}

function goBack(): void {
  void router.back()
}

onMounted(() => {
  messageStore.loadForCurrentUser()
  setTimeout(() => {
    loading.value = false
  }, 200)
})
</script>

<style scoped lang="scss">
.message-center {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);

  &__tabs {
    background: var(--app-color-bg-card);
  }

  &__list {
    padding: var(--app-space-3) var(--app-space-3) 0;
  }

  &__item {
    position: relative;
    display: flex;
    gap: var(--app-space-3);
    padding: var(--app-space-3) var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
    cursor: pointer;

    &:active {
      opacity: 0.9;
    }
  }

  &__dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    margin-top: 6px;
    border-radius: 50%;
    background: transparent;

    .message-center__item--unread & {
      background: var(--app-color-price);
    }
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    margin-bottom: 2px;
  }

  &__type {
    flex-shrink: 0;
    padding: 1px 8px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
  }

  &__title {
    flex: 1;
    min-width: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__time {
    flex-shrink: 0;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__text {
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
    line-height: 1.5;
  }
}
</style>
