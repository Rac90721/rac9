import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * v9 档口页比例重构门禁（390×844）：
 * a) 首屏：`.menu-page__list` top ≤ 335；完整可见菜品 ≥ 3；分组在「商家位置」地图卡之前（地图不在首屏）；
 * b) 下拉后自动收起店铺区（hero/店铺信息/搜索）：list top ≤ 96、可见列表高度 ≥ 680、可见菜品 ≥ 5、
 *    滚回顶部自动展开；折叠不重置 scrollTop、hero 图仍在 DOM 且已加载；
 * c) 内嵌地图 passive（pointer-events: none，不抢列表手势）；「查看大图」弹层可开且弹层地图可交互；
 *    地图卡位于最后一个分组之后、list-bottom 之前；
 * d) 店铺 117 同样首屏 ≥ 3 菜（与 a 同循环覆盖）；
 * e) console error + pageerror = 0。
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

// 用户反馈口径：390×844 逻辑视口（iPhone 13 设备描述符默认 664 高，这里显式固定 844）
test.use({ viewport: { width: 390, height: 844 } })

interface LayoutMetrics {
  listTop: number
  visibleHeight: number
  visibleDishes: number
  heroHeight: number
  shopHeight: number
  searchHeight: number
  mapTop: number
  scrollTop: number
  collapsed: boolean
}

async function getMetrics(page: Page): Promise<LayoutMetrics> {
  return page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement | null
    const cart = document.querySelector('.cart-bar') as HTMLElement | null
    const hero = document.querySelector('.menu-page__hero') as HTMLElement | null
    const shop = document.querySelector('.menu-page__shop') as HTMLElement | null
    const search = document.querySelector('.menu-page__search') as HTMLElement | null
    const mapWrap = document.querySelector('.menu-page__map-wrap') as HTMLElement | null
    const root = document.querySelector('.menu-page') as HTMLElement | null
    if (!list || !cart) throw new Error('shop layout not ready')

    const listRect = list.getBoundingClientRect()
    const cartRect = cart.getBoundingClientRect()
    const dishes = Array.from(document.querySelectorAll('.dish-item')) as HTMLElement[]
    const visibleDishes = dishes.filter((d) => {
      const r = d.getBoundingClientRect()
      return r.height > 0 && r.top >= listRect.top - 1 && r.bottom <= cartRect.top + 1
    }).length

    return {
      listTop: Math.round(listRect.top),
      visibleHeight: Math.round(cartRect.top - listRect.top),
      visibleDishes,
      heroHeight: hero ? Math.round(hero.getBoundingClientRect().height) : -1,
      shopHeight: shop ? Math.round(shop.getBoundingClientRect().height) : -1,
      searchHeight: search ? Math.round(search.getBoundingClientRect().height) : -1,
      mapTop: mapWrap ? Math.round(mapWrap.getBoundingClientRect().top) : -1,
      scrollTop: Math.round(list.scrollTop),
      collapsed: root?.classList.contains('menu-page--collapsed') ?? false,
    }
  })
}

/** 列表根的直接子块顺序：分组 / 地图卡 / 到底文案 */
async function listOrder(page: Page): Promise<{
  groupCount: number
  firstGroupIdx: number
  lastGroupIdx: number
  mapIdx: number
  bottomIdx: number
}> {
  return page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement
    const children = Array.from(list.children)
    const groupIdx = children
      .map((c, i) => (c.classList.contains('menu-page__group') ? i : -1))
      .filter((i) => i >= 0)
    return {
      groupCount: groupIdx.length,
      firstGroupIdx: groupIdx[0] ?? -1,
      lastGroupIdx: groupIdx[groupIdx.length - 1] ?? -1,
      mapIdx: children.findIndex((c) => c.classList.contains('menu-page__map-wrap')),
      bottomIdx: children.findIndex((c) => c.classList.contains('menu-page__list-bottom')),
    }
  })
}

const heroImageReady = async (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const img = document.querySelector('.menu-page__hero img') as HTMLImageElement | null
    return !!img && img.complete && img.naturalWidth > 0
  })

for (const shopId of [101, 117] as const) {
  test(`v9 首屏：档口 ${shopId} 店铺区压缩 · 完整可见菜品 ≥3 · 地图不排菜品前`, async ({ page }) => {
    await setupApiMock(page)
    const errors = collectErrors(page)

    await page.goto(`/#/student/shop/${shopId}`)
    await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 15_000 })
    await page.waitForTimeout(400)

    // hero 实拍（图物对应）：仍在 DOM 且加载成功
    expect(await heroImageReady(page), 'hero 实拍应加载').toBe(true)

    const m = await getMetrics(page)
    expect(m.listTop, `list top ${m.listTop} 应 ≤ 335`).toBeLessThanOrEqual(335)
    expect(m.visibleDishes, `首屏完整可见菜品 ${m.visibleDishes} 应 ≥ 3`).toBeGreaterThanOrEqual(3)
    expect(m.heroHeight, '展开态 hero ≈ 84px').toBeGreaterThanOrEqual(60)

    // 结构：所有分组 → 地图卡 → 到底文案（地图不再排菜品前）
    const o = await listOrder(page)
    expect(o.groupCount, '分组数').toBeGreaterThanOrEqual(1)
    expect(o.mapIdx, '地图卡应在所有分组之后').toBeGreaterThan(o.lastGroupIdx)
    expect(o.bottomIdx, 'list-bottom 应在地图卡之后').toBeGreaterThan(o.mapIdx)
    expect(m.mapTop, '地图卡不在首屏（在首屏购物车条之下）').toBeGreaterThanOrEqual(783)

    expect(errors, errors.join('\n')).toEqual([])
  })
}

test('v9 下拉：店铺区自动收起（商品占主体 · ≥5 菜）· 滚回顶部自动展开', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/#/student/shop/101')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(400)
  const before = await getMetrics(page)

  // 下拉到 220 → 收起
  await page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement
    list.scrollTop = 220
  })
  await expect(page.locator('.menu-page')).toHaveClass(/menu-page--collapsed/, { timeout: 3_000 })
  await page.waitForTimeout(450) // 等 0.22s 过渡完成

  const c = await getMetrics(page)
  expect(c.collapsed).toBe(true)
  expect(c.heroHeight, '收起后 hero 高度应 ≈0').toBeLessThanOrEqual(2)
  expect(c.shopHeight, '收起后店铺区高度应 ≈0').toBeLessThanOrEqual(2)
  expect(c.searchHeight, '收起后搜索区高度应 ≈0').toBeLessThanOrEqual(2)
  expect(c.listTop, `收起后 list top ${c.listTop} 应 ≤ 96`).toBeLessThanOrEqual(96)
  expect(c.visibleHeight, `收起后列表可见高度 ${c.visibleHeight} 应 ≥ 680`).toBeGreaterThanOrEqual(
    680,
  )
  expect(c.visibleDishes, `收起后可见菜品 ${c.visibleDishes} 应 ≥ 5`).toBeGreaterThanOrEqual(5)
  expect(Math.abs(c.scrollTop - 220), '折叠不重置 scrollTop').toBeLessThanOrEqual(2)
  expect(await heroImageReady(page), '收起后 hero 图仍在 DOM 且已加载').toBe(true)

  // 滚回顶部 → 自动展开
  await page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement
    list.scrollTop = 0
  })
  await expect(page.locator('.menu-page')).not.toHaveClass(/menu-page--collapsed/, {
    timeout: 3_000,
  })
  await page.waitForTimeout(450)

  const e = await getMetrics(page)
  expect(e.collapsed).toBe(false)
  expect(e.heroHeight, '展开后 hero 恢复').toBeGreaterThanOrEqual(80)
  expect(e.listTop, '展开后 list top 回到首屏口径').toBe(before.listTop)
  expect(e.visibleDishes, '展开后首屏仍有 ≥3 菜').toBeGreaterThanOrEqual(3)

  expect(errors, errors.join('\n')).toEqual([])
})

test('v9 地图：内嵌地图 passive 不抢手势 · 列表底部 · 查看大图弹层可交互', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/#/student/shop/101')
  await expect(page.locator('.menu-page__map-wrap .map-card')).toBeVisible({ timeout: 15_000 })

  // 位置：最后一个分组之后 / list-bottom 之前
  const o = await listOrder(page)
  expect(o.mapIdx).toBeGreaterThan(o.lastGroupIdx)
  expect(o.bottomIdx).toBeGreaterThan(o.mapIdx)

  // 地图高度（≥140 既有约定）与 leaflet 容器
  const mapBox = await page.locator('.menu-page__map-wrap .map-card__map').boundingBox()
  expect(mapBox?.height ?? 0).toBeGreaterThanOrEqual(140)
  await expect
    .poll(async () => page.locator('.menu-page__map-wrap .leaflet-container').count())
    .toBeGreaterThanOrEqual(1)

  // passive：内嵌地图 pointer-events = none（触摸/滚轮穿透给列表滚动）
  const innerPE = await page
    .locator('.menu-page__map-wrap .map-card__map')
    .evaluate((el) => getComputedStyle(el).pointerEvents)
  expect(innerPE, '列表内嵌地图应 passive').toBe('none')
  const leafletPE = await page
    .locator('.menu-page__map-wrap .leaflet-container')
    .first()
    .evaluate((el) => getComputedStyle(el).pointerEvents)
  expect(leafletPE, '列表内 leaflet 容器不接手势').toBe('none')

  // 滚到底 → 「查看大图」可点、弹层打开、弹层内地图可交互
  await page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement
    list.scrollTop = list.scrollHeight
  })
  await expect(page.locator('.menu-page')).toHaveClass(/menu-page--collapsed/, { timeout: 3_000 })
  await page.waitForTimeout(450)

  await page.locator('.menu-page__map-wrap .map-card__expand').click()
  const popupMap = page.locator('.map-card__popup-map')
  await expect(popupMap).toBeVisible()
  await expect
    .poll(async () => popupMap.locator('.leaflet-container').count(), { timeout: 8_000 })
    .toBeGreaterThanOrEqual(1)

  const popupPE = await popupMap.evaluate((el) => getComputedStyle(el).pointerEvents)
  expect(popupPE, '弹层地图容器不应 passive').not.toBe('none')
  const popupLeafletPE = await popupMap
    .locator('.leaflet-container')
    .evaluate((el) => getComputedStyle(el).pointerEvents)
  expect(popupLeafletPE, '弹层内 leaflet 可交互').not.toBe('none')

  await page.locator('.map-card__popup-close').click()
  await expect(popupMap).toBeHidden()

  expect(errors, errors.join('\n')).toEqual([])
})
