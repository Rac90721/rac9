/**
 * 认证域类型（对齐数据字典 §3.2）。
 * 登录响应分两种形态：正常签发会话 / 三方未绑定返回绑定票据。
 */

/** POST /sessions 请求体（按 principal 分发） */
export interface LoginRequest {
  principal: 'STUDENT' | 'WECHAT' | 'QQ' | 'SHOP' | 'RIDER' | 'OPS'
  /** STUDENT：手机号 */
  phone?: string
  /** STUDENT：口令（与 smsCode 二选一）；SHOP/RIDER/OPS 必填 */
  password?: string
  /** STUDENT：短信验证码（免口令登录） */
  smsCode?: string
  /** WECHAT/QQ：三方授权 code */
  code?: string
  /** SHOP/RIDER/OPS：账号 id */
  userId?: number
}

/** 登录成功（签发会话） */
export interface SessionResult {
  token: string
  principal: string
  userId: number
}

/** 三方登录未绑定（HTTP 200，引导绑定） */
export interface BindRequiredResult {
  bindRequired: true
  bindTicket: string
  provider: string
}

export type LoginResult = SessionResult | BindRequiredResult

/** 类型收窄：是否已签发会话 */
export function isSessionResult(result: LoginResult): result is SessionResult {
  return typeof (result as SessionResult).token === 'string'
}
