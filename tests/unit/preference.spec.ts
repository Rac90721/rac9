import { describe, expect, it } from 'vitest'
import {
  defaultPreferences,
  isAvoidConflict,
  isFavoriteCategory,
  remarkTagsOf,
  sanitizePreferences,
} from '@/utils/preference'
import type { UserPreferences } from '@/types/preference'

const prefs = (over: Partial<UserPreferences> = {}): UserPreferences => ({
  ...defaultPreferences(),
  ...over,
})

describe('remarkTagsOf：偏好 → 快捷备注标签', () => {
  it('默认偏好（微辣/半糖/正常冰/无忌口）无标签', () => {
    expect(remarkTagsOf(defaultPreferences())).toEqual([])
  })

  it('组合生成：特辣 + 忌口 + 无糖 + 去冰', () => {
    const tags = remarkTagsOf(
      prefs({ spicy: 'hot', avoid: ['cilantro', 'peanut'], sweetness: 'none', ice: 'none' }),
    )
    expect(tags).toEqual(['特辣', '不要香菜', '不要花生', '无糖', '去冰'])
  })

  it('不辣显式展示（与默认微辣区分）', () => {
    expect(remarkTagsOf(prefs({ spicy: 'none' }))).toContain('不辣')
  })
})

describe('isAvoidConflict / isFavoriteCategory：候选匹配判定', () => {
  it('忌口冲突命中', () => {
    expect(isAvoidConflict(['spicy', 'peanut'], ['peanut'])).toBe(true)
    expect(isAvoidConflict(['spicy'], ['peanut'])).toBe(false)
    expect(isAvoidConflict([], ['peanut'])).toBe(false)
  })

  it('常吃品类命中', () => {
    expect(isFavoriteCategory('milkTea', ['milkTea', 'rice'])).toBe(true)
    expect(isFavoriteCategory('salad', ['milkTea'])).toBe(false)
    expect(isFavoriteCategory('rice', [])).toBe(false)
  })
})

describe('sanitizePreferences：非法值兜底', () => {
  it('非法辣度/甜度/冰量回落默认，数组过滤非字符串', () => {
    const dirty = sanitizePreferences({
      spicy: 'super-hot' as never,
      sweetness: 'double' as never,
      ice: 'frozen' as never,
      avoid: ['peanut', 42 as never, null as never],
      favoriteCategories: ['rice', 7 as never],
    })
    expect(dirty.spicy).toBe('mild')
    expect(dirty.sweetness).toBe('half')
    expect(dirty.ice).toBe('normal')
    expect(dirty.avoid).toEqual(['peanut'])
    expect(dirty.favoriteCategories).toEqual(['rice'])
  })

  it('合法值原样保留', () => {
    const clean = sanitizePreferences(prefs({ spicy: 'hot', avoid: ['garlic'] }))
    expect(clean.spicy).toBe('hot')
    expect(clean.avoid).toEqual(['garlic'])
  })
})
