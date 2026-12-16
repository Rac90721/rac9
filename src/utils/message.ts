/**
 * 消息中心纯函数（四期 B，全部可单测）。
 */
import { MESSAGE_CAP, type MessageItem, type MessageType } from '@/types/message'

/** 未读计数 */
export function unreadCountOf(items: MessageItem[]): number {
  return items.reduce((sum, item) => sum + (item.read ? 0 : 1), 0)
}

/** 类型筛选（'all' = 全部） */
export function filterMessages(items: MessageItem[], type: MessageType | 'all'): MessageItem[] {
  if (type === 'all') return items
  return items.filter((item) => item.type === type)
}

/** 追加上限截断（超出丢最旧） */
export function capMessages(items: MessageItem[], max: number = MESSAGE_CAP): MessageItem[] {
  return items.length > max ? items.slice(0, max) : items
}

/** 生成消息 id（时间戳 + 随机段；同类型同主体去重用 bodyKey 判定） */
export function newMessageId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/** 是否已存在同键消息（去重：订单状态通知按 orderId、券提醒按 couponId 等） */
export function hasMessageKey(items: MessageItem[], key: string): boolean {
  return items.some((item) => item.id.endsWith(`:${key}`))
}
