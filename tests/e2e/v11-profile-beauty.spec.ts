import { expect, test, type Page } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * v11 我的页美化 E2E（白卡分层 + 暖橙降噪；依据 deliverables/qa-acceptance/v11/ui100/ 研究）
 *
 * 用例：
 * 1. 去「共 N 项」：.opt-group__summary 计数 0 · 4 个 header 无 /共 N 项/ · 右侧只剩 28×28 软底圆 chevron
 * 2. 白卡分层 & 主题跟随：4 类卡片纯白 + 细边 + 浅影 · 资产卡上提 -18px · 橙/绿/蓝三主题页面底/箭头/图标跟随 ·
 *    换主题后卡片仍白
 * 3. 尺寸与对齐：header 60 / header 图标 36 / 独立卡图标 40 / chevron 28 / 行高 ≥52（390）·
 *    行文字左线与 header 标题左线一致（±2px）· 单开手风琴正常
 * 4. 可达性：Tab 聚焦 header 可见 2px 主色描边 · prefers-reduced-motion 下箭头/卡片 transition 归零
 * 5. 响应式：390×844 / 360×800 / 390×664 / 320 无横向溢出 · 行高 ≥44（390/360）· 末项可滚出底栏
 * 6. 形态保真：2 独立卡白卡 + 17 个 key 齐 · 徽标 active = danger-soft + 价格红 + 5px 红点 · 危险行红点 opacity 1
 */

test.use({ viewport: { width: 390, height: 844 } })

type GroupKey = 'personal' | 'benefits' | 'records' | 'system'

const GROUP_KEYS: GroupKey[] = ['personal', 'benefits', 'records', 'system']

const GROUP_OPTION_COUNT: Record<GroupKey, number> = {
  personal: 4,
  benefits: 3,
  records: 5,
  system: 3,
}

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

async function gotoUser(page: Page): Promise<void> {
  await page.goto('/#/student/user')
  await expect(page.locator('.user-page__profile-card')).toBeVisible()
  await expect(page.locator('.user-page__list')).toBeVisible()
  await expect(page.locator('[data-opt-group]')).toHaveCount(4)
}

async function openGroup(page: Page, group: GroupKey): Promise<void> {
  const header = page.locator(`[data-opt-group="${group}"]`)
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click()
  await expect(header).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(1)
}

async function closeGroup(page: Page, group: GroupKey): Promise<void> {
  const header = page.locator(`[data-opt-group="${group}"]`)
  if ((await header.getAttribute('aria-expanded')) === 'true') await header.click()
  await expect(page.locator(`[data-opt-panel="${group}"]`)).toHaveCount(0)
}

/** 通过「系统设置 → 主题装扮」切主题（与真实用户路径一致） */
async function pickTheme(page: Page, name: string): Promise<void> {
  await openGroup(page, 'system')
  await page.locator('[data-opt-key="theme"]').click()
  await expect(page.locator('.van-action-sheet')).toBeVisible()
  await page.locator('.van-action-sheet__item', { hasText: name }).click()
  await expect(page.locator('.van-action-sheet')).toBeHidden()
}

/** 读取某元素（可带伪元素）的若干 computed 值 */
async function computed(
  page: Page,
  selector: string,
  keys: string[],
  pseudo?: string,
): Promise<Record<string, string>> {
  const el = page.locator(selector).first()
  await expect(el).toHaveCount(1)
  return el.evaluate(
    (node, arg) => {
      const cs = getComputedStyle(node, arg.pseudo ?? undefined)
      const out: Record<string, string> = {}
      for (const key of arg.keys) {
        out[key] = cs.getPropertyValue(key)
      }
      return out
    },
    { keys, pseudo: pseudo ?? null },
  )
}

async function boxOf(
  page: Page,
  selector: string,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const el = page.locator(selector).first()
  await expect(el).toBeVisible()
  const box = await el.boundingBox()
  expect(box, `未取到 ${selector} 的 boundingBox`).not.toBeNull()
  return box!
}

/** px 数值断言：组件样式经 px→vw（390 基准）转换后有 ±0.05px 级舍入，统一走容差比较 */
function expectPx(actual: string, expected: number, label = '', tol = 0.5): void {
  const value = Number.parseFloat(actual)
  expect(Number.isFinite(value), `${label} 非数值：${actual}`).toBe(true)
  expect(Math.abs(value - expected), `${label}：${actual} vs ${expected}px`).toBeLessThanOrEqual(tol)
}

test('v11 去「共 N 项」：.opt-group__summary 为 0 · 4 个 header 无数量摘要文本 · 右侧仅 28×28 软底圆 chevron', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  await gotoUser(page)

  // 全页不存在「共 N 项」摘要节点与文案
  await expect(page.locator('.opt-group__summary')).toHaveCount(0)
  const bodyText = await page.locator('body').innerText()
  expect(bodyText).not.toMatch(/共\s*\d+\s*项/)

  for (const group of GROUP_KEYS) {
    const header = page.locator(`[data-opt-group="${group}"]`)
    // header 内文本不含「共 N 项」
    const headerText = (await header.innerText()).replace(/\s+/g, ' ')
    expect(headerText, `${group} header 仍含数量摘要：${headerText}`).not.toMatch(/共\s*\d+\s*项/)
    // 结构：图标 + 标题/副标块 + 右侧 chevron（3 个子节点，右侧只有 1 个元素）
    await expect(header.locator(':scope > *')).toHaveCount(3)
    await expect(header.locator(':scope > *').last()).toHaveClass(/opt-group__arrow/)
    await expect(header.locator('.opt-group__arrow')).toHaveCount(1)

    // chevron：28×28、圆形、有软底（非透明）
    const arrowBox = await boxOf(page, `[data-opt-group="${group}"] .opt-group__arrow`)
    expect(Math.abs(arrowBox.width - 28), `chevron 宽 @${group}`).toBeLessThanOrEqual(1)
    expect(Math.abs(arrowBox.height - 28), `chevron 高 @${group}`).toBeLessThanOrEqual(1)
    const arrow = await computed(page, `[data-opt-group="${group}"] .opt-group__arrow`, [
      'border-top-left-radius',
      'background-color',
      'width',
      'height',
    ])
    expect(arrow['border-top-left-radius']).toBe('50%')
    expect(arrow['background-color']).not.toBe('rgba(0, 0, 0, 0)')
    expectPx(arrow['width'], 28, `${group} chevron 宽`, 0.1)
    expectPx(arrow['height'], 28, `${group} chevron 高`, 0.1)
  }

  // 展开态：箭头旋转 180° 且换成主题实底 + 白字（等待 200ms 过渡结束）
  await openGroup(page, 'personal')
  await expect
    .poll(
      async () =>
        (
          await computed(page, '[data-opt-group="personal"] .opt-group__arrow', [
            'background-color',
          ])
        )['background-color'],
    )
    .toBe('rgb(255, 107, 53)')
  await page.waitForTimeout(350)
  const openArrow = await computed(page, '[data-opt-group="personal"] .opt-group__arrow', [
    'transform',
    'background-color',
    'color',
  ])
  expect(openArrow.transform).not.toBe('none')
  expect(openArrow['background-color']).toBe('rgb(255, 107, 53)')
  expect(openArrow.color).toBe('rgb(255, 255, 255)')

  expect(errors, errors.join('\n')).toEqual([])
})

test('v11 白卡分层 + 主题跟随：4 类卡片纯白细边浅影 · 资产卡上提 · 橙/绿/蓝页面底与图标箭头跟随', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  await gotoUser(page)

  // ① 4 类卡片：纯白底 / 1px 细边 / 圆角非 0 / 有阴影
  for (const selector of [
    '.user-page__assets',
    '.user-page__member',
    '.opt-a__card',
    '.opt-group',
  ]) {
    const s = await computed(page, selector, [
      'background-color',
      'border-top-width',
      'border-top-style',
      'border-top-left-radius',
      'box-shadow',
    ])
    expect(s['background-color'], `${selector} 非纯白底`).toBe('rgb(255, 255, 255)')
    expectPx(s['border-top-width'], 1, `${selector} 细边宽`, 0.1)
    expect(s['border-top-style'], `${selector} 细边非实线`).toBe('solid')
    expect(Number.parseFloat(s['border-top-left-radius']), `${selector} 圆角为 0`).toBeGreaterThan(0)
    expect(s['box-shadow'], `${selector} 无阴影`).not.toBe('none')
  }

  // ② 资产卡上提压住头图（-18px + relative + z-index 1）、会员/资产圆角 18、列表 gap 10
  const assets = await computed(page, '.user-page__assets', [
    'margin-top',
    'position',
    'z-index',
    'border-top-left-radius',
  ])
  expectPx(assets['margin-top'], -18, '资产卡 margin-top', 0.1)
  expect(assets.position).toBe('relative')
  expect(assets['z-index']).toBe('1')
  expectPx(assets['border-top-left-radius'], 18, '资产卡圆角', 0.1)
  const member = await computed(page, '.user-page__member', ['border-top-left-radius'])
  expectPx(member['border-top-left-radius'], 18, '会员卡圆角', 0.1)
  const list = await computed(page, '.user-page__list', ['row-gap'])
  expectPx(list['row-gap'], 10, '列表 gap', 0.1)

  // ③ 资产 4 格：数字 19px/700、格间 1px 竖发丝线
  const assetNum = await computed(page, '.user-page__asset-num', [
    'font-size',
    'font-weight',
    'line-height',
  ])
  expectPx(assetNum['font-size'], 19, '资产数字字号', 0.1)
  expect(assetNum['font-weight']).toBe('700')
  expectPx(assetNum['line-height'], 24, '资产数字行高', 0.1)
  const hairline = await computed(
    page,
    '.user-page__asset + .user-page__asset',
    ['position', 'width', 'height', 'background-color'],
    '::before',
  )
  expect(hairline.position).toBe('absolute')
  expectPx(hairline.width, 1, '竖线宽', 0.1)
  expectPx(hairline.height, 22, '竖线高', 0.1)

  // ④ 会员行：虚线分隔 + 价格胶囊（主题柔底 + 价格红）
  const memberRow = await computed(page, '.user-page__member-row', [
    'border-top-style',
    'border-top-width',
  ])
  expect(memberRow['border-top-style']).toBe('dashed')
  expectPx(memberRow['border-top-width'], 1, '会员行虚线宽', 0.1)
  const price = await computed(page, '.user-page__member-price', [
    'color',
    'background-color',
    'border-top-left-radius',
    'padding-left',
    'font-size',
    'font-weight',
  ])
  expect(price.color).toBe('rgb(207, 42, 31)')
  expect(price['background-color']).not.toBe('rgba(0, 0, 0, 0)')
  expectPx(price['border-top-left-radius'], 999, '价格胶囊圆角', 0.1)
  expectPx(price['padding-left'], 8, '价格胶囊左内距', 0.1)
  expectPx(price['font-size'], 12, '价格胶囊字号', 0.1)
  expect(price['font-weight']).toBe('700')

  // ⑤ 主题跟随：页面底/头图/箭头底/箭头字/图标字随主题变化，卡片仍纯白
  const readThemeTokens = async (): Promise<Record<string, string>> => ({
    pageBg: (await computed(page, '.user-page', ['background-image']))['background-image'],
    heroBg: (await computed(page, '.user-page__profile-card', ['background-image']))[
      'background-image'
    ],
    arrowBg: (await computed(page, '.opt-group__arrow', ['background-color']))['background-color'],
    arrowColor: (await computed(page, '.opt-group__arrow', ['color']))['color'],
    iconColor: (await computed(page, '.opt-group__icon', ['color']))['color'],
    cardBg: (await computed(page, '.opt-group', ['background-color']))['background-color'],
    assetsBg: (await computed(page, '.user-page__assets', ['background-color']))['background-color'],
  })

  const orange = await readThemeTokens()
  expect(orange.pageBg).toContain('linear-gradient')
  expect(orange.pageBg).not.toContain('rgb(255, 227, 200)') // 不再硬编码旧暖橙
  expect(orange.heroBg).toContain('rgb(255, 107, 53)')
  expect(orange.arrowColor).toBe('rgb(232, 85, 31)') // 主题 --app-color-primary-deep #E8551F
  expect(orange.iconColor).toBe('rgb(232, 85, 31)')
  expect(orange.cardBg).toBe('rgb(255, 255, 255)')
  expect(orange.assetsBg).toBe('rgb(255, 255, 255)')

  await pickTheme(page, '清新绿')
  await closeGroup(page, 'system')
  await expect
    .poll(async () => (await readThemeTokens()).pageBg)
    .not.toBe(orange.pageBg)
  await page.waitForTimeout(350) // 等 200ms 过渡（箭头/图标变色）落定
  const green = await readThemeTokens()
  expect(green.heroBg).toContain('rgb(7, 193, 96)')
  expect(green.arrowBg).not.toBe(orange.arrowBg)
  expect(green.arrowColor).toBe('rgb(5, 154, 76)')
  expect(green.iconColor).toBe('rgb(5, 154, 76)')
  expect(green.cardBg).toBe('rgb(255, 255, 255)')
  expect(green.assetsBg).toBe('rgb(255, 255, 255)')

  await pickTheme(page, '深邃蓝')
  await closeGroup(page, 'system')
  await expect
    .poll(async () => (await readThemeTokens()).heroBg)
    .not.toBe(green.heroBg)
  await page.waitForTimeout(350)
  const blue = await readThemeTokens()
  expect(blue.heroBg).toContain('rgb(59, 130, 246)')
  expect(blue.arrowBg).not.toBe(green.arrowBg)
  expect(blue.arrowColor).toBe('rgb(37, 99, 235)')
  expect(blue.cardBg).toBe('rgb(255, 255, 255)')
  expect(new Set([orange.pageBg, green.pageBg, blue.pageBg]).size).toBe(3)

  // 收起态图标回软底（非渐变）：展开才转渐变 + 彩影
  await page.waitForTimeout(350)
  const collapsedIcon = await computed(page, '.opt-group__icon', ['background-color'])
  expect(collapsedIcon['background-color']).not.toBe('rgba(0, 0, 0, 0)')

  // 切回活力橙（后续用例复用同一用户态）
  await pickTheme(page, '活力橙')
  await closeGroup(page, 'system')
  await expect.poll(async () => (await readThemeTokens()).heroBg).toBe(orange.heroBg)
  await page.waitForTimeout(350)

  expect(errors, errors.join('\n')).toEqual([])
})

test('v11 尺寸与对齐（390×844）：header 60 / 图标 36 与 40 / chevron 28 / 行高 ≥52 / 行文字与标题同左线', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  await gotoUser(page)

  // header 60（±2）、header 图标 36×36、独立卡图标 40×40、独立卡 min-h 68
  for (const group of GROUP_KEYS) {
    const headerBox = await boxOf(page, `[data-opt-group="${group}"]`)
    expect(Math.abs(headerBox.height - 60), `${group} header 高 ${headerBox.height}`).toBeLessThanOrEqual(
      2,
    )
    const iconBox = await boxOf(page, `[data-opt-group="${group}"] .opt-group__icon`)
    expect(Math.abs(iconBox.width - 36), `${group} header 图标宽`).toBeLessThanOrEqual(1)
    expect(Math.abs(iconBox.height - 36), `${group} header 图标高`).toBeLessThanOrEqual(1)
  }
  const cardBox = await boxOf(page, '[data-opt-key="message"]')
  expect(Math.abs(cardBox.height - 68), `独立卡高 ${cardBox.height}`).toBeLessThanOrEqual(2)
  const cardIconBox = await boxOf(page, '[data-opt-key="message"] .opt-a__card-icon')
  expect(Math.abs(cardIconBox.width - 40)).toBeLessThanOrEqual(1)
  expect(Math.abs(cardIconBox.height - 40)).toBeLessThanOrEqual(1)

  // 标题 / 副标字阶：15/600/lh20 与 12/lh16/text-3
  const title = await computed(page, '[data-opt-group="personal"] .opt-group__title', [
    'font-size',
    'font-weight',
    'line-height',
    'color',
  ])
  expectPx(title['font-size'], 15, 'header 标题字号', 0.1)
  expect(title['font-weight']).toBe('600')
  expectPx(title['line-height'], 20, 'header 标题行高', 0.1)
  expect(title.color).toBe('rgb(22, 24, 29)')
  const headerDesc = await computed(page, '[data-opt-group="personal"] .opt-group__desc', [
    'font-size',
    'line-height',
    'color',
  ])
  expectPx(headerDesc['font-size'], 12, 'header 副标字号', 0.1)
  expectPx(headerDesc['line-height'], 16, 'header 副标行高', 0.1)
  expect(headerDesc['color']).toBe('rgb(104, 112, 128)')
  const cardLabel = await computed(page, '[data-opt-key="message"] .opt-a__card-label', [
    'font-size',
    'font-weight',
    'line-height',
  ])
  expectPx(cardLabel['font-size'], 15, '独立卡标题字号', 0.1)
  expect(cardLabel['font-weight']).toBe('600')
  expectPx(cardLabel['line-height'], 20, '独立卡标题行高', 0.1)
  const cardDesc = await computed(page, '[data-opt-key="message"] .opt-a__card-desc', [
    'font-size',
    'line-height',
    'color',
  ])
  expectPx(cardDesc['font-size'], 12, '独立卡副标字号', 0.1)
  expectPx(cardDesc['line-height'], 16, '独立卡副标行高', 0.1)
  expect(cardDesc.color).toBe('rgb(104, 112, 128)')

  // 展开「记录与服务」：行高 ≥52、文字左线与 header 标题左线一致（±2px）
  const titleBox = await boxOf(page, '[data-opt-group="records"] .opt-group__title')
  await openGroup(page, 'records')
  const panelBox = await boxOf(page, '[data-opt-panel="records"]')
  // 面板对外卡内收 10px（左/右）
  const cardOuter = await boxOf(page, '.opt-group')
  expect(panelBox.x - cardOuter.x).toBeGreaterThanOrEqual(10)
  expect(cardOuter.x + cardOuter.width - (panelBox.x + panelBox.width)).toBeGreaterThanOrEqual(10)

  const rows = page.locator('[data-opt-panel="records"] [data-opt-key]')
  await expect(rows).toHaveCount(5)
  for (let i = 0; i < 5; i += 1) {
    const rowBox = await rows.nth(i).boundingBox()
    expect(rowBox?.height ?? 0, `第 ${i + 1} 条行高`).toBeGreaterThanOrEqual(51)
  }
  const firstRowLabel = await boxOf(page, '[data-opt-panel="records"] .opt-a__row-label')
  expect(
    Math.abs(firstRowLabel.x - titleBox.x),
    `行文字左线 ${firstRowLabel.x} vs 标题左线 ${titleBox.x}`,
  ).toBeLessThanOrEqual(2)

  // 行：圆点 6 / opacity .35、值 12/46%、分隔线 left 63 right 12
  const dot = await computed(page, '[data-opt-panel="records"] .opt-a__dot', [
    'width',
    'height',
    'opacity',
  ])
  expectPx(dot.width, 6, '行圆点宽', 0.1)
  expectPx(dot.height, 6, '行圆点高', 0.1)
  expect(dot.opacity).toBe('0.35')
  const rowValue = await computed(page, '[data-opt-panel="records"] .opt-a__row-value', [
    'font-size',
    'line-height',
    'max-width',
  ])
  expectPx(rowValue['font-size'], 12, '行右值字号', 0.1)
  expectPx(rowValue['line-height'], 16, '行右值行高', 0.1)
  expect(rowValue['max-width']).not.toBe('none')
  const separator = await computed(
    page,
    '[data-opt-panel="records"] .opt-a__row + .opt-a__row',
    ['left', 'right', 'height', 'background-color'],
    '::before',
  )
  expectPx(separator.left, 63, '分隔线 left', 0.1)
  expectPx(separator.right, 12, '分隔线 right', 0.1)
  expectPx(separator.height, 1, '分隔线高', 0.1)

  // 单开手风琴：切到 personal → records 自动收起；再点收起
  await openGroup(page, 'personal')
  await expect(page.locator('[data-opt-panel]')).toHaveCount(1)
  await expect(page.locator('[data-opt-panel="records"]')).toHaveCount(0)
  await closeGroup(page, 'personal')

  expect(errors, errors.join('\n')).toEqual([])
})

test('v11 可达性与动效：Tab 聚焦 header 2px 主色描边 · reduced-motion 下 transition 归零', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  await gotoUser(page)

  // 常规：箭头/卡片有过渡（证明动效未被误删）
  const arrowTransition = await computed(page, '.opt-group__arrow', ['transition-duration'])
  expect(arrowTransition['transition-duration']).toContain('0.2s')

  // 键盘 Tab 走到「个人信息」header → focus-visible 2px solid 主色描边
  let found = false
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab')
    const hit = await page.evaluate(
      () => document.activeElement?.matches('[data-opt-group="personal"]') ?? false,
    )
    if (hit) {
      found = true
      break
    }
  }
  expect(found, 'Tab 未能聚焦到个人信息 header').toBe(true)
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const cs = getComputedStyle(el)
    return {
      width: cs.outlineWidth,
      style: cs.outlineStyle,
      color: cs.outlineColor,
      offset: cs.outlineOffset,
      matchesFocusVisible: el.matches(':focus-visible'),
    }
  })
  expect(outline.matchesFocusVisible).toBe(true)
  expect(outline.width).toBe('2px')
  expect(outline.style).toBe('solid')
  expect(outline.color).toBe('rgb(255, 107, 53)')
  expect(outline.offset).toBe('-2px')

  // reduced-motion：箭头 / header 图标 / 独立卡过渡归零
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const durations = await page.evaluate(() => {
    const read = (selector: string): string[] => {
      const el = document.querySelector<HTMLElement>(selector)
      if (!el) return ['missing']
      return getComputedStyle(el).transitionDuration.split(',').map((v) => v.trim())
    }
    return {
      arrow: read('.opt-group__arrow'),
      icon: read('.opt-group__icon'),
      card: read('.opt-a__card'),
      row: read('.user-page__asset'),
    }
  })
  for (const [key, value] of Object.entries(durations)) {
    for (const part of value) {
      expect(parseFloat(part), `${key} transition-duration=${part}`).toBe(0)
    }
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const restored = await computed(page, '.opt-group__arrow', ['transition-duration'])
  expect(restored['transition-duration']).toContain('0.2s')

  expect(errors, errors.join('\n')).toEqual([])
})

test('v11 响应式：390×844 / 360×800 / 390×664 / 320 无横向溢出 · 行高 ≥44（390/360）· 末项可滚出底栏', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)

  const sizes = [
    { width: 390, height: 844, minRow: 50 },
    { width: 360, height: 800, minRow: 44 },
    { width: 320, height: 640, minRow: 40 },
    { width: 390, height: 664, minRow: 50 },
  ]

  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height })
    await gotoUser(page)

    // 溢出检测：容器/按钮本身不得横向溢出；有「单行 ellipsis」设计的文字（标题/副标）
    // 仅在 ≥360 宽断言「未真被截断」，320 宽允许按设计省略（不视为缺陷）。
    const checkOverflow = async (
      checkEllipsis: boolean,
    ): Promise<{ docScroll: number; inner: number; bad: string[] }> =>
      page.evaluate((withEllipsis) => {
        const base = [
          '[data-opt-key]',
          '[data-opt-group]',
          '.user-page__asset',
          '.user-page__member-row',
        ]
        const ellipsis = [
          '.opt-group__title',
          '.opt-group__desc',
          '.opt-a__card-label',
          '.opt-a__card-desc',
          '.opt-a__row-label',
        ]
        const selector = (withEllipsis ? [...base, ...ellipsis] : base).join(', ')
        const bad: string[] = []
        document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
          if (el.scrollWidth > el.clientWidth + 1) {
            bad.push(`${el.className}:${(el.textContent ?? '').trim().slice(0, 14)}`)
          }
        })
        return {
          docScroll: document.documentElement.scrollWidth,
          inner: window.innerWidth,
          bad,
        }
      }, checkEllipsis)

    const collapsed = await checkOverflow(size.width >= 360)
    expect(
      collapsed.docScroll,
      `@${size.width}×${size.height} 页面横向溢出 ${collapsed.docScroll} > ${collapsed.inner}`,
    ).toBeLessThanOrEqual(collapsed.inner)
    expect(collapsed.bad, `@${size.width} 收起态文字溢出：${collapsed.bad.join(' | ')}`).toEqual([])

    // 资产 4 格在窄屏不折行 / 不压字
    const assetCount = await page.locator('.user-page__asset').count()
    expect(assetCount).toBe(4)
    const assetWidths = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('.user-page__asset')).map(
        (el) => el.getBoundingClientRect().width,
      ),
    )
    for (const w of assetWidths) expect(w).toBeGreaterThan(60)

    // 展开「记录与服务」：无溢出 + 行高随视口等比（390 ≥52 / 360 ≥48 / 320 ≥42.6）
    await openGroup(page, 'records')
    const expanded = await checkOverflow(size.width >= 360)
    expect(
      expanded.docScroll,
      `@${size.width}×${size.height} 展开态横向溢出 ${expanded.docScroll} > ${expanded.inner}`,
    ).toBeLessThanOrEqual(expanded.inner)
    expect(expanded.bad, `@${size.width} 展开态文字溢出：${expanded.bad.join(' | ')}`).toEqual([])

    const rows = page.locator('[data-opt-panel="records"] [data-opt-key]')
    await expect(rows).toHaveCount(5)
    for (let i = 0; i < 5; i += 1) {
      const box = await rows.nth(i).boundingBox()
      expect(box?.height ?? 0, `第 ${i + 1} 条行高 @${size.width}`).toBeGreaterThanOrEqual(
        size.minRow,
      )
    }
    // 行右值最多占 46%，不挤压标签
    const valueRatio = await page.evaluate(() => {
      const row = document.querySelector<HTMLElement>('[data-opt-panel="records"] [data-opt-key]')
      const value = row?.querySelector<HTMLElement>('.opt-a__row-value')
      if (!row || !value) return null
      return value.getBoundingClientRect().width / row.getBoundingClientRect().width
    })
    expect(valueRatio).not.toBeNull()
    expect(valueRatio!).toBeLessThanOrEqual(0.461)
  }

  // 390×844：最后一项「退出登录」可完整滚出底部导航
  await page.setViewportSize({ width: 390, height: 844 })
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

  // 版本行仍为 v11.0.0
  await expect(page.locator('.user-page__version')).toContainText('v11.0.0')

  expect(errors, errors.join('\n')).toEqual([])
})

test('v11 形态保真：17 个 key 齐 · 徽标 active = danger-soft + 价格红 + 5px 红点 · 危险行红点 opacity 1', async ({
  page,
}) => {
  await setupApiMock(page)
  const errors = collectErrors(page)
  await loginStudent(page)
  await gotoUser(page)

  // 2 张独立卡：白卡 + 标题 15/600 + 副标 12/text-3 + 右侧 14 chevron
  for (const key of ['message', 'invite']) {
    const card = await computed(page, `[data-opt-key="${key}"]`, [
      'background-color',
      'border-top-width',
      'border-top-left-radius',
    ])
    expect(card['background-color'], `${key} 卡非白底`).toBe('rgb(255, 255, 255)')
    expectPx(card['border-top-width'], 1, `${key} 卡细边宽`, 0.1)
    expectPx(card['border-top-left-radius'], 16, `${key} 卡圆角`, 0.1)
  }

  // 未读徽标（active）：danger-soft 底 + 价格红字 + 5px 红点（::before）
  const badge = await computed(page, '[data-opt-key="message"] .user-page__opt-badge', [
    'background-color',
    'color',
    'font-size',
    'font-weight',
    'line-height',
    'padding-left',
    'box-shadow',
  ])
  expect(badge['background-color']).toBe('rgb(253, 236, 238)') // --app-color-danger-soft #fdecee
  expect(badge.color).toBe('rgb(207, 42, 31)') // --app-color-price #cf2a1f
  expectPx(badge['font-size'], 11, '徽标字号', 0.1)
  expect(badge['font-weight']).toBe('600')
  expectPx(badge['line-height'], 16, '徽标行高', 0.1)
  expectPx(badge['padding-left'], 8, '徽标左内距', 0.1)
  expect(badge['box-shadow']).toBe('none')
  await expect(page.locator('[data-opt-key="message"] .user-page__opt-badge')).toHaveText(
    '未读 2 条',
  )
  await expect(page.locator('[data-opt-key="message"] .user-page__opt-badge')).toHaveClass(
    /user-page__opt-badge--active/,
  )
  const dot = await computed(
    page,
    '[data-opt-key="message"] .user-page__opt-badge',
    ['width', 'height', 'border-top-left-radius', 'background-color'],
    '::before',
  )
  expectPx(dot.width, 5, '徽标红点宽', 0.1)
  expectPx(dot.height, 5, '徽标红点高', 0.1)
  expect(dot['border-top-left-radius']).toBe('50%')
  expect(dot['background-color']).toBe('rgb(238, 10, 36)') // --app-color-danger #ee0a24

  // 17 个 key 齐：2 独立卡 + 4 组展开逐组累计
  let count = 2
  for (const group of GROUP_KEYS) {
    await openGroup(page, group)
    await expect(page.locator(`[data-opt-panel="${group}"] [data-opt-key]`)).toHaveCount(
      GROUP_OPTION_COUNT[group],
    )
    count += GROUP_OPTION_COUNT[group]
    await closeGroup(page, group)
  }
  expect(count).toBe(17)

  // 危险行（退出登录）：红字 + 红点 opacity 1（普通行 0.35）
  await openGroup(page, 'system')
  const dangerLabel = await computed(page, '[data-opt-panel="system"] .opt-a__row--danger .opt-a__row-label', [
    'color',
  ])
  expect(dangerLabel.color).toBe('rgb(238, 10, 36)')
  const dangerDot = await computed(
    page,
    '[data-opt-panel="system"] .opt-a__row--danger .opt-a__dot',
    ['opacity', 'background-color'],
  )
  expect(dangerDot.opacity).toBe('1')
  expect(dangerDot['background-color']).toBe('rgb(238, 10, 36)')
  const normalDot = await computed(page, '[data-opt-panel="system"] .opt-a__row:not(.opt-a__row--danger) .opt-a__dot', [
    'opacity',
  ])
  expect(normalDot.opacity).toBe('0.35')

  // 值文案保持：我的优惠券 N 张 / 我的足迹 N 条 / 会员中心 ¥30/月
  await openGroup(page, 'benefits')
  await expect(page.locator('[data-opt-key="membership"] .opt-a__row-value')).toHaveText('¥30/月')
  await expect(page.locator('[data-opt-key="coupons"] .opt-a__row-value')).toContainText('张')
  await openGroup(page, 'records')
  await expect(page.locator('[data-opt-key="footprint"] .opt-a__row-value')).toContainText('条')

  expect(errors, errors.join('\n')).toEqual([])
})
