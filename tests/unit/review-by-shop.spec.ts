import { describe, expect, it } from 'vitest'
import { createMockState, handle, shopProductNames } from '../e2e/mock/handlers'
import { getV6Shop, getV6Shops } from '../e2e/mock/seed-v6'
import { resolveDishLocalKey } from '@/constants/dishImage'

/**
 * v7：评价按「每家店现有商品」生成（用户实测反馈：评价要与本店商品一致）。
 * 口径：/shops/{id}/reviews 的每条评价 dish ∈ 本店菜单（与 /shops/{id}/menu 同源），
 * 正文引用本店真实商品名，不出现他店菜品（如奶茶店不得出现宫保鸡丁/黄焖鸡）。
 */

interface ReviewRow {
  id: number
  rating: number
  dish: string
  content: string
  tags: string[]
  user_name: string
  images: Array<{ id: number; url: string }>
}

interface ReviewResult {
  summary: {
    avg_rating: number
    total: number
    tags: Array<{ text: string; count: number }>
  }
  reviews: ReviewRow[]
}

const shops = getV6Shops()
const ALL_NAMES = Array.from(new Set(shops.flatMap((s) => s.products.map((p) => p.name))))

function reviewsOf(shopId: number): ReviewResult {
  const state = createMockState()
  return handle('GET', `/api/v1/shops/${shopId}/reviews`, {}, undefined, state) as ReviewResult
}

describe('v7 评价按店：56 家店全量契约', () => {
  it('每家店 3 条评价，dish ∈ 本店菜单 且正文引用该 dish', () => {
    expect(shops).toHaveLength(56)
    for (const shop of shops) {
      const own = shop.products.map((p) => p.name)
      const result = reviewsOf(shop.id)
      expect(result.reviews, `${shop.id} ${shop.name} 评价条数`).toHaveLength(3)
      for (const review of result.reviews) {
        expect(own, `${shop.id} ${shop.name} → 「${review.dish}」必须在本店菜单`).toContain(review.dish)
        expect(review.content, `${shop.id} 正文应引用 ${review.dish}`).toContain(review.dish)
        expect(review.content.trim().length).toBeGreaterThan(10)
        // v7 R2 F-09：去掉内部编号尾巴（「（N 号店实测）」）
        expect(review.content, `${shop.id} 评价不应带内部店号`).not.toMatch(/号店实测|档口 #/)
      }
      // 至少引用 1 个本店商品（3 条各引用 1 个且尽量不重复）
      expect(result.reviews.every((r) => own.some((n) => r.content.includes(n)))).toBe(true)
    }
  })

  it('评价正文不出现「非本店菜单」的菜品（逐店排除他店菜名）', () => {
    for (const shop of shops) {
      const own = shop.products.map((p) => p.name)
      // 他店菜名：不在本店菜单、且不是本店某菜名的子串（避免「咖喱鸡排饭」误判含「鸡排饭」）
      const foreign = ALL_NAMES.filter(
        (n) => !own.includes(n) && !own.some((o) => o.includes(n)),
      )
      const result = reviewsOf(shop.id)
      for (const review of result.reviews) {
        for (const name of foreign) {
          expect(
            review.content.includes(name),
            `${shop.id} ${shop.name} 评价误含他店商品「${name}」：${review.content}`,
          ).toBe(false)
        }
      }
    }
  })

  it('summary 口径不变：avg_rating = 店头 rating；tags 计数 2/2/2/2/1；total 随店', () => {
    for (const shop of shops) {
      const result = reviewsOf(shop.id)
      expect(result.summary.avg_rating).toBe(Number(shop.rating.toFixed(1)))
      expect(result.summary.total).toBe(30 + ((shop.id * 41) % 280))
      expect(result.summary.tags.map((t) => t.count)).toEqual([2, 2, 2, 2, 1])
      expect(result.summary.tags.map((t) => t.text)).toEqual(['味道赞', '分量足', '送餐快', '包装好', '性价比高'])
    }
  })

  it('/reviews 与 /menu 同源：shopProductNames(shopId) = /menu products 名称', () => {
    for (const shopId of [1, 2, 3, 101, 121, 135, 153]) {
      const state = createMockState()
      const menu = handle('GET', `/api/v1/shops/${shopId}/menu`, {}, undefined, state) as {
        products: Array<{ name: string }>
      }
      expect(menu.products.map((p) => p.name)).toEqual(shopProductNames(shopId))
    }
  })

  it('F-09/R3：评价配图与本店 dish 对齐本地图（v8 一菜一图 named/ 优先，fallback gen-*），服务型次图仍通用晒图', () => {
    for (const shop of shops) {
      const result = reviewsOf(shop.id)
      const first = result.reviews[0]!
      expect(first.images.length, `${shop.id} 首条评价应有图`).toBeGreaterThanOrEqual(1)
      const key = resolveDishLocalKey(first.dish, shop.kind)
      expect(first.images[0]!.url, `${shop.id} 首图应命中 ${key}`).toContain(key)
      expect(first.images[0]!.url).toMatch(/dishes\/(named\/n\d{3}|gen-[a-z-]+)\.webp$/)
      expect(first.images[0]!.url).not.toMatch(/misc\/review|dish-[345]|guess-|shop-/)
      // 服务型评价（第 2 条）首图同样对齐 dish 本地图，次图为通用晒图
      const service = result.reviews[1]!
      expect(service.images.length).toBe(2)
      expect(service.images[0]!.url, `${shop.id} 服务型首图应命中 ${key}`).toContain(
        resolveDishLocalKey(service.dish, shop.kind),
      )
      expect(service.images[1]!.url).not.toContain('gen-')
      expect(service.images[1]!.url).not.toContain('named/')
      // 第 3 条（中评）无图
      expect(result.reviews[2]!.images).toHaveLength(0)
    }
  })
})

describe('v7 评价按店：类目抽样（不再跨店串菜）', () => {
  it('奶茶店（121 茶小满·奶茶铺）：只出现本店茶饮/咖啡，不出现宫保鸡丁/黄焖鸡/麻辣烫', () => {
    const shop = getV6Shop(121)!
    expect(shop.kind).toBe('奶茶')
    const own = shop.products.map((p) => p.name)
    const result = reviewsOf(121)
    const all = result.reviews.map((r) => r.content).join(' ')
    for (const review of result.reviews) {
      expect(own).toContain(review.dish)
      expect(review.content).toMatch(/珍珠奶茶|奶盖|柠檬茶|果茶|咖啡|拿铁|波霸|奶绿/)
    }
    expect(all).not.toMatch(/宫保|黄焖鸡|麻辣烫|牛肉面|拉面|炸鸡|卤肉饭|盖饭/)
  })

  it('盖浇饭店（101 三食堂·老陈盖浇饭）：评价引用 101 真实菜品（宫保鸡丁饭/黄焖鸡米饭/照烧鸡腿饭等）', () => {
    const shop = getV6Shop(101)!
    const own = shop.products.map((p) => p.name)
    expect(own).toContain('宫保鸡丁饭')
    expect(own).toContain('黄焖鸡米饭')
    const result = reviewsOf(101)
    const all = result.reviews.map((r) => r.content).join(' ')
    for (const review of result.reviews) expect(own).toContain(review.dish)
    expect(all).toMatch(/宫保鸡丁饭|黄焖鸡米饭|照烧鸡腿饭|咖喱鸡排饭|卤肉饭/)
    // 3 条引用的菜互不相同（本店 17 品余量充足）
    expect(new Set(result.reviews.map((r) => r.dish)).size).toBe(3)
  })

  it('水果店（135 鲜果捞·水果切）：只出现本店水果/果切/酸奶，不出现主食类菜名', () => {
    const shop = getV6Shop(135)!
    expect(shop.kind).toBe('水果')
    const own = shop.products.map((p) => p.name)
    const result = reviewsOf(135)
    const all = result.reviews.map((r) => r.content).join(' ')
    for (const review of result.reviews) {
      expect(own).toContain(review.dish)
      expect(review.content).toMatch(/果|酸奶|杨枝甘露|蓝莓|草莓|芒果|西瓜|哈密瓜/)
    }
    expect(all).not.toMatch(/宫保|黄焖鸡|麻辣烫|牛肉面|拉面|炸鸡|卤肉饭|盖饭/)
  })
})

describe('v7 评价按店：未知店兜底安全', () => {
  it('不存在的店返回通用占位菜名（不指向任何真实店菜品），不抛错', () => {
    const result = reviewsOf(99999)
    expect(result.reviews).toHaveLength(3)
    for (const review of result.reviews) {
      expect(['招牌套餐', '招牌小食', '招牌饮品']).toContain(review.dish)
    }
    expect(result.reviews.map((r) => r.content).join(' ')).not.toMatch(/宫保|黄焖鸡|麻辣烫|珍珠奶茶/)
  })
})
