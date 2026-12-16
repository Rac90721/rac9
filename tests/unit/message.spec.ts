import { describe, expect, it } from 'vitest'
import { capMessages, filterMessages, hasMessageKey, unreadCountOf } from '@/utils/message'
import type { MessageItem } from '@/types/message'

const item = (over: Partial<MessageItem> = {}): MessageItem => ({
  id: 'msg-1',
  type: 'order',
  title: '订单状态更新',
  body: '测试',
  read: false,
  createdAt: '2026-12-16T10:00:00',
  ...over,
})

describe('unreadCountOf：未读计数', () => {
  it('统计未读', () => {
    expect(unreadCountOf([item(), item({ read: true }), item({ id: 'msg-2' })])).toBe(2)
    expect(unreadCountOf([])).toBe(0)
  })
})

describe('filterMessages：类型筛选', () => {
  it('all 全量；指定类型过滤', () => {
    const list = [item(), item({ id: 'msg-2', type: 'group' })]
    expect(filterMessages(list, 'all')).toHaveLength(2)
    expect(filterMessages(list, 'order').map((m) => m.id)).toEqual(['msg-1'])
    expect(filterMessages(list, 'coupon')).toHaveLength(0)
  })
})

describe('capMessages / hasMessageKey：上限与去重', () => {
  it('超出上限丢最旧', () => {
    const list = Array.from({ length: 105 }, (_, i) => item({ id: `msg-${i}` }))
    expect(capMessages(list)).toHaveLength(100)
    expect(capMessages(list)[0]?.id).toBe('msg-0')
  })

  it('同键去重判定（dedupeKey 追加在 id 尾部）', () => {
    expect(hasMessageKey([item({ id: 'msg-1:order-5-ACCEPT' })], 'order-5-ACCEPT')).toBe(true)
    expect(hasMessageKey([item({ id: 'msg-1:order-5-ACCEPT' })], 'order-6')).toBe(false)
  })
})
