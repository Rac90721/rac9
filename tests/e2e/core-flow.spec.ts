import { expect, test } from '@playwright/test'
import { setupApiMock } from './mock/api'

/**
 * 核心链路 E2E（简历展示用例）：
 * 游客进入首页 → 浏览档口菜单 → 点击加购触发登录拦截 → 登录成功回跳 →
 * 加购成功 → 结算（选交付点 → 报价 → 幂等建单）→ 收银台（模拟支付）→ 订单详情 → 订单列表可见。
 * 数据源：tests/e2e/mock/api.ts 有状态内存 mock（不依赖真实后端，可独立 CI）。
 */
test('核心链路：浏览 → 加购登录拦截 → 登录回跳 → 结算下单 → 订单列表', async ({ page }) => {
  await setupApiMock(page)

  // 1. 游客进入首页：档口卡片可见（白名单游客可浏览）
  // 批次 B：猜你喜欢卡片也带店名 → 用档口列表区作用域精确断言（避免 strict mode 多匹配）
  await page.goto('/')
  const shopListCard = page.locator('.home__list').getByText('第一食堂快餐').first()
  await expect(shopListCard).toBeVisible()

  // 2. 进入档口菜单页（游客可浏览）
  await shopListCard.click()
  await expect(page).toHaveURL(/\/student\/shop\/1/)
  await expect(page.getByText('宫保鸡丁饭')).toBeVisible()

  // 3. 点击加购 → 未登录 → 拦截跳登录页并带 redirect
  // 等待路由过渡稳定（懒加载 chunk + NProgress 完成），避免点击偶发丢失
  await page.waitForTimeout(300)
  const addBtn = page.locator('.dish-item__btn--add').first()
  await expect(addBtn).toBeVisible()
  await addBtn.click()
  await expect(page).toHaveURL(/\/login\?redirect=/)

  // 4. 登录：切「密码登录」→ 填手机号/口令 → 勾选协议 → 登录
  await page.getByText('密码登录').click()
  await page.getByPlaceholder('请输入手机号').fill('13800000001')
  await page.getByPlaceholder('请输入口令（8 位以上）').fill('student-1-2026')
  await page.locator('.van-checkbox').click()
  await page.getByRole('button', { name: '登录' }).click()

  // 5. 登录成功回跳档口页；再次加购成功（购物车条出现）
  await expect(page).toHaveURL(/\/student\/shop\/1/)
  await page.locator('.dish-item__btn--add').first().click()
  await expect(page.locator('.cart-bar')).toBeVisible()

  // 6. 去结算 → 选交付点（触发报价）→ 等待报价完成 → 提交订单（幂等建单）
  await page.getByRole('button', { name: '去结算' }).click()
  await expect(page).toHaveURL(/\/student\/settle\/1/)
  await page.getByText('请选择交付点').click()
  await page.locator('.point-sheet__item').first().click()
  // 报价完成的标志：费用明细「配送费」的值不再是「选择地址后计算」（显示具体金额）
  await expect(page.getByText('¥2.00').first()).toBeVisible()
  const submitBtn = page.getByRole('button', { name: '提交订单' })
  await expect(submitBtn).toBeEnabled()
  await submitBtn.click()

  // 7. 建单成功跳收银台：金额与订单号可见
  await expect(page).toHaveURL(/\/student\/pay\/\d+/)
  await expect(page.getByText('16.00')).toBeVisible()

  // 8. 确认支付 → mock-success 真实入账（V3）→ 跳订单详情，状态为「待接单」
  await page.getByRole('button', { name: '确认支付' }).click()
  await expect(page).toHaveURL(/\/student\/order-detail\/\d+/)
  // 入账后状态标签：PENDING_ACCEPT → 待接单（真实状态机流转的证明）
  await expect(page.getByText('待接单').first()).toBeVisible()

  // 9. 订单列表可见该笔订单（状态同样为待接单）
  // Hash 路由模式：goto 需带 # 前缀
  await page.goto('/#/student/orders')
  await expect(page.getByText('待接单').first()).toBeVisible()
})
