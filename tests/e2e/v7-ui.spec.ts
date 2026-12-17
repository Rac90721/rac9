import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'
import { getV6Shop } from './mock/seed-v6'

/**
 * v7 UI 门禁（用户实测反馈修复回归）：
 * 1) 首页秒杀 4 卡配图 = 菜名映射的 gen-* 本地图（宫保→gongbao / 珍珠奶茶→milk-tea /
 *    拉面→beef-noodle / 汉堡→burger），4/4 加载成功，不再出现 misc/flash-* 旧错配图；
 *    秒杀价格仍正常（¥9.90 / ¥6.90 / ¥12.90 / ¥15.80）。
 * 2) 档口评价 = 按该店现有商品生成：101 引用本店真实菜（宫保鸡丁饭/黄焖鸡米饭等）；
 *    奶茶店 121 只出现本店茶饮/咖啡，不出现宫保鸡丁/黄焖鸡/麻辣烫。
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

test('首页秒杀：4 卡配图与菜名同源（gen-gongbao/milk-tea/beef-noodle/burger）· 4/4 加载 · 价格正常', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/')
  await expect(page.locator('.flash-sale__item').first()).toBeVisible({ timeout: 10_000 })
  const cards = page.locator('.flash-sale__item')
  await expect(cards).toHaveCount(4)

  // 4/4 秒杀图加载成功（complete && naturalWidth > 0）
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll('.flash-sale__item img')) as HTMLImageElement[]
          return imgs.filter((img) => img.complete && img.naturalWidth > 0).length
        }),
      { timeout: 10_000 },
    )
    .toBe(4)

  const rows = await page.locator('.flash-sale__item').evaluateAll((els) =>
    els.map((el) => {
      const img = el.querySelector('img') as HTMLImageElement | null
      return {
        name: el.querySelector('.flash-sale__name')?.textContent?.trim() ?? '',
        src: img?.getAttribute('src') ?? '',
        loaded: !!img && img.complete && img.naturalWidth > 0,
        price: (el.querySelector('.flash-sale__price') as HTMLElement | null)?.innerText.trim() ?? '',
      }
    }),
  )

  const expected: Array<{ name: string; art: string; price: string }> = [
    { name: '宫保鸡丁饭', art: 'gongbao', price: '9.90' },
    { name: '珍珠奶茶（中杯）', art: 'milk-tea', price: '6.90' },
    { name: '拉面套餐', art: 'beef-noodle', price: '12.90' },
    { name: '汉堡薯条双人餐', art: 'burger', price: '15.80' },
  ]
  expect(rows).toHaveLength(4)
  for (let i = 0; i < expected.length; i++) {
    const row = rows[i]!
    const exp = expected[i]!
    expect(row.name, `第 ${i + 1} 张秒杀卡品名`).toBe(exp.name)
    expect(row.src, `${exp.name} 配图应为 gen-${exp.art}`).toContain(`gen-${exp.art}`)
    expect(row.src, `${exp.name} 不应再用旧错配素材`).not.toMatch(/misc\/flash|dish-[345]|guess-|shop-/)
    expect(row.loaded, `${exp.name} 图片应加载成功`).toBe(true)
    expect(row.price, `${exp.name} 秒杀价`).toContain(exp.price)
  }
  // 4 张配图互不相同（同屏不重复同一图）
  expect(new Set(rows.map((r) => r.src)).size).toBe(4)

  expect(errors, errors.join('\n')).toEqual([])
})

test('档口评价按本店商品：101 引用真实菜（宫保鸡丁饭/黄焖鸡米饭等）· 奶茶店 121 不出现宫保鸡丁/黄焖鸡', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  const openReviews = async (shopId: number): Promise<string[]> => {
    await page.goto(`/#/student/shop/${shopId}`)
    const tab = page.locator('.van-tab', { hasText: '评价' })
    await expect(tab).toBeVisible({ timeout: 12_000 })
    await tab.click()
    const items = page.locator('.review-panel__item')
    await expect.poll(async () => items.count(), { timeout: 10_000 }).toBe(3)
    return items.evaluateAll((els) =>
      els.map((el) => (el as HTMLElement).innerText.replace(/\s+/g, ' ').trim()),
    )
  }

  // ---- 101 三食堂·老陈盖浇饭（快餐：17 品含宫保鸡丁饭/黄焖鸡米饭/照烧鸡腿饭…） ----
  const shop101 = getV6Shop(101)!
  const own101 = shop101.products.map((p) => p.name)
  expect(own101).toContain('宫保鸡丁饭')
  expect(own101).toContain('黄焖鸡米饭')
  const rows101 = await openReviews(101)
  for (const text of rows101) {
    expect(
      own101.some((n) => text.includes(n)),
      `101 评价应引用本店真实商品：${text}`,
    ).toBe(true)
  }
  const all101 = rows101.join(' ')
  expect(all101).toMatch(/宫保鸡丁饭|黄焖鸡米饭|照烧鸡腿饭|咖喱鸡排饭|卤肉饭/)
  // 101 菜单里没有的菜（奶茶/麻辣烫/矿泉水）不得出现在其评价
  expect(all101).not.toMatch(/珍珠奶茶|麻辣烫|矿泉水/)

  // ---- 121 茶小满·奶茶铺（奶茶：珍珠奶茶/柠檬茶/美式咖啡…） ----
  const shop121 = getV6Shop(121)!
  expect(shop121.kind).toBe('奶茶')
  const own121 = shop121.products.map((p) => p.name)
  const rows121 = await openReviews(121)
  for (const text of rows121) {
    expect(
      own121.some((n) => text.includes(n)),
      `121 评价应引用本店茶饮：${text}`,
    ).toBe(true)
  }
  const all121 = rows121.join(' ')
  expect(all121).toMatch(/珍珠奶茶|柠檬茶|奶盖|果茶|咖啡|拿铁|波霸|奶绿/)
  expect(all121).not.toMatch(/宫保|黄焖鸡|麻辣烫|牛肉面|拉面|炸鸡|卤肉饭|盖饭/)

  expect(errors, errors.join('\n')).toEqual([])
})
