import type { Router } from 'vue-router'
import { showToast } from 'vant'
import { getToken } from '@/utils/auth-token'
import { useUserStore } from '@/store/user'

/**
 * 全局路由守卫：
 * - 白名单（meta.public）：登录页、首页（含搜索）、档口详情页（游客可浏览菜单）、404
 * - 受限路由（购物车结算/订单/跟踪等）：未登录跳登录页并记录回跳地址
 * - 已登录访问登录页：按 principal 分流回跳（批次 3：V6 口径——学生回学生首页、
 *   商家回商家工作台；redirect 跨端时回落本端首页，防串端）
 * - 学生端区域仅 STUDENT 身份可进（其他身份提示并清理会话）
 *
 * 401 主动跳转由 request.ts 的 onUnauthorized 处理器负责（main.ts 注册），此处只管「未带令牌」场景。
 */
export function setupGuards(router: Router): void {
  router.beforeEach((to) => {
    const token = getToken()
    const userStore = useUserStore()

    /** 当前身份默认首页（按 principal 分流） */
    const homePathOf = (): string => {
      if (userStore.isShop) return '/admin/orders'
      if (userStore.isRider) return '/rider'
      return '/student/home'
    }

    // 已登录访问登录页 → 按身份回跳：redirect 与本端一致才采用，跨端回落到本端首页
    if (to.path === '/login' && token) {
      const redirect = typeof to.query.redirect === 'string' ? to.query.redirect : ''
      const sameZone =
        (userStore.isShop && redirect.startsWith('/admin')) ||
        (userStore.isRider && redirect.startsWith('/rider')) ||
        (!userStore.isShop && !userStore.isRider && redirect.startsWith('/student'))
      return { path: sameZone ? redirect : homePathOf() }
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

    // 身份校验：骑手端区域仅骑手账号（四期 A）
    if (to.meta.requiresRider && !userStore.isRider) {
      showToast('请使用骑手账号登录')
      userStore.clear()
      return { path: '/login', query: { redirect: '/rider' } }
    }

    return true
  })
}
