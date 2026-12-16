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

    // 已登录访问登录页 → 放行：登录页显示「当前身份 + 切换账号」横幅
    // （v4.1 修复：旧会话残留时用户必须能在登录页主动切换身份，
    //   否则被直接弹回本端首页，商家/骑手将永远无法登录——「总跳到学生端」根因）
    if (to.path === '/login' && token) {
      return true
    }

    // 白名单放行（游客可浏览）；但已登录的其他端身份不得串入学生端公开页
    // （v4.1 修复：首页/搜索/档口为 public，商家/骑手会话直接访问会停留在学生端——与
    //  「跨端不串端」口径冲突，先于白名单拦截并回登录）
    if (to.meta.public) {
      if (token && !userStore.isStudent && to.path.startsWith('/student')) {
        showToast('请使用学生账号访问')
        userStore.clear()
        return { path: '/login', query: { redirect: '/student/home' } }
      }
      return true
    }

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
