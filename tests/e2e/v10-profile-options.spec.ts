import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * v10 我的页「多层选项框」定稿 E2E（方案 A · 手风琴列表）
 *
 * 方案选优背景：200 模拟用户（固定种子 + 真实 dist）三方案对比，A 手风琴综合 0.8126 胜出
 * （B 一级 Tabs 0.7929 / C 手风琴网格 0.7828），报告见 deliverables/qa-acceptance/v10/sim/sim-report.md。
 * 定稿信息架构 = 6 个一级（我的消息 / 邀请有奖 独立一级 + 个人信息 / 我的权益 / 记录与服务 / 系统设置 4 个折叠一级）
 * + 17 个可点项（15 旧入口 + 个人资料 + 退出登录）。
 *
 * 用例：
 * 1. 结构：2 独立卡 + 4 折叠一级（标题 + 一级副标 + aria-expanded=false）+ 无原型残留
 *    （v11：右侧「共 N 项」已按用户要求删除 → 断言 .opt-group__summary 计数 0、header 内无 /共 N 项/）
 * 2. 17 个 key 映射：消息/邀请为独立一级（不在任何面板内）+ 4 组二级 key 与文案
 * 3. 手风琴交互：单开 / 再点收起 / aria-expanded 同步 / 列表高度随展开收起变化
 * 4. 13 个路由 key 逐一从我的页点进去落到正确路由
 * 5. 3 个弹层 key 能开能 Esc 关 + 退出登录确认后回 /login
 * 5b. 我的消息默认 2 条演示未读（R3 O-3）→ 消息中心「全部已读」→ 返回「全部已读」+ 底栏红点消失 +
 *     刷新保持 + 清空（[]）不重种 + 不同 userId 键隔离
 * 6. 兼容与版式：?scheme=B|C 仍渲染 A、无切换开关 / Tab 残留；390×844 与 360×800 无横向溢出、
 *    一级副标不裁切、二级行触控高 ≥44px（R3 QA-01）、最后一项可完整滚出底部导航
 *
 * 注意：Playwright 默认 viewport 为 iPhone 13（390×664），此处统一用 390×844 对齐设计验收稿。
 */
test.use({ viewport: { width: 390, height: 844 } })

type GroupKey = 'personal' | 'benefits' | 'records' | 'system'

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

/** 4 个折叠一级（名称 + 一级副标；v11 已删除右侧「共 N 项」摘要） */
const GROUPS: { key: GroupKey; label: string; desc: string }[] = [
  { key: 'personal', label: '个人信息', desc: '资料 · 地址 · 偏好 · 短语' },
  { key: 'benefits', label: '我的权益', desc: '优惠券 · 会员 · 徽章' },
  { key: 'records', label: '记录与服务', desc: '足迹 · 拼单 · 晒单 · 工单 · 客服' },
  { key: 'system', label: '系统设置', desc: '主题 · 通用 · 退出' },
]

const GROUP_KEYS: GroupKey[] = ['personal', 'benefits', 'records', 'system']

/** 4 个一级分组下的二级选项（key + 文案） */
const GROUP_OPTIONS: Record<GroupKey, { key: string; label: string }[]> = {
  personal: [
    { key: 'profile', label: '个人资料' },
    { key: 'address', label: '我的地址' },
    { key: 'preference', label: '口味偏好' },
    { key: 'phrases', label: '快捷短语' },
  ],
  benefits: [
    { key: 'coupons', label: '我的优惠券' },
    { key: 'membership', label: '会员中心' },
    { key: 'badge', label: '我的徽章' },
  ],
  records: [
    { key: 'footprint', label: '我的足迹' },
    { key: 'group', label: '我的拼单' },
    { key: 'review-square', label: '晒单广场' },
    { key: 'ticket', label: '服务工单' },
    { key: 'chat', label: '智能客服' },
  ],
  system: [
    { key: 'theme', label: '主题装扮' },
    { key: 'settings', label: '通用设置' },
    { key: 'logout', label: '退出登录' },
  ],
}

/** 直达路由的 13 个 key（其余 3 个弹层 + 1 个退出登录） */
const ROUTE_KEYS: { key: string; group: GroupKey | 'top'; path: string }[] = [
  { key: 'message', group: 'top', path: '/student/message-center' },
  { key: 'invite', group: 'top', path: '/student/invite' },
  { key: 'profile', group: 'personal', path: '/student/user/profile-edit' },
  { key: 'address', group: 'personal', path: '/student/user/address-list' },
  { key: 'preference', group: 'personal', path: '/student/user/preference' },
  { key: 'phrases', group: 'personal', path: '/student/user/phrases' },
  { key: 'coupons', group: 'benefits', path: '/student/user/coupons' },
  { key: 'membership', group: 'benefits', path: '/student/user/membership' },
  { key: 'footprint', group: 'records', path: '/student/history' },
  { key: 'group', group: 'records', path: '/student/group' },
  { key: 'review-square', group: 'records', path: '/student/review-square' },
  { key: 'ticket', group: 'records', path: '/student/support-ticket' },
  { key: 'chat', group: 'records', path: '/student/chat' },
]

/** 进我的页（可带 query，用于验证 ?scheme=B|C 兼容） */
async function gotoUser(page: Page, query = ''): Promise<void> {
  await page.goto(`/#/student/user${query}`)
  await expect(page.locator('.user-page')).toHaveAttribute('data-scheme', 'A')
  await expect(page.locator('.user-page__profile-card')).toBeVisible()
  await expect(page.locator('.user-page__list')).toBeVisible()
}

/** 展开某个折叠一级（已展开则保持） */
async function openGroup(page: Page, group: GroupKey): Promise<void> {
  const header = page.locator(`[data-opt-group="${group}"]`)
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click()
  await expect(header).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(1)
}

/** 无横向溢出 / 选项元素文字不溢出 */
async function expectNoOverflow(page: Page): Promise<void> {
  const report = await page.evaluate(() => {
    const doc = document.documentElement
    const bad: string[] = []
    const selectors = [
      '[data-opt-key]',
      '[data-opt-group]',
      '.opt-group__title',
      '.opt-group__desc',
    ].join(', ')
    document.querySelectorAll<HTMLElement>(selectors).forEach((el) => {
      if (el.scrollWidth > el.clientWidth + 1) {
        bad.push(`${el.className}:${el.textContent?.trim().slice(0, 14)}`)
      }
    })
    return { docScrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, bad }
  })
  expect(
    report.docScrollWidth,
    `页面横向溢出：${report.docScrollWidth} > ${report.clientWidth}`,
  ).toBeLessThanOrEqual(report.clientWidth)
  expect(report.bad, `选项文字溢出：${report.bad.join(' | ')}`).toEqual([])
}

test('v10 结构：2 独立卡 + 4 折叠一级（标题/副标/默认收起/无共 N 项）+ 无原型切换残留', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  await gotoUser(page)

  // 我的页 4 区块仍在
  await expect(page.locator('.user-page__profile-card')).toHaveCount(1)
  await expect(page.locator('.user-page__assets')).toHaveCount(1)
  await expect(page.locator('.user-page__member')).toHaveCount(1)
  await expect(page.locator('.user-page__list')).toHaveCount(1)
  await expect(page.locator('.user-page__asset')).toHaveCount(4)

  // ① 独立一级卡：我的消息 / 邀请有奖
  const messageCard = page.locator('[data-opt-key="message"]')
  await expect(messageCard).toBeVisible()
  await expect(messageCard).toContainText('我的消息')
  await expect(messageCard).toContainText('订单进度 · 拼单邀请 · 券到期提醒')
  // R3 O-3：首次进入默认种 2 条演示未读 → 红标「未读 2 条」
  const badge = messageCard.locator('.user-page__opt-badge')
  await expect(badge).toBeVisible()
  await expect(badge).toHaveText('未读 2 条')
  await expect(badge).toHaveClass(/user-page__opt-badge--active/)

  const inviteCard = page.locator('[data-opt-key="invite"]')
  await expect(inviteCard).toBeVisible()
  await expect(inviteCard).toContainText('邀请有奖')
  await expect(inviteCard).toContainText('邀请好友 · 双方各得 3 元券包')

  // ② 4 个折叠一级：标题 + 一级副标 + 默认全部收起；v11 起右侧不再有「共 N 项」
  await expect(page.locator('[data-opt-group]')).toHaveCount(4)
  await expect(page.locator('.opt-group__summary')).toHaveCount(0)
  for (const group of GROUPS) {
    const header = page.locator(`[data-opt-group="${group.key}"]`)
    await expect(header).toContainText(group.label)
    await expect(header).toContainText(group.desc)
    await expect(header).not.toContainText(/共\s*\d+\s*项/)
    await expect(header).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator(`[data-opt-panel="${group.key}"]`)).toHaveCount(0)
  }

  // 一级顺序：消息 → 邀请 → 个人信息 → 我的权益 → 记录与服务 → 系统设置
  const order = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLElement>(
        '[data-opt-key="message"], [data-opt-key="invite"], [data-opt-group]',
      ),
    ).map((el) => el.getAttribute('data-opt-key') ?? el.getAttribute('data-opt-group')),
  )
  expect(order).toEqual(['message', 'invite', 'personal', 'benefits', 'records', 'system'])

  // 原型阶段残留全部清掉（无切换开关 / 无 Tab / 无旧底部退出按钮）
  await expect(page.locator('[data-scheme-switch]')).toHaveCount(0)
  await expect(page.locator('[data-opt-tab]')).toHaveCount(0)
  await expect(page.locator('.user-page__logout')).toHaveCount(0)

  expect(errors, errors.join('\n')).toEqual([])
})

test('v10 17 个 key：消息/邀请为独立一级 + 4 组二级 key 与文案映射齐全', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  await gotoUser(page)

  // 我的消息 / 邀请有奖：不在任何折叠面板内，也不是折叠一级
  for (const key of ['message', 'invite']) {
    const card = page.locator(`[data-opt-key="${key}"]`)
    await expect(card).toHaveCount(1)
    await expect(card.locator('xpath=ancestor::*[@data-opt-panel]')).toHaveCount(0)
    await expect(card.locator('xpath=ancestor::*[@data-opt-group]')).toHaveCount(0)
  }

  // 4 组二级 key + 文案（逐组展开断言，断完收起）
  let count = 2
  for (const group of GROUP_KEYS) {
    await openGroup(page, group)
    for (const opt of GROUP_OPTIONS[group]) {
      const option = page.locator(`[data-opt-key="${opt.key}"]`)
      await expect(option).toHaveCount(1)
      await expect(option).toContainText(opt.label)
    }
    count += GROUP_OPTIONS[group].length
    await page.locator(`[data-opt-group="${group}"]`).click()
    await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(0)
  }
  // 17 个可点项 = 独立 2 + personal 4 + benefits 3 + records 5 + system 3
  expect(count).toBe(17)

  expect(errors, errors.join('\n')).toEqual([])
})

test('v10 手风琴交互：单开 / 再点收起 / aria-expanded 同步 / 列表高度随展开变化', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  await gotoUser(page)
  const listHeight = async (): Promise<number> =>
    page.locator('.user-page__list').evaluate((el) => el.getBoundingClientRect().height)
  const collapsedHeight = await listHeight()

  // 展开 personal
  await openGroup(page, 'personal')
  await expect(page.locator('[data-opt-panel]')).toHaveCount(1)
  await expect(page.locator('[data-opt-key="profile"]')).toBeVisible()
  const openedHeight = await listHeight()
  expect(openedHeight).toBeGreaterThan(collapsedHeight + 100)

  // 单开：点另一个一级 → 前一个自动收起，任意时刻最多 1 个面板
  await page.locator('[data-opt-group="records"]').click()
  await expect(page.locator('[data-opt-panel="records"]')).toHaveCount(1)
  await expect(page.locator('[data-opt-panel]')).toHaveCount(1)
  await expect(page.locator('[data-opt-panel="personal"]')).toHaveCount(0)
  await expect(page.locator('[data-opt-group="personal"]')).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('[data-opt-group="records"]')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('[data-opt-key="chat"]')).toBeVisible()

  // 再点已展开的一级 → 收起，高度回落
  await page.locator('[data-opt-group="records"]').click()
  await expect(page.locator('[data-opt-panel="records"]')).toHaveCount(0)
  await expect(page.locator('[data-opt-group="records"]')).toHaveAttribute('aria-expanded', 'false')
  const reClosedHeight = await listHeight()
  expect(Math.abs(reClosedHeight - collapsedHeight)).toBeLessThan(2)

  expect(errors, errors.join('\n')).toEqual([])
})

test('v10 13 个路由 key：逐一从我的页点进去落到正确路由', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  for (const item of ROUTE_KEYS) {
    await gotoUser(page)
    if (item.group !== 'top') await openGroup(page, item.group)
    const option = page.locator(`[data-opt-key="${item.key}"]`)
    await expect(option).toHaveCount(1)
    await option.click()
    await expect(page).toHaveURL(new RegExp(item.path.replace(/\//g, '\\/')))
  }
  expect(ROUTE_KEYS.length).toBe(13)

  expect(errors, errors.join('\n')).toEqual([])
})

test('v10 弹层与退出：徽章/主题/设置能开能 Esc 关 · 退出登录确认后回 /login', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  await gotoUser(page)

  // 我的徽章弹层
  await openGroup(page, 'benefits')
  await page.locator('[data-opt-key="badge"]').click()
  await expect(page.locator('.user-page__badges-grid')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.user-page__badges-grid')).toBeHidden()

  // 主题装扮 action sheet
  await openGroup(page, 'system')
  await page.locator('[data-opt-key="theme"]').click()
  await expect(page.locator('.van-action-sheet')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.van-action-sheet')).toBeHidden()

  // 通用设置弹层（含重置演示数据）
  await page.locator('[data-opt-key="settings"]').click()
  await expect(page.getByText('重置演示数据（等级 / 退货 / 主题）')).toBeVisible()
  await expect(page.locator('.user-page__sheet-title', { hasText: '设置' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('重置演示数据（等级 / 退货 / 主题）')).toBeHidden()

  // 退出登录（第 17 个 key）：确认弹窗 → /login（放最后，清会话）
  await openGroup(page, 'system')
  await page.locator('[data-opt-key="logout"]').click()
  await expect(page.locator('.van-dialog')).toContainText('确定退出当前账号吗？')
  await page.locator('.van-dialog__confirm').click()
  await expect(page).toHaveURL(/\/login/)

  expect(errors, errors.join('\n')).toEqual([])
})

test('v10 我的消息默认 2 条未读：消息中心全部已读 → 返回全部已读/红点消失 → 清空不重种 · userId 隔离', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  // 进入学生区即装载消息：底栏「我的」红点（未读 2）
  await expect(page.locator('.app-tabbar__dot')).toHaveCount(1)

  await gotoUser(page)
  const badge = page.locator('[data-opt-key="message"] .user-page__opt-badge')
  await expect(badge).toHaveText('未读 2 条')
  await expect(badge).toHaveClass(/user-page__opt-badge--active/)

  // 我的消息 → 消息中心：2 条种子消息均为未读
  await page.locator('[data-opt-key="message"]').click()
  await expect(page).toHaveURL(/\/student\/message-center/)
  await expect(page.locator('.message-center__item')).toHaveCount(2)
  await expect(page.locator('.message-center__item--unread')).toHaveCount(2)
  await expect(page.locator('.message-center__list')).toContainText('订单已送达')
  await expect(page.locator('.message-center__list')).toContainText('优惠券即将到期')

  // 全部已读：确认弹窗 → 未读样式清零 + 按钮消失
  await page.getByRole('button', { name: '全部已读' }).click()
  await expect(page.locator('.van-dialog')).toContainText('将 2 条未读消息标记为已读？')
  await page.locator('.van-dialog__confirm').click()
  await expect(page.locator('.message-center__item--unread')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '全部已读' })).toHaveCount(0)

  // 回我的页：灰标「全部已读」+ 底栏红点消失
  await page.goto('/#/student/user')
  await expect(badge).toHaveText('全部已读')
  await expect(badge).not.toHaveClass(/user-page__opt-badge--active/)
  await expect(page.locator('.app-tabbar__dot')).toHaveCount(0)

  // 刷新保持已读（不再重新种）
  await page.reload()
  await expect(badge).toHaveText('全部已读')
  await expect(page.locator('.app-tabbar__dot')).toHaveCount(0)

  // 清空（写入 []）后刷新不再重新种：消息中心空态
  await page.evaluate(() => localStorage.setItem('campus_delivery_messages_1', '[]'))
  await page.goto('/#/student/message-center')
  await page.reload()
  await expect(page.locator('.message-center__item')).toHaveCount(0)
  await expect(page.getByText('暂无消息')).toBeVisible()

  // 不同 userId 键隔离：给 userId=2 写 1 条未读，不影响当前用户（仍全部已读、无红点）
  await page.evaluate(() => {
    const other = [
      {
        id: 'other-user-1',
        type: 'system',
        title: '别人的消息',
        body: '仅属于 userId=2',
        read: false,
        createdAt: new Date().toISOString(),
      },
    ]
    localStorage.setItem('campus_delivery_messages_2', JSON.stringify(other))
  })
  await page.goto('/#/student/user')
  await page.reload()
  await expect(badge).toHaveText('全部已读')
  await expect(page.locator('.app-tabbar__dot')).toHaveCount(0)

  expect(errors, errors.join('\n')).toEqual([])
})

test('v10 兼容与版式：?scheme=B|C 仍渲染 A · 390/360 无溢出 · 副标不裁切 · 末项可滚出底栏', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  // 阶段 1 的 ?scheme=B / ?scheme=C 链接仍一律渲染定稿方案 A（不报错、无 Tab / 切换开关残留）
  for (const query of ['?scheme=B', '?scheme=C', '?scheme=A']) {
    await gotoUser(page, query)
    await expect(page.locator('[data-opt-group]')).toHaveCount(4)
    await expect(page.locator('[data-opt-key="message"]')).toBeVisible()
    await expect(page.locator('[data-opt-key="invite"]')).toBeVisible()
    await expect(page.locator('[data-opt-tab]')).toHaveCount(0)
    await expect(page.locator('[data-scheme-switch]')).toHaveCount(0)
  }

  // 390×844 与 360×800：无横向溢出、一级副标不裁切（收起态 + 展开态）
  for (const size of [
    { width: 390, height: 844 },
    { width: 360, height: 800 },
  ]) {
    await page.setViewportSize(size)
    await gotoUser(page)
    await expectNoOverflow(page)
    for (const group of GROUPS) {
      const desc = page.locator(`[data-opt-group="${group.key}"] .opt-group__desc`)
      await expect(desc).toBeVisible()
      await expect(desc).toHaveText(group.desc)
    }
    await openGroup(page, 'records')
    await expectNoOverflow(page)
    // R3 QA-01：二级行触控高 ≥44px（390 → ~50px、360 → ~46px；px→vw 后仍高于触控下限）
    const rows = page.locator('[data-opt-panel="records"] [data-opt-key]')
    await expect(rows).toHaveCount(5)
    for (let i = 0; i < 5; i += 1) {
      const box = await rows.nth(i).boundingBox()
      expect(box?.height ?? 0, `第 ${i + 1} 条二级行高 @${size.width}×${size.height}`).toBeGreaterThanOrEqual(44)
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })

  // 最后一级可完整滚出底部导航（底栏不遮挡最后一项 退出登录）
  await gotoUser(page)
  await openGroup(page, 'system')
  await page.locator('[data-opt-key="logout"]').scrollIntoViewIfNeeded()
  const covered = await page.evaluate(() => {
    const item = document.querySelector<HTMLElement>('[data-opt-key="logout"]')
    const tabbar = document.querySelector<HTMLElement>('.app-tabbar')
    if (!item || !tabbar) return null
    return {
      itemBottom: item.getBoundingClientRect().bottom,
      tabbarTop: tabbar.getBoundingClientRect().top,
    }
  })
  expect(covered, '未找到退出登录项或底部导航').not.toBeNull()
  expect(covered!.itemBottom).toBeLessThanOrEqual(covered!.tabbarTop + 1)

  expect(errors, errors.join('\n')).toEqual([])
})
