/**
 * Unsplash 真实美食图库（集中管理，方便统一替换图床）。
 * 每张图都带官方压缩参数（auto=format / fit=crop / 质量压缩），
 * 加载交给 AppImage（shimmer 骨架屏 → 真图 / 失败降级插画兜底）。
 * 说明：若个别 photoId 失效，AppImage 会自动降级为插画占位，不影响 UI 结构。
 */

/**
 * 拼装 Unsplash 直链（压缩参数统一口径）。
 * 默认档（缩略图场景）：w=200 q=60，显著减少加载体积；
 * Banner 与预览大图用高参数档，避免模糊。
 */
import { withLocalFallback } from '../utils/image'

export function unsplashUrl(photoId: string, w = 200, h = 200, q = 60): string {
  return `https://images.unsplash.com/${photoId}?ixlib=rb-4.0.3&auto=format&fit=crop&w=${w}&h=${h}&q=${q}`
}

/** 档口封面（按 shopId 映射；卡片渲染约 80px，200 宽 2x DPR 足够） */
export const SHOP_COVERS: Record<number, string> = {
  1: withLocalFallback(unsplashUrl('photo-1504674900247-0877df9cc836'), ['shops/shop-1']), // 第一食堂：经典餐盘
  2: withLocalFallback(unsplashUrl('photo-1569718212165-3a8278d5f624'), ['shops/shop-2']), // 二食堂：拉面
  3: withLocalFallback(unsplashUrl('photo-1542838132-92c53300491e'), ['shops/shop-3']), // 便利店：货架/零食
}

/** Banner 活动图（整宽展示，走高参数档） */
export const BANNER_IMAGES = {
  banner1: withLocalFallback(unsplashUrl('photo-1533089860892-a7c6f0a88666', 800, 400, 70), ['banners/banner-1']), // 开学季
  banner2: withLocalFallback(unsplashUrl('photo-1555396273-367ea4eb4db5', 800, 400, 70), ['banners/banner-2']), // 午餐时段
  banner3: withLocalFallback(unsplashUrl('photo-1540189549336-e6e99c3679fe', 800, 400, 70), ['banners/banner-3']), // 夜宵补给
}

/** 菜品图（按 skuId 分配；有食欲感的高转化图） */
export const DISH_IMAGES: Record<number, string> = {
  3: withLocalFallback(unsplashUrl('photo-1526318896980-cf78c088247c'), ['dishes/dish-3']), // 宫保鸡丁饭
  4: withLocalFallback(unsplashUrl('photo-1548839140-29a749e1cf4d'), ['dishes/dish-4']), // 矿泉水
  5: withLocalFallback(unsplashUrl('photo-1558857563-b371033873b8'), ['dishes/dish-5']), // 珍珠奶茶
}

/** 评价图（缩略 + 大图预览场景，取中档参数） */
export const REVIEW_IMAGES = [
  withLocalFallback(unsplashUrl('photo-1504674900247-0877df9cc836', 600, 600, 70), ['misc/review-1']),
  withLocalFallback(unsplashUrl('photo-1567620905732-2d1ec7ab7445', 600, 600, 70), ['misc/review-2']),
  withLocalFallback(unsplashUrl('photo-1568901346375-23c9450c58cd', 600, 600, 70), ['misc/review-3']),
  withLocalFallback(unsplashUrl('photo-1546069901-ba9599a7e63c', 600, 600, 70), ['misc/review-4']),
  withLocalFallback(unsplashUrl('photo-1565299624946-b28f40a0ae38', 600, 600, 70), ['misc/review-5']),
]
