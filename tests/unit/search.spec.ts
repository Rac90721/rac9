import { describe, expect, it } from 'vitest'
import { addSearchHistory, guessFoodOf, hotWordsOf, splitKeyword, suggestOf } from '@/utils/search'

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

describe('suggestOf：输入联想（v5 N6）', () => {
  it('输入「奶」命中 奶茶 / 奶盖 / 珍珠奶茶（≤5 条）', () => {
    const list = suggestOf('奶')
    expect(list.length).toBeGreaterThanOrEqual(2)
    expect(list.length).toBeLessThanOrEqual(5)
    expect(list).toContain('奶茶')
    expect(list).toContain('奶盖')
  })

  it('前缀优先：奶茶 / 奶盖 排在 珍珠奶茶 之前', () => {
    const list = suggestOf('奶')
    expect(list.indexOf('奶茶')).toBeLessThan(list.indexOf('珍珠奶茶'))
  })

  it('去重（同词不重复）+ 空关键词不联想', () => {
    expect(suggestOf('奶茶', ['奶茶', '奶茶', '珍珠奶茶'])).toEqual(['奶茶', '珍珠奶茶'])
    expect(suggestOf('')).toEqual([])
    expect(suggestOf('   ')).toEqual([])
  })

  it('limit 生效：最多返回 5 条', () => {
    const pool = ['茶1', '茶2', '茶3', '茶4', '茶5', '茶6', '茶7']
    expect(suggestOf('茶', pool).length).toBe(5)
    expect(suggestOf('茶', pool, 2).length).toBe(2)
  })
})

describe('guessFoodOf：空结果兜底「猜你想吃」', () => {
  it('默认取前 3 条', () => {
    expect(guessFoodOf([1, 2, 3, 4, 5])).toEqual([1, 2, 3])
  })

  it('列表不足 3 条时全量返回；非数组极限入参不抛错', () => {
    expect(guessFoodOf([1, 2])).toEqual([1, 2])
    expect(guessFoodOf([])).toEqual([])
  })
})
