import type { Router } from 'vue-router'
import { showToast } from 'vant'
import { getToken } from '@/utils/auth-token'
import { useUserStore } from '@/store/user'

/**
 * 全局路由守卫：
 * - 白名单（meta.public）：登录页、首页（含搜索）、档口详情页（游客可浏览菜单）、404
 * - 受限路由（购物车结算/订单/跟踪等）：未登录跳登录页并记录回跳地址
 * - 已登录访问登录页：直接放行回跳目标（或首页）
 * - 学生端区域仅 STUDENT 身份可进（其他身份提示并清理会话）
 *
 * 401 主动跳转由 request.ts 的 onUnauthorized 处理器负责（main.ts 注册），此处只管「未带令牌」场景。
 */
export function setupGuards(router: Router): void {
  router.beforeEach((to) => {
    const token = getToken()
    const userStore = useUserStore()

    // 已登录访问登录页 → 回跳（redirect 参数）或首页
    if (to.path === '/login' && token) {
      const redirect = typeof to.query.redirect === 'string' ? to.query.redirect : '/student/home'
      return { path: redirect }
    }

    // 白名单放行（游客可浏览）
    if (to.meta.public) return true

    // 未登录 → 登录页 + 回跳地址
    if (!token) {
      return { path: '/login', query: { redirect: to.fullPath } }
    }

    // 身份校验：学生端区域仅学生账号
    if (to.path.startsWith('/student') && !userStore.isStudent) {
      showToast('请使用学生账号访问')
      userStore.clear()
      return { path: '/login', query: { redirect: '/student/home' } }
    }

    // 身份校验：商家端区域仅商家账号（批次 B-1；学生误入拦截并提示）
    if (to.meta.requiresShop && !userStore.isShop) {
      showToast('请使用商家账号登录')
      userStore.clear()
      return { path: '/login', query: { redirect: '/admin/orders' } }
    }

    return true
  })
}
