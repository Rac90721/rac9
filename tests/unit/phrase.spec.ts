import { describe, expect, it } from 'vitest'
import { addPhrase, removePhrase, validatePhrase } from '@/utils/phrase'
import type { QuickPhrase } from '@/types/phrase'

describe('validatePhrase：短语校验', () => {
  it('1~20 字合法（去空格）', () => {
    expect(validatePhrase('放楼下').valid).toBe(true)
    expect(validatePhrase(' 不要香菜 ').valid).toBe(true)
    expect(validatePhrase('x'.repeat(20)).valid).toBe(true)
  })

  it('空 / 超 20 字拒绝', () => {
    expect(validatePhrase('').valid).toBe(false)
    expect(validatePhrase('   ').valid).toBe(false)
    expect(validatePhrase('x'.repeat(21)).valid).toBe(false)
  })
})

describe('addPhrase：去重与上限', () => {
  it('追加成功并去空格', () => {
    const result = addPhrase([], ' 多给双筷子 ')
    expect(result.ok).toBe(true)
    expect(result.list[0]?.text).toBe('多给双筷子')
  })

  it('同文案去重拒绝', () => {
    const list: QuickPhrase[] = [{ id: 'p1', text: '放楼下' }]
    const result = addPhrase(list, '放楼下')
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('DUPLICATE')
  })

  it('超 10 条拒绝（FULL）', () => {
    const list: QuickPhrase[] = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, text: `短语${i}` }))
    const result = addPhrase(list, '第11条')
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('FULL')
  })
})

describe('removePhrase：删除', () => {
  it('按 id 删除', () => {
    const list: QuickPhrase[] = [
      { id: 'p1', text: 'a' },
      { id: 'p2', text: 'b' },
    ]
    expect(removePhrase(list, 'p1').map((p) => p.id)).toEqual(['p2'])
  })
})
