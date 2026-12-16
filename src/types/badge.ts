/**
 * 成就徽章类型（v4.1 P3）。
 * 数据多源推导：订单/足迹/连续签到/拼单/用券/评价（演示级本地聚合 + 部分持久化计数）。
 * 真实接口切换点：api/personalize.ts（欠债 #21，可选后端统计接口）。
 */

export interface BadgeState {
  key: string
  name: string
  description: string
  unlocked: boolean
  /** 当前进度值 */
  progress: number
  /** 解锁阈值 */
  target: number
}

export interface BadgeStats {
  /** 累计订单数（settle 建单成功计数，持久化） */
  orderCount: number
  /** 足迹店铺数（history store 实时推导） */
  footprintCount: number
  /** 连续签到天数（signin state 实时推导） */
  streak: number
  /** 拼单数（group historyRecords 实时推导） */
  groupCount: number
  /** 用券次数（结算选券计数，持久化） */
  couponUsedCount: number
  /** 评价数（提交评价成功计数，持久化） */
  reviewCount: number
}
