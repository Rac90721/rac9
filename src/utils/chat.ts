/**
 * 智能回复词库与匹配（纯函数，可单测）。
 * 规则按数组顺序即优先级：refund > urge > modify > greeting > thanks > default。
 */
import type { ChatRule, QuickPhrase } from '@/types/chat'

export const CHAT_RULES: ChatRule[] = [
  {
    id: 'refund',
    keywords: ['退', '退款', '售后', '赔'],
    reply: '非常抱歉给您带来不好的体验，您可以点击右上方申请售后（演示版）。',
  },
  {
    id: 'urge',
    keywords: ['催', '出餐', '久', '快', '慢', '还没好', '多久'],
    reply: '已经在加急制作啦，骑手马上就到！',
  },
  {
    id: 'modify',
    keywords: ['辣', '餐具', '筷子', '少放', '不要'],
    reply: '好的，已经通知后厨/打包员修改。',
  },
  {
    id: 'greeting',
    keywords: ['你好', '在吗', 'hi', 'hello'],
    reply: '您好，请问有什么可以帮您？',
  },
  {
    id: 'thanks',
    keywords: ['谢', '收到', '好的', '辛苦'],
    reply: '不客气，祝您用餐愉快～',
  },
  { id: 'default', keywords: [], reply: '收到您的消息啦～客服小助手会尽快回复您。' },
]

/** 订单卡片消息的固定回复 */
export const ORDER_CARD_REPLY = '好的，已收到您的订单信息～'

/**
 * 关键词匹配：按规则顺序（优先级）返回首个命中规则。
 * 空白输入返回 null（调用方不触发回复）。
 */
export function matchChatReply(text: string): ChatRule | null {
  const trimmed = text.trim().toLowerCase()
  if (!trimmed) return null
  for (const rule of CHAT_RULES) {
    if (rule.keywords.length === 0) continue // 兜底规则单独处理
    if (rule.keywords.some((keyword) => trimmed.includes(keyword.toLowerCase()))) {
      return rule
    }
  }
  return CHAT_RULES[CHAT_RULES.length - 1] ?? null
}

/** 快捷短语 */
export const QUICK_PHRASES: QuickPhrase[] = [
  { id: 'urge', text: '什么时候出餐？' },
  { id: 'less-spicy', text: '少放辣' },
  { id: 'no-utensil', text: '少送餐具' },
  { id: 'refund', text: '申请退款' },
]

/** 相邻消息间隔超过该值（毫秒）插入时间分割线 */
export const TIME_DIVIDER_GAP_MS = 5 * 60 * 1000
