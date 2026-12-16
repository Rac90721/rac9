import { describe, expect, it } from 'vitest'
import { THEME_LIST, themeCssVarsOf, themeOf } from '@/utils/theme'

describe('themeOf：主题 id 校验', () => {
  it('合法 id 原样，非法回落活力橙', () => {
    expect(themeOf('green')).toBe('green')
    expect(themeOf('blue')).toBe('blue')
    expect(themeOf('purple')).toBe('orange')
    expect(themeOf(null)).toBe('orange')
    expect(themeOf(undefined)).toBe('orange')
  })
})

describe('themeColorsOf / themeCssVarsOf：色值与变量覆盖', () => {
  it('三套主题色值完整且互不相同', () => {
    const ids = THEME_LIST.map((t) => t.id)
    expect(ids).toEqual(['orange', 'green', 'blue'])
    const primaries = THEME_LIST.map((t) => t.colors.primary)
    expect(new Set(primaries).size).toBe(3)
  })

  it('CSS 变量覆盖表含 primary 系三键且值对应', () => {
    const vars = themeCssVarsOf('green')
    expect(vars['--app-color-primary']).toBe('#07C160')
    expect(vars['--app-color-primary-deep']).toBe('#059A4C')
    expect(vars['--app-color-primary-soft']).toContain('rgba')
    expect(Object.keys(vars)).toHaveLength(3) // 仅 primary 系，不碰价格/警示色
  })
})
