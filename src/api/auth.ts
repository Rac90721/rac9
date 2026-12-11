/**
 * 认证域接口。
 * 注意：验证码不进响应（仅打在服务端日志，联调期需看后端控制台）；
 * 学生登录失败口径（账号不存在/口令错/不在试点名单）是 422 而非 401。
 */
import { del, post } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type { LoginRequest, LoginResult } from '@/types/auth'

/** POST /auth/sms/send：发送验证码（60s 节流、5 分钟有效、一次性） */
export function postSmsCode(phone: string, options?: RequestOptions): Promise<{ sent: boolean }> {
  return post<{ sent: boolean }>(API.SMS_SEND, { phone }, options)
}

/** POST /sessions：登录（principal 分发六种登录） */
export function postSessions(body: LoginRequest, options?: RequestOptions): Promise<LoginResult> {
  return post<LoginResult>(API.SESSIONS, body, options)
}

/** DELETE /sessions/current：登出（服务端吊销会话；无令牌时接口可能 401，客户端仍清理本地） */
export function deleteSession(options?: RequestOptions): Promise<{ ok: boolean }> {
  return del<{ ok: boolean }>(API.SESSIONS_CURRENT, options)
}
