/* global process */
/**
 * v11「我的」页美化 · 截图 + 实测脚本（静态 dist 版）
 * 用法：先用静态服托管 dist（如 `python -m http.server 8096 -d dist`），再 `node scripts/shot-v11-user.mjs`
 * 产出：deliverables/qa-acceptance/v11/v11-shots/*.png + metrics.json
 */
import fs from 'node:fs'
import { chromium } from '@playwright/test'

const BASE = process.env.SHOT_BASE ?? 'http://127.0.0.1:8096'
const OUT = process.env.SHOT_OUT ?? 'D:/外卖平台/deliverables/qa-acceptance/v11/v11-shots'
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()

async function newPage(width, height, storageState) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    ...(storageState ? { storageState } : {}),
  })
  const page = await ctx.newPage()
  // 已登录态（复用 storageState）：直接进我的页
  if (storageState) {
    await page.goto(`${BASE}/#/student/user`, { waitUntil: 'networkidle' })
    await page.waitForSelector('.user-page__profile-card')
    await settle(page)
    return page
  }
  // 登录（偶发：密码登录 Tab 切换时按钮重渲染导致 click 目标脱离 DOM → 整段重试）
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await page.goto(`${BASE}/#/login`, { waitUntil: 'networkidle' })
      await page.waitForSelector('.login-page__submit')
      await page.waitForTimeout(300)
      const pwdTab = page.getByText('密码登录')
      if (await pwdTab.count()) {
        await pwdTab.first().click()
        await page.waitForTimeout(350)
      }
      await page.getByPlaceholder('请输入手机号').fill('13800000001')
      await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
      await page.locator('.van-checkbox').click()
      await page.waitForTimeout(200)
      await page.locator('.login-page__submit').click({ timeout: 8000 })
      await page.waitForFunction(() => !location.hash.includes('/login'), null, { timeout: 20000 })
      break
    } catch (err) {
      if (attempt === 2) throw err
    }
  }
  await page.goto(`${BASE}/#/student/user`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.user-page__profile-card')
  await settle(page)
  return page
}

/** 等「登录成功」toast 等瞬时浮层消失，避免遮住截图主体 */
async function settle(page) {
  await page
    .waitForFunction(() => !document.querySelector('.van-toast'), null, { timeout: 12000 })
    .catch(() => {})
  await page.waitForTimeout(400)
}

async function openGroup(page, key) {
  const header = page.locator(`[data-opt-group="${key}"]`)
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click()
  await page.waitForSelector(`[data-opt-panel="${key}"]`)
  await page.waitForTimeout(400)
}

async function closeGroup(page, key) {
  const header = page.locator(`[data-opt-group="${key}"]`)
  if ((await header.getAttribute('aria-expanded')) === 'true') await header.click()
  await page.waitForTimeout(400)
}

async function pickTheme(page, name) {
  await openGroup(page, 'system')
  await page.locator('[data-opt-key="theme"]').click()
  await page.waitForSelector('.van-action-sheet__item')
  await page.locator('.van-action-sheet__item', { hasText: name }).click()
  await page.waitForTimeout(500)
  await closeGroup(page, 'system')
}

async function metrics(page) {
  return page.evaluate(() => {
    const q = (sel) => document.querySelector(sel)
    const r = (sel) => {
      const el = q(sel)
      if (!el) return null
      const b = el.getBoundingClientRect()
      return { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }
    }
    const cs = (sel, pseudo) => {
      const el = q(sel)
      return el ? getComputedStyle(el, pseudo ?? undefined) : null
    }
    const tabbar = q('.app-tabbar')
    const tabbarTop = tabbar ? tabbar.getBoundingClientRect().top : innerHeight
    const headers = Array.from(document.querySelectorAll('[data-opt-group]'))
    const fullyVisible = headers.filter((h) => h.getBoundingClientRect().bottom <= tabbarTop + 1).length
    const titleVisible = headers.filter((h) => {
      const t = h.querySelector('.opt-group__title')
      if (!t) return false
      const b = t.getBoundingClientRect()
      return b.top >= 0 && b.bottom <= tabbarTop + 1
    }).length
    return {
      scroll: { docScrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth },
      firstScreen: { groupsTotal: headers.length, headersFullyVisible: fullyVisible, titlesFullyVisible: titleVisible, tabbarTop: Math.round(tabbarTop) },
      header: r('[data-opt-group="personal"]'),
      headerIcon: r('[data-opt-group="personal"] .opt-group__icon'),
      arrow: r('[data-opt-group="personal"] .opt-group__arrow'),
      card: r('[data-opt-key="message"]'),
      cardIcon: r('[data-opt-key="message"] .opt-a__card-icon'),
      assets: r('.user-page__assets'),
      assetsMarginTop: cs('.user-page__assets')?.marginTop,
      member: r('.user-page__member'),
      profileCard: r('.user-page__profile-card'),
      styles: {
        pageBg: cs('.user-page')?.backgroundImage,
        assetsBg: cs('.user-page__assets')?.backgroundColor,
        assetsShadow: cs('.user-page__assets')?.boxShadow,
        memberBg: cs('.user-page__member')?.backgroundColor,
        optGroupBg: cs('.opt-group')?.backgroundColor,
        optGroupBorder: cs('.opt-group')?.borderTopColor,
        cardBg: cs('.opt-a__card')?.backgroundColor,
        arrowBg: cs('.opt-group__arrow')?.backgroundColor,
        arrowColor: cs('.opt-group__arrow')?.color,
        arrowRadius: cs('.opt-group__arrow')?.borderTopLeftRadius,
        headerIconBg: cs('.opt-group__icon')?.backgroundColor,
        headerIconColor: cs('.opt-group__icon')?.color,
        titleColor: cs('.opt-group__title')?.color,
        descColor: cs('.opt-group__desc')?.color,
        descFont: cs('.opt-group__desc')?.fontSize,
        badgeBg: cs('[data-opt-key="message"] .user-page__opt-badge')?.backgroundColor,
        badgeColor: cs('[data-opt-key="message"] .user-page__opt-badge')?.color,
        badgeDot: cs('[data-opt-key="message"] .user-page__opt-badge', '::before')?.width,
        badgeDotBg: cs('[data-opt-key="message"] .user-page__opt-badge', '::before')?.backgroundColor,
        priceBg: cs('.user-page__member-price')?.backgroundColor,
        priceColor: cs('.user-page__member-price')?.color,
        memberRowBorderTop: cs('.user-page__member-row')?.borderTopStyle,
        summaryCount: document.querySelectorAll('.opt-group__summary').length,
      },
      row: r('[data-opt-panel="records"] [data-opt-key]'),
      rowLabel: r('[data-opt-panel="records"] .opt-a__row-label'),
      dividerLeft: cs('[data-opt-panel="records"] .opt-a__row + .opt-a__row', '::before')?.left ?? null,
      rowLabelOffset: (() => {
        const row = q('[data-opt-panel="records"] [data-opt-key]')
        const label = q('[data-opt-panel="records"] .opt-a__row-label')
        if (!row || !label) return null
        return Math.round((label.getBoundingClientRect().x - row.getBoundingClientRect().x) * 100) / 100
      })(),
      headerTitle: r('[data-opt-group="records"] .opt-group__title'),
      panel: r('[data-opt-panel="records"]'),
      version: q('.user-page__version')?.textContent?.trim() ?? null,
    }
  })
}

/** 元素文字色对其实际合成背景的 WCAG 对比度（沿祖先 alpha 合成） */
async function contrastOf(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const parse = (c) => {
      let m = c.match(/^rgba?\(([^)]+)\)$/)
      if (m) {
        const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
        return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }
      }
      m = c.match(/^color\(srgb\s+([^)]+)\)$/)
      if (m) {
        const p = m[1].split(/[\s/]+/).filter(Boolean).map(Number)
        return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p[3] ?? 1 }
      }
      return null
    }
    const lum = (c) => {
      const f = (v) => {
        const x = v / 255
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
      }
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b)
    }
    const layers = []
    let cur = el
    while (cur) {
      const bg = parse(getComputedStyle(cur).backgroundColor)
      if (bg && bg.a > 0) {
        layers.push(bg)
        if (bg.a >= 1) break
      }
      cur = cur.parentElement
    }
    let base = { r: 255, g: 255, b: 255 }
    for (let i = layers.length - 1; i >= 0; i -= 1) {
      const l = layers[i]
      base = { r: l.r * l.a + base.r * (1 - l.a), g: l.g * l.a + base.g * (1 - l.a), b: l.b * l.a + base.b * (1 - l.a) }
    }
    const fg = parse(getComputedStyle(el).color)
    if (!fg) return null
    const L1 = lum(base)
    const L2 = lum(fg)
    const hex = (c) => `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`
    return {
      fg: hex(fg),
      base: hex(base),
      ratio: Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100,
    }
  }, selector)
}

const result = {}
let storageState = null

// ---------- 390×844 ----------
{
  const page = await newPage(390, 844)
  await page.screenshot({ path: `${OUT}/01-top.png` })
  result['390-orange'] = await metrics(page)

  await openGroup(page, 'personal')
  await page.screenshot({ path: `${OUT}/02-personal-open.png` })
  await closeGroup(page, 'personal')

  // 04 未读徽标新样式：裁消息卡 + 邀请卡区域
  const clip = await page.evaluate(() => {
    const a = document.querySelector('[data-opt-key="message"]').getBoundingClientRect()
    const b = document.querySelector('[data-opt-key="invite"]').getBoundingClientRect()
    return { x: 0, y: Math.max(0, a.top - 10), width: window.innerWidth, height: b.bottom - a.top + 20 }
  })
  await page.screenshot({ path: `${OUT}/04-unread-badge.png`, clip })

  // 11 分隔线对齐（D1）：展开「记录与服务」，行分隔线起点 == 行文字起点 == header 标题左线
  await openGroup(page, 'records')
  await page.locator('[data-opt-panel="records"]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/11-divider-aligned.png` })
  result.d1 = await page.evaluate(() => {
    const rows = document.querySelectorAll('[data-opt-panel="records"] [data-opt-key]')
    const row = rows[1]
    const label = row?.querySelector('.opt-a__row-label')
    const title = document.querySelector('[data-opt-group="records"] .opt-group__title')
    if (!row || !label) return null
    const rowRect = row.getBoundingClientRect()
    const labelRect = label.getBoundingClientRect()
    const dividerLeft = parseFloat(getComputedStyle(row, '::before').left)
    const dividerWidth = parseFloat(getComputedStyle(row, '::before').width)
    return {
      dividerLeftCss: getComputedStyle(row, '::before').left,
      dividerRightCss: getComputedStyle(row, '::before').right,
      dividerHeight: getComputedStyle(row, '::before').height,
      labelOffsetInRow: Math.round((labelRect.x - rowRect.x) * 100) / 100,
      dividerAbsX: Math.round((rowRect.x + dividerLeft) * 100) / 100,
      labelAbsX: Math.round(labelRect.x * 100) / 100,
      headerTitleAbsX: title ? Math.round(title.getBoundingClientRect().x * 100) / 100 : null,
      dividerWidth,
    }
  })
  await closeGroup(page, 'records')

  await openGroup(page, 'system')
  await page.locator('[data-opt-panel="system"]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/03-system-open.png` })

  // 09 滚到底：退出登录 + 版本行 + 底栏
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/09-bottom-system.png` })
  result['390-system-open-metrics'] = await metrics(page)

  // 12 危险行（D2）：退出登录行特写（价格红文字 + danger 红点）+ 实际合成底色对比度
  const dangerClip = await page.evaluate(() => {
    const row = document.querySelector('[data-opt-panel="system"] .opt-a__row--danger')
    if (!row) return null
    const b = row.getBoundingClientRect()
    return { x: 0, y: Math.max(0, b.top - 8), width: window.innerWidth, height: b.height + 70 }
  })
  if (dangerClip) {
    await page.screenshot({ path: `${OUT}/12-danger-row.png`, clip: dangerClip })
  }
  result.d2 = {
    danger: await contrastOf(page, '[data-opt-panel="system"] .opt-a__row--danger .opt-a__row-label'),
    normal: await contrastOf(page, '[data-opt-panel="system"] .opt-a__row:not(.opt-a__row--danger) .opt-a__row-label'),
    dangerColor: await page.evaluate(
      () => getComputedStyle(document.querySelector('[data-opt-panel="system"] .opt-a__row--danger .opt-a__row-label')).color,
    ),
    dangerDot: await page.evaluate(() => {
      const el = document.querySelector('[data-opt-panel="system"] .opt-a__row--danger .opt-a__dot')
      return el ? getComputedStyle(el).backgroundColor : null
    }),
  }

  // D3：reduced-motion 实测（折叠栏/卡片/行/箭头/图标）
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(100)
  result.d3 = await page.evaluate(() => {
    const dur = (sel) => {
      const el = document.querySelector(sel)
      return el ? getComputedStyle(el).transitionDuration : 'missing'
    }
    return {
      optGroup: dur('.opt-group'),
      header: dur('.opt-group__header'),
      icon: dur('.opt-group__icon'),
      arrow: dur('.opt-group__arrow'),
      card: dur('.opt-a__card'),
      row: dur('.opt-a__row'),
      asset: dur('.user-page__asset'),
      levelCard: dur('.user-page__level-card'),
      memberRow: dur('.user-page__member-row'),
      levelFill: dur('.user-page__level-fill'),
    }
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => window.scrollTo(0, 0))
  await closeGroup(page, 'system')

  // 10 键盘 Tab 聚焦 header（focus-visible 2px 主色描边）
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab')
    const hit = await page.evaluate(
      () => document.activeElement?.matches('[data-opt-group="personal"]') ?? false,
    )
    if (hit) break
  }
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${OUT}/10-focus-visible.png` })
  result.focus = await page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    return {
      cls: el?.className ?? null,
      outlineWidth: cs.outlineWidth,
      outlineStyle: cs.outlineStyle,
      outlineColor: cs.outlineColor,
      outlineOffset: cs.outlineOffset,
    }
  })

  // 05 清新绿主题 / 06 深邃蓝主题（首屏）
  await pickTheme(page, '清新绿')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${OUT}/05-green-theme-top.png` })
  result['390-green'] = await metrics(page)

  await pickTheme(page, '深邃蓝')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${OUT}/06-blue-theme-top.png` })
  result['390-blue'] = await metrics(page)

  await pickTheme(page, '活力橙')
  storageState = await page.context().storageState()
  await page.context().close()
}

// ---------- 360×800 ----------
{
  const page = await newPage(360, 800, storageState)
  await page.screenshot({ path: `${OUT}/07-360-top.png` })
  await openGroup(page, 'records')
  result['360'] = await metrics(page)
  await page.context().close()
}

// ---------- 320×640 ----------
{
  const page = await newPage(320, 640, storageState)
  await page.screenshot({ path: `${OUT}/08-320-top.png` })
  await openGroup(page, 'records')
  result['320'] = await metrics(page)
  await page.context().close()
}

fs.writeFileSync(`${OUT}/metrics.json`, JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close()
