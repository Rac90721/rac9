/**
 * 口味偏好纯函数（v4.1 P2，全部可单测）。
 */
import {
  AVOID_TEXT,
  type IceLevel,
  type SpicyLevel,
  type SweetnessLevel,
  type UserPreferences,
} from '@/types/preference'

export const SPICY_REMARK: Record<SpicyLevel, string> = {
  none: '不辣',
  mild: '微辣',
  medium: '中辣',
  hot: '特辣',
}

export const SWEETNESS_REMARK: Record<SweetnessLevel, string> = {
  none: '无糖',
  less: '少糖',
  half: '半糖',
  full: '全糖',
}

export const ICE_REMARK: Record<IceLevel, string> = {
  none: '去冰',
  less: '少冰',
  normal: '正常冰',
  extra: '多冰',
}

export function defaultPreferences(): UserPreferences {
  return {
    version: 1,
    spicy: 'mild',
    avoid: [],
    sweetness: 'half',
    ice: 'normal',
    favoriteCategories: [],
    updatedAt: '',
  }
}

/**
 * 偏好 → 结算页快捷备注标签（有序）：
 * 辣度（微辣为默认不展示，其余展示）→ 忌口（不要X）→ 甜度（半糖默认不展示）→ 冰量（正常冰默认不展示）。
 */
export function remarkTagsOf(prefs: UserPreferences): string[] {
  const tags: string[] = []
  if (prefs.spicy !== 'mild') tags.push(SPICY_REMARK[prefs.spicy] ?? prefs.spicy)
  for (const key of prefs.avoid) {
    const text = AVOID_TEXT[key]
    if (text) tags.push(`不要${text}`)
  }
  if (prefs.sweetness !== 'half') tags.push(SWEETNESS_REMARK[prefs.sweetness] ?? prefs.sweetness)
  if (prefs.ice !== 'normal') tags.push(ICE_REMARK[prefs.ice] ?? prefs.ice)
  return tags
}

/** 候选标签与忌口冲突判定（如候选含 peanut 且用户忌口 peanut） */
export function isAvoidConflict(candidateTags: string[], avoid: string[]): boolean {
  return avoid.some((key) => candidateTags.includes(key))
}

/** 常吃品类命中判定 */
export function isFavoriteCategory(candidateCategory: string, favorites: string[]): boolean {
  return favorites.includes(candidateCategory)
}

/** 非法值兜底：未知辣度/甜度/冰量回落默认（持久化数据被手改时防御） */
export function sanitizePreferences(input: Partial<UserPreferences>): UserPreferences {
  const base = defaultPreferences()
  const spicy = (['none', 'mild', 'medium', 'hot'] as SpicyLevel[]).includes(input.spicy as SpicyLevel)
    ? (input.spicy as SpicyLevel)
    : base.spicy
  const sweetness = (['none', 'less', 'half', 'full'] as SweetnessLevel[]).includes(
    input.sweetness as SweetnessLevel,
  )
    ? (input.sweetness as SweetnessLevel)
    : base.sweetness
  const ice = (['none', 'less', 'normal', 'extra'] as IceLevel[]).includes(input.ice as IceLevel)
    ? (input.ice as IceLevel)
    : base.ice
  return {
    version: 1,
    spicy,
    avoid: Array.isArray(input.avoid) ? input.avoid.filter((v): v is string => typeof v === 'string') : [],
    sweetness,
    ice,
    favoriteCategories: Array.isArray(input.favoriteCategories)
      ? input.favoriteCategories.filter((v): v is string => typeof v === 'string')
      : [],
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : '',
  }
}
