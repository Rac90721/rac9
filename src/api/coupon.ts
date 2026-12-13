/**
 * 优惠券接口（批次 4-1，演示级实现）。
 *
 * ⚠️ 后端暂无优惠券/满减体系（联调清单 #16 未解决）——本文件为**本地 mock 实现**：
 * - 函数签名按 REST 形态设计（getCoupons / claimCoupon / useCoupon），
 * - 模块级内存状态（刷新重置）+ 延时模拟，内置逼真券数据（满减/无门槛/已过期），
 *   TODO: 等待后端优惠券接口后仅替换本文件实现（页面层无感知）。
 */
import dayjs from 'dayjs'
import type { ClaimCouponResult, Coupon, CouponListResult } from '@/types/coupon'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const STORAGE_KEY = 'campus_delivery_coupons'

/** 持久化读取（领取状态刷新不丢；无缓存时用种子初始化） */
function loadState(): Coupon[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) return parsed as Coupon[]
    }
  } catch {
    // 损坏回退种子
  }
  return SEED_COUPONS.map((c) => ({ ...c }))
}

function persist(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

/** 券种子（首次初始化） */
const SEED_COUPONS: Coupon[] = [
  {
    id: 1,
    name: '满 20 减 5',
    amountCents: 500,
    minOrderCents: 2000,
    expireDate: dayjs().add(30, 'day').format('YYYY-MM-DD'),
    shopId: null,
    status: 'AVAILABLE',
  },
  {
    id: 2,
    name: '满 30 减 8',
    amountCents: 800,
    minOrderCents: 3000,
    expireDate: dayjs().add(30, 'day').format('YYYY-MM-DD'),
    shopId: null,
    status: 'AVAILABLE',
  },
  {
    id: 3,
    name: '无门槛 3 元券',
    amountCents: 300,
    minOrderCents: 0,
    expireDate: dayjs().add(15, 'day').format('YYYY-MM-DD'),
    shopId: null,
    status: 'AVAILABLE',
  },
  {
    id: 4,
    name: '满 15 减 3',
    amountCents: 300,
    minOrderCents: 1500,
    expireDate: dayjs().add(7, 'day').format('YYYY-MM-DD'),
    shopId: null,
    status: 'OWNED',
  },
  {
    id: 5,
    name: '无门槛 1 元券',
    amountCents: 100,
    minOrderCents: 0,
    expireDate: dayjs().subtract(2, 'day').format('YYYY-MM-DD'),
    shopId: null,
    status: 'USED',
  },
  {
    id: 6,
    name: '满 10 减 2',
    amountCents: 200,
    minOrderCents: 1000,
    expireDate: dayjs().subtract(1, 'day').format('YYYY-MM-DD'),
    shopId: null,
    status: 'EXPIRED',
  },
]

/** 内存状态（演示级；后端化后由服务端维护） */
const state: Coupon[] = loadState()

/** GET 优惠券列表（mock：延时 300ms，返回内存态全量） */
export async function getCoupons(): Promise<CouponListResult> {
  await delay(300)
  return { coupons: [...state] }
}

/** POST 领取优惠券（mock：延时 500ms，状态 AVAILABLE → OWNED，持久化） */
export async function claimCoupon(couponId: number): Promise<ClaimCouponResult> {
  await delay(500)
  const coupon = state.find((c) => c.id === couponId)
  if (coupon && coupon.status === 'AVAILABLE') {
    coupon.status = 'OWNED'
    persist()
  }
  return { couponId, claimed: true }
}

/** POST 用券（mock：演示级，OWNED → USED；真实抵扣待后端优惠接口） */
export async function useCoupon(couponId: number): Promise<{ used: boolean }> {
  await delay(200)
  const coupon = state.find((c) => c.id === couponId)
  if (coupon && coupon.status === 'OWNED') {
    coupon.status = 'USED'
  }
  return { used: true }
}
