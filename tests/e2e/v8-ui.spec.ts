import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * v8 UI 门禁（用户反馈「刀削面配的是杂酱面图，要实物和照片对应」→ 一菜一图）：
 * 1) 面食档口 117：菜品卡全部命中 `dishes/named/nNNN.webp`；刀削面 = n034、老北京炸酱面 = n031 且互不相同；
 *    全店图片 naturalWidth > 0（换图不破链）。
 * 2) 101 宫保鸡丁饭 = n008；搜索页商品卡同一套映射（宫保鸡丁饭 n008 / 麻辣烫 n197）。
 * 3) 首页秒杀 4 卡 = n008 / n042 / n198 / n199（珍珠奶茶（中杯）走别名 → n042）；4/4 加载；
 *    猜你喜欢（≥6 卡）全为本地 named/gen 图且全部加载；首页店铺封面图正常加载。
 * 全流程 console error + pageerror = 0。
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
  })
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`)
  })
  return errors
}

const LOCAL_DISH_IMG = /dishes\/(named\/n\d{3}|gen-[a-z-]+)\.webp$/

test('v8 一菜一图：面食档口 117 菜品卡 named（刀削面 n034 ≠ 老北京炸酱面 n031）· 全店图加载', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/#/student/shop/117')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 15_000 })
  await expect
    .poll(async () => page.locator('.dish-item').count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(15)

  // 全店菜品图加载成功（complete && naturalWidth > 0）
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const imgs = Array.from(
            document.querySelectorAll('.dish-item__img img'),
          ) as HTMLImageElement[]
          return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)
        }),
      { timeout: 15_000 },
    )
    .toBe(true)

  const rows = await page.locator('.dish-item').evaluateAll((els) =>
    els.map((el) => {
      const img = el.querySelector('.dish-item__img img') as HTMLImageElement | null
      return {
        name: el.querySelector('.dish-item__name')?.textContent?.trim() ?? '',
        src: img?.getAttribute('src') ?? '',
        loaded: !!img && img.complete && img.naturalWidth > 0,
      }
    }),
  )
  const byName = new Map(rows.map((r) => [r.name, r]))
  const dx = byName.get('刀削面')
  const zj = byName.get('老北京炸酱面')
  expect(dx, '117 菜单应含刀削面').toBeTruthy()
  expect(zj, '117 菜单应含老北京炸酱面').toBeTruthy()
  expect(dx!.src, '刀削面 = n034').toContain('dishes/named/n034.webp')
  expect(zj!.src, '老北京炸酱面 = n031').toContain('dishes/named/n031.webp')
  expect(dx!.src, '刀削面与炸酱面不得同图').not.toBe(zj!.src)
  expect(dx!.loaded && zj!.loaded).toBe(true)

  // 117 全为面食菜名（均在 191 名单内）→ 不应出现 gen-* 回落
  expect(rows.length).toBeGreaterThanOrEqual(15)
  for (const row of rows) {
    expect(row.src, `${row.name} 菜品图应为 named`).toMatch(/dishes\/named\/n\d{3}\.webp$/)
    expect(row.src, `${row.name} 不得是旧错配素材`).not.toMatch(/dish-[345]|guess-|shop-|misc\//)
    expect(row.loaded, `${row.name} 图片应加载成功`).toBe(true)
  }

  expect(errors, errors.join('\n')).toEqual([])
})

test('v8 一菜一图：101 宫保鸡丁饭 = n008；搜索页商品图同源（宫保鸡丁饭 n008 / 麻辣烫 n197）且加载', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/#/student/shop/101')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 15_000 })
  const gb = page.locator('.dish-item', { hasText: '宫保鸡丁饭' }).first()
  const gbImg = gb.locator('.dish-item__img img').first()
  await expect(gbImg).toHaveAttribute('src', /dishes\/named\/n008\.webp/)
  await expect
    .poll(async () =>
      gbImg.evaluate((el) => {
        const img = el as HTMLImageElement
        return img.complete && img.naturalWidth > 0
      }),
    )
    .toBe(true)

  const expectSearchProduct = async (
    keyword: string,
    productName: string,
    id: string,
  ): Promise<void> => {
    await page.goto(`/#/student/search?keyword=${encodeURIComponent(keyword)}`)
    await page.getByText(/商品 \d+/).click()
    const card = page.locator('.search-page__product', { hasText: productName }).first()
    await expect(card, `搜索「${keyword}」应含 ${productName}`).toBeVisible({ timeout: 10_000 })
    const img = card.locator('img').first()
    await expect(img, `${productName} 商品图 = named/${id}`).toHaveAttribute(
      'src',
      new RegExp(`dishes/named/${id}\\.webp`),
    )
    await expect
      .poll(async () =>
        img.evaluate((el) => {
          const i = el as HTMLImageElement
          return i.complete && i.naturalWidth > 0
        }),
      )
      .toBe(true)
  }
  await expectSearchProduct('宫保鸡丁饭', '宫保鸡丁饭', 'n008')
  await expectSearchProduct('麻辣烫', '麻辣烫', 'n197')

  expect(errors, errors.join('\n')).toEqual([])
})

test('v8 一菜一图：首页秒杀 4 卡 = n008/n042/n198/n199 · 猜你喜欢与店铺封面本地图全加载', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/')
  const cards = page.locator('.flash-sale__item')
  await expect(cards.first()).toBeVisible({ timeout: 12_000 })
  await expect(cards).toHaveCount(4)
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const imgs = Array.from(
            document.querySelectorAll('.flash-sale__item img'),
          ) as HTMLImageElement[]
          return imgs.length === 4 && imgs.every((img) => img.complete && img.naturalWidth > 0)
        }),
      { timeout: 12_000 },
    )
    .toBe(true)

  const flash = await cards.evaluateAll((els) =>
    els.map((el) => {
      const img = el.querySelector('img') as HTMLImageElement | null
      return {
        name: el.querySelector('.flash-sale__name')?.textContent?.trim() ?? '',
        src: img?.getAttribute('src') ?? '',
        loaded: !!img && img.complete && img.naturalWidth > 0,
      }
    }),
  )
  const flashIds: Record<string, string> = {
    宫保鸡丁饭: 'n008',
    '珍珠奶茶（中杯）': 'n042',
    拉面套餐: 'n198',
    汉堡薯条双人餐: 'n199',
  }
  expect(flash.map((r) => r.name)).toEqual(Object.keys(flashIds))
  for (const row of flash) {
    expect(row.src, `${row.name} 秒杀图应为 named/${flashIds[row.name]}`).toContain(
      `dishes/named/${flashIds[row.name]}.webp`,
    )
    expect(row.src, `${row.name} 不应再用旧错配素材`).not.toMatch(/misc\/flash|dish-[345]|guess-/)
    expect(row.loaded, `${row.name} 秒杀图应加载成功`).toBe(true)
  }
  expect(new Set(flash.map((r) => r.src)).size, '4 张秒杀图互不相同').toBe(4)

  // 猜你喜欢：展开后 ≥6 卡、图片全部加载、均为本地 named/gen 图（不再有旧图/外链）
  await page.locator('.home__guess-toggle').click()
  await expect
    .poll(async () => page.locator('.guess-like__card').count(), { timeout: 12_000 })
    .toBeGreaterThanOrEqual(6)
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const imgs = Array.from(
            document.querySelectorAll('.guess-like__card img'),
          ) as HTMLImageElement[]
          return imgs.length >= 6 && imgs.every((img) => img.complete && img.naturalWidth > 0)
        }),
      { timeout: 12_000 },
    )
    .toBe(true)
  const guessSrcs = await page
    .locator('.guess-like__card img')
    .evaluateAll((els) => els.map((el) => el.getAttribute('src') ?? ''))
  for (const src of guessSrcs) {
    expect(src).toMatch(LOCAL_DISH_IMG)
    expect(src).not.toMatch(/dish-[345]|guess-|shop-|misc\//)
  }
  expect(guessSrcs.some((src) => src.includes('dishes/named/n')), '猜你喜欢应命中一菜一图').toBe(
    true,
  )

  // 首页店铺封面（gen-* 本地品类图）仍正常加载（换图不破链）
  const shopImg = page.locator('.home__shop img').first()
  await shopImg.scrollIntoViewIfNeeded()
  await expect
    .poll(async () =>
      shopImg.evaluate((el) => {
        const img = el as HTMLImageElement
        return img.complete && img.naturalWidth > 0
      }),
    )
    .toBe(true)

  expect(errors, errors.join('\n')).toEqual([])
})
