import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  categoryKeywordOf,
  FLASH_SALE_ITEMS,
  HOME_BANNERS,
  HOME_CATEGORIES,
} from '@/constants/home-config'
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

describe('v8 秒杀配置：4 品配图与菜名同源一菜一图（named/nNNN，禁止再挂 misc/flash-* / dish-*）', () => {
  /** 期望菜名 → 本地 named 实物图 id（宫保鸡丁饭 n008 / 珍珠奶茶（中杯）别名 → n042 / 拉面套餐 n198 / 汉堡薯条双人餐 n199） */
  const EXPECTED_NAMES: Record<string, string> = {
    宫保鸡丁饭: 'n008',
    '珍珠奶茶（中杯）': 'n042',
    拉面套餐: 'n198',
    汉堡薯条双人餐: 'n199',
  }

  it('4 项商品都在，且本地图命中 dishes/named/nNNN（文件真实存在）', () => {
    expect(FLASH_SALE_ITEMS).toHaveLength(4)
    expect(FLASH_SALE_ITEMS.map((i) => i.name)).toEqual(Object.keys(EXPECTED_NAMES))
    for (const item of FLASH_SALE_ITEMS) {
      const id = EXPECTED_NAMES[item.name]!
      expect(item.imageUrl, `${item.name} 应命中 named/${id}`).toContain(`dishes/named/${id}.webp`)
      // 命中本地打包资产（非远程 fallback），且不再出现旧错配素材
      expect(item.imageUrl, item.name).not.toMatch(/^https?:\/\//)
      expect(item.imageUrl, item.name).not.toMatch(/misc\/flash|dish-[345]|guess-|shop-|rice-[ab]/)
      const file = resolve(process.cwd(), `src/assets/images/dishes/named/${id}.webp`)
      expect(existsSync(file), `缺少实物图 ${file}`).toBe(true)
    }
  })

  it('home-config 源码不再引用 misc/flash-*，本地 key 统一走 resolveDishLocalKey（named 优先）', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/constants/home-config.ts'), 'utf8')
    expect(source).not.toContain('misc/flash')
    expect(source).toContain('resolveDishLocalKey')
  })

  it('4 张秒杀图互不相同（同一屏不重复同一图），价格口径未变（¥9.90 / ¥6.90 / ¥12.90 / ¥15.80）', () => {
    const urls = FLASH_SALE_ITEMS.map((i) => i.imageUrl)
    expect(new Set(urls).size).toBe(4)
    expect(FLASH_SALE_ITEMS.map((i) => i.flashPriceCents)).toEqual([990, 690, 1290, 1580])
    expect(FLASH_SALE_ITEMS.map((i) => i.originalPriceCents)).toEqual([1500, 1200, 1800, 2200])
  })

  it('F-08：4 卡初始均可抢（soldCount < totalStock，不再一进来「已抢光」）', () => {
    for (const item of FLASH_SALE_ITEMS) {
      expect(item.soldCount, `${item.name} 初始售罄？`).toBeLessThan(item.totalStock)
      expect(item.totalStock - item.soldCount).toBeGreaterThan(0)
    }
  })
})
