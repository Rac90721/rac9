/* global process */
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const browser = await chromium.launch()
const page = await browser.newPage()
for (const file of process.argv.slice(2)) {
  const url = 'data:image/png;base64,' + readFileSync(file).toString('base64')
  const m = await page.evaluate(async (src) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const c = document.createElement('canvas')
    c.width = 96
    c.height = 96
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0, 96, 96)
    const data = ctx.getImageData(0, 0, 96, 96).data
    let L = 0, satSum = 0, warm = 0
    const n = 96 * 96
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2]
      L += 0.299 * r + 0.587 * g + 0.114 * b
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
      const sat = mx === 0 ? 0 : (mx - mn) / mx
      satSum += sat
      if (r > b * 1.12 && r > g && sat > 0.22) warm += 1
    }
    return { L: +(L / n).toFixed(1), sat: +(satSum / n).toFixed(3), warm: +(warm / n).toFixed(3) }
  }, url)
  const ok = m.L <= 225 && m.sat >= 0.15 && m.warm >= 0.2
  console.log(`${file.split(/[\\/]/).pop()} L=${m.L} (${m.L <= 225 ? 'OK' : 'FAIL'}) sat=${m.sat} (${m.sat >= 0.15 ? 'OK' : 'FAIL'}) warm=${m.warm} (${m.warm >= 0.2 ? 'OK' : 'FAIL'}) => ${ok ? 'PASS' : 'FAIL'}`)
}
await browser.close()
