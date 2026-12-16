/**
 * 主题纯函数（v4.1 P3，全部可单测）。
 * 三套主题色；仅覆盖 primary 系 token（价格/警示色保持品牌一致，保证卡片对比度）。
 */
import type { ThemeColors, ThemeDef, ThemeId } from '@/types/theme'

export const THEME_LIST: ThemeDef[] = [
  { id: 'orange', name: '活力橙', colors: { primary: '#FF6B35', primaryDeep: '#E8551F', primarySoft: 'rgba(255,107,53,0.12)' } },
  { id: 'green', name: '清新绿', colors: { primary: '#07C160', primaryDeep: '#059A4C', primarySoft: 'rgba(7,193,96,0.12)' } },
  { id: 'blue', name: '深邃蓝', colors: { primary: '#3B82F6', primaryDeep: '#2563EB', primarySoft: 'rgba(59,130,246,0.12)' } },
]

/** 主题 id 校验（非法回落活力橙） */
export function themeOf(id: string | null | undefined): ThemeId {
  const known: ThemeId[] = ['orange', 'green', 'blue']
  return known.includes(id as ThemeId) ? (id as ThemeId) : 'orange'
}

export function themeColorsOf(id: ThemeId): ThemeColors {
  return THEME_LIST.find((t) => t.id === id)?.colors ?? THEME_LIST[0]!.colors
}

/** CSS 变量覆盖表（applyTheme 使用；key = CSS 变量名） */
export function themeCssVarsOf(id: ThemeId): Record<string, string> {
  const colors = themeColorsOf(id)
  return {
    '--app-color-primary': colors.primary,
    '--app-color-primary-deep': colors.primaryDeep,
    '--app-color-primary-soft': colors.primarySoft,
  }
}
