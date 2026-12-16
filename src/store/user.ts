import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { postSessions } from '@/api/auth'
import { clearToken, getToken, setToken } from '@/utils/auth-token'
import { isSessionResult, type LoginRequest } from '@/types/auth'
import { Principal } from '@/constants/enums'
import { defaultProfile, type ProfileInput, type UserProfile } from '@/types/profile'
import { mergeProfile, validateBio, validateNickname } from '@/utils/profile'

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
  /** 昵称（v4.1 P1：资料库按 userId 持久化；登录响应无则 null） */
  nickname?: string | null
  /** 头像（内置 key / data URL；同上） */
  avatar?: string | null
  /** 个性签名（v4.1 P1） */
  bio?: string | null
  /** 主页背景 key（v4.1 P1） */
  homeBackgroundId?: string | null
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

  /** 登录成功后写入会话（token + userInfo 双持久化）并装载该用户资料 */
  function applySession(result: { token: string; principal: string; userId: number }): void {
    setToken(result.token)
    token.value = result.token
    const info: UserInfo = {
      userId: result.userId,
      principal: result.principal,
      studentNo: null,
      nickname: null,
      avatar: null,
      bio: null,
      homeBackgroundId: null,
    }
    userInfo.value = info
    writeUserInfo(info)
    loadProfileFor(result.userId) // v4.1 P1：按 userId 隔离装载资料
  }

  // ---------- v4.1 P1：用户资料（按 userId 隔离持久化，切换账号不串数据） ----------

  function profileKeyOf(userId: number): string {
    return `campus_delivery_profile_${userId}`
  }

  function readProfileFor(userId: number): UserProfile {
    try {
      const raw = localStorage.getItem(profileKeyOf(userId))
      if (!raw) return defaultProfile()
      const parsed = JSON.parse(raw) as Partial<ReturnType<typeof defaultProfile>>
      if (parsed.version !== 1) return defaultProfile()
      return {
        version: 1,
        nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
        avatar: typeof parsed.avatar === 'string' ? parsed.avatar : null,
        bio: typeof parsed.bio === 'string' ? parsed.bio : '',
        homeBackgroundId: typeof parsed.homeBackgroundId === 'string' ? parsed.homeBackgroundId : 'bg-1',
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      }
    } catch {
      return defaultProfile()
    }
  }

  /** 装载某用户资料并合并进 userInfo（登录/切换账号调用） */
  function loadProfileFor(userId: number): void {
    const profile = readProfileFor(userId)
    if (!userInfo.value) return
    userInfo.value = {
      ...userInfo.value,
      nickname: profile.nickname || null,
      avatar: profile.avatar,
      bio: profile.bio || null,
      homeBackgroundId: profile.homeBackgroundId,
    }
  }

  /**
   * 更新资料（校验 + 持久化 + 合并）。
   * 返回 { ok, message?, reason? }；QuotaExceededError 捕获后回退（不写入、不清空会话）。
   */
  function updateProfile(input: ProfileInput): { ok: boolean; message?: string; reason?: string } {
    const current = userInfo.value
    if (!current) return { ok: false, message: '请先登录', reason: 'NOT_LOGGED_IN' }
    if (input.nickname !== undefined) {
      const check = validateNickname(input.nickname)
      if (!check.valid) return { ok: false, message: check.message, reason: 'INVALID_NICKNAME' }
    }
    if (input.bio !== undefined) {
      const check = validateBio(input.bio)
      if (!check.valid) return { ok: false, message: check.message, reason: 'INVALID_BIO' }
    }
    const base = readProfileFor(current.userId)
    const merged = mergeProfile(base, input)
    try {
      localStorage.setItem(profileKeyOf(current.userId), JSON.stringify(merged))
    } catch {
      // QuotaExceededError / 存储异常：不写入、资料保持现状，绝不拖垮 store
      return { ok: false, message: '存储空间不足，已回退到当前头像', reason: 'QUOTA_EXCEEDED' }
    }
    userInfo.value = {
      ...current,
      nickname: merged.nickname || null,
      avatar: merged.avatar,
      bio: merged.bio || null,
      homeBackgroundId: merged.homeBackgroundId,
    }
    return { ok: true }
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

  // 初始化：已恢复会话时装载对应 userId 的资料（刷新后资料仍在）
  if (userInfo.value) {
    loadProfileFor(userInfo.value.userId)
  }

  return {
    token,
    userInfo,
    isLoggedIn,
    isStudent,
    isShop,
    isRider,
    applySession,
    updateProfile,
    loadProfileFor,
    login,
    clear,
  }
})
