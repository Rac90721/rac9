import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'
import { getV6Shop } from './mock/seed-v6'

/**
 * v7 UI 门禁（用户实测反馈修复回归）：
 * 1) 首页秒杀 4 卡配图 = 菜名映射的本地图（v8：一菜一图 named/nNNN — 宫保鸡丁饭 n008 /
 *    珍珠奶茶（中杯）别名 → n042 / 拉面套餐 n198 / 汉堡薯条双人餐 n199），4/4 加载成功，
 *    不再出现 misc/flash-* 旧错配图；秒杀价格仍正常（¥9.90 / ¥6.90 / ¥12.90 / ¥15.80）。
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

/** 学生密码登录（与 v6-ui 同口径） */
async function loginStudent(page: Page): Promise<void> {
  await page.goto('/#/login')
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

test('首页秒杀：4 卡配图与菜名同源（v8 named/n008·n042·n198·n199）· 4/4 加载 · 价格正常', async ({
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

  const expected: Array<{ name: string; id: string; price: string }> = [
    { name: '宫保鸡丁饭', id: 'n008', price: '9.90' },
    { name: '珍珠奶茶（中杯）', id: 'n042', price: '6.90' },
    { name: '拉面套餐', id: 'n198', price: '12.90' },
    { name: '汉堡薯条双人餐', id: 'n199', price: '15.80' },
  ]
  expect(rows).toHaveLength(4)
  for (let i = 0; i < expected.length; i++) {
    const row = rows[i]!
    const exp = expected[i]!
    expect(row.name, `第 ${i + 1} 张秒杀卡品名`).toBe(exp.name)
    expect(row.src, `${exp.name} 配图应为 named/${exp.id}`).toContain(`dishes/named/${exp.id}.webp`)
    expect(row.src, `${exp.name} 不应再用旧错配素材`).not.toMatch(
      /misc\/flash|dish-[345]|guess-|shop-|rice-[ab]/,
    )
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

test('R2 F-01/F-11：游客猜你喜欢加购被拦登录；登录后加购成功 + 首页购物车入口可见可点', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/#/student/home')
  await expect(page.locator('.home__guess-toggle')).toBeVisible({ timeout: 10_000 })
  await page.locator('.home__guess-toggle').click()
  await expect
    .poll(async () => page.locator('.guess-like__card').count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(6)

  // 游客点 + → 跳登录（不写购物车）
  await page.locator('.guess-like__add:not([disabled])').first().click()
  await expect(page).toHaveURL(/\/login\?redirect=/)
  expect(
    await page.evaluate(
      () => (JSON.parse(localStorage.getItem('campus_delivery_cart') ?? '[]') as unknown[]).length,
    ),
  ).toBe(0)

  // 登录后回跳首页
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).not.toHaveURL(/\/login/)
  await expect(page.locator('.home__guess-toggle')).toBeVisible({ timeout: 10_000 })
  // v7 R3：登录回跳后猜你喜欢自动展开（无需再手动点开）
  await expect(page.locator('.home__guess-toggle')).toContainText('收起猜你喜欢')
  await expect
    .poll(async () => page.locator('.guess-like__card').count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(6)

  // 登录后加购 → 首页悬浮购物车 FAB 出现（件数角标 + aria-label）
  await page.locator('.guess-like__add:not([disabled])').first().click()
  const fab = page.locator('.home__cart-fab')
  await expect(fab).toBeVisible({ timeout: 5_000 })
  await expect(fab).toHaveAttribute('aria-label', /查看购物车，共 1 件/)
  await expect(page.locator('.home__cart-fab-count')).toHaveText('1')

  // 点 FAB → 进入结算（购物车）页
  await fab.click()
  await expect(page).toHaveURL(/\/student\/settle\/\d+/)
  await expect(page.locator('.settle-page')).toBeVisible({ timeout: 10_000 })

  expect(errors, errors.join('\n')).toEqual([])
})

test('R2 F-02/F-06：完整店名搜索首条=本店；类目词「零食」商品 Tab ≥1；不存在词仍空态', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  for (const name of ['二食堂套餐窗口', '夜猫子热干面', '茶小满·奶茶铺']) {
    await page.goto(`/#/student/search?keyword=${encodeURIComponent(name)}`)
    const first = page.locator('.search-page__shop').first()
    await expect(first).toBeVisible({ timeout: 10_000 })
    await expect(first, `搜「${name}」首条应为本店`).toContainText(name)
  }

  // 类目词「零食」→ 商品 Tab ≥1
  await page.goto('/#/student/search?keyword=' + encodeURIComponent('零食'))
  await expect(page.locator('.van-tab', { hasText: '商品' })).toBeVisible({ timeout: 10_000 })
  await page.locator('.van-tab', { hasText: '商品' }).click()
  await expect
    .poll(async () => page.locator('.search-page__product').count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(1)

  // 不存在词 → 商品仍 0 + 空态兜底
  await page.goto('/#/student/search?keyword=' + encodeURIComponent('不存在的黑暗料理'))
  await expect(page.locator('.search-empty')).toBeVisible({ timeout: 10_000 })
  await page.locator('.van-tab', { hasText: '商品' }).click()
  await expect.poll(async () => page.locator('.search-page__product').count()).toBe(0)

  expect(errors, errors.join('\n')).toEqual([])
})

test('R2 F-03/F-07：拼单房名=真实店名（非档口 #id）；拼单记录页进行中房间置顶可见', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  const shop129 = getV6Shop(129)!
  await page.goto('/#/student/shop/129')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 12_000 })
  await page.waitForTimeout(400)
  await page.locator('.dish-item__btn--add').first().click()
  await expect(page.locator('.cart-bar')).toBeVisible()

  await page.goto('/#/student/group')
  await page.locator('.group-home__entry--primary').click()
  await expect(page).toHaveURL(/\/student\/group\/[A-Z2-9]{6}/, { timeout: 10_000 })
  const roomShop = page.locator('.group-room__shop')
  await expect(roomShop).toContainText(shop129.name)
  await expect(roomShop).not.toContainText('档口 #')

  // 拼单记录页：刚创建的进行中房间置顶显示 + 「进行中」状态
  await page.goto('/#/student/group-history')
  const firstCard = page.locator('.group-history__card').first()
  await expect(firstCard).toContainText(shop129.name, { timeout: 10_000 })
  await expect(firstCard).toContainText('进行中')

  expect(errors, errors.join('\n')).toEqual([])
})

test('R2 F-04/F-05/F-09/F-10/F-12：评价总数自洽 + 首图一菜一图本地图；客服配送费/券/会员话术与真实一致', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  // F-04：评价总数有「仅展示最新 3 条」说明；F-09：首条评价首图 = 本店菜品对应的本地图（v8 named/ 优先）
  await page.goto('/#/student/shop/101')
  await page.locator('.van-tab', { hasText: '评价' }).click()
  const items = page.locator('.review-panel__item')
  await expect(items).toHaveCount(3, { timeout: 10_000 })
  const totalText = (await page.locator('.review-panel__total').innerText())
    .replace(/\s+/g, ' ')
    .trim()
  expect(totalText).toMatch(/共 \d+ 条评价/)
  expect(totalText).toContain('仅展示最新 3 条')
  const firstImg = items.first().locator('img').first()
  expect(await firstImg.getAttribute('src')).toMatch(
    /dishes\/(named\/n\d{3}|gen-[a-z-]+)\.webp$/,
  )

  // F-05/F-10/F-12：智能客服
  await page.goto('/#/student/chat')
  await expect(page.locator('.cs-quick-reply').first()).toBeVisible({ timeout: 10_000 })
  const input = page.locator('.chat-page__input')
  const bubbles = page.locator('.chat-page__bubble--merchant:not(.chat-page__typing)')
  const ask = async (text: string): Promise<string> => {
    const before = await bubbles.count()
    await input.fill(text)
    await page.getByRole('button', { name: '发送' }).click()
    await expect.poll(async () => bubbles.count(), { timeout: 8_000 }).toBeGreaterThan(before)
    return (await bubbles.last().innerText()).replace(/\s+/g, ' ').trim()
  }

  const fee = await ask('配送费多少')
  expect(fee).not.toMatch(/满 ?¥?30 ?免配送费/)
  expect(fee).toMatch(/配送费按所选店铺收取|费用以店铺页为准/)
  expect(fee).not.toContain('会员权益')
  const coupon = await ask('优惠券怎么用')
  expect(coupon).not.toMatch(/张优惠券可用：/)
  const member = await ask('会员多少钱')
  expect(member).toContain('历史订单')
  expect(member).not.toContain('上月')

  expect(errors, errors.join('\n')).toEqual([])
})
