/**
 * 消息中心类型（四期 B）。
 * 后端无消息域 → 演示级本地实现（Pinia + localStorage 按 userId 隔离 + 上限截断）。
 * 真实接口切换点：api/message.ts（欠债 #16）。
 */

export type MessageType = 'order' | 'group' | 'coupon' | 'system'

export interface MessageItem {
  id: string
  type: MessageType
  title: string
  body: string
  read: boolean
  /** ISO 时间 */
  createdAt: string
  /** 点击跳转（订单详情/拼单房间/券中心/足迹等） */
  link?: string
}

export const MESSAGE_CAP = 100

export const MESSAGE_TYPE_TEXT: Record<MessageType, string> = {
  order: '订单',
  group: '拼单',
  coupon: '优惠券',
  system: '系统',
}
