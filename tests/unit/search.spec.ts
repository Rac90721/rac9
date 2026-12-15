import { describe, expect, it } from 'vitest'
import { addSearchHistory, hotWordsOf, splitKeyword } from '@/utils/search'

describe('splitKeyword：关键词高亮分割', () => {
  it('命中一次：前中后三段', () => {
    expect(splitKeyword('校园便利店奶茶', '奶茶')).toEqual([
      { text: '校园便利店', highlight: false },
      { text: '奶茶', highlight: true },
    ])
  })

  it('多次命中', () => {
    expect(splitKeyword('奶茶店卖奶茶', '奶茶')).toEqual([
      { text: '奶茶', highlight: true },
      { text: '店卖', highlight: false },
      { text: '奶茶', highlight: true },
    ])
  })

  it('大小写不敏感（大写与原文均命中高亮）', () => {
    expect(splitKeyword('FOOD food', 'food')).toEqual([
      { text: 'FOOD', highlight: true },
      { text: ' ', highlight: false },
      { text: 'food', highlight: true },
    ])
  })

  it('未命中：单一非高亮片段', () => {
    expect(splitKeyword('宫保鸡丁饭', '奶茶')).toEqual([{ text: '宫保鸡丁饭', highlight: false }])
  })

  it('空关键词 / 空文本', () => {
    expect(splitKeyword('宫保鸡丁饭', '')).toEqual([{ text: '宫保鸡丁饭', highlight: false }])
    expect(splitKeyword('', '奶茶')).toEqual([])
  })
})

describe('addSearchHistory：历史管理纯函数', () => {
  it('追加到最前', () => {
    expect(addSearchHistory(['奶茶'], '黄焖鸡')).toEqual(['黄焖鸡', '奶茶'])
  })

  it('重复词去重并前置', () => {
    expect(addSearchHistory(['奶茶', '黄焖鸡'], '奶茶')).toEqual(['奶茶', '黄焖鸡'])
  })

  it('空词忽略', () => {
    expect(addSearchHistory(['奶茶'], '  ')).toEqual(['奶茶'])
    expect(addSearchHistory(['奶茶'], '')).toEqual(['奶茶'])
  })

  it('超过 10 条截断', () => {
    const list = Array.from({ length: 10 }, (_, i) => `词${i}`)
    const next = addSearchHistory(list, '新词')
    expect(next).toHaveLength(10)
    expect(next[0]).toBe('新词')
    expect(next).not.toContain('词9')
  })

  it('不修改原数组', () => {
    const list = ['奶茶']
    addSearchHistory(list, '黄焖鸡')
    expect(list).toEqual(['奶茶'])
  })
})

describe('hotWordsOf：热词降级选择', () => {
  const fallback = [{ keyword: '奶茶', score: 98 }]

  it('后端有词时用后端数据', () => {
    const backend = { keywords: [{ keyword: '黄焖鸡', score: 120 }] }
    expect(hotWordsOf(backend, fallback)).toEqual(backend.keywords)
  })

  it('后端返回空数组时回退本地常量', () => {
    expect(hotWordsOf({ keywords: [] }, fallback)).toEqual(fallback)
  })

  it('接口失败（null/undefined）时回退本地常量', () => {
    expect(hotWordsOf(null, fallback)).toEqual(fallback)
    expect(hotWordsOf(undefined, fallback)).toEqual(fallback)
  })
})
