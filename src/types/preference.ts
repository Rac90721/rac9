/**
 * 口味偏好类型（v4.1 P2：联动结算备注与推荐引擎）。
 * 演示级本地实现：Pinia + localStorage 按 userId 隔离（version 化）。
 * 真实接口切换点：api/preference.ts（欠债 #20）。
 */

export type SpicyLevel = 'none' | 'mild' | 'medium' | 'hot'
export type SweetnessLevel = 'none' | 'less' | 'half' | 'full'
export type IceLevel = 'none' | 'less' | 'normal' | 'extra'

export interface UserPreferences {
  version: 1
  spicy: SpicyLevel
  /** 忌口 keys（与推荐候选 tags 对齐：cilantro/scallion/garlic/peanut/seafood/beef） */
  avoid: string[]
  sweetness: SweetnessLevel
  ice: IceLevel
  /** 常吃品类（与推荐引擎品类 key 对齐：rice/noodle/set/milkTea/drink/snack/fruit/salad…） */
  favoriteCategories: string[]
  updatedAt: string
}

export interface PreferenceOption {
  key: string
  text: string
}

export const SPICY_OPTIONS: PreferenceOption[] = [
  { key: 'none', text: '不辣' },
  { key: 'mild', text: '微辣' },
  { key: 'medium', text: '中辣' },
  { key: 'hot', text: '特辣' },
]

export const AVOID_OPTIONS: PreferenceOption[] = [
  { key: 'cilantro', text: '香菜' },
  { key: 'scallion', text: '葱' },
  { key: 'garlic', text: '蒜' },
  { key: 'peanut', text: '花生' },
  { key: 'seafood', text: '海鲜' },
  { key: 'beef', text: '牛肉' },
]

export const SWEETNESS_OPTIONS: PreferenceOption[] = [
  { key: 'none', text: '无糖' },
  { key: 'less', text: '少糖' },
  { key: 'half', text: '半糖' },
  { key: 'full', text: '全糖' },
]

export const ICE_OPTIONS: PreferenceOption[] = [
  { key: 'none', text: '去冰' },
  { key: 'less', text: '少冰' },
  { key: 'normal', text: '正常冰' },
  { key: 'extra', text: '多冰' },
]

export const CATEGORY_OPTIONS: PreferenceOption[] = [
  { key: 'rice', text: '米饭' },
  { key: 'noodle', text: '面食' },
  { key: 'set', text: '套餐' },
  { key: 'milkTea', text: '奶茶' },
  { key: 'drink', text: '饮品' },
  { key: 'snack', text: '零食' },
  { key: 'fruit', text: '水果' },
  { key: 'salad', text: '轻食' },
]

export const AVOID_TEXT: Record<string, string> = Object.fromEntries(
  AVOID_OPTIONS.map((o) => [o.key, o.text]),
)
