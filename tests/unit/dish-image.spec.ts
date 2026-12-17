import { describe, expect, it } from 'vitest'
import {
  CATEGORY_DEFAULT_ART,
  DISH_ART_KEYS,
  DISH_ART_RULES,
  resolveDishArt,
  resolveDishImage,
} from '@/constants/dishImage'

describe('DISH_ART_KEYS / DISH_ART_RULES：29 张品类图台账', () => {
  it('29 个 key 且无重复', () => {
    expect(DISH_ART_KEYS).toHaveLength(29)
    expect(new Set(DISH_ART_KEYS).size).toBe(29)
  })

  it('规则表覆盖全部 29 个 key', () => {
    expect(DISH_ART_RULES).toHaveLength(29)
    expect(new Set(DISH_ART_RULES.map((r) => r.art))).toEqual(new Set(DISH_ART_KEYS))
  })

  it('每个关键词都命中自身 art（先命中先用，不被更早规则抢走）', () => {
    const misses: string[] = []
    for (const rule of DISH_ART_RULES) {
      for (const kw of rule.keywords) {
        const hit = resolveDishArt(kw)
        if (hit !== rule.art) misses.push(`${kw} → ${hit} (期望 ${rule.art})`)
      }
    }
    expect(misses).toEqual([])
  })
})

describe('resolveDishArt：关键词优先 + 类目默认', () => {
  it('宫保鸡丁饭 → gongbao；珍珠奶茶 → milk-tea；黄焖鸡 → huangmenji', () => {
    expect(resolveDishArt('宫保鸡丁饭')).toBe('gongbao')
    expect(resolveDishArt('珍珠奶茶')).toBe('milk-tea')
    expect(resolveDishArt('黄焖鸡米饭')).toBe('huangmenji')
  })

  it('优先级：鸡腿饭 → chicken-rice（不被炸鸡抢）；香辣鸡腿堡 → burger', () => {
    expect(resolveDishArt('鸡腿饭')).toBe('chicken-rice')
    expect(resolveDishArt('香辣鸡腿堡')).toBe('burger')
    expect(resolveDishArt('炸鸡腿')).toBe('fried-chicken')
  })

  it('未命中关键词按类目默认（8 类目 + FOOD/RETAIL）', () => {
    expect(resolveDishArt('神秘料理', '快餐')).toBe('gaifan')
    expect(resolveDishArt('神秘料理', '面食')).toBe('beef-noodle')
    expect(resolveDishArt('神秘料理', '奶茶')).toBe('milk-tea')
    expect(resolveDishArt('神秘料理', '炸鸡')).toBe('fried-chicken')
    expect(resolveDishArt('神秘料理', '水果')).toBe('fruit-platter')
    expect(resolveDishArt('神秘料理', '零食')).toBe('snack')
    expect(resolveDishArt('神秘料理', '饮品')).toBe('water')
    expect(resolveDishArt('神秘料理', '便利店')).toBe('daily')
    expect(CATEGORY_DEFAULT_ART.FOOD).toBe('gaifan')
    expect(CATEGORY_DEFAULT_ART.RETAIL).toBe('daily')
  })

  it('空名 + 未知类目回落 gaifan（永不抛错）', () => {
    expect(resolveDishArt('')).toBe('gaifan')
    expect(resolveDishArt('', 'unknown')).toBe('gaifan')
  })
})

describe('resolveDishImage：只出本地 gen-* 图', () => {
  it('菜名解析到 gen-* webp（不含 dish-3/4/5、guess-*、shop-*）', () => {
    for (const name of ['宫保鸡丁饭', '珍珠奶茶', '黄焖鸡米饭', '麻辣烫', '矿泉水 550ml', '脆皮炸鸡']) {
      const url = resolveDishImage(name)
      expect(url).toMatch(/gen-[a-z-]+/)
      expect(url).not.toMatch(/dish-[345]|guess-|shop-/)
    }
  })

  it('同类两菜出不同图（宫保鸡丁 vs 黄焖鸡）', () => {
    expect(resolveDishImage('宫保鸡丁饭')).not.toBe(resolveDishImage('黄焖鸡米饭'))
  })
})
