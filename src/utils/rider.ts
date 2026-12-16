/**
 * 骑手端纯函数（四期 A，全部可单测）。
 * - 状态 → 可执行动作 / 文案
 */
import type { RiderAction, RiderTaskStatus } from '@/types/rider'

/** 状态 → 主按钮动作（任务卡 CTA） */
export function primaryActionOf(status: RiderTaskStatus): RiderAction | null {
  if (status === 'ASSIGNED') return 'ACCEPT'
  if (status === 'ACCEPTED') return 'PICKUP'
  if (status === 'PICKED_UP') return 'DELIVER'
  return null
}

/** 状态 → 文案 */
export function riderStatusTextOf(status: RiderTaskStatus): string {
  const map: Record<RiderTaskStatus, string> = {
    ASSIGNED: '待接单',
    ACCEPTED: '前往取餐',
    PICKED_UP: '配送中',
    DELIVERED: '已送达',
    CANCELLED: '已取消',
  }
  return map[status] ?? status
}

/** 状态 → 下一步动作文案（按钮文字） */
export function riderActionTextOf(action: RiderAction): string {
  const map: Record<RiderAction, string> = {
    ACCEPT: '接单',
    REJECT: '拒单',
    PICKUP: '我已取餐',
    DELIVER: '确认送达',
    REPORT_ISSUE: '上报异常',
  }
  return map[action]
}
