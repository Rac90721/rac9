/**
 * 商家端纯函数（批次 G1，全部可单测）。
 * - 对账单指标归一（接口无数据/键缺失时归零展示，页面空态由调用方判断）
 * - 栏目状态文案
 */
import type { MerchantStatement } from '@/types/merchant'

/** 对账指标（分）；接口返回空数组时调用方不渲染卡片，此处仅做行内空值防御 */
export interface StatementMetrics {
  orders: number
  receivableCents: number
  deliveredCents: number
  receivedCents: number
  refundedCents: number
}

/** 对账单行 → 指标（键缺失/非数字一律归零，绝不因脏数据 NaN） */
export function statementMetricsOf(row?: MerchantStatement | null): StatementMetrics {
  const num = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : 0
  return {
    orders: Math.floor(num(row?.orders)),
    receivableCents: Math.round(num(row?.receivableCents)),
    deliveredCents: Math.round(num(row?.deliveredCents)),
    receivedCents: Math.round(num(row?.receivedCents)),
    refundedCents: Math.round(num(row?.refundedCents)),
  }
}

/** 栏目状态文案（ACTIVE=展示中 / INACTIVE=已隐藏） */
export function sectionStatusTextOf(status: string): string {
  return status === 'ACTIVE' ? '展示中' : '已隐藏'
}
