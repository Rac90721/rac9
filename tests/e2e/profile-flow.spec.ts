import { expect, test } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * 个性化资料 E2E（v4.1 P1）：
 * 登录 → 个人中心 → 编辑资料（昵称/内置头像/主页背景/签名）→ 保存 →
 * 个人中心同步展示 → 刷新页面资料仍在 → 换商家账号数据隔离。
 */
test('资料：编辑昵称头像背景 → 同步展示 → 刷新持久 → 换账号隔离', async ({ page }) => {
  await setupApiMock(page)

  // 1. 学生登录 → 个人中心（默认头像/昵称兜底）
  await page.goto('/#/login')
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(/\/student\/home/)
  await page.goto('/#/student/user')
  await expect(page.getByText('同学').first()).toBeVisible()

  // 2. 进入编辑资料 → 改昵称/签名/头像/背景 → 保存
  await page.locator('.user-page__profile-card').click()
  await expect(page).toHaveURL(/\/student\/user\/profile-edit/)
  await page.getByPlaceholder('2~16 个字符').fill('干饭王小王')
  await page.getByPlaceholder('一句话介绍自己（≤50 字）').fill('干饭不积极，思想有问题')
  await page.locator('.profile-edit__avatar-item').nth(2).click() // avatar-3
  await page.locator('.profile-edit__background').nth(3).click() // bg-4
  await page.getByRole('button', { name: '保存' }).click()

  // 3. 个人中心同步展示
  await expect(page).toHaveURL(/\/student\/user/)
  await expect(page.getByText('干饭王小王')).toBeVisible()
  await expect(page.getByText('干饭不积极，思想有问题')).toBeVisible()

  // 4. 刷新后资料仍在（按 userId 持久化）
  await page.reload()
  await expect(page.getByText('干饭王小王')).toBeVisible()

  // 5. 换商家账号：资料隔离（商家无该学生资料）
  // 仅清会话键（token/userInfo），**资料键保留**——验证切换账号不串资料
  await page.evaluate(() => {
    localStorage.removeItem('campus_delivery_token')
    localStorage.removeItem('campus_delivery_user')
  })
  await page.reload() // 全量重载重建内存会话（hash goto 不重载）；守卫会带回 login?redirect=
  await page.getByText('商家登录').click()
  await page.getByRole('button', { name: '一键填入商家测试账号' }).click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(/\/admin/)
  // 仅清会话键重载，回学生登录验证资料隔离结果
  await page.evaluate(() => {
    localStorage.removeItem('campus_delivery_token')
    localStorage.removeItem('campus_delivery_user')
  })
  await page.reload()
  await page.getByText('学生登录').click()
  await page.getByRole('button', { name: '一键填入学生测试账号' }).click()
  await page.getByRole('button', { name: '登录' }).click()
  await page.goto('/#/student/user')
  await expect(page.getByText('干饭王小王')).toBeVisible() // 学生资料仍在，未被商家会话覆盖
})
