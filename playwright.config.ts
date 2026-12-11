import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright E2E 配置（移动端 H5 仿真）：
 * - viewport 按 iPhone 13 逻辑分辨率（390×844，与设计稿 390 基准一致）
 * - webServer 自动拉起 vite dev（走 dev proxy 配置，但测试内已 route 拦截 /api/v1/** 全部请求）
 * - API 数据源：tests/e2e/mock/api.ts 有状态内存 mock（不依赖真实后端，可独立 CI；
 *   如需真实后端联调，将 baseURL 指向 dev server 且禁用 route 拦截即可，见 mock 文件注释）
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  // dev server 首次编译较慢，放宽单步断言窗口
  expect: { timeout: 10_000 },
  retries: 0,
  workers: 1, // 有状态 mock + 移动端测试串行稳定
  reporter: [
    ['list'],
    // 可视化 HTML 报告（npx playwright show-report 查看；含失败截图/trace）
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL: 'http://localhost:5173',
    ...devices['iPhone 13'],
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'mobile-chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
