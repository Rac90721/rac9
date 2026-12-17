import { describe, expect, it } from 'vitest'
import { categoryKeywordOf, HOME_BANNERS, HOME_CATEGORIES } from '@/constants/home-config'
import type { HomeIconName } from '@/types/home'

describe('金刚区配置：完整性校验', () => {
  it('分类配置完整且 key 唯一', () => {
    expect(HOME_CATEGORIES.length).toBeGreaterThanOrEqual(8)
    const keys = HOME_CATEGORIES.map((c) => c.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('每个分类字段齐全（图标/文案/渐变色对/关键词）', () => {
    for (const category of HOME_CATEGORIES) {
      expect(category.icon).toBeTruthy()
      expect(category.text.trim()).not.toBe('')
      expect(category.gradient).toHaveLength(2)
      expect(category.gradient[0] ?? '').toMatch(/^#/)
      expect(category.gradient[1] ?? '').toMatch(/^#/)
      expect(typeof category.keyword).toBe('string')
      // 图标名在组件图标集范围内
      const knownIcons: HomeIconName[] = ['all', 'food', 'noodle', 'milkTea', 'fried', 'fruit', 'snack', 'drink']
      expect(knownIcons).toContain(category.icon)
    }
  })
})

describe('categoryKeywordOf：关键词映射', () => {
  it('命中返回关键词', () => {
    expect(categoryKeywordOf('milkTea')).toBe('奶茶')
    expect(categoryKeywordOf('food')).toBe('快餐')
  })

  it('未知 key 返回空串（搜索页按空词处理）', () => {
    expect(categoryKeywordOf('unknown')).toBe('')
  })
})

describe('Banner 配置：完整性校验', () => {
  it('至少 1 张且字段齐全', () => {
    expect(HOME_BANNERS.length).toBeGreaterThanOrEqual(1)
    for (const banner of HOME_BANNERS) {
      expect(banner.id).toBeTruthy()
      expect(banner.title.trim()).not.toBe('')
      expect(banner.link.startsWith('/')).toBe(true)
      expect(banner.gradient).toHaveLength(2)
    }
  })

  it('图片为本地素材或 Unsplash HTTPS 直链（四期任务二：本地图命中取打包资产，缺失回退远程；失败由 AppImage 插画兜底）', () => {
    for (const banner of HOME_BANNERS) {
      expect(banner.imageUrl).toBeTruthy()
      // v5：本地素材命中时返回打包后资产路径（dev/vitest 为 `/src/assets/**`，build 为 `/assets/**`）
      const isLocalAsset =
        banner.imageUrl.startsWith('/assets/') || banner.imageUrl.startsWith('/src/assets/')
      const isRemote = /^https:\/\/images\.unsplash\.com\//.test(banner.imageUrl)
      expect(isLocalAsset || isRemote).toBe(true)
      if (isRemote) {
        expect(banner.imageUrl).toContain('auto=format')
        expect(banner.imageUrl).toMatch(/q=\d+/) // 压缩质量档（Banner 高参数 70 / 缩略 60）
      }
    }
  })

  it('id 唯一', () => {
    const ids = HOME_BANNERS.map((b) => b.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
