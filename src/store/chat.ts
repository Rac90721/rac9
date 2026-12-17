import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { matchChatReply, ORDER_CARD_REPLY } from '@/utils/chat'
import type { ChatMessage, ChatOrderCard } from '@/types/chat'

/**
 * IM 客服聊天 store（扩展模块，演示级）。
 * - 记录按 orderId 隔离（Record<orderId, ChatMessage[]>），localStorage 持久化（刷新不丢）
 * - 单会话上限 200 条防膨胀
 * - mock 智能回复：文本 → matchChatReply 词库；订单卡片 → 固定回复；
 *   延时 600~1200ms 模拟打字，商家消息落库
 * - 后端 IM 接口落地后仅替换 sendMessage 的收发实现
 */
const STORAGE_PREFIX = 'campus_delivery_chat'
const MAX_MESSAGES_PER_ORDER = 200

function readMessages(orderId: number): ChatMessage[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}:${orderId}`)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (m): m is ChatMessage =>
        typeof m === 'object' && m !== null && typeof (m as ChatMessage).id === 'string',
    )
  } catch {
    return []
  }
}

function writeMessages(orderId: number, messages: ChatMessage[]): void {
  localStorage.setItem(`${STORAGE_PREFIX}:${orderId}`, JSON.stringify(messages))
}

function newId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export const useChatStore = defineStore('chat', () => {
  /** 当前会话 orderId */
  const activeOrderId = ref<number | null>(null)
  /** 当前会话消息 */
  const messages = ref<ChatMessage[]>([])
  /** 对方「正在输入」态（延时期间展示） */
  const merchantTyping = ref(false)
  /** 自动回复定时器（离开会话时清理） */
  let replyTimer: ReturnType<typeof setTimeout> | null = null

  const hasMessages = computed(() => messages.value.length > 0)

  /** 进入会话：加载持久化记录 */
  function openSession(orderId: number): void {
    activeOrderId.value = orderId
    messages.value = readMessages(orderId)
    clearReplyTimer()
  }

  /** 离开会话：清理进行中的回复定时器 */
  function closeSession(): void {
    clearReplyTimer()
    merchantTyping.value = false
    activeOrderId.value = null
    messages.value = []
  }

  function clearReplyTimer(): void {
    if (replyTimer) {
      clearTimeout(replyTimer)
      replyTimer = null
    }
  }

  function persist(): void {
    if (activeOrderId.value !== null) {
      writeMessages(activeOrderId.value, messages.value.slice(-MAX_MESSAGES_PER_ORDER))
    }
  }

  function pushMessage(message: ChatMessage): void {
    messages.value.push(message)
    if (messages.value.length > MAX_MESSAGES_PER_ORDER) {
      messages.value = messages.value.slice(-MAX_MESSAGES_PER_ORDER)
    }
    persist()
  }

  /** 安排 mock 商家回复（延时 600~1200ms） */
  function scheduleReply(replyText: string): void {
    clearReplyTimer()
    merchantTyping.value = true
    replyTimer = setTimeout(() => {
      merchantTyping.value = false
      pushMessage({
        id: newId(),
        sender: 'merchant',
        type: 'text',
        text: replyText,
        createdAt: Date.now(),
      })
      replyTimer = null
    }, 600 + Math.random() * 600)
  }

  /** 发送文本消息（本地落库 + 智能回复） */
  function sendText(text: string): void {
    const trimmed = text.trim()
    if (!trimmed) return
    pushMessage({
      id: newId(),
      sender: 'user',
      type: 'text',
      text: trimmed,
      createdAt: Date.now(),
    })
    const rule = matchChatReply(trimmed)
    if (rule) scheduleReply(rule.reply)
  }

  /** v6 智能客服：仅落用户文本（回复由页面接 utils/cs-bot 生成） */
  function pushUserText(text: string): void {
    const trimmed = text.trim()
    if (!trimmed) return
    pushMessage({
      id: newId(),
      sender: 'user',
      type: 'text',
      text: trimmed,
      createdAt: Date.now(),
    })
  }

  /** v6 智能客服：落商家/机器人回复 */
  function pushBotText(text: string): void {
    pushMessage({
      id: newId(),
      sender: 'merchant',
      type: 'text',
      text,
      createdAt: Date.now(),
    })
  }

  /** v6：落用户订单卡片（不触发旧自动回复） */
  function pushUserOrderCard(card: ChatOrderCard): void {
    pushMessage({
      id: newId(),
      sender: 'user',
      type: 'orderCard',
      orderCard: card,
      createdAt: Date.now(),
    })
  }

  /** v6：对方正在输入态开关（typing 3 点） */
  function setTyping(value: boolean): void {
    clearReplyTimer()
    merchantTyping.value = value
  }

  /** 发送订单卡片（mock 商家固定回复） */
  function sendOrderCard(card: ChatOrderCard): void {
    pushMessage({
      id: newId(),
      sender: 'user',
      type: 'orderCard',
      orderCard: card,
      createdAt: Date.now(),
    })
    scheduleReply(ORDER_CARD_REPLY)
  }

  return {
    activeOrderId,
    messages,
    merchantTyping,
    hasMessages,
    openSession,
    closeSession,
    sendText,
    sendOrderCard,
    pushUserText,
    pushBotText,
    pushUserOrderCard,
    setTyping,
  }
})
