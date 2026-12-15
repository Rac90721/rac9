import { expect, test } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * 宿舍拼单多标签页同步 E2E（三期批次 C）：
 * 同一浏览器 context 双页面（共享 localStorage + BroadcastChannel）——
 * A 页发起拼单 → B 页打开分享链接进入房间 → B 加购 → A 实时看到合并行 →
 * A（leader）发起结算 → 支付成功 → 房间 FINISHED，B 页同步提示「拼单已完成」。
 * 说明：跨设备/跨浏览器同步需后端房间接口（欠债 #14），本用例验证同浏览器实时同步链路。
 */
test('拼单：发起 → 双页同步加购 → leader 结算 → 房间完成', async ({ page, context }) => {
  await setupApiMock(page)

  // 1. A 页：进档口 → 加购触发登录拦截 → 登录回跳 → 再次加购
  await page.goto('/#/student/shop/1')
  await page.waitForTimeout(300)
  await page.locator('.dish-item__btn--add').first().click()
  await expect(page).toHaveURL(/\/login\?redirect=/)
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(/\/student\/shop\/1/)
  await page.locator('.dish-item__btn--add').first().click()
  await expect(page.locator('.cart-bar')).toBeVisible()

  // 2. A 页发起拼单 → 房间页可见房码
  await page.locator('.menu-page__group-entry').click()
  await page.getByRole('button', { name: '确认' }).click()
  await expect(page).toHaveURL(/\/student\/group\/[A-Z2-9]{6}/)
  const roomCode = (await page.locator('.group-room__code b').textContent())?.trim() ?? ''
  expect(roomCode).toMatch(/^[A-Z2-9]{6}$/)
  await expect(page.getByText('拼单中').first()).toBeVisible()

  // 3. B 页（同 context 新标签）：打开分享链接 → 房间可见（同一账号已是成员直进）
  const pageB = await context.newPage()
  await setupApiMock(pageB)
  await pageB.goto(`/#/student/group/${roomCode}`)
  await expect(pageB.getByText('拼单中').first()).toBeVisible()

  // 4. B 页加购：去档口加购 → 商品进房间（不落个人购物车）
  await pageB.getByRole('button', { name: '去档口加购' }).click()
  await expect(pageB).toHaveURL(/\/student\/shop\/1/)
  await pageB.waitForTimeout(300)
  await pageB.locator('.dish-item__btn--add').first().click()
  await expect(pageB.getByText('已加入拼单')).toBeVisible()

  // 5. A 页实时同步（BroadcastChannel + storage + 2s 轮询兜底）：合并行可见
  await page.goto(`/#/student/group/${roomCode}`)
  await expect(page.locator('.group-room__line').first()).toBeVisible()
  await expect(page.locator('.group-room__line-owner').first()).toContainText('贡献')
  // B 页回到房间页，等待同步后的完成态
  await pageB.goto(`/#/student/group/${roomCode}`)
  await expect(pageB.locator('.group-room__line').first()).toBeVisible()

  // 6. A 页（leader）发起结算 → 合并商品进结算页（备注含房码）
  await page.getByRole('button', { name: '发起结算' }).click()
  await expect(page).toHaveURL(/\/student\/settle\/1\?groupRoom=/)
  await page.getByText('请选择交付点').click()
  await page.locator('.point-sheet__item').first().click()
  await expect(page.getByText('¥2.00').first()).toBeVisible()
  const submitBtn = page.getByRole('button', { name: '提交订单' })
  await expect(submitBtn).toBeEnabled()
  await submitBtn.click()

  // 7. 收银台 → 确认支付 → mock-success → 订单详情
  await expect(page).toHaveURL(/\/student\/pay\/\d+/)
  await page.getByRole('button', { name: '确认支付' }).click()
  await expect(page).toHaveURL(/\/student\/order-detail\/\d+/)

  // 8. 房间完成：A 页房间页显示已完成；B 页同步提示「拼单已完成」
  await page.goto(`/#/student/group/${roomCode}`)
  await expect(page.getByText('已完成').first()).toBeVisible()
  await expect(pageB.getByText('拼单已完成', { exact: false }).first()).toBeVisible()
  await expect(pageB.getByRole('button', { name: '查看拼单记录' })).toBeVisible()

  // 9. 拼单记录页可见该房间
  await pageB.getByRole('button', { name: '查看拼单记录' }).click()
  await expect(pageB).toHaveURL(/\/student\/group-history/)
  await expect(pageB.getByText('第一食堂快餐').first()).toBeVisible()
})
