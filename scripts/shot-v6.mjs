/* global process */
import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await ctx.newPage()
const out = process.argv[2] || 'qa-v6-home.png'
const url = process.argv[3] || 'http://127.0.0.1:8096/#/student/home'
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(2500)
await page.screenshot({ path: out })
await browser.close()
