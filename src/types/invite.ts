/**
 * 邀请有奖类型（四期 C）。
 * 后端无邀请域 → 演示级本地实现（localStorage 按 userId 隔离）。
 * 真实接口切换点：api/invite.ts（欠债 #18）。
 */

export interface InviteRecord {
  id: string
  /** 受邀人昵称（演示级：模拟种子） */
  inviteeName: string
  /** 奖励金额（分） */
  rewardCents: number
  joinedAt: string
  status: 'PENDING' | 'REWARDED'
}

export interface InviteSummary {
  /** 邀请码（用户 ID 派生，如 CAMPUS{userId}2026） */
  code: string
  inviteCount: number
  /** 累计奖励（分） */
  rewardCents: number
}
