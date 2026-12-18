import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * v9 R3（D-01 · P1）AppImage 默认尺寸覆盖业务类导致图片被撑大的回归门禁：
 * - 复现路径：登录 → 首页 → 档口 101（生产构建下 AppImage CSS chunk 后插入，`.app-image{width:100%;height:100%}`
 *   曾以同特异性 + 后插入反杀 `.shop-search__img{48px}` / `.cart-popup__img{44px}` → 358×358）；
 * - 断言：店内搜索结果行 `.shop-search__img` 48×48、行高 ≤100、信息区宽 >150；
 *   购物车弹层 `.cart-popup__img` 44×44、行高 ≤90、图片真加载（naturalWidth>0）；
 * - console error + pageerror = 0。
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

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })

async function loginStudent(page: Page): Promise<void> {
  await page.goto('/#/login')
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

async function imgLoaded(locator: ReturnType<Page['locator']>): Promise<boolean> {
  return locator.evaluate((el) => {
    const img = el as HTMLImageElement
    return img.complete && img.naturalWidth > 0
  })
}

test('v9 R3 图片尺寸：登录→首页→档口 店内搜索 48×48 / 购物车弹层 44×44（不被 AppImage 100% 撑大）', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  // 复现 QA 路径：登录 → 首页 → 档口（dev 下 CSS 顺序不暴露该 bug，这里保证路径一致 + 断言尺寸契约）
  await loginStudent(page)
  await page.goto('/')
  await expect(page.locator('.home__list').getByText('第一食堂快餐').first()).toBeVisible()

  await page.goto('/#/student/shop/101')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(400)

  // ---- 店内搜索结果面板 ----
  const input = page.locator('.shop-search input').first()
  await input.fill('宫保')
  const item = page.locator('.shop-search__item').first()
  await expect(item).toBeVisible({ timeout: 10_000 })
  expect(await page.locator('.shop-search__item').count()).toBeGreaterThanOrEqual(1)
  // 等图片加载完再量尺寸
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const imgs = Array.from(
          document.querySelectorAll('.shop-search__img img'),
        ) as HTMLImageElement[]
        return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0)
      }),
    )
    .toBe(true)

  const searchImg = await item.locator('.shop-search__img').boundingBox()
  expect(Math.abs((searchImg?.width ?? 0) - 48), `搜索缩略图宽 ${searchImg?.width}`).toBeLessThanOrEqual(1)
  expect(
    Math.abs((searchImg?.height ?? 0) - 48),
    `搜索缩略图高 ${searchImg?.height}`,
  ).toBeLessThanOrEqual(1)
  const itemBox = await item.boundingBox()
  expect(itemBox?.height ?? 999, `搜索结果行高 ${itemBox?.height} 应 ≤100`).toBeLessThanOrEqual(100)
  const infoBox = await item.locator('.shop-search__info').boundingBox()
  expect(infoBox?.width ?? 0, `信息区宽 ${infoBox?.width} 应 >150`).toBeGreaterThan(150)
  expect(await imgLoaded(item.locator('.shop-search__img img').first()), '搜索图片真加载').toBe(
    true,
  )

  // 点选结果 → 加购 → 打开购物车弹层
  await item.click()
  await page.locator('.cart-bar__icon-wrap').click()
  const line = page.locator('.cart-popup__line').first()
  await expect(line).toBeVisible({ timeout: 6_000 })
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const imgs = Array.from(
          document.querySelectorAll('.cart-popup__img img'),
        ) as HTMLImageElement[]
        return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0)
      }),
    )
    .toBe(true)

  const cartImg = await line.locator('.cart-popup__img').boundingBox()
  expect(Math.abs((cartImg?.width ?? 0) - 44), `购物车缩略图宽 ${cartImg?.width}`).toBeLessThanOrEqual(1)
  expect(
    Math.abs((cartImg?.height ?? 0) - 44),
    `购物车缩略图高 ${cartImg?.height}`,
  ).toBeLessThanOrEqual(1)
  const lineBox = await line.boundingBox()
  expect(lineBox?.height ?? 999, `购物车行高 ${lineBox?.height} 应 ≤90`).toBeLessThanOrEqual(90)
  expect(await imgLoaded(line.locator('.cart-popup__img img').first()), '购物车图片真加载').toBe(true)

  expect(errors, errors.join('\n')).toEqual([])
})

test('v9 R3 图片尺寸回归：猜你喜欢 / 订单详情推荐轨按 5:4 显示（不被 AppImage 默认 height:100% 撑满裁掉 body）', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  // 首页猜你喜欢（展开后）
  await page.goto('/')
  await expect(page.locator('.home__list').getByText('第一食堂快餐').first()).toBeVisible()
  await page.waitForTimeout(400)
  await page.locator('.home__guess-toggle').click()
  await expect(page.locator('.guess-like__card').first()).toBeVisible({ timeout: 10_000 })
  await page.waitForTimeout(600)

  const guess = await page.evaluate(() => {
    const card = document.querySelector('.guess-like__card') as HTMLElement
    const img = card.querySelector('.guess-like__img') as HTMLElement
    const body = card.querySelector('.guess-like__body') as HTMLElement
    const ir = img.getBoundingClientRect()
    const br = body.getBoundingClientRect()
    const cr = card.getBoundingClientRect()
    return {
      imgW: Math.round(ir.width),
      imgH: Math.round(ir.height),
      ratio: Number((ir.width / ir.height).toFixed(2)),
      bodyH: Math.round(br.height),
      bodyBottom: Math.round(br.bottom),
      cardBottom: Math.round(cr.bottom),
    }
  })
  expect(guess.ratio, `猜你喜欢图宽高比 ${guess.ratio} 应 ≈ 5/4`).toBeGreaterThanOrEqual(1.2)
  expect(guess.ratio).toBeLessThanOrEqual(1.3)
  expect(guess.bodyH, '猜你喜欢 body 有高度').toBeGreaterThan(20)
  expect(guess.bodyBottom, '猜你喜欢 body 在卡片内（不被 overflow 裁掉）').toBeLessThanOrEqual(
    guess.cardBottom + 1,
  )

  // 订单详情推荐轨
  await page.goto('/#/student/order-detail/921')
  await expect(page.locator('.recommend-rail__card').first()).toBeVisible({ timeout: 12_000 })
  await page.waitForTimeout(600)

  const rail = await page.evaluate(() => {
    const card = document.querySelector('.recommend-rail__card') as HTMLElement
    const img = card.querySelector('.recommend-rail__img') as HTMLElement
    const body = card.querySelector('.recommend-rail__body') as HTMLElement
    const ir = img.getBoundingClientRect()
    const br = body.getBoundingClientRect()
    const cr = card.getBoundingClientRect()
    return {
      imgW: Math.round(ir.width),
      imgH: Math.round(ir.height),
      ratio: Number((ir.width / ir.height).toFixed(2)),
      bodyH: Math.round(br.height),
      bodyBottom: Math.round(br.bottom),
      cardBottom: Math.round(cr.bottom),
    }
  })
  expect(rail.ratio, `推荐轨图宽高比 ${rail.ratio} 应 ≈ 5/4`).toBeGreaterThanOrEqual(1.2)
  expect(rail.ratio).toBeLessThanOrEqual(1.3)
  expect(rail.bodyH, '推荐轨 body 有高度').toBeGreaterThan(20)
  expect(rail.bodyBottom, '推荐轨 body 在卡片内').toBeLessThanOrEqual(rail.cardBottom + 1)

  expect(errors, errors.join('\n')).toEqual([])
})
