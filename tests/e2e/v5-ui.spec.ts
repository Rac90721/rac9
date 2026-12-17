import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * v5 UI 门禁（好看 · 独特 · 能打）：
 * - K1/K2 图片 100% 加载、永久骨架 0
 * - K4 搜索双 Tab 结果（关键词真的进 query）
 * - K6 无 ¥0.00（起售价 = 有效 SKU 最低价）
 * - K11 六功能入口（站牌 / 实付明细 / 工单时间轴 / 骑手星级+隐私号 / 准时宝 / 搜索兜底）
 * - K14 签名件（`.eta-clock` ≥4 页、`.station-node`=5 且 `.is-active`=1）
 * - 全流程 console error + pageerror = 0
 */

/** 收集 console error / pageerror（failOnConsoleError 语义） */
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

/** 等所有 van-image 图片加载完（naturalWidth > 0）并返回统计 */
async function imageStats(page: Page): Promise<{ total: number; broken: number }> {
  await page.waitForFunction(
    () => {
      const imgs = Array.from(document.querySelectorAll('.van-image img')) as HTMLImageElement[]
      if (imgs.length === 0) return false
      return imgs.every((img) => img.complete)
    },
    undefined,
    { timeout: 15_000 },
  )
  return page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('.van-image img')) as HTMLImageElement[]
    return {
      total: imgs.length,
      broken: imgs.filter((img) => img.naturalWidth === 0).length,
    }
  })
}

test('首页：图片 100% 加载 / 无永久骨架 / 首屏 4 视觉块 / 到楼时刻', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/')
  await expect(page.locator('.home__list').getByText('第一食堂快餐').first()).toBeVisible()

  // K1：首页图片全部真图（15/15 口径 → 至少 15 张且 0 张破图）
  const stats = await imageStats(page)
  expect(stats.total).toBeGreaterThanOrEqual(15)
  expect(stats.broken).toBe(0)

  // K2：2s 后不残留骨架（无永久骨架）
  await page.waitForTimeout(2000)
  expect(await page.locator('.app-image__skeleton').count()).toBe(0)

  // K9：首屏四视觉块（顶部条 / 金刚区 / 秒杀 / Banner）都在首屏内
  for (const selector of ['.home__top', '.category-icons', '.flash-sale', '.home-banner']) {
    const box = await page.locator(selector).first().boundingBox()
    expect(box, `${selector} 应存在`).not.toBeNull()
    expect(box?.y ?? 9999, `${selector} 应在首屏`).toBeLessThan(844)
  }

  // 秒杀价海报化：≥30px / 800
  const flashPrice = await page
    .locator('.flash-sale__item .money')
    .first()
    .evaluate((el) => {
      const style = window.getComputedStyle(el)
      return { size: parseFloat(style.fontSize), weight: style.fontWeight }
    })
  expect(flashPrice.size).toBeGreaterThanOrEqual(30)
  expect(['800', 'bold']).toContain(flashPrice.weight)

  // K14：首页到楼时刻（`.eta-clock` 文案含 HH:mm）
  const eta = page.locator('.eta-clock').first()
  await expect(eta).toBeVisible()
  await expect(eta).toContainText(/\d{2}:\d{2}/)
  // v5 R2 D-09：到楼时刻必须带楼栋（未选交付点时用列表首个交付点兜底）
  await expect(eta).toContainText('送到 ·')
  // v5 R2 D-08：aria-label 不能是 [object Object]
  expect(await eta.getAttribute('aria-label')).toMatch(/到楼时刻 \d{2}:\d{2}/)

  // 猜你喜欢默认折叠（一屏一主），DOM 保留
  expect(await page.locator('.home__guess-toggle').count()).toBe(1)

  expect(errors, errors.join('\n')).toEqual([])
})

test('档口：起售价 ¥9.00 起 / 无 ¥0.00 / 图片全加载 / 空态与错误态组件', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/#/student/shop/1')
  await expect(page.getByText('宫保鸡丁饭').first()).toBeVisible()

  // K6：多规格 0 元项不进菜品行（珍珠奶茶 → ¥9.00 起）
  const text = (await page.locator('.menu-page__list').innerText()).replace(/\s+/g, '')
  expect(text).not.toContain('¥0.00')
  expect(text).toContain('¥9.00')
  expect(text).toContain('起')

  const shopStats = await imageStats(page)
  expect(shopStats.total).toBeGreaterThanOrEqual(3)
  expect(shopStats.broken).toBe(0)

  // v5 R2 D-03：档口 16:9 头图（`/shops/{id}/menu` 下发 image_url → hero 实拍，不再是纯渐变块）
  const hero = await page.evaluate(() => {
    const img = document.querySelector('.menu-page__hero img') as HTMLImageElement | null
    return img ? { ok: img.complete && img.naturalWidth > 0, src: img.currentSrc } : null
  })
  expect(hero, '档口 hero 头图应渲染').not.toBeNull()
  expect(hero?.ok).toBe(true)

  // v5 R2 D-14：同一菜品不得跨分组重复出现
  const dishNames = await page.locator('.dish-item__name').allInnerTexts()
  expect(new Set(dishNames).size).toBe(dishNames.length)

  // 另外两家档口同样无 ¥0.00
  for (const shopId of [2, 3]) {
    await page.goto(`/#/student/shop/${shopId}`)
    await expect(page.locator('.menu-page__list')).toBeVisible()
    const body = (await page.locator('.menu-page__list').innerText()).replace(/\s+/g, '')
    expect(body, `shop ${shopId} 不应出现 ¥0.00`).not.toContain('¥0.00')
  }

  expect(errors, errors.join('\n')).toEqual([])
})

test('搜索：双 Tab 结果 + 空结果兜底（热词/猜你想吃）+ 输入联想', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  // K4-①：搜「奶茶」商品 Tab ≥ 1 条
  await page.goto('/#/student/search?keyword=奶茶')
  await expect(page.getByText(/商品 \d+/)).toBeVisible()
  // v5 R2 D-07：带词直达结果时联想面板不得滞留同屏
  expect(await page.locator('.search-page__suggest-item').count()).toBe(0)
  await page.getByText(/商品 \d+/).click()
  await expect
    .poll(async () => page.locator('.search-page__product').count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(1)

  // K4-②：搜「炸鸡」商家 ≥6 且 ≤20 家（v6：56 家店；原为恒 1~2 家）
  await page.goto('/#/student/search?keyword=炸鸡')
  const friedShops = page.locator('.search-page__shop')
  await expect
    .poll(async () => friedShops.count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(6)
  expect(await friedShops.count()).toBeLessThanOrEqual(20)

  // K11-⑥：搜不到 → 空态插画 + ≥3 热词 chips + ≥3 猜你想吃
  await page.goto('/#/student/search?keyword=不存在的黑暗料理')
  await expect(page.locator('.search-empty')).toBeVisible()
  expect(await page.locator('.search-empty__chip').count()).toBeGreaterThanOrEqual(3)
  expect(await page.locator('.search-empty__guess-item').count()).toBeGreaterThanOrEqual(3)
  expect(await page.locator('.search-empty .app-state').count()).toBe(1)

  // K11-⑥ 点击热词 chip 能直达结果
  await page.locator('.search-empty__chip').first().click()
  await expect
    .poll(async () => page.locator('.van-tab').first().innerText(), { timeout: 10_000 })
    .toMatch(/商家 \d+/)

  // US-12：输入联想 ≤5 条（输入「奶」命中 奶茶/奶盖…）
  await page.goto('/#/student/search')
  await page.locator('input[type="search"], .van-search input').first().fill('奶')
  await expect
    .poll(async () => page.locator('.search-page__suggest-item').count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(1)
  expect(await page.locator('.search-page__suggest-item').count()).toBeLessThanOrEqual(5)

  expect(errors, errors.join('\n')).toEqual([])
})

/** 瓦片源连通性探测（离线环境：K5 瓦片断言按设计降级为软指标，只校验容器挂载） */
async function tileHostOnline(): Promise<boolean> {
  try {
    const res = await fetch(
      'https://webrd01.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x=1&y=1&z=1',
    )
    return res.status === 200
  } catch {
    return false
  }
}

test('下单链路：console 0 错 + 站牌 5 站 + 实付明细 + 准时宝 + 工单时间轴 + 跟踪页', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  // 登录（密码登录一键填入口径）
  await page.goto('/#/login')
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).not.toHaveURL(/\/login/)

  // 加购 → 结算 → 选交付点 → 提交订单
  await page.goto('/#/student/shop/1')
  await expect(page.getByText('宫保鸡丁饭').first()).toBeVisible()
  await page.locator('.dish-item__btn--add').first().click()
  await expect(page.locator('.cart-bar')).toBeVisible()
  await page.getByRole('button', { name: '去结算' }).click()
  await expect(page).toHaveURL(/\/student\/settle\/1/)

  // settle：准时宝规则行 + 到楼时刻（K11-⑤ / K14）
  await expect(page.locator('.promise-card')).toBeVisible()
  await expect(page.locator('.eta-clock').first()).toContainText(/\d{2}:\d{2}/)

  await page.getByText('请选择交付点').click()
  await page.locator('.point-sheet__item').first().click()
  await expect(page.getByText('¥2.00').first()).toBeVisible()
  await page.getByRole('button', { name: '提交订单' }).click()
  await expect(page).toHaveURL(/\/student\/pay\/\d+/)
  await page.getByRole('button', { name: '确认支付' }).click()
  await expect(page).toHaveURL(/\/student\/order-detail\/\d+/)
  // core-flow 既有断言保留：入账后「待接单」
  await expect(page.getByText('待接单').first()).toBeVisible()

  const orderId = Number(page.url().split('/').pop())

  // K11-①：出餐站牌 5 站 + 恰好 1 个 active（K14）
  await expect(page.locator('.station-board')).toBeVisible()
  expect(await page.locator('.station-node').count()).toBe(5)
  expect(await page.locator('.station-node.is-active').count()).toBe(1)
  const nodeTime = await page.locator('.station-node__time').first().innerText()
  expect(nodeTime).toMatch(/\d{2}:\d{2}/)

  // K11-②：实付明细卡（价格构成 + 实付行）
  await expect(page.locator('.pay-breakdown')).toBeVisible()
  await expect(page.locator('.pay-breakdown')).toContainText('实付')

  // K11-⑤：准时宝两态凭证（v5 R2 D-01：未送达一律「保障中」，绝不提前报「已赔付」）
  await expect(page.locator('.promise-card--proof')).toBeVisible()
  await expect(page.locator('.promise-card--proof')).toContainText('保障中')
  await expect(page.locator('.promise-card--proof')).not.toContainText('已赔付')

  // K14：订单详情页到楼时刻
  await expect(page.locator('.eta-clock').first()).toContainText(/\d{2}:\d{2}/)

  // K11-③：客服工单入口 → 工单时间轴（≥2 节点 + 催办按钮）
  await page.getByText('客服工单').first().click()
  await expect(page).toHaveURL(/\/student\/support-ticket/)
  await expect(page.locator('.ticket-timeline')).toBeVisible()
  expect(await page.locator('.ticket-timeline__node').count()).toBeGreaterThanOrEqual(2)
  await expect(page.getByRole('button', { name: '催办' })).toBeVisible()
  await page.getByRole('button', { name: '催办' }).click()
  await expect(page.getByRole('button', { name: /催办冷却中/ })).toBeVisible()

  // K11-④ + K14 + K5：跟踪页（站牌 / 到楼时刻 / 骑手星级与隐私号 / 瓦片）
  await page.goto(`/#/student/delivery-track/${orderId}`)
  await expect(page.locator('.track-page__head')).toBeVisible()
  await expect(page.locator('.eta-clock').first()).toContainText(/\d{2}:\d{2}/)
  expect(await page.locator('.station-node').count()).toBe(5)
  expect(await page.locator('.station-node.is-active').count()).toBe(1)
  await expect(page.locator('.rider-card')).toBeVisible()
  await expect(page.locator('.rider-card__stars')).toBeVisible()
  expect(await page.locator('.rider-card__star').count()).toBe(5)
  await expect(page.locator('.rider-card__call')).toContainText('隐私号转接')

  // 评分后回显（本地 mock 持久）
  await page.locator('.rider-card__star').nth(3).click()
  await expect(page.locator('.rider-card__rated')).toContainText('已评价 ★4')

  // 隐私号：页面不出现 11 位手机号（原 rider.phone = 13600000006 不得渲染）
  const trackBody = await page.locator('body').innerText()
  expect(trackBody).not.toMatch(/1[3-9]\d{9}/)

  // 真地图（联网环境）：leaflet 容器 + 瓦片 ≥4 且 loaded（离线时按设计降级 SVG，此处只校验容器）
  const mapMounted = (await page.locator('.leaflet-container').count()) > 0
  if (mapMounted) {
    expect(await page.locator('.amap-route__container').count()).toBeGreaterThanOrEqual(1)
    if (await tileHostOnline()) {
      // 联网：`.leaflet-tile` 应成批出现并加载成功（naturalWidth > 0）
      await expect
        .poll(
          async () =>
            page.evaluate(() => {
              const tiles = Array.from(document.querySelectorAll('.leaflet-tile')) as HTMLImageElement[]
              return tiles.filter((t) => t.complete && t.naturalWidth > 0).length
            }),
          { timeout: 20_000 },
        )
        .toBeGreaterThanOrEqual(4)
    } else {
      test.info().annotations.push({
        type: 'note',
        description: '离线环境：高德瓦片不可达，K5 瓦片断言降级为「容器挂载 + 降级链路可见」',
      })
    }
  }

  expect(errors, errors.join('\n')).toEqual([])
})

test('桌面端（1280×800）：AdminLayout 字号/两栏正常（v5 R2 D-04 回归）', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1280, height: 800 })

  await page.goto('/#/login')
  await page.getByText('商家登录').click()
  await page.getByRole('button', { name: '一键填入商家测试账号' }).click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(/\/admin\/orders/)
  await expect(page.locator('.admin-layout__main')).toBeVisible()

  // tokens.css 若被 px→vw 转换，1280 宽下 h2 会放大到 ~65px、页签 ~46px（D-04 崩坏现象）
  const title = page.locator('.admin-layout__main h2, h2').first()
  const titleSize = await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(titleSize).toBeLessThanOrEqual(26)

  const tabSize = await page
    .locator('.van-tab')
    .first()
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(tabSize).toBeLessThanOrEqual(18)

  // 侧栏仍为固定 px 两栏（200px 左右）
  const side = await page.locator('.admin-layout__side').boundingBox()
  expect(side?.width ?? 0).toBeGreaterThan(180)
  expect(side?.width ?? 0).toBeLessThan(240)

  // 操作按钮完整可点（不再被裁切）
  const actionBtn = page.getByRole('button', { name: '接单' }).first()
  if ((await actionBtn.count()) > 0) {
    const box = await actionBtn.boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(28)
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(36)
    await expect(actionBtn).toBeEnabled()
  }

  expect(errors, errors.join('\n')).toEqual([])
})

test('K13 订单页断网：错误态 + 重新加载恢复（v5 R2 D-02 回归）', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  // 先登录（登录请求仍走 mock）
  await page.goto('/#/login')
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).not.toHaveURL(/\/login/)

  // 订单相关请求全部断网（后注册的 route 优先匹配）
  const blockPattern = '**/api/v1/orders**'
  await page.route(blockPattern, (route) => route.abort())
  await page.goto('/#/student/orders')

  // D-02：首屏失败必须出现错误态 + 「重新加载」（旧实现在 catch 里吞异常 → 只显示空态）
  await expect(page.locator('.app-state--error')).toBeVisible()
  await expect(page.getByRole('button', { name: '重新加载' })).toBeVisible()
  expect(await page.locator('.app-state--empty').count()).toBe(0)

  // 恢复网络 + 点重试 → 错误态消失，回到正常列表/空态
  await page.unroute(blockPattern)
  await page.getByRole('button', { name: '重新加载' }).click()
  await expect(page.locator('.app-state--error')).toHaveCount(0)
  await expect(page.locator('.orders-page')).toBeVisible()

  // 断网场景下浏览器必然打印「Failed to load resource: net::ERR_FAILED」——这是被拦截请求的正常回显，
  // 不计入「应用报错」；只要求无未捕获 pageerror、无应用层 console.error。
  expect(
    errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e)),
    errors.join('\n'),
  ).toEqual([])
})
