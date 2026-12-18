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
      headerTitle: r('[data-opt-group="records"] .opt-group__title'),
      panel: r('[data-opt-panel="records"]'),
      version: q('.user-page__version')?.textContent?.trim() ?? null,
    }
  })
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

  await openGroup(page, 'system')
  await page.locator('[data-opt-panel="system"]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/03-system-open.png` })

  // 09 滚到底：退出登录 + 版本行 + 底栏
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/09-bottom-system.png` })
  result['390-system-open-metrics'] = await metrics(page)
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
