import { createRouter, createWebHashHistory } from 'vue-router'
import NProgress from 'nprogress'
import { routes } from './routes'
import { setupGuards } from './guards'

// Hash 模式：纯静态托管（Gitee Pages 等）刷新子页面不 404
const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

// ---- 全局加载进度条（页面切换视觉反馈） ----
// beforeEach 可能连续触发（守卫内 redirect），NProgress 自身幂等（重复 start 无副作用）；
// afterEach / onError 统一收尾，避免卡在进度条上。
router.beforeEach(() => {
  NProgress.start()
})

router.afterEach(() => {
  NProgress.done()
})

router.onError(() => {
  // 路由 chunk 加载失败等场景：收尾进度条，交由页面错误态处理
  NProgress.done()
})

setupGuards(router)

router.afterEach((to) => {
  const title = to.meta.title
  document.title = typeof title === 'string' && title ? `${title} · 校园外卖` : '校园外卖'
})

export default router
