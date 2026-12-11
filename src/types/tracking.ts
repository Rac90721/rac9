/**
 * 配送跟踪类型（对齐数据字典 §3.5 tracking 快照接口）。
 * 时间戳为毫秒 number（位置域约定），与订单域 ISO 字符串不同。
 */

export interface LocationPoint {
  taskId: number
  taskVersion: number
  /** 采样序号（单调） */
  seq: number
  /** 客户端采样时刻（毫秒时间戳，仅参考） */
  sampledAt: number
  /** 服务端接收时刻（毫秒时间戳，新鲜度以它为准） */
  receivedAt: number
  lng: number
  lat: number
  /** 精度（米），服务端已模糊下限 ≥50 */
  accuracyM: number
  coordSys: string
  /** 距上次上报秒数；>30 标灰 */
  ageSeconds: number
  /** ageSeconds>30 为 true，位置需置灰 */
  stale: boolean
}

/** GET /orders/{id}/tracking 响应 */
export interface TrackingSnapshot {
  orderId: number
  orderStatus: string
  /** 仅 DELIVERING 且任务 PICKED_UP 时为 true */
  sharing: boolean
  taskId?: number
  taskStatus?: string
  /** 位置点；null 时键消失，此时顶层 stale=true */
  point?: LocationPoint | null
  /** 仅 point 缺失时出现在顶层 */
  stale?: boolean
}
