import { expect, test } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * 三端登录路由与身份守卫 E2E（v4.1 修复）：
 * 学生/商家/骑手登录各自落点；跨端访问被拦不串端不死循环；
 * 旧会话残留时可在登录页「切换账号」；刷新后角色保持；桌面宽屏 AdminLayout 正常两栏。
 */

test('登录路由：学生→/student、商家→/admin/orders、骑手→/rider，刷新不掉端', async ({ page }) => {
  // v10 R3 QA-08：本条在整套串行首个运行，冷启动首次编译 + 首次 goto/登录可能 >30s → 本用例放宽总时长
  test.setTimeout(120_000)
  await setupApiMock(page)

  // 学生
  await page.goto('/#/login')
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()
  // 冷启动首次编译较慢：首个登录跳转换行放宽到 60s，避免首测 flake（QA v9 O-02 / v10 R3 QA-08）
  await expect(page).toHaveURL(/\/student\/home/, { timeout: 60_000 })
  await page.reload()
  await expect(page).toHaveURL(/\/student\/home/)
  // 等待应用完成启动（避免 goto 与刷新后的启动导航竞争导致回退首页）
  await expect(page.getByPlaceholder('搜索档口 / 菜品')).toBeVisible()

  // 已登录学生访问 /login → 显示切换账号横幅（不再被弹回学生首页）
  await page.goto('/#/login')
  await expect(page.getByText('切换账号')).toBeVisible()
  await expect(page.getByText(/当前身份：学生/)).toBeVisible()

  // 切换账号 → 商家登录
  await page.getByRole('button', { name: '切换账号' }).click()
  await page.getByText('商家登录').click()
  await page.getByRole('button', { name: '一键填入商家测试账号' }).click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(/\/admin\/orders/)
  await page.reload()
  await expect(page).toHaveURL(/\/admin\/orders/)
  // 等待应用完成启动（避免 goto 与刷新后的启动导航竞争）
  await expect(page.getByText('菜品管理').first()).toBeVisible()

  // 商家跨端访问 /student 首页 → 守卫拦下（清会话回登录），不串端不死循环
  await page.goto('/#/student/home')
  await expect(page).toHaveURL(/\/login/)

  // 从登录页切骑手
  await page.getByText('骑手登录').click()
  await page.getByRole('button', { name: '一键填入骑手测试账号' }).click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(/\/rider/)
  await page.reload()
  await expect(page).toHaveURL(/\/rider/)
  // 等待应用完成启动（避免 goto 与刷新后的启动导航竞争）
  await expect(page.getByText('骑手工作台')).toBeVisible()

  // 骑手跨端访问 /admin → 被拦回登录（redirect=/rider），不串端
  await page.goto('/#/admin/orders')
  await expect(page).toHaveURL(/\/login/)
})

test('桌面宽屏：AdminLayout 两栏正常（侧栏 200px，不溢出不白屏）', async ({ page }) => {
  await setupApiMock(page)
  await page.setViewportSize({ width: 1440, height: 900 })

  await page.goto('/#/login')
  await page.getByText('商家登录').click()
  await page.getByRole('button', { name: '一键填入商家测试账号' }).click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(/\/admin\/orders/)

  // 侧栏宽度 ≈200px（px 不被 vw 缩放）
  const side = page.locator('.admin-layout__side')
  const box = await side.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.width).toBeGreaterThan(180)
  expect(box!.width).toBeLessThan(240)

  // 主区正常渲染内容（订单工作台标题/加载态可见，无白屏）
  await expect(page.locator('.admin-layout__main')).toBeVisible()
  await expect(page.getByText('菜品管理').first()).toBeVisible()

  // 菜品管理页四个 Tab 正常
  await page.getByText('菜品管理').first().click()
  await expect(page.getByText('栏目管理')).toBeVisible()
  await expect(page.getByText('时段维护')).toBeVisible()
  await expect(page.getByText('对账单')).toBeVisible()
})

test('骑手桌面宽屏：工作台正常渲染', async ({ page }) => {
  await setupApiMock(page)
  await page.setViewportSize({ width: 1440, height: 900 })

  await page.goto('/#/login')
  await page.getByText('骑手登录').click()
  await page.getByRole('button', { name: '一键填入骑手测试账号' }).click()
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(/\/rider/)
  await expect(page.getByText('骑手工作台')).toBeVisible()
  await expect(page.getByText('今日完成')).toBeVisible()
})
