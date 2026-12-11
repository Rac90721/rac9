/**
 * 首页运营配置类型（金刚区 / Banner）。
 * 数据源：前端本地配置（constants/home-config.ts）——
 * 后端无金刚区分类（shop.category 仅 FOOD/RETAIL）与 Banner 接口，
 * 待后端补齐后切换为接口数据（见《后端终极催办清单》）。
 */

/** 金刚区图标名（对应 CategoryIcons 组件内 SVG 图标集） */
export type HomeIconName =
  | 'all'
  | 'food'
  | 'noodle'
  | 'milkTea'
  | 'fried'
  | 'fruit'
  | 'snack'
  | 'drink'

export interface HomeCategory {
  key: string
  text: string
  icon: HomeIconName
  /** 图标底渐变（两个色值） */
  gradient: [string, string]
  /** 点击跳搜索页时的默认关键词 */
  keyword: string
}

export interface HomeBannerItem {
  id: string
  title: string
  subtitle: string
  /** 网络高清图（AppImage 渲染，失败走渐变插画兜底） */
  imageUrl?: string
  /** 背景渐变 */
  gradient: [string, string]
  /** 点击跳转路径（vue-router path） */
  link: string
  /** 目标页是否已上线（未上线时点击仅提示） */
  available?: boolean
}
