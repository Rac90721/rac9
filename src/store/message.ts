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
 * 消息中心 store（四期 B，演示级本地实现；欠债 #16）。
 * - 按 userId 隔离持久化（上限 100 条）；
 * - 生产钩子：订单状态变化（orders 轮询）、拼单邀请（group.joinRoom）、券到期提醒（coupons 加载）；
 * - pushTo(userId, …) 支持跨用户写入（拼单邀请发给发起人）。
 */
export const useMessageStore = defineStore('message', () => {
  const userStore = useUserStore()

  const items = ref<MessageItem[]>([])
  let currentKey: string | null = null

  function loadForCurrentUser(): void {
    const userId = userStore.userInfo?.userId
    currentKey = userId !== null && userId !== undefined ? messageKeyOf(userId) : null
    items.value = currentKey ? readItems(currentKey) : []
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
