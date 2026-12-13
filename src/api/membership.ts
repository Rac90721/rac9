/**
 * 会员接口（批次 B-4，演示级 mock 实现）。
 * ⚠️ 后端暂无会员接口——本文件为本地实现（localStorage + 延时模拟，REST 签名预留），
 *   TODO: 等待后端会员接口后仅替换本文件实现（页面层无感知）。
 */
import dayjs from 'dayjs'
import type { Membership, PurchaseResult } from '@/types/membership'
import { MEMBERSHIP_PLAN } from '@/types/membership'

const KEY = 'campus_delivery_membership'
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function read(): Membership {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { status: 'NONE' }
    const parsed = JSON.parse(raw) as Partial<Membership>
    if (parsed.status !== 'ACTIVE' && parsed.status !== 'EXPIRED') return { status: 'NONE' }
    return {
      status: parsed.status,
      expireAt: parsed.expireAt ?? null,
      planId: parsed.planId ?? null,
    }
  } catch {
    return { status: 'NONE' }
  }
}

function write(membership: Membership): void {
  localStorage.setItem(KEY, JSON.stringify(membership))
}

/** GET 会员状态（mock：延时 200ms） */
export async function getMembership(): Promise<Membership> {
  await delay(200)
  return read()
}

/** POST 购买会员（mock：延时 1s，月卡 30 天） */
export async function purchaseMembership(_planId: number): Promise<PurchaseResult> {
  await delay(1000)
  const expireAt = dayjs().add(MEMBERSHIP_PLAN.periodDays, 'day').format('YYYY-MM-DDTHH:mm:ss')
  write({ status: 'ACTIVE', expireAt, planId: MEMBERSHIP_PLAN.id })
  return { status: 'ACTIVE', expireAt }
}
