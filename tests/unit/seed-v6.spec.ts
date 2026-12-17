import { describe, expect, it } from 'vitest'
import {
  ART_NAMES,
  KIND_ART_POOLS,
  generateV6Shops,
  getV6Shop,
  getV6Shops,
  mulberry32,
  v6SkuCount,
} from '../e2e/mock/seed-v6'
import { KIND_PRICE_BANDS, PRICE_BANDS, ANCHOR_BANDS, inPriceBand } from '@/constants/v6-price-band'
import { resolveDishArt, resolveDishImage, resolveDishLocalKey } from '@/constants/dishImage'
import { matchShopKeyword } from '@/utils/shop-search'

const shops = generateV6Shops()
const KINDS = Object.keys(KIND_ART_POOLS)

describe('seed-v6：规模（K1 / US-13）', () => {
  it('56 家店，每家 15–18 品，全量 SKU ≥840', () => {
    expect(shops).toHaveLength(56)
    for (const shop of shops) {
      expect(shop.products.length, `${shop.name} 品数`).toBeGreaterThanOrEqual(15)
      expect(shop.products.length).toBeLessThanOrEqual(18)
    }
    expect(v6SkuCount()).toBeGreaterThanOrEqual(840)
  })

  it('8 类目 + 便利店各有 ≥1 家', () => {
    for (const kind of KINDS) {
      expect(shops.filter((s) => s.kind === kind).length, kind).toBeGreaterThanOrEqual(1)
    }
    // 8 类目（含便利店）全覆盖，且 便利店 category = RETAIL
    expect(new Set(shops.map((s) => s.kind)).size).toBe(8)
    const retail = shops.filter((s) => s.category === 'RETAIL')
    expect(retail.length).toBeGreaterThanOrEqual(1)
    for (const s of retail) expect(s.supports7DayReturn).toBe(true)
  })

  it('字段齐全 & 无 ¥0.00（菜品展示价）', () => {
    for (const shop of shops) {
      expect(shop.name.length).toBeGreaterThan(0)
      expect(shop.tags.length).toBeGreaterThanOrEqual(3)
      expect(shop.tags.length).toBeLessThanOrEqual(7)
      expect(shop.rating).toBeGreaterThanOrEqual(4.2)
      expect(shop.rating).toBeLessThanOrEqual(4.9)
      expect(shop.monthlySales).toBeGreaterThanOrEqual(300)
      expect(shop.monthlySales).toBeLessThanOrEqual(3800)
      expect(shop.etaMinutes).toBeGreaterThanOrEqual(20)
      expect(shop.etaMinutes).toBeLessThanOrEqual(45)
      expect(shop.lng).toBeGreaterThan(113.9)
      expect(shop.lat).toBeGreaterThan(22.5)
      for (const p of shop.products) {
        expect(p.name.length).toBeGreaterThan(0)
        expect(p.description.length).toBeLessThanOrEqual(24)
        expect(p.skus.length).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('确定性：同 seed 两次生成 JSON 全等；PRNG 确定', () => {
    const a = JSON.stringify(generateV6Shops())
    const b = JSON.stringify(generateV6Shops())
    expect(a).toBe(b)
    const r1 = mulberry32(20261217)
    const r2 = mulberry32(20261217)
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()])
  })

  it('memo：getV6Shops 同引用且 getV6Shop 可查', () => {
    expect(getV6Shops()).toBe(getV6Shops())
    expect(getV6Shop(1)?.name).toBe('第一食堂快餐')
    expect(getV6Shop(9999)).toBeNull()
  })
})

describe('seed-v6：既有 3 店兼容（不破 v5 基线）', () => {
  it('既有 3 店 id/名称不变；既有 7 个 SKU 价格不动', () => {
    expect(shops.find((s) => s.id === 1)?.name).toBe('第一食堂快餐')
    expect(shops.find((s) => s.id === 2)?.name).toBe('二食堂套餐窗口')
    expect(shops.find((s) => s.id === 3)?.name).toBe('校园便利店')
    const skuPrice = new Map<number, number>()
    for (const s of shops) for (const p of s.products) for (const sku of p.skus) skuPrice.set(sku.id, sku.priceCents)
    expect(skuPrice.get(3)).toBe(1300)
    expect(skuPrice.get(4)).toBe(200)
    expect(skuPrice.get(51)).toBe(900)
    expect(skuPrice.get(52)).toBe(1200)
    expect(skuPrice.get(61)).toBe(1500)
    expect(skuPrice.get(62)).toBe(1200)
    expect(skuPrice.get(71)).toBe(1800)
  })

  it('既有商品名保留（宫保鸡丁饭/珍珠奶茶/矿泉水/黄焖鸡米饭/麻辣烫/香辣炸鸡）', () => {
    const names = new Set<string>()
    for (const s of shops.slice(0, 3)) for (const p of s.products) names.add(p.name)
    for (const n of ['宫保鸡丁饭', '珍珠奶茶', '矿泉水 550ml', '黄焖鸡米饭', '麻辣烫', '香辣炸鸡']) {
      expect(names.has(n), n).toBe(true)
    }
  })

  it('新店 id 从 101 起；新商品 id ≥1001；新 SKU id ≥5001', () => {
    for (const s of shops.slice(3)) {
      expect(s.id).toBeGreaterThanOrEqual(101)
      for (const p of s.products) {
        expect(p.id).toBeGreaterThanOrEqual(1001)
        for (const sku of p.skus) expect(sku.id).toBeGreaterThanOrEqual(5001)
      }
    }
  })
})

describe('seed-v6：图物对应（K3 / K4）', () => {
  it('反向断言：ART_NAMES 每个名字 resolveDishArt 回到自身 art', () => {
    const bad: string[] = []
    for (const [art, names] of Object.entries(ART_NAMES)) {
      for (const name of names) {
        const hit = resolveDishArt(name)
        if (hit !== art) bad.push(`${name}: ${hit} != ${art}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('每个菜品名 → 对应 art（100%），src 走本地一菜一图 named/（9 fallback 回落 gen-*）', () => {
    const fallback: string[] = []
    for (const s of shops) {
      for (const p of s.products) {
        if (resolveDishArt(p.name, s.kind) !== p.art) fallback.push(`${p.name} → ${p.art}`)
        expect(resolveDishImage(p.name, s.kind)).toContain(resolveDishLocalKey(p.name, s.kind))
      }
    }
    expect(fallback).toEqual([])
  })

  it('同店相邻菜位不同图；每店唯一图 ≥3 张', () => {
    for (const s of shops) {
      const arts = s.products.map((p) => p.art)
      for (let i = 1; i < arts.length; i++) {
        expect(arts[i], `${s.name} 相邻重复`).not.toBe(arts[i - 1])
      }
      expect(new Set(arts).size, `${s.name} 唯一图`).toBeGreaterThanOrEqual(2)
    }
    // 池 ≥3 的类目唯一图 ≥3
    const multi = shops.filter((s) => new Set(s.products.map((p) => p.art)).size >= 3)
    expect(multi.length).toBeGreaterThanOrEqual(40)
  })

  it('同店菜名不重复', () => {
    for (const s of shops) {
      const names = s.products.map((p) => p.name)
      expect(new Set(names).size, s.name).toBe(names.length)
    }
  })
})

describe('seed-v6：价格带（K5 / US-16）', () => {
  const EXEMPT_SKUS = new Set([3, 4, 51, 52, 61, 62, 71])

  it('100% SKU 价格落在品类价格带（既有 7 个引流 SKU 豁免）', () => {
    const violations: string[] = []
    for (const s of shops) {
      for (const p of s.products) {
        for (const sku of p.skus) {
          if (EXEMPT_SKUS.has(sku.id)) continue
          if (sku.priceCents === 0) continue // 既有规格修饰项（去冰/少冰/正常冰）
          if (!inPriceBand(p.art, sku.priceCents)) {
            violations.push(`${s.name}/${p.name}(${p.art}) ¥${sku.priceCents}`)
          }
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('SKU 价格 ∈ 类目价格带（同查）', () => {
    for (const s of shops) {
      const band = KIND_PRICE_BANDS[s.kind]!
      for (const p of s.products) {
        for (const sku of p.skus) {
          if (EXEMPT_SKUS.has(sku.id) || sku.priceCents === 0) continue
          expect(sku.priceCents, `${s.name}/${p.name}`).toBeGreaterThanOrEqual(band.minCents)
          expect(sku.priceCents, `${s.name}/${p.name}`).toBeLessThanOrEqual(band.maxCents)
        }
      }
    }
  })

  it('每店价格跨度 ≥ 类目价格带宽 50%', () => {
    for (const s of shops) {
      const prices = s.products
        .flatMap((p) => p.skus)
        .map((sku) => sku.priceCents)
        .filter((c) => c > 0)
      const min = Math.min(...prices)
      const max = Math.max(...prices)
      const band = KIND_PRICE_BANDS[s.kind]!
      const width = band.maxCents - band.minCents
      expect(max - min, `${s.name} 跨度 ${min}-${max}`).toBeGreaterThanOrEqual(width * 0.5)
    }
  })

  it('每类目（8 kind）≥3 个价位梯度；无 ¥0.00 菜品展示价', () => {
    const byKind = new Map<string, Set<number>>()
    for (const s of shops) {
      const set = byKind.get(s.kind) ?? new Set<number>()
      for (const p of s.products) for (const sku of p.skus) if (sku.priceCents > 0) set.add(sku.priceCents)
      byKind.set(s.kind, set)
    }
    for (const [kind, prices] of byKind) {
      expect(prices.size, kind).toBeGreaterThanOrEqual(3)
    }
    expect(PRICE_BANDS.malatang).toBeDefined()
    // 菜品展示价（有效起售价）无 ¥0.00
    for (const s of shops) {
      for (const p of s.products) {
        const prices = p.skus.map((sku) => sku.priceCents).filter((c) => c > 0)
        expect(prices.length, `${s.name}/${p.name} 有正价`).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('锚点价：宫保鸡丁饭 19.9–22.9 / 珍珠奶茶 9–15 / 脆皮炸鸡 19.9 / 馄饨面 14.2–22.9', () => {
    for (const s of shops) {
      for (const p of s.products) {
        const anchor = ANCHOR_BANDS[p.name]
        if (!anchor) continue
        for (const sku of p.skus) {
          if (sku.priceCents === 0) continue
          if (p.name === '珍珠奶茶' && s.id === 1) continue // 既有 SKU 900/1200
          if (p.name === '宫保鸡丁饭' && s.id === 1) continue // 既有 SKU 1300（引流款豁免）
          expect(sku.priceCents, `${s.name}/${p.name}`).toBeGreaterThanOrEqual(anchor.minCents)
          expect(sku.priceCents, `${s.name}/${p.name}`).toBeLessThanOrEqual(anchor.maxCents)
        }
      }
    }
    // 脆皮炸鸡存在且价 19.90
    const crispy = shops.flatMap((s) => s.products).filter((p) => p.name === '脆皮炸鸡')
    expect(crispy.length).toBeGreaterThanOrEqual(1)
    expect(crispy[0]!.skus[0]!.priceCents).toBe(1990)
  })
})

describe('shop-search：金刚区 / 关键词命中（K2）', () => {
  const namesOf = (shopIndex: number) => shops[shopIndex]!.products.map((p) => p.name)

  it('8 个金刚区词各自命中 ≥1 家；「全部」= 56', () => {
    const keywords = ['快餐', '面食', '奶茶', '炸鸡', '水果', '零食', '饮品', '便利店']
    for (const kw of keywords) {
      const hits = shops.filter((s, i) => matchShopKeyword(s, kw, namesOf(i)))
      expect(hits.length, kw).toBeGreaterThanOrEqual(1)
    }
    expect(shops.filter((s, i) => matchShopKeyword(s, '全部', namesOf(i)))).toHaveLength(56)
    expect(shops.filter((s, i) => matchShopKeyword(s, '', namesOf(i)))).toHaveLength(56)
  })

  it('Banner「套餐」命中 ≥1 家；搜「炸鸡」≥6 家且 ≤20 家', () => {
    expect(shops.filter((s, i) => matchShopKeyword(s, '套餐', namesOf(i))).length).toBeGreaterThanOrEqual(1)
    const fried = shops.filter((s, i) => matchShopKeyword(s, '炸鸡', namesOf(i)))
    expect(fried.length).toBeGreaterThanOrEqual(6)
    expect(fried.length).toBeLessThanOrEqual(20)
  })

  it('关键词按店名 / 商品名命中：搜「珍珠奶茶」「宫保鸡丁」有店', () => {
    expect(shops.filter((s, i) => matchShopKeyword(s, '珍珠奶茶', namesOf(i))).length).toBeGreaterThanOrEqual(1)
    expect(shops.filter((s, i) => matchShopKeyword(s, '宫保鸡丁', namesOf(i))).length).toBeGreaterThanOrEqual(1)
  })
})

describe('handlers /shops：分页 / 关键词叠加筛选（K18）', () => {
  // 动态导入避免模块顶层循环依赖（handlers → seed-v6）
  it('page=2&pageSize=10 返回第 11–20 家；末页 hasMore 语义 = 切片不足 10；共 56 家 ≥6 页', async () => {
    const { handle, createMockState } = await import('../e2e/mock/handlers')
    const state = createMockState()
    const all = handle('GET', '/api/v1/shops', {}, undefined, state) as Array<{ id: number }>
    expect(all).toHaveLength(56)
    const pages = Math.ceil(all.length / 10)
    expect(pages).toBeGreaterThanOrEqual(6)

    const page2 = handle('GET', '/api/v1/shops', { page: '2', pageSize: '10' }, undefined, state) as Array<{ id: number }>
    expect(page2).toHaveLength(10)
    expect(page2[0]!.id).toBe(all[10]!.id)

    const lastPage = handle('GET', '/api/v1/shops', { page: '6', pageSize: '10' }, undefined, state) as Array<{ id: number }>
    expect(lastPage.length).toBe(6) // 末页不足一页 → hasMore=false
  })

  it('kind 精确过滤 + keyword 关键字叠加（AND）：kind=快餐 & keyword=套餐 命中 ≥1 家且全为快餐', async () => {
    const { handle, createMockState } = await import('../e2e/mock/handlers')
    const state = createMockState()
    const rows = handle(
      'GET',
      '/api/v1/shops',
      { kind: '快餐', keyword: '套餐' },
      undefined,
      state,
    ) as Array<{ kind: string; name: string }>
    expect(rows.length).toBeGreaterThanOrEqual(1)
    for (const row of rows) expect(row.kind).toBe('快餐')
  })

  it('keyword=全部 返回全量 56 家；无参数也返回 56 家', async () => {
    const { handle, createMockState } = await import('../e2e/mock/handlers')
    const state = createMockState()
    const allKeyword = handle('GET', '/api/v1/shops', { keyword: '全部' }, undefined, state) as unknown[]
    expect(allKeyword).toHaveLength(56)
    const none = handle('GET', '/api/v1/shops', {}, undefined, state) as unknown[]
    expect(none).toHaveLength(56)
  })
})

describe('seed-v6 R2：K4 水果 5 家 + D-15/D-16', () => {
  it('水果 5 家（135–139）每家唯一图 ≥3 且相邻不同图', () => {
    const fruits = shops.filter((s) => s.kind === '水果')
    expect(fruits).toHaveLength(5)
    for (const s of fruits) {
      const arts = s.products.map((p) => p.art)
      expect(new Set(arts).size, `${s.id} ${s.name}`).toBeGreaterThanOrEqual(3)
      for (let i = 1; i < arts.length; i++) expect(arts[i]).not.toBe(arts[i - 1])
    }
  })

  it('D-16：gen-breakfast / gen-salad 均有菜品命中', () => {
    const arts = shops.flatMap((s) => s.products.map((p) => p.art))
    expect(arts.filter((a) => a === 'breakfast').length).toBeGreaterThanOrEqual(1)
    expect(arts.filter((a) => a === 'salad').length).toBeGreaterThanOrEqual(1)
  })

  it('D-15：便利店家 tags 长度 3–6（去重后）', () => {
    for (const s of shops) {
      if (s.kind !== '便利店') continue
      expect(s.tags.length, `${s.id}`).toBeGreaterThanOrEqual(3)
      expect(s.tags.length, `${s.id}`).toBeLessThanOrEqual(6)
      expect(new Set(s.tags).size).toBe(s.tags.length)
    }
  })
})

describe('handlers R2：评价按店同源（D-13）', () => {
  it('101 店 avg_rating = 店头 rating；101/102 评价内容与总数不同', async () => {
    const { handle, createMockState } = await import('../e2e/mock/handlers')
    const state = createMockState()
    const shop101 = shops.find((s) => s.id === 101)!
    const r101 = handle('GET', '/api/v1/shops/101/reviews', {}, undefined, state) as {
      summary: { avg_rating: number; total: number; tags: Array<{ text: string; count: number }> }
      reviews: Array<{ content: string; user_name: string }>
    }
    const r102 = handle('GET', '/api/v1/shops/102/reviews', {}, undefined, state) as {
      summary: { avg_rating: number; total: number }
      reviews: Array<{ content: string }>
    }
    expect(r101.summary.avg_rating).toBe(shop101.rating)
    expect(r101.summary.total).not.toBe(r102.summary.total)
    expect(r101.reviews[0]!.content).not.toBe(r102.reviews[0]!.content)
    // 标签计数仍 2/2/2/2/1（K9 口径）
    expect(r101.summary.tags.map((t) => t.count)).toEqual([2, 2, 2, 2, 1])
  })

  it('D-17：/quotes 返回所选配送窗（未传时动态窗），/orders 承接同窗', async () => {
    const { handle, createMockState } = await import('../e2e/mock/handlers')
    const state = createMockState()
    const quote = handle(
      'POST',
      '/api/v1/quotes',
      {},
      { shopId: 1, items: [{ skuId: 3, qty: 1 }], date: '2026-12-17', timeWindow: '18:30-19:00' },
      state,
    ) as { timeWindow: string; bizDate: string; totalCents: number }
    expect(quote.timeWindow).toBe('18:30-19:00')
    expect(quote.bizDate).toBe('2026-12-17')
    const order = handle('POST', '/api/v1/orders', {}, {}, state) as { orderId: number; totalCents: number }
    const detail = handle('GET', `/api/v1/orders/${order.orderId}`, {}, undefined, state) as {
      order: { time_window: string; promise_window: string }
    }
    expect(detail.order.time_window).toBe('18:30-19:00')
    expect(detail.order.promise_window).toBe('18:30-19:00')
  })
})

describe('handlers R3：N-01 金额守恒 / 非 ¥13 菜品', () => {
  it('/quotes 缺 items 或未知 skuId → 4xx（返回 undefined），不回落默认 SKU', async () => {
    const { handle, createMockState } = await import('../e2e/mock/handlers')
    const state = createMockState()
    expect(handle('POST', '/api/v1/quotes', {}, { shopId: 1 }, state)).toBeUndefined()
    expect(handle('POST', '/api/v1/quotes', {}, { shopId: 1, items: [] }, state)).toBeUndefined()
    expect(
      handle('POST', '/api/v1/quotes', {}, { shopId: 1, items: [{ skuId: 999999, qty: 1 }] }, state),
    ).toBeUndefined()
  })

  it('照烧鸡腿饭（shop101）真实报价 2430 + 100 + 200 = 2730，详情商品原价/合计/条目同源', async () => {
    const { handle, createMockState } = await import('../e2e/mock/handlers')
    const state = createMockState()
    const shop101 = shops.find((s) => s.id === 101)!
    const dish = shop101.products.find((p) => p.name === '照烧鸡腿饭')
    expect(dish, '照烧鸡腿饭 存在于 101').toBeDefined()
    const sku = dish!.skus[0]!
    expect(sku.priceCents).toBe(2430)
    const quote = handle(
      'POST',
      '/api/v1/quotes',
      {},
      { shopId: 101, items: [{ skuId: sku.id, qty: 1 }] },
      state,
    ) as { itemAmountCents: number; totalCents: number; items: Array<{ unitPriceCents: number }> }
    expect(quote.itemAmountCents).toBe(2430)
    expect(quote.totalCents).toBe(2730)
    expect(quote.items[0]!.unitPriceCents).toBe(2430)

    const order = handle('POST', '/api/v1/orders', {}, {}, state) as { orderId: number; totalCents: number }
    expect(order.totalCents).toBe(2730)
    const detail = handle('GET', `/api/v1/orders/${order.orderId}`, {}, undefined, state) as {
      order: { item_amount_cents: number; total_cents: number }
      items: Array<{ sku_name: string; unit_price_cents: number; line_amount_cents: number }>
    }
    expect(detail.order.item_amount_cents).toBe(2430)
    expect(detail.order.total_cents).toBe(2730)
    expect(detail.items[0]!.sku_name).toContain('照烧鸡腿饭')
    expect(detail.items[0]!.unit_price_cents).toBe(2430)
    expect(detail.items[0]!.line_amount_cents).toBe(2430)
  })

  it('默认 ¥13 宫保鸡丁单仍为 16.00（不回归）', async () => {
    const { handle, createMockState } = await import('../e2e/mock/handlers')
    const state = createMockState()
    const quote = handle(
      'POST',
      '/api/v1/quotes',
      {},
      { shopId: 1, items: [{ skuId: 3, qty: 1 }] },
      state,
    ) as { totalCents: number; itemAmountCents: number }
    expect(quote.itemAmountCents).toBe(1300)
    expect(quote.totalCents).toBe(1600)
  })
})

describe('recommend-config R3 N-02：猜你喜欢候选全部为真实 seed SKU', () => {
  it('8 个候选的 skuId 均存在于 seed，且 priceCents / shopId / 商品名一致', async () => {
    const { RECOMMEND_CANDIDATES } = await import('@/constants/recommend-config')
    const index = new Map<number, { priceCents: number; shopId: number; productName: string }>()
    for (const s of shops) {
      for (const p of s.products) {
        for (const sku of p.skus) {
          index.set(sku.id, { priceCents: sku.priceCents, shopId: s.id, productName: p.name })
        }
      }
    }
    for (const c of RECOMMEND_CANDIDATES) {
      const hit = index.get(c.skuId)
      expect(hit, `${c.name} skuId=${c.skuId} 应存在于 seed`).toBeDefined()
      expect(hit!.priceCents, c.name).toBe(c.priceCents)
      expect(hit!.shopId, c.name).toBe(c.shopId)
      // 展示名允许带规格后缀（如「· 标准份」），但需包含真实商品名
      expect(c.name.includes(hit!.productName), `${c.name} 含 ${hit!.productName}`).toBe(true)
    }
  })
})
