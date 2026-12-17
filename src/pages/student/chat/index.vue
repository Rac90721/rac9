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

    <!-- v6 智能客服：快捷问 chips（来自 cs-bot reply.quickReplies） -->
    <div v-if="quickReplies.length > 0" class="chat-page__chips">
      <button
        v-for="q in quickReplies"
        :key="q"
        class="cs-quick-reply"
        type="button"
        @click="onQuickReply(q)"
      >
        {{ q }}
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
import { getOrderDetail, getOrderList } from '@/api/order'
import { getCoupons } from '@/api/coupon'
import { getAddressList } from '@/api/address'
import { getShopList, getShopMenu } from '@/api/browse'
import { useChatStore } from '@/store/chat'
import { useUserStore } from '@/store/user'
import { usePhraseStore } from '@/store/phrase'
import { useShopStore } from '@/store/shop'
import { useTicketStore } from '@/store/ticket'
import { useCartStore } from '@/store/cart'
import { useMembershipStore } from '@/store/membership'
import { useHistoryStore } from '@/store/history'
import { usePreferenceStore } from '@/store/preference'
import { useLevelStore } from '@/store/level'
import UserAvatar from '@/components/common/UserAvatar.vue'
import { formatTime } from '@/utils/format'
import { QUICK_PHRASES, TIME_DIVIDER_GAP_MS } from '@/utils/chat'
import { replyTo, type CsContext, type CsOrderBrief, type CsReply, type CsSession } from '@/utils/cs-bot'
import { MEMBERSHIP_PLAN } from '@/types/membership'
import Money from '@/components/common/Money.vue'
import OrderStatusTag from '@/components/common/OrderStatusTag.vue'
import type { OrderDetail } from '@/types/order'

const route = useRoute()
const router = useRouter()
const chat = useChatStore()
const userStore = useUserStore()
const phraseStore = usePhraseStore()
const shopStore = useShopStore()
const ticketStore = useTicketStore()
const cart = useCartStore()
const membership = useMembershipStore()
const historyStore = useHistoryStore()
const preferenceStore = usePreferenceStore()
const levelStore = useLevelStore()

/** 订单 id（v6：chat/:orderId? 可缺省，缺省 = 通用客服） */
const orderId = computed(() => Number(route.params.orderId ?? 0) || 0)

// 当前订单详情（订单卡片数据源 + 店名）
const detail = ref<OrderDetail | null>(null)
async function loadDetail(): Promise<void> {
  if (orderId.value <= 0) return
  try {
    detail.value = await getOrderDetail(orderId.value, { silent: true })
  } catch {
    detail.value = null
  }
}

const shopName = computed(
  () =>
    detail.value?.shop?.name ??
    (detail.value ? shopStore.nameOf(detail.value.order.shopId) : undefined) ??
    '校园外卖客服',
)

// ---------- v6：构建客服上下文（数据全部来自真实 store / 接口） ----------
const ctx = ref<CsContext | null>(null)

function deliveredAtOf(d: OrderDetail): number | null {
  const event = d.timeline?.find((e) => e.action === 'DELIVERED')
  if (!event) return null
  const ms = new Date(event.createdAt).getTime()
  return Number.isFinite(ms) ? ms : null
}

interface ShopInfo {
  id: number
  name: string
  kind?: string
  etaMinutes?: number
  fees: { minOrderCents: number; packingFeeCents: number; deliveryFeeCents: number }
}

const LEGACY_CATEGORY_KIND: Record<string, string> = {
  food: '快餐',
  rice: '快餐',
  noodle: '面食',
  milkTea: '奶茶',
  fried: '炸鸡',
  fruit: '水果',
  snack: '零食',
  drink: '饮品',
  water: '饮品',
}

function kindTextOf(raw: string): string {
  if (!raw) return ''
  if (LEGACY_CATEGORY_KIND[raw]) return LEGACY_CATEGORY_KIND[raw]!
  return raw
}

function briefOf(d: OrderDetail, info?: ShopInfo): CsOrderBrief {
  return {
    id: d.order.id,
    orderNo: d.order.orderNo,
    status: d.order.status,
    totalCents: d.order.totalCents,
    shopName: info?.name ?? d.shop?.name ?? shopStore.nameOf(d.order.shopId) ?? `档口 #${d.order.shopId}`,
    // v6 R2 D-10：ETA 用店铺真实字段（同源 /shops.etaMinutes），不写死
    ...(info?.etaMinutes ? { etaMinutes: info.etaMinutes } : {}),
    deliveredAt: deliveredAtOf(d),
    shop: d.shop ?? null,
    address: d.order.deliveryPointName,
    ...(info ? { shopFees: info.fees } : {}),
  }
}

async function buildContext(): Promise<CsContext> {
  void shopStore.ensureLoaded()
  const [orderList, couponResult, addresses, shopsRaw] = await Promise.all([
    getOrderList({ limit: 10 }, { silent: true }).catch(() => ({ items: [], nextCursor: null })),
    getCoupons({ silent: true }).catch(() => ({ coupons: [] })),
    getAddressList({ silent: true }).catch(() => []),
    getShopList(undefined, { silent: true }).catch(() => []),
  ])
  const shopTop = (shopsRaw ?? []).slice(0, 12)
  const shopMap = new Map<number, ShopInfo>()
  for (const sh of shopsRaw ?? []) {
    shopMap.set(sh.id, {
      id: sh.id,
      name: sh.name,
      kind: sh.kind ?? undefined,
      etaMinutes: sh.etaMinutes ?? undefined,
      fees: {
        minOrderCents: sh.minOrderCents,
        packingFeeCents: sh.packingFeeCents,
        deliveryFeeCents: sh.deliveryFeeCents,
      },
    })
  }
  const ids = (orderList.items ?? []).slice(0, 4).map((it) => it.id)
  const details = (
    await Promise.all(ids.map((id) => getOrderDetail(id, { silent: true }).catch(() => null)))
  ).filter((d): d is OrderDetail => d !== null)
  const orders = details.map((d) => briefOf(d, shopMap.get(d.order.shopId)))

  // 推荐用店铺：拉取前 12 家菜单取「真实首个在售菜品」名称与价格（D-05：不用起送价冒充商品价）
  const menus = await Promise.all(
    shopTop.map((s) => getShopMenu(s.id, { silent: true }).catch(() => undefined)),
  )
  const shopBriefs = shopTop.map((s, idx) => {
    const info = shopMap.get(s.id)!
    const menu = menus[idx]
    let dishName: string | undefined
    let priceCents = 0
    if (menu) {
      for (const p of menu.products) {
        const sku = menu.skus.find((k) => k.productId === p.id && k.priceCents > 0)
        if (sku) {
          dishName = p.name
          priceCents = sku.priceCents
          break
        }
      }
    }
    return {
      id: s.id,
      name: s.name,
      kind: s.kind ?? undefined,
      priceCents: priceCents || 1200,
      dishName,
      monthlySales: s.monthlySales ?? undefined,
      etaMinutes: info.etaMinutes,
      fees: info.fees,
    }
  })

  const firstCartLine = cart.lines[0]
  const cartShop = firstCartLine ? shopMap.get(firstCartLine.shopId) : undefined
  const cartBrief = firstCartLine
    ? {
        shopName:
          cartShop?.name ??
          orders.find((o) => o.id === firstCartLine.shopId)?.shopName ??
          shopStore.nameOf(firstCartLine.shopId) ??
          `档口 #${firstCartLine.shopId}`,
        minOrderCents: cartShop?.fees.minOrderCents ?? 0,
        deliveryFeeCents: cartShop?.fees.deliveryFeeCents ?? 0,
        packingFeeCents: cartShop?.fees.packingFeeCents ?? 0,
        totalCents: cart.totalCents,
      }
    : null
  const coupons = (couponResult.coupons ?? [])
    .filter((c) => c.status === 'AVAILABLE')
    .map((c) => ({
      name: c.name,
      amountCents: c.amountCents,
      minOrderCents: c.minOrderCents,
      expireDate: c.expireDate,
    }))
  // D-05：内部枚举 FOOD/RETAIL → 中文 8 类目（不把 FOOD 说给用户）
  const historyKinds = historyStore.shops
    .map((v) => {
      const info = shopMap.get(v.shopId)
      return info?.kind ?? kindTextOf(v.category ?? '')
    })
    .filter((k) => k !== '')
  const preferences = (preferenceStore.preferences.favoriteCategories ?? [])
    .map((k) => kindTextOf(k))
    .filter((k) => k !== '')
  return {
    nowMs: Date.now(),
    orders,
    coupons,
    cart: cartBrief,
    addresses: (addresses ?? []).map((a) => ({
      id: a.id,
      contactName: a.contactName,
      detail: `${a.detail}`,
    })),
    membership: {
      active: membership.isActive,
      priceCents: MEMBERSHIP_PLAN.priceCents,
    },
    // D-11：用真实拉到的订单数（非虚构 +2）
    orderCountLastMonth: (orderList.items ?? []).length,
    preferences,
    historyKinds,
    shops: shopBriefs,
    rider: detail.value?.deliveryTask?.rider?.name
      ? { name: detail.value.deliveryTask.rider.name }
      : null,
    urgeCooldownMs: 5 * 60_000,
    ticketSeq: ticketSeqNow(),
  }
}

/** D-09：下一次工单序号（与 ticketStore.createTicket 的当日序号一致） */
function ticketSeqNow(): number {
  const now = new Date()
  const sameDay = ticketStore.tickets.filter((t) => {
    const at = new Date(t.createdAt)
    return (
      at.getFullYear() === now.getFullYear() &&
      at.getMonth() === now.getMonth() &&
      at.getDate() === now.getDate()
    )
  })
  return sameDay.length + 1
}

// ---------- 会话管理 ----------
let session: CsSession = {}
const quickReplies = ref<string[]>([])
/** D-04：动作型芯片 label → 路由（点击直接跳转） */
const quickNav = ref<Record<string, string>>({})

onMounted(async () => {
  void shopStore.ensureLoaded()
  chat.openSession(orderId.value)
  await loadDetail()
  ctx.value = await buildContext()
  membership.load()
  levelStore.load()
  if (chat.messages.length === 0) {
    const first = replyTo('你好', freshCtx(), session)
    session = first.session
    quickReplies.value = first.reply.quickReplies ?? []
    quickNav.value = first.reply.nav ?? {}
    chat.pushBotText(first.reply.text)
  } else {
    quickReplies.value = ['我的订单到哪了', '怎么退款', '催单', '转人工']
  }
})
onBeforeUnmount(() => {
  chat.closeSession()
})

function freshCtx(): CsContext {
  const base = ctx.value
  if (base) {
    return {
      ...base,
      nowMs: Date.now(),
      membership: { active: membership.isActive, priceCents: MEMBERSHIP_PLAN.priceCents },
      ticketSeq: ticketSeqNow(),
    }
  }
  return {
    nowMs: Date.now(),
    orders: [],
    coupons: [],
    cart: null,
    addresses: [],
    membership: { active: membership.isActive, priceCents: MEMBERSHIP_PLAN.priceCents },
    orderCountLastMonth: 0,
    preferences: [],
    historyKinds: [],
    shops: [],
    rider: null,
    urgeCooldownMs: 5 * 60_000,
    ticketSeq: ticketSeqNow(),
  }
}

/** effects 执行（页面层副作用：建工单 / 催办） */
function runEffects(reply: CsReply): void {
  const effects = reply.effects ?? []
  for (const effect of effects) {
    if (effect.type === 'CREATE_TICKET' || effect.type === 'CREATE_REFUND_TICKET') {
      ticketStore.createTicket({
        orderId: effect.orderId ?? orderId.value,
        type: effect.type === 'CREATE_REFUND_TICKET' ? '退款申请' : '客服咨询',
        reason: effect.reason ?? '智能客服转人工',
      })
    } else if (effect.type === 'CREATE_URGE') {
      const targetOrderId = effect.orderId ?? orderId.value
      const existing = ticketStore.listOf(targetOrderId)[0]
      if (existing) {
        ticketStore.urge(existing.id)
      } else {
        ticketStore.createTicket({
          orderId: targetOrderId,
          type: '催单',
          reason: effect.reason ?? '用户催单',
        })
      }
    }
  }
}

/** 机器人回复（typing 3 点 → cs-bot reducer → 落消息 + 执行 effects） */
function handleBot(input: string): void {
  chat.setTyping(true)
  setTimeout(() => {
    const result = replyTo(input, freshCtx(), session)
    session = result.session
    chat.setTyping(false)
    chat.pushBotText(result.reply.text)
    quickReplies.value = result.reply.quickReplies ?? []
    quickNav.value = result.reply.nav ?? {}
    runEffects(result.reply)
  }, 420)
}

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

function send(text: string): void {
  const trimmed = text.trim()
  if (!trimmed) return
  chat.pushUserText(trimmed)
  handleBot(trimmed)
}

function onSend(): void {
  const text = draft.value
  if (!text.trim()) return
  send(text)
  draft.value = ''
  quickPanelShow.value = false
  void nextTick(() => inputEl.value?.focus())
}

function onQuickPhrase(text: string): void {
  quickPanelShow.value = false
  send(text)
}

function onQuickReply(text: string): void {
  // D-04：动作型芯片直接跳转（退货申请 / 会员 / 工单 / 店铺 / 售后 / 神券）
  const path = quickNav.value[text]
  if (path) {
    void router.push(path)
    return
  }
  send(text)
}

function onSendOrderCard(): void {
  if (!detail.value) return
  chat.pushUserOrderCard({
    orderId: detail.value.order.id,
    orderNo: detail.value.order.orderNo,
    totalCents: detail.value.order.totalCents,
    status: detail.value.order.status,
  })
  quickPanelShow.value = false
  handleBot('我的订单到哪了')
}

// ---------- 键盘遮挡（visualViewport 方案） ----------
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
  if (orderId.value > 0) void router.push(`/student/order-detail/${orderId.value}`)
  else void router.push('/student/orders')
}

/** v5 N3：进当前订单的工单时间轴（无工单时页面按订单当场新建） */
function goTicket(): void {
  if (orderId.value > 0) {
    void router.push({ path: '/student/support-ticket', query: { orderId: String(orderId.value) } })
  } else {
    void router.push('/student/support-ticket')
  }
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

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-2);
    padding: var(--app-space-2) var(--app-space-3);
    background: var(--app-color-bg-card);
    border-top: 1px solid var(--app-color-border);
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

.cs-quick-reply {
  padding: 5px 12px;
  border: 1px solid var(--app-color-primary-soft);
  border-radius: var(--app-radius-pill);
  color: var(--app-color-primary-deep);
  font-size: var(--app-font-xs);
  background: var(--app-color-primary-soft);
  cursor: pointer;

  &:active {
    opacity: 0.8;
  }
}
</style>
