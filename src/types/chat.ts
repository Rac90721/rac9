/**
 * IM 客服类型（扩展模块，演示级）。
 * ⚠️ 后端无 WebSocket/IM 接口——纯前端演示实现（本地持久化 + 关键词 mock 回复），
 * 后端 IM 接口落地后替换 store/chat.ts 的消息收发实现即可。
 */

export type ChatMessageType = 'text' | 'orderCard' | 'system'

export type ChatSender = 'user' | 'merchant'

export interface ChatOrderCard {
  orderId: number
  orderNo: string
  totalCents: number
  status: string
}

export interface ChatMessage {
  /** 本地 uuid（时间戳+随机段） */
  id: string
  sender: ChatSender
  type: ChatMessageType
  text?: string
  orderCard?: ChatOrderCard
  /** 毫秒时间戳 */
  createdAt: number
}

/** 智能回复规则（优先级匹配：数组顺序即优先级） */
export interface ChatRule {
  id: string
  /** 命中任一关键词即触发；空数组 = 兜底规则 */
  keywords: string[]
  reply: string
}

/** 快捷短语项 */
export interface QuickPhrase {
  id: string
  text: string
}
