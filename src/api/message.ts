/**
 * 消息中心接口（四期 B：真实接口切换点）。
 *
 * ⚠️ 后端无消息域（d1d8dd7 源码确认）→ 当前实现委托本地 store（Pinia + localStorage 按 userId 隔离）。
 *
 * TODO（已登记 docs/后端遗留待办清单.md #16）：
 * 后端实现后仅替换本文件（页面/store 签名不变）：
 *   GET  /users/me/messages?type=&cursor=&limit=   → { items: [...], next_cursor, unread_count }
 *   PUT  /users/me/messages/{id}/read              → { read: true }
 *   PUT  /users/me/messages/read-all               → { updated: n }
 *   DELETE /users/me/messages?type=                 → { deleted: n }
 *   （或复用 outbox WS 推送 ROOM_UPDATED/ORDER_STATUS 等事件驱动）
 */
import { useMessageStore } from '@/store/message'
import type { MessageItem, MessageType } from '@/types/message'

/** GET 消息列表（本地实现：读 store；后端就绪后改真实请求） */
export async function getMessages(type?: MessageType | 'all'): Promise<MessageItem[]> {
  const store = useMessageStore()
  return type === undefined || type === 'all'
    ? [...store.items]
    : store.items.filter((m) => m.type === type)
}

/** GET 未读计数 */
export async function getUnreadCount(): Promise<number> {
  return useMessageStore().unreadCount
}
