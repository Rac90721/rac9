import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useUserStore } from '@/store/user'
import { capMessages, newMessageId, unreadCountOf } from '@/utils/message'
import { MESSAGE_CAP, type MessageItem, type MessageType } from '@/types/message'

const KEY_PREFIX = 'campus_delivery_messages'

export function messageKeyOf(userId: number): string {
  return `${KEY_PREFIX}_${userId}`
}

function readItems(key: string): MessageItem[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (m): m is MessageItem => typeof m === 'object' && m !== null && typeof (m as MessageItem).id === 'string',
    )
  } catch {
    return []
  }
}

/**
 * v10 R3 O-3：首次进入的演示消息（2 条未读，让「我的消息」未读红标默认可演示）。
 * 新的在前（与 pushTo 的 prepend 顺序一致）；时间相对首次装载时刻生成（8 分钟前 / 2 小时前）。
 */
function demoMessagesOf(nowMs: number): MessageItem[] {
  const minutesAgo = (minutes: number): string => new Date(nowMs - minutes * 60_000).toISOString()
  return [
    {
      id: 'msg-demo-order:demo-order-1',
      type: 'order',
      title: '订单已送达',
      body: '你的订单已送达东区 3 栋南门，记得取餐并评价～',
      read: false,
      createdAt: minutesAgo(8),
      link: '/student/orders',
    },
    {
      id: 'msg-demo-coupon:demo-coupon-1',
      type: 'coupon',
      title: '优惠券即将到期',
      body: '你有 1 张满 20 减 5 神券 3 天后到期，下单记得使用',
      read: false,
      createdAt: minutesAgo(120),
      link: '/student/user/coupons',
    },
  ]
}

/**
 * 消息中心 store（四期 B，演示级本地实现；欠债 #16）。
 * - 按 userId 隔离持久化（上限 100 条）；
 * - 生产钩子：订单状态变化（orders 轮询）、拼单邀请（group.joinRoom）、券到期提醒（coupons 加载）；
 * - v10 R3 O-3：某用户消息键**从未写过**（localStorage 为 null）时，装载即种 2 条演示未读；
 *   清空（`[]`）/ 全部已读后键已存在 → 不再重种；不同 userId 键互不影响。
 * - pushTo(userId, …) 支持跨用户写入（拼单邀请发给发起人）。
 */
export const useMessageStore = defineStore('message', () => {
  const userStore = useUserStore()

  const items = ref<MessageItem[]>([])
  let currentKey: string | null = null

  /**
   * 装载当前用户消息（v10 R3 O-3：首次演示种子）。
   * 判定「从未写过」用 `localStorage.getItem(key) === null`——用户清空（写入 `[]`）或全部已读后
   * 键已存在，不会再被重新种；不同 userId 使用不同键，天然隔离。
   */
  function loadForCurrentUser(): void {
    const userId = userStore.userInfo?.userId
    currentKey = userId !== null && userId !== undefined ? messageKeyOf(userId) : null
    if (!currentKey) {
      items.value = []
      return
    }
    if (localStorage.getItem(currentKey) === null) {
      const seeded = demoMessagesOf(Date.now())
      write(currentKey, seeded)
      items.value = seeded
      return
    }
    items.value = readItems(currentKey)
  }

  function write(key: string, list: MessageItem[]): void {
    localStorage.setItem(key, JSON.stringify(capMessages(list, MESSAGE_CAP)))
  }

  /** 给指定用户发消息（跨用户写入：拼单邀请场景）；同键去重 */
  function pushTo(
    userId: number,
    input: { type: MessageType; title: string; body: string; link?: string; dedupeKey?: string },
  ): void {
    const key = messageKeyOf(userId)
    const list = readItems(key)
    if (input.dedupeKey && list.some((m) => m.id.endsWith(`:${input.dedupeKey}`))) return
    const item: MessageItem = {
      id: input.dedupeKey ? `${newMessageId()}:${input.dedupeKey}` : newMessageId(),
      type: input.type,
      title: input.title,
      body: input.body,
      read: false,
      createdAt: new Date().toISOString(),
      link: input.link,
    }
    write(key, [item, ...list])
    if (key === currentKey) items.value = [item, ...items.value]
  }

  /** 给当前用户发消息 */
  function push(input: { type: MessageType; title: string; body: string; link?: string; dedupeKey?: string }): void {
    const userId = userStore.userInfo?.userId
    if (userId === null || userId === undefined) return
    pushTo(userId, input)
  }

  function markRead(id: string): void {
    const item = items.value.find((m) => m.id === id)
    if (item && !item.read) {
      item.read = true
      if (currentKey) write(currentKey, items.value)
    }
  }

  function markAllRead(): void {
    for (const item of items.value) item.read = true
    if (currentKey) write(currentKey, items.value)
  }

  function clearType(type: MessageType | 'all'): void {
    items.value = type === 'all' ? [] : items.value.filter((m) => m.type !== type)
    if (currentKey) write(currentKey, items.value)
  }

  const unreadCount = computed(() => unreadCountOf(items.value))

  return {
    items,
    unreadCount,
    loadForCurrentUser,
    push,
    pushTo,
    markRead,
    markAllRead,
    clearType,
  }
})
