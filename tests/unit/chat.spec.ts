import { describe, expect, it } from 'vitest'
import { CHAT_RULES, matchChatReply } from '@/utils/chat'

describe('matchChatReply：智能回复词库（优先级匹配）', () => {
  it('催单命中：出餐/久/还没好', () => {
    expect(matchChatReply('什么时候出餐？')?.id).toBe('urge')
    expect(matchChatReply('等了好久')?.id).toBe('urge')
    expect(matchChatReply('还没好吗')?.id).toBe('urge')
  })

  it('退款优先级最高：含「退」的催单也命中 refund', () => {
    expect(matchChatReply('太慢了，我要退款')?.id).toBe('refund')
    expect(matchChatReply('申请退款')?.id).toBe('refund')
  })

  it('备注命中：辣/餐具', () => {
    expect(matchChatReply('少放辣')?.id).toBe('modify')
    expect(matchChatReply('少送餐具')?.id).toBe('modify')
  })

  it('问候与感谢', () => {
    expect(matchChatReply('你好在吗')?.id).toBe('greeting')
    expect(matchChatReply('谢谢')?.id).toBe('thanks')
  })

  it('大小写不敏感（英文）', () => {
    expect(matchChatReply('HELLO')?.id).toBe('greeting')
  })

  it('无关键词 → 兜底规则', () => {
    expect(matchChatReply('今天天气不错')?.id).toBe('default')
  })

  it('空白输入 → null（不触发回复）', () => {
    expect(matchChatReply('')).toBeNull()
    expect(matchChatReply('   ')).toBeNull()
  })

  it('词库完整性：每条规则有 id 与回复，且 default 规则存在', () => {
    expect(CHAT_RULES.length).toBeGreaterThanOrEqual(5)
    for (const rule of CHAT_RULES) {
      expect(rule.id).toBeTruthy()
      expect(rule.reply.trim()).not.toBe('')
    }
    expect(CHAT_RULES.some((r) => r.id === 'default')).toBe(true)
  })
})
