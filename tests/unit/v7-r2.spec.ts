import { describe, expect, it } from 'vitest'
import { createMockState, handle } from '../e2e/mock/handlers'
import { getV6Shops } from '../e2e/mock/seed-v6'

/**
 * v7 R2 契约回归（QA 200 用户模拟 P2 修复）：
 * - F-02 搜索店名相关性稳定排序：完整店名必排第 1；空 keyword / 全部保持 56 原序；
 * - F-06 类目词商品搜索：8 类目 + 同义词 → 商品池 ≥1；不存在词仍 0（空态兜底）。
 */

interface ShopRow {
  id: number
  name: string
  kind: string
}

interface ProductRow {
  sku_id: number
  product_name: string
  shop_id: number
  shop_name: string
  price_cents: number
}

function searchShops(query: Record<string, string>): ShopRow[] {
  const state = createMockState()
  return handle('GET', '/api/v1/shops', query, undefined, state) as ShopRow[]
}

function searchProducts(keyword: string): ProductRow[] {
  const state = createMockState()
  const res = handle('GET', '/api/v1/search/products', { keyword }, undefined, state) as {
    items: ProductRow[]
  }
  return res.items
}

describe('F-02 搜索店名相关性排序（/shops?keyword=）', () => {
  const shops = getV6Shops()

  it('56/56 家店按完整店名搜索，第 1 条就是本店', () => {
    for (const shop of shops) {
      const rows = searchShops({ keyword: shop.name })
      expect(rows.length, `${shop.name} 应命中`).toBeGreaterThanOrEqual(1)
      expect(rows[0]!.name, `搜「${shop.name}」首条`).toBe(shop.name)
      expect(rows[0]!.id).toBe(shop.id)
    }
  })

  it('QA 复现例：搜「二食堂套餐窗口」首条即本店（旧行为排第 2）', () => {
    const rows = searchShops({ keyword: '二食堂套餐窗口' })
    expect(rows[0]!.name).toBe('二食堂套餐窗口')
    expect(rows[0]!.id).toBe(2)
  })

  it('前缀/包含排序：搜「食堂」时店名含词者在前，同分保持原序', () => {
    const rows = searchShops({ keyword: '食堂' })
    expect(rows.length).toBeGreaterThanOrEqual(2)
    // 前若干条应全部是店名包含「食堂」的（类别/商品命中排后）
    expect(rows[0]!.name).toContain('食堂')
    expect(rows[1]!.name).toContain('食堂')
  })

  it('空 keyword / keyword=全部 仍返回 56 家且原序（K18/分页不受影响）', () => {
    const all = searchShops({})
    expect(all).toHaveLength(56)
    expect(all.map((s) => s.id)).toEqual(shops.map((s) => s.id))
    const allKw = searchShops({ keyword: '全部' })
    expect(allKw).toHaveLength(56)
    expect(allKw.map((s) => s.id)).toEqual(shops.map((s) => s.id))
  })

  it('既有口径：搜「炸鸡」仍命中 ≥6 家；kind=快餐 & keyword=套餐 命中 ≥1 且全为快餐', () => {
    const fried = searchShops({ keyword: '炸鸡' })
    expect(fried.length).toBeGreaterThanOrEqual(6)
    const combo = searchShops({ keyword: '套餐', kind: '快餐' })
    expect(combo.length).toBeGreaterThanOrEqual(1)
    for (const row of combo) expect(row.kind).toBe('快餐')
  })
})

describe('F-06 类目词商品搜索（/search/products）', () => {
  it('8 类目词逐个商品 Tab ≥1 且字段齐全', () => {
    for (const word of ['快餐', '面食', '奶茶', '炸鸡', '水果', '零食', '饮品', '便利店']) {
      const items = searchProducts(word)
      expect(items.length, `搜「${word}」商品数`).toBeGreaterThanOrEqual(1)
      const first = items[0]!
      expect(first.product_name, `${word} product_name`).toBeTruthy()
      expect(first.shop_name, `${word} shop_name`).toBeTruthy()
      expect(typeof first.price_cents).toBe('number')
    }
  })

  it('同义词：饮料 → 有商品；甜点 → 有商品', () => {
    expect(searchProducts('饮料').length).toBeGreaterThanOrEqual(1)
    expect(searchProducts('甜点').length).toBeGreaterThanOrEqual(1)
  })

  it('不存在的词仍 0 条（空态 + 热词/猜你想吃兜底不回归）', () => {
    expect(searchProducts('不存在的黑暗料理')).toHaveLength(0)
    expect(searchProducts('xyz不存在')).toHaveLength(0)
  })

  it('既有商品名搜索不回归：宫保鸡丁/珍珠奶茶/黄焖鸡 均 ≥1 且首条名称含词', () => {
    expect(searchProducts('宫保鸡丁')[0]!.product_name).toContain('宫保鸡丁')
    expect(searchProducts('珍珠奶茶')[0]!.product_name).toContain('珍珠奶茶')
    expect(searchProducts('黄焖鸡')[0]!.product_name).toContain('黄焖鸡')
  })
})
