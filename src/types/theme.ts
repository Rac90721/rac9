/**
 * 主题装扮类型（v4.1 P3）。
 * 三套主题色经 CSS 变量全局切换（仅 primary 系 token，价格/警示色保持品牌一致性）；
 * 暗黑模式按计划暂不做。持久化 localStorage（全局，非按用户）。
 */

export type ThemeId = 'orange' | 'green' | 'blue'

export interface ThemeColors {
  /** 主色 */
  primary: string
  /** 深主色（文字/描边对比） */
  primaryDeep: string
  /** 浅主色（标签底/选中态背景） */
  primarySoft: string
  /** v6 柔和渐变：头部 hero（含主题主色，三主题互异） */
  gradHero: string
  /** v6 柔和渐变：页面底 */
  gradPage: string
  /** v6 柔和渐变：卡片底 */
  gradCard: string
}

export interface ThemeDef {
  id: ThemeId
  name: string
  colors: ThemeColors
}
