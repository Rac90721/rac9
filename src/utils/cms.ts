/**
 * CMS 数据归一纯函数（批次 4，全部可单测）。
 * 后端数据优先；失败/空回退本地静态配置（保留降级：首页 Banner 区永不空白）。
 */
import { resolveImageUrl } from '@/utils/image'
import type { CmsHomeResult } from '@/types/cms'
import type { HomeBannerItem } from '@/types/home'

/** Banner 缺省品牌渐变（后端 gradient 键缺失时使用） */
export const DEFAULT_BANNER_GRADIENT: [string, string] = ['#FF6B35', '#FF9A3D']

/** 后端 banner 行 → 首页 Banner 项（图片/渐变/跳转归一，非法值安全兜底） */
export function bannerItemOf(banner: CmsHomeResult['banners'][number]): HomeBannerItem {
  return {
    id: String(banner.id),
    title: banner.title ?? '',
    subtitle: banner.subtitle ?? '',
    imageUrl: resolveImageUrl(banner.imageUrl),
    gradient:
      Array.isArray(banner.gradient) && banner.gradient.length >= 2
        ? [String(banner.gradient[0]), String(banner.gradient[1])]
        : DEFAULT_BANNER_GRADIENT,
    link: banner.link ?? '',
    available: banner.available,
  }
}

/**
 * Banner 数据源选择：后端成功且非空用后端；否则回退本地静态配置。
 */
export function homeBannersOf(
  data: CmsHomeResult | null | undefined,
  fallback: HomeBannerItem[],
): HomeBannerItem[] {
  const banners = data?.banners ?? []
  return banners.length > 0 ? banners.map(bannerItemOf) : fallback
}
