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
 * v9 R2（评价 Tab 修复）：店铺头不被 fixed 导航栏遮挡（top ≥ 44）、内容区可滚动到底（最后一条评价完整可见）、
 *    tabs 贴底、切回点餐恢复布局与收起逻辑；360 宽 meta 单行不溢出 + 首屏 ≥ 3 菜。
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

  // 弹层地图真交互：拖拽后 map-pane 位移变化（内嵌 passive 不影响弹层），且不崩 console
  await page.waitForTimeout(600) // 等弹层上滑动画结束（否则坐标仍在动）
  const paneTransform = () =>
    popupMap.locator('.leaflet-map-pane').evaluate((el) => getComputedStyle(el).transform)
  const beforeDrag = await paneTransform()
  const box = await popupMap.locator('.leaflet-container').boundingBox()
  expect(box).not.toBeNull()
  const cx = (box?.x ?? 0) + (box?.width ?? 0) / 2
  const cy = (box?.y ?? 0) + (box?.height ?? 0) / 2
  // 命中测试：弹层中心命中的是弹层地图内部（说明鼠标/触摸真的能到达地图）
  const hitInPopupMap = await page.evaluate(
    ([x, y]) => !!document.elementFromPoint(x!, y!)?.closest('.map-card__popup-map'),
    [cx, cy],
  )
  expect(hitInPopupMap, '弹层地图可被指针命中').toBe(true)
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 60, cy + 40, { steps: 8 })
  await page.mouse.up()
  await expect.poll(paneTransform, { timeout: 5_000 }).not.toBe(beforeDrag)

  await page.locator('.map-card__popup-close').click()
  await expect(popupMap).toBeHidden()

  expect(errors, errors.join('\n')).toEqual([])
})

test('v9 评价 Tab：店铺头不被导航遮挡 · 内容区可滚动到底 · 切回点餐恢复布局', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/#/student/shop/101')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(400)
  const before = await getMetrics(page)

  await page.locator('.van-tab', { hasText: '评价' }).click()
  await expect(page.locator('.review-panel__item').first()).toBeVisible({ timeout: 10_000 })
  await page.waitForTimeout(600)

  const rv = await page.evaluate(() => {
    const q = (s: string): HTMLElement | null => document.querySelector(s) as HTMLElement | null
    const shop = q('.menu-page__shop')!
    const tabs = q('.menu-page__tabs')!
    const content = q('.menu-page__tabs .van-tabs__content')!
    const cs = getComputedStyle(content)
    return {
      shopTop: Math.round(shop.getBoundingClientRect().top),
      tabsBottom: Math.round(tabs.getBoundingClientRect().bottom),
      overflowY: cs.overflowY,
      scrollable: content.scrollHeight > content.clientHeight,
      shopHeight: Math.round(shop.getBoundingClientRect().height),
    }
  })
  expect(rv.shopTop, '评价 Tab 下店铺头应在 46px 导航栏之下（不被盖）').toBeGreaterThanOrEqual(44)
  expect(rv.shopHeight, '评价 Tab 下店铺头保持展开').toBeGreaterThanOrEqual(120)
  expect(rv.overflowY, '评价内容区应是滚动容器').toMatch(/auto|scroll/)
  expect(rv.scrollable, '评价内容可滚动（scrollHeight > clientHeight）').toBe(true)
  expect(rv.tabsBottom, '评价态 tabs 贴底（844）').toBeGreaterThanOrEqual(842)
  expect(rv.tabsBottom).toBeLessThanOrEqual(846)

  // 滚到底 → 最后一条评价完整在视口内
  await page.evaluate(() => {
    const c = document.querySelector('.menu-page__tabs .van-tabs__content') as HTMLElement
    c.scrollTop = c.scrollHeight
  })
  await page.waitForTimeout(400)
  const last = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.review-panel__item')) as HTMLElement[]
    const el = items[items.length - 1]!
    const content = document.querySelector('.menu-page__tabs .van-tabs__content') as HTMLElement
    return {
      count: items.length,
      bottom: Math.round(el.getBoundingClientRect().bottom),
      scrollTop: Math.round(content.scrollTop),
      maxScroll: Math.round(content.scrollHeight - content.clientHeight),
    }
  })
  expect(last.count).toBeGreaterThanOrEqual(1)
  expect(last.scrollTop, '滚动到底生效').toBeGreaterThan(0)
  expect(last.scrollTop).toBe(last.maxScroll)
  expect(last.bottom, '最后一条评价完整在视口内').toBeLessThanOrEqual(845)

  // 切回点餐：布局恢复 + 收起逻辑仍正常
  await page.locator('.van-tab', { hasText: '点餐' }).click()
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 10_000 })
  await page.waitForTimeout(400)
  const back = await getMetrics(page)
  const tabsH = await page
    .locator('.menu-page__tabs')
    .evaluate((el) => Math.round(el.getBoundingClientRect().height))
  expect(back.listTop, '切回点餐 list top 恢复').toBe(before.listTop)
  expect(back.listTop).toBeLessThanOrEqual(335)
  expect(tabsH, '点餐态 tabs 只占 header 高度（约 38）').toBeGreaterThanOrEqual(36)
  expect(tabsH).toBeLessThanOrEqual(42)
  expect(await page.locator('.menu-page__tabs--review').count()).toBe(0)

  await page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement
    list.scrollTop = 220
  })
  await expect(page.locator('.menu-page')).toHaveClass(/menu-page--collapsed/, { timeout: 3_000 })

  expect(errors, errors.join('\n')).toEqual([])
})

test.describe('v9 窄屏 360×800', () => {
  test.use({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 })

  test('360 宽：meta 单行不溢出 · 无横向滚动 · 首屏完整可见菜品 ≥3', async ({ page }) => {
    await setupApiMock(page)
    const errors = collectErrors(page)

    await page.goto('/#/student/shop/101')
    await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 15_000 })
    await page.waitForTimeout(400)

    const narrow = await page.evaluate(() => {
      const meta = document.querySelector('.menu-page__shop-meta') as HTMLElement
      const mr = meta.getBoundingClientRect()
      const fees = meta.querySelector('.menu-page__fees') as HTMLElement
      const delivery = fees.lastElementChild as HTMLElement
      const dr = delivery.getBoundingClientRect()
      const nameRow = document.querySelector('.menu-page__shop-name-row') as HTMLElement
      return {
        metaHeight: Math.round(mr.height),
        metaOverflow: meta.scrollWidth - meta.clientWidth,
        deliveryRight: Math.round(dr.right),
        metaRight: Math.round(mr.right),
        deliveryText: delivery.textContent?.trim() ?? '',
        nameRowHeight: Math.round(nameRow.getBoundingClientRect().height),
        docScrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        innerWidth: window.innerWidth,
      }
    })
    expect(narrow.metaHeight, 'meta 单行（不换行）').toBeLessThanOrEqual(20)
    expect(narrow.metaOverflow, 'meta 无横向溢出').toBeLessThanOrEqual(1)
    expect(narrow.deliveryText).toBe('配送')
    expect(narrow.deliveryRight, '最右「配送」完整可见').toBeLessThanOrEqual(narrow.metaRight + 1)
    expect(narrow.nameRowHeight, '店名行单行').toBeLessThanOrEqual(26)
    expect(narrow.docScrollWidth, '无横向滚动').toBeLessThanOrEqual(narrow.innerWidth)
    expect(narrow.bodyScrollWidth).toBeLessThanOrEqual(narrow.innerWidth)

    const m = await getMetrics(page)
    expect(m.listTop).toBeLessThanOrEqual(335)
    expect(m.visibleDishes, `360 宽首屏完整可见菜品 ${m.visibleDishes} 应 ≥ 3`).toBeGreaterThanOrEqual(3)

    expect(errors, errors.join('\n')).toEqual([])
  })
})

/** 某分组（index）相对滚动容器顶部的偏移绝对值 */
async function groupOffset(page: Page, index: number): Promise<number> {
  return page.evaluate((idx) => {
    const list = document.querySelector('.menu-page__list') as HTMLElement | null
    const secs = Array.from(document.querySelectorAll('.menu-page__group')) as HTMLElement[]
    const sec = secs[idx]
    if (!list || !sec) return 999
    return Math.round(Math.abs(sec.getBoundingClientRect().top - list.getBoundingClientRect().top))
  }, index)
}

test('v9 R3 分类锚点：展开态点末分类「其他」390×844 贴顶 ≤8 且高亮=其他', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/#/student/shop/101')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(400)

  const asides = page.locator('.menu-page__aside-item')
  await expect(asides).toHaveCount(6)
  await expect(page.locator('.menu-page__group')).toHaveCount(6)

  // 展开态点最后一个分类「其他」：等平滑滚动 + 折叠过渡稳定后仍要贴顶（D-02：原差 ~25px）
  await asides.last().click()
  await expect
    .poll(async () => groupOffset(page, 5), { timeout: 8_000 })
    .toBeLessThanOrEqual(8)
  await page.waitForTimeout(600) // 等 0.22s 折叠过渡 + 平滑滚动余量
  expect(await groupOffset(page, 5), '末分组贴顶误差 ≤8').toBeLessThanOrEqual(8)
  await expect(asides.last()).toHaveClass(/menu-page__aside-item--active/, { timeout: 2_000 })
  await expect(page.locator('.menu-page')).toHaveClass(/menu-page--collapsed/)
  // 底部内容完整可达
  await expect(page.locator('.menu-page__list-bottom')).toBeVisible()
  await expect(page.locator('.menu-page__map-wrap .map-card')).toBeVisible()

  expect(errors, errors.join('\n')).toEqual([])
})

test('v9 R3 分类锚点：收起态点第 1 组回到顶部并展开 · 中间组（第 4 组）贴顶 ≤8', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/#/student/shop/101')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(400)
  const asides = page.locator('.menu-page__aside-item')

  // 先滚到 400 进入收起态
  await page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement
    list.scrollTop = 400
  })
  await expect(page.locator('.menu-page')).toHaveClass(/menu-page--collapsed/, { timeout: 3_000 })
  await page.waitForTimeout(450)

  // 收起态点第 1 组 → 回到顶部并自动展开
  await asides.nth(0).click()
  await expect.poll(async () => groupOffset(page, 0), { timeout: 8_000 }).toBeLessThanOrEqual(8)
  await expect(page.locator('.menu-page')).not.toHaveClass(/menu-page--collapsed/, {
    timeout: 4_000,
  })
  await expect(asides.nth(0)).toHaveClass(/menu-page__aside-item--active/, { timeout: 2_000 })
  await page.waitForTimeout(450)
  expect(await groupOffset(page, 0), '第 1 组贴顶').toBeLessThanOrEqual(8)

  // 再滚到 900（收起态）点中间第 4 组 → 贴顶 ≤8 且高亮跟随
  await page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement
    list.scrollTop = 900
  })
  await expect(page.locator('.menu-page')).toHaveClass(/menu-page--collapsed/, { timeout: 3_000 })
  await page.waitForTimeout(450)
  await asides.nth(3).click()
  await expect.poll(async () => groupOffset(page, 3), { timeout: 8_000 }).toBeLessThanOrEqual(8)
  await page.waitForTimeout(450)
  expect(await groupOffset(page, 3), '第 4 组贴顶误差 ≤8').toBeLessThanOrEqual(8)
  await expect(asides.nth(3)).toHaveClass(/menu-page__aside-item--active/, { timeout: 2_000 })

  expect(errors, errors.join('\n')).toEqual([])
})
