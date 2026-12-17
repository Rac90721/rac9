/**
 * 首页运营配置（金刚区 + Banner）。
 * 前端本地配置：后端暂无金刚区分类/Banner 接口，配置化便于后续切换为接口数据。
 * 网络图使用稳定种子图服务（picsum.photos），AppImage 加载失败自动走渐变插画兜底。
 */
import { resolveDishLocalKey } from '@/constants/dishImage'
import { BANNER_IMAGES, unsplashUrl } from '@/constants/unsplash'
import { withLocalFallback } from '@/utils/image'
import type { FlashSaleItem, GuessLikeItem, HomeBannerItem, HomeCategory } from '@/types/home'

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

/**
 * v7：秒杀配图与菜名同源；v8：改一菜一图优先（本地 key = dishes/named/nNNN，miss 回落 dishes/gen-*）。
 * 本地 key 与菜品卡同一套映射（resolveDishLocalKey，含别名 → 珍珠奶茶（中杯）= n042）；
 * unsplash 远程 URL 仅作本地素材缺失时的 fallback，正常构建下不发起外链请求。
 */
function flashImageUrl(name: string, remoteUrl: string): string {
  return withLocalFallback(remoteUrl, [resolveDishLocalKey(name)])
}

/** 限时秒杀商品（批次 3：高质量真实图，倒计时到当日 24 点；v8 配图按菜名走一菜一图 named/nNNN） */
export const FLASH_SALE_ITEMS: FlashSaleItem[] = [
  {
    id: 1,
    name: '宫保鸡丁饭',
    imageUrl: flashImageUrl('宫保鸡丁饭', unsplashUrl('photo-1526318896980-cf78c088247c', 300, 240, 65)),
    originalPriceCents: 1500,
    flashPriceCents: 990,
    totalStock: 200,
    soldCount: 168,
    shopId: 1,
  },
  {
    id: 2,
    name: '珍珠奶茶（中杯）',
    imageUrl: flashImageUrl('珍珠奶茶（中杯）', unsplashUrl('photo-1558857563-b371033873b8', 300, 240, 65)),
    originalPriceCents: 1200,
    flashPriceCents: 690,
    totalStock: 150,
    soldCount: 132,
    shopId: 2,
  },
  {
    id: 3,
    name: '拉面套餐',
    imageUrl: flashImageUrl('拉面套餐', unsplashUrl('photo-1569718212165-3a8278d5f624', 300, 240, 65)),
    originalPriceCents: 1800,
    flashPriceCents: 1290,
    totalStock: 100,
    soldCount: 76, // v7 R2 F-08：初始可抢（原 100/100 一进来即「已抢光」，真实用户误以为活动结束；售罄逻辑仍由 utils/flash 覆盖）
    shopId: 2,
  },
  {
    id: 4,
    name: '汉堡薯条双人餐',
    imageUrl: flashImageUrl('汉堡薯条双人餐', unsplashUrl('photo-1568901346375-23c9450c58cd', 300, 240, 65)),
    originalPriceCents: 2200,
    flashPriceCents: 1580,
    totalStock: 300,
    soldCount: 87,
    shopId: 1,
  },
]

/** 猜你喜欢单品（批次 3：双列瀑布流，图片高度错落） */
export const GUESS_LIKE_ITEMS: GuessLikeItem[] = [
  {
    id: 1,
    name: '黄焖鸡米饭 · 标准份',
    imageUrl: withLocalFallback(unsplashUrl('photo-1547592180-85f173990554', 400, 320, 70), ['misc/guess-1']),
    priceCents: 1380,
    reason: '98% 的人回购',
    shopId: 1,
  },
  {
    id: 2,
    name: '芒果冰沙',
    imageUrl: withLocalFallback(unsplashUrl('photo-1553530666-ba11a7da3888', 400, 480, 70), ['misc/guess-2']),
    priceCents: 880,
    reason: '夏日必点',
    shopId: 2,
  },
  {
    id: 3,
    name: '黑椒牛肉面',
    imageUrl: withLocalFallback(unsplashUrl('photo-1569718212165-3a8278d5f624', 400, 320, 70), ['misc/guess-3']),
    priceCents: 1580,
    reason: '好评如潮',
    shopId: 2,
  },
  {
    id: 4,
    name: '轻食沙拉碗',
    imageUrl: withLocalFallback(unsplashUrl('photo-1546069901-ba9599a7e63c', 400, 480, 70), ['misc/guess-4']),
    priceCents: 1180,
    reason: '减脂搭档',
    shopId: 1,
  },
  {
    id: 5,
    name: '草莓奶油松饼',
    imageUrl: withLocalFallback(unsplashUrl('photo-1567620905732-2d1ec7ab7445', 400, 320, 70), ['misc/guess-5']),
    priceCents: 1680,
    reason: '下午茶人气王',
    shopId: 2,
  },
  {
    id: 6,
    name: '芝士汉堡',
    imageUrl: withLocalFallback(unsplashUrl('photo-1568901346375-23c9450c58cd', 400, 480, 70), ['misc/guess-0']),
    priceCents: 1280,
    reason: '本月销量 TOP1',
    shopId: 1,
  },
]

/** Banner：校园活动位（3 张轮播；Unsplash 真实美食图，AppImage 骨架屏 + 插画兜底） */
export const HOME_BANNERS: HomeBannerItem[] = [
  {
    id: 'banner-1',
    title: '开学季立减',
    subtitle: '新同学第一单 享满 20 减 5',
    imageUrl: BANNER_IMAGES.banner1,
    gradient: ['#FF7D3C', '#FF5A1F'],
    link: '/student/search?keyword=套餐',
    available: true, // 搜索页（批次 2-1）已上线
  },
  {
    id: 'banner-2',
    title: '午餐时段',
    subtitle: '11:00-11:30 限量窗口开放',
    imageUrl: BANNER_IMAGES.banner2,
    gradient: ['#FF9F43', '#F0719B'],
    link: '/student/shop/2',
    available: true,
  },
  {
    id: 'banner-3',
    title: '夜宵补给',
    subtitle: '宿舍楼下的深夜食堂',
    imageUrl: BANNER_IMAGES.banner3,
    gradient: ['#6E8EF7', '#4A6CF0'],
    link: '/student/shop/3',
    available: true,
  },
]
