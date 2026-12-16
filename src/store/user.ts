import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { postSessions } from '@/api/auth'
import { clearToken, getToken, setToken } from '@/utils/auth-token'
import { isSessionResult, type LoginRequest } from '@/types/auth'
import { Principal } from '@/constants/enums'

/**
 * 用户会话 store：
 * - token：持久化由 utils/auth-token 负责（request 拦截器直接读取，避免循环依赖）
 * - userInfo：localStorage 持久化，Pinia 初始化时恢复
 * - login 动作：调 POST /sessions，成功后签发会话并写入 userInfo
 *
 * ⚠️ 后端登录响应仅 {token, principal, userId}，无昵称/头像/学号接口——
 * userInfo 中 studentNo/nickname/avatar 为预留可空字段（待后端补用户信息接口，问题清单跟进）。
 */

const USER_INFO_KEY = 'campus_delivery_user'

export interface UserInfo {
  userId: number
  principal: string
  /** 学号（预留：后端无用户信息接口，当前无数据源） */
  studentNo?: string | null
  /** 昵称（预留：同上） */
  nickname?: string | null
  /** 头像（预留：同上） */
  avatar?: string | null
}

function readUserInfo(): UserInfo | null {
  try {
    const raw = localStorage.getItem(USER_INFO_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (typeof parsed !== 'object' || parsed === null) return null
    const info = parsed as Partial<UserInfo>
    if (typeof info.userId !== 'number' || typeof info.principal !== 'string') return null
    return {
      userId: info.userId,
      principal: info.principal,
      studentNo: info.studentNo ?? null,
      nickname: info.nickname ?? null,
      avatar: info.avatar ?? null,
    }
  } catch {
    return null
  }
}

function writeUserInfo(info: UserInfo | null): void {
  if (info === null) {
    localStorage.removeItem(USER_INFO_KEY)
    return
  }
  localStorage.setItem(USER_INFO_KEY, JSON.stringify(info))
}

export const useUserStore = defineStore('user', () => {
  // ---- 状态（初始化时从 localStorage 恢复） ----
  const token = ref<string | null>(getToken())
  const userInfo = ref<UserInfo | null>(readUserInfo())

  const isLoggedIn = computed(() => token.value !== null)

  const isStudent = computed(
    () => userInfo.value !== null && userInfo.value.principal === Principal.STUDENT,
  )

  const isShop = computed(
    () => userInfo.value !== null && userInfo.value.principal === Principal.SHOP,
  )

  const isRider = computed(
    () => userInfo.value !== null && userInfo.value.principal === Principal.RIDER,
  )

  /** 登录成功后写入会话（token + userInfo 双持久化） */
  function applySession(result: { token: string; principal: string; userId: number }): void {
    setToken(result.token)
    token.value = result.token
    const info: UserInfo = {
      userId: result.userId,
      principal: result.principal,
      studentNo: null,
      nickname: null,
      avatar: null,
    }
    userInfo.value = info
    writeUserInfo(info)
  }

  /** 学生登录（手机号 + 口令 或 手机号 + 验证码）；成功返回 true，失败抛出 ApiError（由调用方/请求层处理） */
  async function login(payload: LoginRequest): Promise<boolean> {
    const result = await postSessions(payload, { silent: true })
    // 三方未绑定形态：不签发会话，交由页面引导绑定流程
    if (!isSessionResult(result)) return false
    applySession(result)
    return true
  }

  /** 清空会话（token + userInfo 双清理） */
  function clear(): void {
    clearToken()
    token.value = null
    userInfo.value = null
    writeUserInfo(null)
  }

  return { token, userInfo, isLoggedIn, isStudent, isShop, isRider, applySession, login, clear }
})
