import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * v10 我的页「多层选项框」三方案原型 E2E（scheme=A 手风琴 / B 一级 Tabs / C 手风琴网格）
 *
 * 三套方案的信息架构一致（6 个一级 + 17 个可点项），只比较呈现与交互形态：
 * ① 6 个一级文案正确（我的消息 / 邀请有奖 / 个人信息 / 我的权益 / 记录与服务 / 系统设置）；
 * ② 4 个分组下各有其预期二级 key（personal 4 / benefits 3 / records 5 / system 3）；
 * ③ 我的消息 / 邀请有奖为独立一级（A/C 不在任何 [data-opt-panel] 内；B 有独立 [data-opt-tab] 且 Tab 内 CTA 直达）；
 * ④ 展开 / 单开手风琴 / 切 Tab（含键盘 ← →）行为；
 * ⑤ 17 个 key 逐一可点 → 落到正确路由或弹层（弹层 Esc 关闭）；退出登录确认后回 /login；
 * ⑥ 390×844 无横向溢出、文字不溢出、无 console error / pageerror。
 *
 * 注意：Playwright 默认 viewport 为 iPhone 13（390×664），此处统一用 390×844 对齐设计验收稿。
 */
test.use({ viewport: { width: 390, height: 844 } })

type Scheme = 'A' | 'B' | 'C'
type GroupKey = 'personal' | 'benefits' | 'records' | 'system'
type TopKey = 'message' | 'invite' | GroupKey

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

/** 6 个一级（顺序即页面/ Tabs 顺序） */
const TOP_LEVEL: { key: TopKey; label: string }[] = [
  { key: 'message', label: '我的消息' },
  { key: 'invite', label: '邀请有奖' },
  { key: 'personal', label: '个人信息' },
  { key: 'benefits', label: '我的权益' },
  { key: 'records', label: '记录与服务' },
  { key: 'system', label: '系统设置' },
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

/** 直达路由的 13 个 key */
const ROUTE_OF: Record<string, string> = {
  message: '/student/message-center',
  invite: '/student/invite',
  profile: '/student/user/profile-edit',
  address: '/student/user/address-list',
  preference: '/student/user/preference',
  phrases: '/student/user/phrases',
  coupons: '/student/user/coupons',
  membership: '/student/user/membership',
  footprint: '/student/history',
  group: '/student/group',
  'review-square': '/student/review-square',
  ticket: '/student/support-ticket',
  chat: '/student/chat',
}

/** 17 个 key 全清单（供总数断言） */
const ALL_KEYS: string[] = [
  'message',
  'invite',
  ...GROUP_KEYS.flatMap((group) => GROUP_OPTIONS[group].map((opt) => opt.key)),
]

/** 进入我的页并确认方案生效 */
async function gotoUser(page: Page, scheme: Scheme): Promise<void> {
  await page.goto(`/#/student/user?scheme=${scheme}`)
  await expect(page.locator('.user-page')).toHaveAttribute('data-scheme', scheme)
  await expect(page.locator('.user-page__profile-card')).toBeVisible()
  await expect(page.locator('.user-page__list')).toBeVisible()
}

/** 展开某个一级分组：A/C 点手风琴 header；B 切到对应 Tab */
async function openGroup(page: Page, scheme: Scheme, group: GroupKey): Promise<void> {
  if (scheme === 'B') {
    await page.locator(`[data-opt-tab="${group}"]`).click()
    await expect(page.locator(`[data-opt-tab="${group}"]`)).toHaveAttribute(
      'data-opt-tab-active',
      'true',
    )
    await expect(page.locator(`[data-opt-tab-panel="${group}"]`)).toHaveCount(1)
    return
  }
  const header = page.locator(`[data-opt-group="${group}"]`)
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click()
  await expect(header).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(1)
}

/** 触发独立一级（我的消息 / 邀请有奖）：B 先切到对应 Tab 再点 CTA */
async function openTop(page: Page, scheme: Scheme, key: 'message' | 'invite'): Promise<void> {
  if (scheme === 'B') {
    await page.locator(`[data-opt-tab="${key}"]`).click()
    await expect(page.locator(`[data-opt-tab-panel="${key}"]`)).toHaveCount(1)
  }
  await expect(page.locator(`[data-opt-key="${key}"]`)).toHaveCount(1)
}

/** 无横向溢出 / 选项元素文字不溢出 */
async function expectNoOverflow(page: Page): Promise<void> {
  const report = await page.evaluate(() => {
    const doc = document.documentElement
    const bad: string[] = []
    document
      .querySelectorAll<HTMLElement>('[data-opt-key], [data-opt-group], [data-opt-tab]')
      .forEach((el) => {
        if (el.scrollWidth > el.clientWidth + 1) {
          bad.push(`${el.tagName}:${el.className}:${el.textContent?.trim().slice(0, 12)}`)
        }
      })
    return {
      docScrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      bad,
    }
  })
  expect(
    report.docScrollWidth,
    `页面横向溢出：${report.docScrollWidth} > ${report.clientWidth}`,
  ).toBeLessThanOrEqual(report.clientWidth)
  expect(report.bad, `选项文字溢出：${report.bad.join(' | ')}`).toEqual([])
}

/** 三套方案共用的验证主体 */
async function verifyScheme(page: Page, scheme: Scheme): Promise<void> {
  await gotoUser(page, scheme)

  // ── ④-a 初始默认态（页面刚挂载时断言） ──
  if (scheme === 'B') {
    // 6 个一级 Tab，默认选中「个人信息」
    await expect(page.locator('[data-opt-tab]')).toHaveCount(6)
    await expect(page.locator('[data-opt-tab="personal"]')).toHaveAttribute(
      'data-opt-tab-active',
      'true',
    )
    await expect(page.locator('[data-opt-tab-panel="personal"]')).toHaveCount(1)
    // DOM 里只有当前 Tab 的 data-opt-key（避免脚本误点隐藏元素）
    await expect(page.locator('[data-opt-key]')).toHaveCount(4)
    await expect(page.locator('[data-opt-key="profile"]')).toBeVisible()
  } else {
    // 4 个可折叠一级，默认全部收起
    await expect(page.locator('[data-opt-group]')).toHaveCount(4)
    for (const group of GROUP_KEYS) {
      await expect(page.locator(`[data-opt-group="${group}"]`)).toHaveAttribute(
        'aria-expanded',
        'false',
      )
      await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(0)
    }
  }

  // ── ① 6 个一级都在，文案正确 ──
  for (const top of TOP_LEVEL) {
    if (top.key === 'message' || top.key === 'invite') {
      if (scheme === 'B') {
        await expect(page.locator(`[data-opt-tab="${top.key}"]`)).toContainText(top.label)
      } else {
        const card = page.locator(`[data-opt-key="${top.key}"]`)
        await expect(card).toHaveCount(1)
        await expect(card).toContainText(top.label)
        // ③ 独立一级：不在任何折叠面板内，也不是折叠一级
        await expect(card.locator('xpath=ancestor::*[@data-opt-panel]')).toHaveCount(0)
        await expect(card.locator('xpath=ancestor::*[@data-opt-group]')).toHaveCount(0)
      }
    } else if (scheme === 'B') {
      await expect(page.locator(`[data-opt-tab="${top.key}"]`)).toContainText(top.label)
    } else {
      await expect(page.locator(`[data-opt-group="${top.key}"]`)).toContainText(top.label)
    }
  }

  // ── ② 4 个分组下各有其二级 key（逐组展开断言 key + 文案；A/C 断完即收起） ──
  for (const group of GROUP_KEYS) {
    await openGroup(page, scheme, group)
    for (const opt of GROUP_OPTIONS[group]) {
      const option = page.locator(`[data-opt-key="${opt.key}"]`)
      await expect(option).toHaveCount(1)
      await expect(option).toContainText(opt.label)
    }
    if (scheme !== 'B') {
      await page.locator(`[data-opt-group="${group}"]`).click()
      await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(0)
    }
  }

  // ── ④-b 展开 / 单开手风琴 / 切 Tab 行为 ──
  if (scheme === 'B') {
    // 切到「记录与服务」Tab → 只渲染该组 5 个 key
    await openGroup(page, scheme, 'records')
    await expect(page.locator('[data-opt-tab-panel="personal"]')).toHaveCount(0)
    await expect(page.locator('[data-opt-key]')).toHaveCount(5)
    await expect(page.locator('[data-opt-key="footprint"]')).toBeVisible()
    await expect(page.locator('[data-opt-key="profile"]')).toHaveCount(0)

    // 键盘 ← / → 切 Tab：personal → benefits
    await page.locator('[data-opt-tab="personal"]').click()
    await expect(page.locator('[data-opt-tab-panel="personal"]')).toHaveCount(1)
    await page.locator('[data-opt-tab="personal"]').focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('[data-opt-tab="benefits"]')).toHaveAttribute(
      'data-opt-tab-active',
      'true',
    )
    await expect(page.locator('[data-opt-tab-panel="benefits"]')).toHaveCount(1)
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('[data-opt-tab="personal"]')).toHaveAttribute(
      'data-opt-tab-active',
      'true',
    )
  } else {
    // 点一级 header → 展开该组
    await page.locator('[data-opt-group="personal"]').click()
    await expect(page.locator('[data-opt-group="personal"]')).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await expect(page.locator('[data-opt-panel="personal"]')).toHaveCount(1)
    // 单开：点另一个一级 → 前一个自动收起，任意时刻最多 1 个面板
    await page.locator('[data-opt-group="records"]').click()
    await expect(page.locator('[data-opt-panel="records"]')).toHaveCount(1)
    await expect(page.locator('[data-opt-panel]')).toHaveCount(1)
    await expect(page.locator('[data-opt-panel="personal"]')).toHaveCount(0)
    await expect(page.locator('[data-opt-group="personal"]')).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    // 再点已展开的一级 → 收起
    await page.locator('[data-opt-group="records"]').click()
    await expect(page.locator('[data-opt-panel="records"]')).toHaveCount(0)
    await expect(page.locator('[data-opt-group="records"]')).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  }

  // ── ⑤ 13 个路由 key：逐一从我的页点进去 → 落到正确路由 ──
  for (const key of ['message', 'invite']) {
    await gotoUser(page, scheme)
    await openTop(page, scheme, key as 'message' | 'invite')
    await page.locator(`[data-opt-key="${key}"]`).click()
    await expect(page).toHaveURL(new RegExp(ROUTE_OF[key]!.replace(/\//g, '\\/')))
  }
  for (const group of GROUP_KEYS) {
    for (const opt of GROUP_OPTIONS[group]) {
      const path = ROUTE_OF[opt.key]
      if (!path) continue
      await gotoUser(page, scheme)
      await openGroup(page, scheme, group)
      await page.locator(`[data-opt-key="${opt.key}"]`).click()
      await expect(page).toHaveURL(new RegExp(path.replace(/\//g, '\\/')))
    }
  }

  // ── ⑤ 3 个弹层 key：能开能 Esc 关 ──
  await gotoUser(page, scheme)
  await openGroup(page, scheme, 'benefits')
  await page.locator('[data-opt-key="badge"]').click()
  await expect(page.locator('.user-page__badges-grid')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.user-page__badges-grid')).toBeHidden()

  await openGroup(page, scheme, 'system')
  await page.locator('[data-opt-key="theme"]').click()
  await expect(page.locator('.van-action-sheet')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.van-action-sheet')).toBeHidden()

  await page.locator('[data-opt-key="settings"]').click()
  await expect(page.getByText('重置演示数据（等级 / 退货 / 主题）')).toBeVisible()
  await expect(page.locator('.user-page__sheet-title', { hasText: '设置' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('重置演示数据（等级 / 退货 / 主题）')).toBeHidden()

  // ── ⑥ 溢出检查（展开态下也检查） ──
  await openGroup(page, scheme, 'records')
  await expectNoOverflow(page)

  // ── ⑤ 第 17 个 key：退出登录 → 确认弹窗 → 回 /login（放最后，会话被清） ──
  await gotoUser(page, scheme)
  await openGroup(page, scheme, 'system')
  await page.locator('[data-opt-key="logout"]').click()
  await expect(page.locator('.van-dialog')).toContainText('确定退出当前账号吗？')
  await page.locator('.van-dialog__confirm').click()
  await expect(page).toHaveURL(/\/login/)
}

test('方案A 手风琴：6 个一级 + 17 个 key 全可达 + 单开手风琴 + 消息/邀请独立一级', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  await verifyScheme(page, 'A')
  expect(ALL_KEYS.length).toBe(17)
  expect(errors, errors.join('\n')).toEqual([])
})

test('方案B 一级 Tabs：6 个 Tab + 当前 Tab 二级行 + 消息/邀请 Tab 内 CTA 直达', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  await verifyScheme(page, 'B')
  expect(ALL_KEYS.length).toBe(17)
  expect(errors, errors.join('\n')).toEqual([])
})

test('方案C 手风琴网格：6 个一级 + 17 个 key 全可达 + 2 列宫格 + 消息/邀请并排独立卡', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  await verifyScheme(page, 'C')
  expect(ALL_KEYS.length).toBe(17)
  expect(errors, errors.join('\n')).toEqual([])
})

test('原型切换：默认无 query 回落 A · 底部开关可切 B/C · data-scheme 同步', async ({ page }) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  // 无 scheme → 默认 A
  await page.goto('/#/student/user')
  await expect(page.locator('.user-page')).toHaveAttribute('data-scheme', 'A')
  await expect(page.locator('[data-opt-group]')).toHaveCount(4)

  // 非法 scheme → 回落 A
  await page.goto('/#/student/user?scheme=X')
  await expect(page.locator('.user-page')).toHaveAttribute('data-scheme', 'A')

  // 页面内切换开关：A → B → C
  await page.locator('[data-scheme-switch="B"]').click()
  await expect(page.locator('.user-page')).toHaveAttribute('data-scheme', 'B')
  await expect(page.locator('[data-opt-tab]')).toHaveCount(6)
  await page.locator('[data-scheme-switch="C"]').click()
  await expect(page.locator('.user-page')).toHaveAttribute('data-scheme', 'C')
  await expect(page.locator('[data-opt-group]')).toHaveCount(4)
  await page.locator('[data-scheme-switch="A"]').click()
  await expect(page.locator('.user-page')).toHaveAttribute('data-scheme', 'A')

  // 三套方案首屏（390×844 / 360×800）无横向溢出
  for (const size of [
    { width: 390, height: 844 },
    { width: 360, height: 800 },
  ]) {
    await page.setViewportSize(size)
    for (const scheme of ['A', 'B', 'C'] as Scheme[]) {
      await page.goto(`/#/student/user?scheme=${scheme}`)
      await expect(page.locator('.user-page')).toHaveAttribute('data-scheme', scheme)
      await expectNoOverflow(page)
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })

  expect(errors, errors.join('\n')).toEqual([])
})
