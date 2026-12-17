<template>
  <div class="chat-page" :style="{ height: `${viewportHeight}px` }">
    <!-- 顶部：商家信息 -->
    <van-nav-bar fixed placeholder>
      <template #left>
        <van-icon name="arrow-left" size="18" @click="goBack" />
      </template>
      <template #title>
        <div class="chat-page__title">
          <div class="chat-page__avatar">{{ shopName.slice(0, 1) }}</div>
          <div class="chat-page__shop">
            <span class="chat-page__shop-name app-ellipsis">{{ shopName }}</span>
            <span class="chat-page__shop-status">在线客服 · 演示版</span>
          </div>
        </div>
      </template>
      <template #right>
        <!-- v5 N3：服务工单入口（带编号的时间轴进度） -->
        <van-icon name="service-o" size="18" aria-label="服务工单" @click="goTicket" />
        <van-icon name="orders-o" size="18" @click="goOrderDetail" />
      </template>
    </van-nav-bar>

    <!-- 聊天区 -->
    <div ref="listEl" class="chat-page__list">
      <template v-for="item in displayItems" :key="item.key">
        <!-- 时间分割线 -->
        <div v-if="item.type === 'divider'" class="chat-page__divider">{{ item.text }}</div>

        <!-- 气泡 -->
        <div
          v-else
          class="chat-page__row"
          :class="item.message?.sender === 'user' ? 'chat-page__row--user' : 'chat-page__row--merchant'"
        >
          <div
            v-if="item.message?.sender === 'merchant'"
            class="chat-page__bubble-avatar"
          >
            {{ shopName.slice(0, 1) }}
          </div>
          <!-- 文字气泡 -->
          <div
            v-if="item.message?.type === 'text'"
            class="chat-page__bubble"
            :class="item.message.sender === 'user' ? 'chat-page__bubble--user' : 'chat-page__bubble--merchant'"
          >
            {{ item.message.text }}
          </div>
          <!-- 订单卡片气泡 -->
          <div
            v-else-if="item.message?.type === 'orderCard' && item.message.orderCard"
            class="chat-page__order-card"
            role="button"
            @click="goOrderDetail"
          >
            <div class="chat-page__order-card-head">
              <span class="chat-page__order-card-no">{{ item.message.orderCard.orderNo }}</span>
              <OrderStatusTag :status="item.message.orderCard.status" />
            </div>
            <div class="chat-page__order-card-foot">
              <Money :cents="item.message.orderCard.totalCents" size="md" color="price" />
              <span class="chat-page__order-card-link">查看订单 ›</span>
            </div>
          </div>
          <div
            v-if="item.message?.sender === 'user'"
            class="chat-page__bubble-avatar chat-page__bubble-avatar--user"
          >
            <UserAvatar :avatar="userStore.userInfo?.avatar" :nickname="userStore.userInfo?.nickname || '我'" :size="28" />
          </div>
        </div>
      </template>

      <!-- 对方正在输入 -->
      <div v-if="chat.merchantTyping" class="chat-page__row chat-page__row--merchant">
        <div class="chat-page__bubble-avatar">{{ shopName.slice(0, 1) }}</div>
        <div class="chat-page__bubble chat-page__bubble--merchant chat-page__typing">
          <span class="chat-page__typing-dot" />
          <span class="chat-page__typing-dot" />
          <span class="chat-page__typing-dot" />
        </div>
      </div>
    </div>

    <!-- 快捷面板（+ 展开） -->
    <div v-if="quickPanelShow" class="chat-page__quick">
      <button
        v-for="phrase in QUICK_PHRASES"
        :key="phrase.id"
        class="chat-page__quick-item"
        type="button"
        @click="onQuickPhrase(phrase.text)"
      >
        {{ phrase.text }}
      </button>
      <!-- v4.1 P3：用户自定义快捷短语（与内置短语并列，一键发送） -->
      <button
        v-for="phrase in phraseStore.phrases"
        :key="phrase.id"
        class="chat-page__quick-item chat-page__quick-item--custom"
        type="button"
        @click="onQuickPhrase(phrase.text)"
      >
        {{ phrase.text }}
      </button>
      <button class="chat-page__quick-item" type="button" @click="onSendOrderCard">
        📋 发送当前订单
      </button>
    </div>

    <!-- 底部输入区 -->
    <div class="chat-page__input-bar">
      <button class="chat-page__plus" type="button" @click="quickPanelShow = !quickPanelShow">
        <van-icon :name="quickPanelShow ? 'cross' : 'plus'" size="20" />
      </button>
      <input
        ref="inputEl"
        v-model="draft"
        class="chat-page__input"
        type="text"
        placeholder="输入消息…"
        maxlength="200"
        @keyup.enter="onSend"
      />
      <button
        class="chat-page__send"
        :class="{ 'chat-page__send--disabled': draft.trim() === '' }"
        type="button"
        :disabled="draft.trim() === ''"
        @click="onSend"
      >
        发送
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRequest } from '@/api/useRequest'
import { getOrderDetail } from '@/api/order'
import { useChatStore } from '@/store/chat'
import { useUserStore } from '@/store/user'
import { usePhraseStore } from '@/store/phrase'
import UserAvatar from '@/components/common/UserAvatar.vue'
import { useShopStore } from '@/store/shop'
import { formatTime } from '@/utils/format'
import { QUICK_PHRASES, TIME_DIVIDER_GAP_MS } from '@/utils/chat'
import Money from '@/components/common/Money.vue'
import OrderStatusTag from '@/components/common/OrderStatusTag.vue'

const route = useRoute()
const router = useRouter()
const chat = useChatStore()
const userStore = useUserStore()
const phraseStore = usePhraseStore()
const shopStore = useShopStore()

const orderId = computed(() => Number(route.params.orderId))

// 订单信息（订单卡片数据源 + 店名）
const { data: detail } = useRequest(getOrderDetail, {
  defaultParams: [orderId.value],
  refreshDeps: [orderId],
})

const shopName = computed(
  () => (detail.value ? shopStore.nameOf(detail.value.order.shopId) ?? `档口 #${detail.value.order.shopId}` : '商家客服'),
)

// ---------- 会话管理 ----------
onMounted(() => {
  void shopStore.ensureLoaded()
  chat.openSession(orderId.value)
})
onBeforeUnmount(() => {
  chat.closeSession()
})

// ---------- 消息渲染（含时间分割线） ----------
interface DisplayItem {
  key: string
  type: 'divider' | 'message'
  text?: string
  message?: (typeof chat.messages.value)[number]
}

const displayItems = computed<DisplayItem[]>(() => {
  const items: DisplayItem[] = []
  const list = chat.messages
  for (let i = 0; i < list.length; i++) {
    const message = list[i]
    if (!message) continue
    const prev = i > 0 ? list[i - 1] : null
    if (!prev || message.createdAt - (prev?.createdAt ?? 0) > TIME_DIVIDER_GAP_MS) {
      items.push({
        key: `divider-${message.id}`,
        type: 'divider',
        text: formatTime(message.createdAt),
      })
    }
    items.push({ key: message.id, type: 'message', message })
  }
  return items
})

// ---------- 自动滚动到底部（smooth） ----------
const listEl = ref<HTMLElement | null>(null)
async function scrollToBottom(): Promise<void> {
  await nextTick()
  const el = listEl.value
  if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
}
watch(() => chat.messages.length, () => void scrollToBottom())
watch(() => chat.merchantTyping, () => void scrollToBottom())

// ---------- 发送 ----------
const draft = ref('')
const inputEl = ref<HTMLInputElement | null>(null)
const quickPanelShow = ref(false)

function onSend(): void {
  const text = draft.value
  if (!text.trim()) return
  chat.sendText(text)
  draft.value = '' // 发送后自动清空
  quickPanelShow.value = false
  void nextTick(() => inputEl.value?.focus()) // 保持聚焦
}

function onQuickPhrase(text: string): void {
  draft.value = text
  onSend()
}

function onSendOrderCard(): void {
  if (!detail.value) return
  chat.sendOrderCard({
    orderId: detail.value.order.id,
    orderNo: detail.value.order.orderNo,
    totalCents: detail.value.order.totalCents,
    status: detail.value.order.status,
  })
  quickPanelShow.value = false
}

// ---------- 键盘遮挡（visualViewport 方案） ----------
// 键盘弹出时视觉视口高度收缩 → 容器高度跟随 → 输入区始终贴在键盘上方
const viewportHeight = ref(window.innerHeight)
function syncViewportHeight(): void {
  viewportHeight.value = window.visualViewport
    ? window.visualViewport.height
    : window.innerHeight
}
onMounted(() => {
  syncViewportHeight()
  window.visualViewport?.addEventListener('resize', syncViewportHeight)
  window.visualViewport?.addEventListener('scroll', syncViewportHeight)
  void scrollToBottom()
})
onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener('resize', syncViewportHeight)
  window.visualViewport?.removeEventListener('scroll', syncViewportHeight)
})

// ---------- 导航 ----------
function goOrderDetail(): void {
  void router.push(`/student/order-detail/${orderId.value}`)
}

/** v5 N3：进当前订单的工单时间轴（无工单时页面按订单当场新建） */
function goTicket(): void {
  void router.push({ path: '/student/support-ticket', query: { orderId: String(orderId.value) } })
}
function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.chat-page {
  display: flex;
  flex-direction: column;
  background: var(--app-color-bg-page);

  &__title {
    display: flex;
    align-items: center;
  }

  &__avatar {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    margin-right: var(--app-space-2);
    border-radius: 50%;
    color: #fff;
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-bold);
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-warning));
  }

  &__shop {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  &__shop-name {
    max-width: 180px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__shop-status {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__list {
    flex: 1;
    min-height: 0;
    padding: var(--app-space-3);
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }

  &__divider {
    margin: var(--app-space-3) 0;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-align: center;
  }

  &__row {
    display: flex;
    align-items: flex-start;
    margin-bottom: var(--app-space-3);

    &--user {
      justify-content: flex-end;
    }
  }

  &__bubble-avatar {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    margin-right: var(--app-space-2);
    border-radius: 50%;
    color: #fff;
    font-size: var(--app-font-xs);
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-warning));

    &--user {
      margin-right: 0;
      margin-left: var(--app-space-2);
      color: var(--app-color-primary);
      background: var(--app-color-primary-soft);
    }
  }

  &__bubble {
    position: relative;
    max-width: 72%;
    padding: 10px 14px;
    border-radius: var(--app-radius-md);
    font-size: var(--app-font-md);
    line-height: 1.5;
    word-break: break-word;

    &--user {
      color: #fff;
      background: var(--app-color-primary);
      border-top-right-radius: 2px; // 微信风格小箭头角

      &::after {
        content: '';
        position: absolute;
        top: 0;
        right: -6px;
        border-top: 6px solid var(--app-color-primary);
        border-right: 6px solid transparent;
      }
    }

    &--merchant {
      color: var(--app-color-text-1);
      background: var(--app-color-bg-card);
      border-top-left-radius: 2px;

      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: -6px;
        border-top: 6px solid var(--app-color-bg-card);
        border-left: 6px solid transparent;
      }
    }
  }

  &__order-card {
    max-width: 72%;
    padding: var(--app-space-3);
    border-radius: var(--app-radius-md);
    background: var(--app-color-bg-card);
    border-top-right-radius: 2px;
    cursor: pointer;
  }

  &__order-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__order-card-no {
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-medium);
  }

  &__order-card-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__order-card-link {
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
  }

  &__typing {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 12px 14px;
  }

  &__typing-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--app-color-text-3);
    animation: typing-bounce 1.2s infinite ease-in-out;

    &:nth-child(2) {
      animation-delay: 0.15s;
    }

    &:nth-child(3) {
      animation-delay: 0.3s;
    }
  }

  &__quick {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-2);
    padding: var(--app-space-3);
    background: var(--app-color-bg-card);
    border-top: 1px solid var(--app-color-border);
  }

  &__quick-item {
    padding: 6px 14px;
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    background: var(--app-color-bg-page);
    cursor: pointer;

    &:active {
      background: var(--app-color-primary-soft);
    }
  }

  &__input-bar {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    padding: var(--app-space-2) var(--app-space-3);
    padding-bottom: calc(var(--app-space-2) + var(--app-safe-bottom));
    background: var(--app-color-bg-card);
    border-top: 1px solid var(--app-color-border);
  }

  &__plus {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 50%;
    color: var(--app-color-text-2);
    background: var(--app-color-bg-page);
    cursor: pointer;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: 36px;
    padding: 0 var(--app-space-3);
    border: none;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    background: var(--app-color-bg-page);
    outline: none;
  }

  &__send {
    flex-shrink: 0;
    padding: 7px 16px;
    border: none;
    border-radius: var(--app-radius-xl);
    color: #fff;
    font-size: var(--app-font-sm);
    background: var(--app-color-primary);
    cursor: pointer;

    &--disabled {
      background: var(--app-color-text-4);
      cursor: not-allowed;
    }
  }
}

@keyframes typing-bounce {
  0%,
  60%,
  100% {
    transform: translateY(0);
  }

  30% {
    transform: translateY(-5px);
  }
}
</style>
