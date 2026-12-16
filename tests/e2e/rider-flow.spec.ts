import { expect, test } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * 骑手端 E2E（四期 A）：
 * 骑手登录（RIDER 口令）→ 任务大厅（接单提醒/任务卡）→ 接单 → 输取件码取餐 →
 * 输收货码送达 → 收入统计 +1 → 任务从活动列表消失。
 * Mock 演示口径：取件码/收货码均为 48291357（骑手输入门店/学生出示的码，后端永不下发）。
 */
test('骑手端：登录 → 接单 → 取餐 → 送达 → 收入统计', async ({ page }) => {
  await setupApiMock(page)

  // 1. 骑手登录（身份 Tab + 一键填入）
  await page.goto('/#/login')
  await page.getByText('骑手登录').click()
  await page.getByRole('button', { name: '一键填入骑手测试账号' }).click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(/\/rider/)
  await expect(page.getByText('骑手工作台')).toBeVisible()

  // 2. 任务大厅：两笔活动任务 + 收入卡
  await expect(page.getByText('二食堂套餐窗口')).toBeVisible()
  await expect(page.getByText('第一食堂快餐')).toBeVisible()
  await expect(page.getByText('待接单').first()).toBeVisible()

  // 3. 接单（任务 6001：二食堂，ASSIGNED）——两卡按钮文案相同，必须按卡片作用域操作
  const card6001 = page.locator('.rider-page__card', { hasText: '二食堂套餐窗口' })
  await card6001.getByRole('button', { name: '接单', exact: true }).click()
  await expect(card6001.getByText('前往取餐')).toBeVisible()

  // 4. 取餐（输入门店出示的取件码 48291357）
  await card6001.getByRole('button', { name: '我已取餐（输取件码）' }).click()
  await page.getByPlaceholder('如 48291357').fill('48291357')
  await page.getByRole('button', { name: '提交' }).click()
  await expect(card6001.getByText('配送中')).toBeVisible()

  // 5. 送达（输入学生出示的收货码 48291357）
  await card6001.getByRole('button', { name: '确认送达（输收货码）' }).click()
  await page.getByPlaceholder('如 12345678').fill('48291357')
  await page.getByRole('button', { name: '提交' }).click()

  // 6. 已完成任务从活动列表消失（6001 不见、6002 仍在）+ 收入统计 +1 单
  await expect(page.getByText('二食堂套餐窗口')).toHaveCount(0)
  await expect(page.getByText('第一食堂快餐')).toBeVisible()
  await expect(page.getByText('1 单').first()).toBeVisible()
})
