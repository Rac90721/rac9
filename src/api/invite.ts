/**
 * 邀请有奖接口（四期 C：真实接口切换点）。
 * ⚠️ 后端无邀请域 → 演示级本地实现（邀请码 = CAMPUS{userId}2026，记录与奖励 localStorage 按用户隔离）。
 * TODO（已登记 docs/后端遗留待办清单.md #18）：
 *   GET  /users/me/invites           → { code, invite_count, reward_cents }
 *   GET  /users/me/invites/records   → [{ invitee_name, reward_cents, joined_at, status }]
 *   POST /users/me/invites/claim     → 领取邀请奖励
 */
import { useUserStore } from '@/store/user'
import type { InviteRecord, InviteSummary } from '@/types/invite'

const RECORDS_KEY_PREFIX = 'campus_delivery_invite_records'

function recordsKeyOf(userId: number): string {
  return `${RECORDS_KEY_PREFIX}_${userId}`
}

function seedRecords(userId: number): InviteRecord[] {
  // 演示种子：2 条已奖励记录（新用户首看有内容）
  return [
    {
      id: `inv-${userId}-1`,
      inviteeName: '室友小李',
      rewardCents: 300,
      joinedAt: new Date(Date.now() - 3 * 24 * 3600_000).toISOString(),
      status: 'REWARDED',
    },
    {
      id: `inv-${userId}-2`,
      inviteeName: '同学阿伟',
      rewardCents: 300,
      joinedAt: new Date(Date.now() - 24 * 3600_000).toISOString(),
      status: 'REWARDED',
    },
  ]
}

function readRecords(userId: number): InviteRecord[] {
  try {
    const raw = localStorage.getItem(recordsKeyOf(userId))
    if (raw === null) {
      const seeds = seedRecords(userId)
      localStorage.setItem(recordsKeyOf(userId), JSON.stringify(seeds))
      return seeds
    }
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as InviteRecord[]) : seedRecords(userId)
  } catch {
    return seedRecords(userId)
  }
}

/** GET 邀请汇总（本地实现：邀请码 + 计数 + 累计奖励） */
export async function getInviteSummary(): Promise<InviteSummary> {
  const userId = useUserStore().userInfo?.userId
  if (userId === null || userId === undefined) {
    return { code: 'CAMPUS000000', inviteCount: 0, rewardCents: 0 }
  }
  const records = readRecords(userId)
  return {
    code: `CAMPUS${userId}2026`,
    inviteCount: records.length,
    rewardCents: records.reduce((sum, r) => sum + r.rewardCents, 0),
  }
}

/** GET 邀请记录 */
export async function getInviteRecords(): Promise<InviteRecord[]> {
  const userId = useUserStore().userInfo?.userId
  if (userId === null || userId === undefined) return []
  return readRecords(userId)
}
