/**
 * 会员类型（批次 B-4，演示级）。
 * ⚠️ 后端暂无会员接口——api/membership.ts 为本地 mock 实现（localStorage + 延时，
 * REST 签名预留），后端补接口后仅替换实现文件。
 * 会员免配送费仅参与前端合计展示；真实抵扣待后端会员接口（催办登记）。
 */

export type MembershipStatus = 'NONE' | 'ACTIVE' | 'EXPIRED'

export interface Membership {
  status: MembershipStatus
  /** 到期时间（ISO；ACTIVE 时有值） */
  expireAt?: string | null
  /** 已购套餐 id */
  planId?: number | null
}

export interface MembershipPlan {
  id: number
  name: string
  /** 售价（分） */
  priceCents: number
  /** 有效期（天） */
  periodDays: number
}

/** 演示套餐：月卡 30 元（v6 US-10：¥30/月） */
export const MEMBERSHIP_PLAN: MembershipPlan = {
  id: 1,
  name: '校园外卖会员 · 月卡',
  priceCents: 3000,
  periodDays: 30,
}

export interface PurchaseResult {
  status: 'ACTIVE'
  expireAt: string
}
