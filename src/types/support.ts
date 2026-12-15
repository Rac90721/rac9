/**
 * 客服通道类型（批次 4：接真实后端 V4 契约）。
 * GET /support（匿名可访问）→ { phone, channels }
 */

export interface SupportChannel {
  /** PHONE / QQ / WECHAT 等 */
  type: string
  value: string
}

export interface SupportInfo {
  phone: string | null
  channels: SupportChannel[]
}

/** GET /api/v1/agreements?type=user|privacy 响应（批次 G2） */
export interface AgreementResult {
  type: 'user' | 'privacy'
  title: string
  content: string
  updatedAt: string
}
