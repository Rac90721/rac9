import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'
import { getV6Shops } from './mock/seed-v6'

/**
 * v6 UI 门禁（真实 · 点得动 · 留得住）：
 * - K2 金刚区 8 项 + 全部均出店；K6 猜你喜欢介绍 + ≥6 带理由；
 * - K3 图物对应（gen-* 本地品类图）；K7 地图三处；K8 侧边栏 6 分组滚动；
 * - K9 评价标签筛选；K10 底栏 5 项含拼单；K11 主题 → 我的页头图三态互异；
 * - K12 我的页 4 区块 + 多层选项框 17 入口（v10）；K13 会员 ¥30；K14 等级 LV1 0 → 支付 +160 经验；
 * - K15 退货（920 通路 / 921 食品无入口）；K16 智能客服（12 意图 + 多轮 + 真实数据）。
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

async function loginStudent(page: Page): Promise<void> {
  await page.goto('/#/login')
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

/** 登录 → 档口 1 加购宫保鸡丁饭 → 结算 → 支付（¥16.00）→ 返回 orderId */
async function createPaidOrder(page: Page): Promise<number> {
  await page.goto('/#/student/shop/1')
  await expect(page.getByText('宫保鸡丁饭').first()).toBeVisible()
  await page.waitForTimeout(300)
  await page.locator('.dish-item__btn--add').first().click()
  await expect(page.locator('.cart-bar')).toBeVisible()
  await page.getByRole('button', { name: '去结算' }).click()
  await expect(page).toHaveURL(/\/student\/settle\/1/)
  await page.getByText('请选择交付点').click()
  await page.locator('.point-sheet__item').first().click()
  await expect(page.getByText('¥2.00').first()).toBeVisible()
  await page.getByRole('button', { name: '提交订单' }).click()
  await expect(page).toHaveURL(/\/student\/pay\/\d+/)
  const orderId = Number(page.url().split('/').pop())
  await page.getByRole('button', { name: '确认支付' }).click()
  await expect(page).toHaveURL(/\/student\/order-detail\/\d+/)
  return orderId
}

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

async function waitTiles(page: Page): Promise<void> {
  if (!(await tileHostOnline())) return
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const tiles = Array.from(document.querySelectorAll('.leaflet-tile')) as HTMLImageElement[]
          return tiles.filter((t) => t.complete && t.naturalWidth > 0).length
        }),
      { timeout: 25_000 },
    )
    .toBeGreaterThanOrEqual(4)
}

test('首页：金刚区 8 项 + 全部均出店 · 猜你喜欢介绍 · 底栏 5 项含拼单', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  await page.goto('/')
  await expect(page.locator('.home__list').getByText('第一食堂快餐').first()).toBeVisible()

  // K10：底栏 5 项含「拼单」；神券可达（拼单/我的页需登录）
  await loginStudent(page)
  await page.goto('/')
  await expect(page.locator('.home__list').getByText('第一食堂快餐').first()).toBeVisible()
  const tabs = page.locator('.app-tabbar__item')
  await expect(tabs).toHaveCount(5)
  await expect(page.locator('.app-tabbar')).toContainText('拼单')
  await expect(page.locator('.app-tabbar')).toContainText('神券')

  // K6：猜你喜欢常显标题 + 介绍 + 折叠条 count=1；展开 ≥6 带理由
  await expect(page.locator('.home__guess-title')).toHaveText('猜你喜欢')
  await expect(page.locator('.home__guess-intro')).toContainText('根据你的口味')
  await expect(page.locator('.home__guess-toggle')).toHaveCount(1)
  await page.locator('.home__guess-toggle').click()
  await expect
    .poll(async () => page.locator('.guess-like__card').count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(6)
  expect(await page.locator('.guess-like__reason').count()).toBeGreaterThanOrEqual(6)

  // K2：金刚区 8 项逐个点击 → 商家数 ≥1；「全部」= 全部店铺（≥52）
  const icons = page.locator('.category-icons__item')
  await expect(icons).toHaveCount(8)
  const expected: Array<{ text: string; min: number }> = [
    { text: '快餐', min: 1 },
    { text: '面食', min: 1 },
    { text: '奶茶', min: 1 },
    { text: '炸鸡', min: 1 },
    { text: '水果', min: 1 },
    { text: '零食', min: 1 },
    { text: '饮品', min: 1 },
    { text: '全部', min: 52 },
  ]
  for (let i = 0; i < expected.length; i++) {
    await page.goto('/')
    await expect(page.locator('.home__list').getByText('第一食堂快餐').first()).toBeVisible()
    const label = (await page.locator('.category-icons__item').nth(i).innerText()).trim()
    expect(label).toContain(expected[i]!.text)
    await page.locator('.category-icons__item').nth(i).click()
    await expect(page).toHaveURL(/\/student\/search/)
    const shopCards = page.locator('.search-page__shop')
    await expect
      .poll(async () => shopCards.count(), { timeout: 10_000 })
      .toBeGreaterThanOrEqual(expected[i]!.min)
    expect(await shopCards.count(), `${label} 商家数`).toBeGreaterThanOrEqual(expected[i]!.min)
  }

  // K10：拼单主页 3 入口 + 底栏拼单 Tab 可达
  await page.goto('/#/student/home')
  await page.locator('.app-tabbar__item', { hasText: '拼单' }).click()
  await expect(page).toHaveURL(/\/student\/group/)
  await expect(page.getByText('创建拼单').first()).toBeVisible()
  await expect(page.getByText('输房码加入').first()).toBeVisible()
  await expect(page.getByText('我的拼单').first()).toBeVisible()
  await page.locator('.app-tabbar__item', { hasText: '神券' }).click()
  await expect(page).toHaveURL(/\/student\/coupons-center/)

  expect(errors, errors.join('\n')).toEqual([])
})

test('图物对应：搜索/档口菜品图为本地一菜一图 named/nNNN（宫保鸡丁饭 n008 / 珍珠奶茶 n042 / 黄焖鸡米饭 n012）', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  const expectProductNamed = async (keyword: string, id: string): Promise<void> => {
    await page.goto(`/#/student/search?keyword=${encodeURIComponent(keyword)}`)
    await page.getByText(/商品 \d+/).click()
    const product = page.locator('.search-page__product').first()
    await expect(product).toBeVisible({ timeout: 10_000 })
    const src = await product.locator('img').first().getAttribute('src')
    expect(src, `${keyword} 商品图`).toContain(`dishes/named/${id}.webp`)
  }
  await expectProductNamed('宫保鸡丁饭', 'n008')
  await expectProductNamed('珍珠奶茶', 'n042')
  await expectProductNamed('黄焖鸡米饭', 'n012')

  // 档口菜品卡：named 实物图优先（9 个 fallback 才回落 gen-*），不含旧错配图
  await page.goto('/#/student/shop/1')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 10_000 })
  await page.waitForTimeout(600)
  const srcs = await page.locator('.dish-item__img img').evaluateAll((els) =>
    els.map((el) => (el as HTMLImageElement).getAttribute('src') ?? ''),
  )
  expect(srcs.length).toBeGreaterThanOrEqual(15)
  for (const src of srcs) {
    expect(src).toMatch(/dishes\/(named\/n\d{3}|gen-[a-z-]+)\.webp$/)
    expect(src).not.toMatch(/dish-[345]|guess-|shop-[123]|rice-[ab]|misc\//)
  }
  // 宫保鸡丁饭在图物对应上 = named/n008
  const firstDish = page.locator('.dish-item', { hasText: '宫保鸡丁饭' }).first()
  expect(await firstDish.locator('img').first().getAttribute('src')).toContain('dishes/named/n008.webp')

  expect(errors, errors.join('\n')).toEqual([])
})

test('档口：地图卡 ≥140 · RETAIL 标 · 侧边栏 6 分组滚动到位 · 评价标签筛选', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)

  // 便利店 RETAIL 标 + 商家位置小地图
  await page.goto('/#/student/shop/3')
  await expect(page.locator('.menu-page__return-tag')).toHaveText('7天无理由')
  const mapBox = await page.locator('.menu-page__map-wrap .map-card__map').boundingBox()
  expect(mapBox?.height ?? 0).toBeGreaterThanOrEqual(140)
  await expect.poll(async () => page.locator('.leaflet-container').count()).toBeGreaterThanOrEqual(1)

  // 侧边栏 6 分组（shop 101 = 6 栏目）
  await page.goto('/#/student/shop/101')
  const asides = page.locator('.menu-page__aside-item')
  await expect(asides).toHaveCount(6, { timeout: 15_000 })
  await expect(page.locator('.menu-page__group')).toHaveCount(6)

  for (let i = 0; i < 6; i++) {
    await asides.nth(i).click()
    // 高亮 ≤200ms 切换（乐观置 active）
    await expect(asides.nth(i)).toHaveClass(/menu-page__aside-item--active/, { timeout: 500 })
    await expect
      .poll(
        async () =>
          page.evaluate((idx) => {
            const list = document.querySelector('.menu-page__list') as HTMLElement | null
            const secs = Array.from(document.querySelectorAll('.menu-page__group')) as HTMLElement[]
            const sec = secs[idx]
            if (!list || !sec) return 999
            return Math.round(Math.abs(sec.getBoundingClientRect().top - list.getBoundingClientRect().top))
          }, i),
        { timeout: 6_000 },
      )
      .toBeLessThanOrEqual(8)
  }
  // 点击后滚动位移 > 0
  const scrolled = await page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement | null
    return list ? { top: list.scrollTop, height: list.scrollHeight, client: list.clientHeight } : null
  })
  expect(scrolled).not.toBeNull()
  expect(scrolled?.top ?? 0).toBeGreaterThan(0)
  expect(scrolled?.height ?? 0).toBeGreaterThan(scrolled?.client ?? 0)

  // 手动滚动 → 高亮跟随（等乐观锁释放）
  await page.waitForTimeout(800)
  await page.evaluate(() => {
    const list = document.querySelector('.menu-page__list') as HTMLElement
    const sec = document.querySelectorAll('.menu-page__group')[0] as HTMLElement
    const delta = sec.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
    list.scrollTop = Math.max(0, delta)
  })
  await expect(asides.nth(0)).toHaveClass(/menu-page__aside-item--active/, { timeout: 5_000 })

  // 评价标签：5 标签可点筛选（数量变化）+ 再点取消
  await page.goto('/#/student/shop/2')
  await page.locator('.van-tab', { hasText: '评价' }).click()
  const tags = page.locator('.review-panel__tag')
  await expect(tags.first()).toBeVisible({ timeout: 10_000 })
  expect(await tags.count()).toBeGreaterThanOrEqual(6) // 全部 + 5 标签
  const items = page.locator('.review-panel__item')
  await expect.poll(async () => items.count()).toBeGreaterThanOrEqual(1)
  const total = await items.count()
  expect(total).toBe(3)

  // 味道赞（nth(1)）：2 条命中（≥1 且 ≤ total）
  const taste = tags.nth(1)
  await expect(taste).toContainText('味道赞')
  await taste.click()
  await expect(taste).toHaveClass(/review-panel__tag--active/)
  await expect.poll(async () => items.count()).toBeLessThan(total)
  const filteredCount = await items.count()
  expect(filteredCount).toBeGreaterThanOrEqual(1)

  // 再点取消 → 回全部
  await taste.click()
  await expect.poll(async () => items.count()).toBe(total)

  // 性价比高（nth(5)）→ ≥1 条
  await tags.nth(5).click()
  await expect.poll(async () => items.count()).toBeGreaterThanOrEqual(1)
  expect(await items.count()).toBeLessThanOrEqual(total)

  // 回到全部按钮复位
  await page.locator('.review-panel__tag', { hasText: '全部' }).click()
  await expect.poll(async () => items.count()).toBe(total)

  expect(errors, errors.join('\n')).toEqual([])
})

test('我的页：4 区块 + 多层选项框 17 入口全可达 + 主题三态头图互异 + 会员 ¥30', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  await page.goto('/#/student/user')
  await expect(page.locator('.user-page__profile-card')).toBeVisible()
  // 4 区块
  await expect(page.locator('.user-page__profile-card')).toHaveCount(1)
  await expect(page.locator('.user-page__assets')).toHaveCount(1)
  await expect(page.locator('.user-page__member')).toHaveCount(1)
  await expect(page.locator('.user-page__list')).toHaveCount(1)
  // v10：无 scheme 参数时默认方案 A（手风琴）
  await expect(page.locator('.user-page')).toHaveAttribute('data-scheme', 'A')
  // 资产 4 格
  await expect(page.locator('.user-page__asset')).toHaveCount(4)
  // 等级卡：进度 + 差额 + 规则
  await expect(page.locator('.user-page__level-rule')).toContainText('每消费 1 元 = 10 经验')
  await expect(page.locator('.user-page__level-gap')).toContainText(/还差 \d+ 经验升 LV\d/)
  // 会员 ¥30/月
  await expect(page.locator('.user-page__member-price')).toHaveText('¥30/月')

  // v10 多层选项框：独立一级（我的消息 / 邀请有奖）直接可见
  await expect(page.locator('.user-page__list [data-opt-key="message"]')).toBeVisible()
  await expect(page.locator('.user-page__list [data-opt-key="invite"]')).toBeVisible()

  // 4 个一级选项栏默认全部收起（aria-expanded=false 且无面板）
  const groupKeys = ['personal', 'benefits', 'records', 'system'] as const
  for (const group of groupKeys) {
    const header = page.locator(`[data-opt-group="${group}"]`)
    await expect(header).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(0)
  }

  // 逐组展开 → 二级入口逐项可见（17 入口 = 15 旧入口 + 个人资料 + 退出登录）
  const optionsOf: Record<(typeof groupKeys)[number], [string, string][]> = {
    personal: [
      ['profile', '个人资料'],
      ['address', '我的地址'],
      ['preference', '口味偏好'],
      ['phrases', '快捷短语'],
    ],
    benefits: [
      ['coupons', '我的优惠券'],
      ['membership', '会员中心'],
      ['badge', '我的徽章'],
    ],
    records: [
      ['footprint', '我的足迹'],
      ['group', '我的拼单'],
      ['review-square', '晒单广场'],
      ['ticket', '服务工单'],
      ['chat', '智能客服'],
    ],
    system: [
      ['theme', '主题装扮'],
      ['settings', '通用设置'],
      ['logout', '退出登录'],
    ],
  }
  for (const group of groupKeys) {
    const header = page.locator(`[data-opt-group="${group}"]`)
    await header.click()
    await expect(header).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(1)
    for (const [key, label] of optionsOf[group]) {
      const option = page.locator(`[data-opt-panel="${group}"] [data-opt-key="${key}"]`)
      await expect(option).toBeVisible()
      await expect(option).toContainText(label)
    }
    // 收起，供下一组展开时验证单开
    await header.click()
    await expect(header).toHaveAttribute('aria-expanded', 'false')
  }

  // 旧底部退出按钮已删除：退出登录只保留在「系统设置」二级里
  await expect(page.locator('.user-page__logout')).toHaveCount(0)

  // 单开手风琴：展开 personal 后点 benefits → personal 自动收起
  await page.locator('[data-opt-group="personal"]').click()
  await expect(page.locator('[data-opt-panel="personal"]')).toHaveCount(1)
  await page.locator('[data-opt-group="benefits"]').click()
  await expect(page.locator('[data-opt-panel="benefits"]')).toHaveCount(1)
  await expect(page.locator('[data-opt-panel="personal"]')).toHaveCount(0)

  // 主题三态：头图 background-image 互异且含主题主色（系统设置 → 主题装扮）
  const heroBg = async (): Promise<string> =>
    page.locator('.user-page__profile-card').evaluate((el) => getComputedStyle(el).backgroundImage)
  const orange = await heroBg()
  expect(orange).toContain('linear-gradient')
  expect(orange).toContain('rgb(255, 107, 53)')

  /** 展开指定一级选项栏（已展开则保持不变） */
  const openGroup = async (group: string): Promise<void> => {
    const header = page.locator(`[data-opt-group="${group}"]`)
    if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click()
    await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(1)
  }

  const pickTheme = async (name: string): Promise<void> => {
    await openGroup('system')
    await page.locator('[data-opt-key="theme"]').click()
    await page.locator('.van-action-sheet__item', { hasText: name }).click()
  }
  await pickTheme('清新绿')
  await expect.poll(heroBg).not.toBe(orange)
  const green = await heroBg()
  expect(green).toContain('rgb(7, 193, 96)')

  await pickTheme('深邃蓝')
  await expect.poll(heroBg).not.toBe(green)
  const blue = await heroBg()
  expect(blue).toContain('rgb(59, 130, 246)')
  expect(new Set([orange, green, blue]).size).toBe(3)

  // 回到活力橙（后续用例复用同 context）
  await pickTheme('活力橙')

  // 徽章弹层可达（我的权益 → 我的徽章）
  await openGroup('benefits')
  await page.locator('[data-opt-key="badge"]').click()
  await expect(page.locator('.user-page__badges-grid')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.user-page__badges-grid')).toBeHidden()

  // 会员页 ¥30
  await page.goto('/#/student/user/membership')
  await expect(page.locator('.membership-page')).toContainText('¥30/月')
  const membershipBody = await page.locator('body').innerText()
  expect(membershipBody).not.toContain('9.9')
  expect(membershipBody).toContain('¥30')

  // 主题变量应用到全局（green/blue 已切回 orange）
  expect(errors, errors.join('\n')).toEqual([])
})

test('等级 + 支付经验：新用户 LV1 · 6 档可横滑 · ¥16.00 → +160 经验 · 还差 40', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  // 新用户：LV1 / 0 经验；6 档横滑
  await page.goto('/#/student/level')
  await expect(page.locator('.level-card')).toHaveCount(6)
  await expect(page.locator('.level-page__hero-badge')).toHaveText('LV.1')
  await expect(page.locator('.level-page__rule')).toContainText('每消费 1 元 = 10 经验')
  await expect(page.locator('.level-page__to-next')).toContainText('还差 200 经验')
  const scrollable = await page.locator('.level-page__cards').evaluate((el) => el.scrollWidth > el.clientWidth)
  expect(scrollable).toBe(true)

  // 下单支付 ¥16.00
  const orderId = await createPaidOrder(page)
  await expect(page.getByText(/本单实付 ¥16\.00，\+160 经验 · 当前 LV1（160\/200）/)).toBeVisible({
    timeout: 10_000,
  })

  // 订单详情：本单 +160 经验
  await expect(page.locator('.order-detail__exp')).toContainText('本单 +160 经验')
  await expect(page.locator('.order-detail__exp')).toContainText('¥16.00')

  // localStorage 持久化 rac9-level-v1
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('rac9-level-v1') ?? '{}') as { exp?: number })
  expect(stored.exp).toBe(160)

  // 等级页同步：LV1 已解锁 1 档，还差 40 经验升 LV2
  await page.goto('/#/student/level')
  await expect(page.locator('.level-page__to-next')).toContainText('还差 40 经验')
  await expect(page.locator('.level-card--unlocked')).toHaveCount(1)
  await expect(page.locator('.level-page__log-exp').first()).toContainText('+160 经验')

  // 我的页等级显示
  await page.goto('/#/student/user')
  await expect(page.locator('.user-page__level')).toContainText('LV.1')
  await expect(page.locator('.user-page__level-gap')).toContainText('还差 40 经验升 LV2')

  expect(orderId).toBeGreaterThan(0)
  expect(errors, errors.join('\n')).toEqual([])
})

test('退货：920 RETAIL 申请 → 地址卡 + 5 节点时间轴 → 推进/催办；921 FOOD 无入口', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  // 920：RETAIL 已签收 2 天 → 有入口
  await page.goto('/#/student/order-detail/920')
  const entry = page.locator('.return-entry')
  await expect(entry).toBeVisible({ timeout: 10_000 })
  await expect(entry).toContainText('7天无理由退货')
  await expect(entry).toContainText('剩余 5 天')

  // 申请页：选品/数量/原因/取件方式 → 提交
  await entry.click()
  await expect(page).toHaveURL(/\/student\/return-apply\/920/)
  await expect(page.locator('.return-page')).toContainText('选择退货商品与数量')
  await expect(page.locator('.return-page')).toContainText('退货原因（5 选 1）')
  await expect(page.locator('.return-page')).toContainText('取件方式')
  await expect(page.locator('.return-page')).toContainText('校园便利店退货仓 · 东区物流中心 3 号仓')
  await page.getByRole('button', { name: '提交退货申请' }).click()

  // 详情页：地址卡 + 5 节点时间轴
  await expect(page).toHaveURL(/\/student\/return-detail\//)
  await expect(page.locator('.return-status-node')).toHaveCount(5)
  await expect(page.locator('.return-status-node--active')).toHaveCount(1)
  await expect(page.locator('.return-detail__warehouse')).toContainText('校园便利店退货仓 · 东区物流中心 3 号仓')
  await expect(page.locator('.return-detail__warehouse')).toContainText('021-0000-3001')
  const returnBody = await page.locator('body').innerText()
  expect(returnBody).not.toMatch(/1[3-9]\d{9}/)
  expect(returnBody).toContain('申请已提交')

  // 模拟推进 → 商家审核中（第 2 节点高亮）
  await page.getByRole('button', { name: /模拟推进/ }).click()
  await expect(page.locator('.return-detail__status')).toContainText('商家审核中')
  await expect(page.locator('.return-status-node--active')).toContainText('商家审核')

  // 催办（首次成功 → 冷却中）
  await page.getByRole('button', { name: '催办', exact: true }).click()
  await expect(page.getByRole('button', { name: /催办冷却中/ })).toBeVisible()

  // 撤销入口（APPLIED 后已推进 → 不应出现）
  await expect(page.getByRole('button', { name: '撤销申请' })).toHaveCount(0)

  // 921：FOOD 订单 → 无退货入口 + 替代文案
  await page.goto('/#/student/order-detail/921')
  await expect(page.locator('.order-detail__exp')).toContainText('本单 +160 经验')
  expect(await page.locator('.return-entry').count()).toBe(0)
  await expect(page.locator('.return-hint')).toContainText('食品类不支持无理由退货')

  // 售后页：仅 RETAIL 显示 7 天无理由入口
  await page.goto('/#/student/after-sales/920')
  await expect(page.locator('.aftersale-page__return-entry')).toContainText('7 天无理由退货')
  await page.goto('/#/student/after-sales/921')
  await expect(page.locator('.aftersale-page__return-hint')).toContainText('食品类不支持无理由退货')

  expect(errors, errors.join('\n')).toEqual([])
})

test('地图三处：order-detail / 档口 / track 均有 leaflet 容器且瓦片加载', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  const orderId = await createPaidOrder(page)

  // ① 订单详情常显地图卡（PENDING_ACCEPT 任何状态都有）
  await expect(page.locator('.order-detail .map-card')).toBeVisible()
  await expect.poll(async () => page.locator('.order-detail .leaflet-container').count()).toBeGreaterThanOrEqual(1)
  await waitTiles(page)

  // ② 档口「商家位置」小地图
  await page.goto('/#/student/shop/101')
  await expect(page.locator('.menu-page__map-wrap .map-card')).toBeVisible({ timeout: 10_000 })
  const box = await page.locator('.menu-page__map-wrap .map-card__map').boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(140)
  await expect.poll(async () => page.locator('.menu-page__map-wrap .leaflet-container').count()).toBeGreaterThanOrEqual(1)

  // ③ 配送跟踪页（沿用 v5）
  await page.goto(`/#/student/delivery-track/${orderId}`)
  await expect(page.locator('.track-page__head')).toBeVisible()
  await expect.poll(async () => page.locator('.leaflet-container').count()).toBeGreaterThanOrEqual(1)

  expect(errors, errors.join('\n')).toEqual([])
})

test('智能客服：欢迎 chips ≥4 · 5 类代表问题引用真实数据 · 退款 3 轮 · 转人工', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  const orderId = await createPaidOrder(page)
  expect(orderId).toBeGreaterThan(0)

  await page.goto('/#/student/chat')
  // 欢迎语 + ≥4 快捷问 chips
  await expect(page.locator('.cs-quick-reply').first()).toBeVisible({ timeout: 10_000 })
  expect(await page.locator('.cs-quick-reply').count()).toBeGreaterThanOrEqual(4)

  const input = page.locator('.chat-page__input')
  const bubbles = page.locator('.chat-page__bubble--merchant:not(.chat-page__typing)')
  const lastBotText = async (): Promise<string> => (await bubbles.last().innerText()).trim()
  const ask = async (text: string): Promise<void> => {
    const before = await bubbles.count()
    await input.fill(text)
    await page.getByRole('button', { name: '发送' }).click()
    await expect.poll(async () => bubbles.count(), { timeout: 8_000 }).toBeGreaterThan(before)
  }
  const DATA_RE = /ORD[\w\d]+|¥\d|\d+\s?分钟|\d{2}:\d{2}/

  // ① 订单进度
  await ask('我的订单到哪了')
  let reply = await lastBotText()
  expect(reply).toContain('ORDdemo')
  expect(reply).toContain('¥16.00')
  expect(reply).toMatch(DATA_RE)

  // ② 优惠券
  await ask('优惠券怎么用')
  reply = await lastBotText()
  expect(reply).toMatch(/¥\d/)
  expect(reply).toMatch(DATA_RE)

  // ③ 催单
  await ask('催单')
  reply = await lastBotText()
  expect(reply).toContain('催单')
  expect(reply).toContain('ORDdemo')
  expect(reply).toMatch(/\d+\s?分钟/)

  // ④ 会员 ¥30
  await ask('会员多少钱')
  reply = await lastBotText()
  expect(reply).toContain('¥30.00/月')
  expect(reply).toContain('每月 6 张无门槛券')

  // ⑤ 退款 3 轮：选单 → 选原因 → 工单号
  await ask('怎么退款')
  reply = await lastBotText()
  expect(reply).toContain('请先选择订单')
  const orderChip = page.locator('.cs-quick-reply', { hasText: '订单 ORD' }).first()
  await orderChip.click()
  await expect.poll(async () => (await bubbles.last().innerText()).trim()).toContain('请选择退款原因')
  await page.locator('.cs-quick-reply', { hasText: '少送/漏送' }).first().click()
  await expect.poll(async () => (await bubbles.last().innerText()).trim()).toMatch(/工单号 GD\d+/)
  expect(await lastBotText()).toContain('30 分钟')

  // ⑥ 转人工
  await ask('转人工')
  reply = await lastBotText()
  expect(reply).toMatch(/工单号 GD\d{10}/)
  expect(reply).toContain('30 分钟')

  // 骑手：不出现 11 位手机号
  await ask('联系骑手')
  reply = await lastBotText()
  expect(reply).toContain('隐私号')
  expect(reply).not.toMatch(/1[3-9]\d{9}/)

  expect(errors, errors.join('\n')).toEqual([])
})

test('金额守恒：照烧鸡腿饭 ¥24.30 → 报价/结算/收银台/详情/经验同源；缺 items 4xx', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  // /quotes 缺 items → 4xx（404 由 handler 返回 undefined 映射；走浏览器 fetch 命中 page.route mock）
  const badStatus = await page.evaluate(async () => {
    const res = await fetch('/api/v1/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shopId: 101 }),
    })
    return res.status
  })
  expect(badStatus).toBeGreaterThanOrEqual(400)
  expect(badStatus).toBeLessThan(500)

  // shop101 加购「照烧鸡腿饭 ¥24.30」（非 ¥13 菜品）
  await page.goto('/#/student/shop/101')
  await expect(page.locator('.dish-item').first()).toBeVisible({ timeout: 12_000 })
  await page.waitForTimeout(500)
  const dish = page.locator('.dish-item', { hasText: '照烧鸡腿饭' }).first()
  await expect(dish).toBeVisible()
  await dish.locator('.dish-item__btn--add').click()
  await expect(page.locator('.cart-bar')).toContainText('¥24.30')

  await page.getByRole('button', { name: '去结算' }).click()
  await expect(page).toHaveURL(/\/student\/settle\/101/)
  await page.getByText('请选择交付点').click()
  await page.locator('.point-sheet__item').first().click()

  // 结算：商品小计 24.30、合计 27.30（24.30 + 打包 1 + 配送 2；满 25 减 3 券不适用）
  await expect
    .poll(async () => (await page.locator('.settle-page').innerText()).replace(/\s+/g, ' '), {
      timeout: 12_000,
    })
    .toContain('¥27.30')
  const settleText = (await page.locator('.settle-page').innerText()).replace(/\s+/g, ' ')
  expect(settleText).toContain('商品小计 ¥24.30')
  expect(settleText).not.toContain('商品小计 ¥13.00')

  // 提交 → 收银台 27.30
  await page.getByRole('button', { name: '提交订单' }).click()
  await expect(page).toHaveURL(/\/student\/pay\/\d+/)
  await expect(page.locator('.checkout-page__amount')).toHaveText('27.30')

  await page.getByRole('button', { name: '确认支付' }).click()
  await expect(page).toHaveURL(/\/student\/order-detail\/\d+/)
  // 详情：商品原价 24.30、合计 27.30、经验 +273
  await expect(page.locator('.order-detail')).toContainText('照烧鸡腿饭')
  const detailText = (await page.locator('.order-detail').innerText()).replace(/\s+/g, ' ')
  expect(detailText).toContain('24.30')
  expect(detailText).toContain('27.30')
  await expect(page.locator('.order-detail__exp')).toContainText('本单 +273 经验')
  await expect(page.locator('.order-detail__exp')).toContainText('¥27.30')

  // 主动触发的 /quotes 4xx 校验会产生一条浏览器资源 404 日志（预期内，不计应用报错）
  expect(
    errors.filter((e) => !/Failed to load resource.*404/.test(e)),
    errors.join('\n'),
  ).toEqual([])
})


test('猜你喜欢补位卡：真实 seed SKU（非 90000+ 假项）· 加购价 = 卡面价', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  await page.goto('/#/student/home')
  await expect(page.locator('.home__list').getByText('第一食堂快餐').first()).toBeVisible()
  await page.locator('.home__guess-toggle').click()
  await expect
    .poll(async () => page.locator('.guess-like__card').count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(6)
  await page.waitForTimeout(400)

  const cards = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.guess-like__card')).map((el) => ({
      name: el.querySelector('.guess-like__name')?.textContent?.trim() ?? '',
      text: (el as HTMLElement).innerText.replace(/\s+/g, ' '),
      hasAdd: !!el.querySelector('.guess-like__add'),
    })),
  )
  expect(cards.length).toBeGreaterThanOrEqual(6)
  expect(cards.every((c) => c.hasAdd)).toBe(true)

  // 取最后一张（补齐卡）加购
  const pad = cards[cards.length - 1]!
  const priceMatch = pad.text.match(/¥(\d+(?:\.\d+)?)/)
  expect(priceMatch, `卡面含价格: ${pad.text}`).not.toBeNull()
  const cardPriceCents = Math.round(Number(priceMatch![1]) * 100)
  await page.locator('.guess-like__card').last().locator('.guess-like__add').click()
  await expect
    .poll(async () => page.evaluate(() => (JSON.parse(localStorage.getItem('campus_delivery_cart') ?? '[]') as unknown[]).length), { timeout: 8_000 })
    .toBeGreaterThanOrEqual(1)

  const cart = await page.evaluate(() => {
    const raw = localStorage.getItem('campus_delivery_cart') ?? '[]'
    return JSON.parse(raw) as Array<{ skuId: number; productName?: string; priceCents: number; shopId: number }>
  })
  expect(cart.length).toBeGreaterThanOrEqual(1)
  const line = cart[cart.length - 1]!
  expect(line.skuId).toBeLessThan(90000)
  expect(line.priceCents).toBe(cardPriceCents)

  // 对照 seed：该 skuId 真实存在且价格一致
  const allSkus = getV6Shops().flatMap((s) =>
    s.products.flatMap((p) => p.skus.map((k) => ({ skuId: k.id, priceCents: k.priceCents, name: p.name, shop: s.name }))),
  )
  const hit = allSkus.find((x) => x.skuId === line.skuId)
  expect(hit, `skuId ${line.skuId} 必须存在于 seed`).toBeDefined()
  expect(hit!.priceCents).toBe(cardPriceCents)
  expect(hit!.priceCents).toBe(line.priceCents)

  expect(errors, errors.join('\n')).toEqual([])
})
