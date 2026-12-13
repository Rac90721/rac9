/**
 * 首页运营配置（金刚区 + Banner）。
 * 前端本地配置：后端暂无金刚区分类/Banner 接口，配置化便于后续切换为接口数据。
 * 网络图使用稳定种子图服务（picsum.photos），AppImage 加载失败自动走渐变插画兜底。
 */
import { svgPlaceholderDataUri } from '@/constants/svg-placeholder'
import type { HomeBannerItem, HomeCategory } from '@/types/home'

/** 金刚区：8 个分类（图标为 CategoryIcons 组件内 SVG 集，渐变为大厂风轻渐变） */
export const HOME_CATEGORIES: HomeCategory[] = [
  { key: 'food', text: '快餐', icon: 'food', gradient: ['#FF9A62', '#FF6B35'], keyword: '快餐' },
  { key: 'noodle', text: '面食', icon: 'noodle', gradient: ['#FFB84D', '#FF8F1F'], keyword: '面食' },
  { key: 'milkTea', text: '奶茶', icon: 'milkTea', gradient: ['#F6A6C1', '#F0719B'], keyword: '奶茶' },
  { key: 'fried', text: '炸鸡', icon: 'fried', gradient: ['#FFC46B', '#FF9F43'], keyword: '炸鸡' },
  { key: 'fruit', text: '水果', icon: 'fruit', gradient: ['#7ED9A0', '#43C26E'], keyword: '水果' },
  { key: 'snack', text: '零食', icon: 'snack', gradient: ['#9DB8FF', '#6E8EF7'], keyword: '零食' },
  { key: 'drink', text: '饮品', icon: 'drink', gradient: ['#7BD3F0', '#3FB5E0'], keyword: '饮品' },
  { key: 'all', text: '全部', icon: 'all', gradient: ['#C0C9D6', '#8F9BB0'], keyword: '' },
]

/** 金刚区关键词映射（纯函数，供单测与搜索页复用） */
export function categoryKeywordOf(key: string): string {
  return HOME_CATEGORIES.find((c) => c.key === key)?.keyword ?? ''
}

/** Banner：校园活动位（3 张轮播；图为 SVG data URI，零外部图床依赖） */
export const HOME_BANNERS: HomeBannerItem[] = [
  {
    id: 'banner-1',
    title: '开学季 · 首单立减',
    subtitle: '新同学第一单 享满 20 减 5',
    imageUrl: svgPlaceholderDataUri(['#FF9A62', '#FF6B35'], 'bowl'),
    gradient: ['#FF7D3C', '#FF5A1F'],
    link: '/student/search?keyword=套餐',
    available: true, // 搜索页（批次 2-1）已上线
  },
  {
    id: 'banner-2',
    title: '二食堂 · 午餐时段',
    subtitle: '11:00-11:30 限量窗口开放',
    imageUrl: svgPlaceholderDataUri(['#FFB84D', '#F0719B'], 'cup'),
    gradient: ['#FF9F43', '#F0719B'],
    link: '/student/shop/2',
    available: true,
  },
  {
    id: 'banner-3',
    title: '便利店 · 夜宵补给',
    subtitle: '宿舍楼下的深夜食堂',
    imageUrl: svgPlaceholderDataUri(['#7BD3F0', '#4A6CF0'], 'bag'),
    gradient: ['#6E8EF7', '#4A6CF0'],
    link: '/student/shop/3',
    available: true,
  },
]
