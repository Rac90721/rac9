/**
 * 骑手端类型（四期 A，对齐后端真实 rider 域契约，camelize 后形态）。
 * 真实接口：POST /sessions（principal=RIDER）、GET /rider/tasks、GET /rider/tasks/{id}、
 * POST /rider/tasks/{id}/actions、POST /rider/tasks/{id}/locations。
 * 收入统计后端暂无接口 → 演示级本地 mock（api/rider.ts 签名预留，待办 #15）。
 */

export type RiderTaskStatus = 'ASSIGNED' | 'ACCEPTED' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED'

/** GET /rider/tasks 列表项（仅活动任务：ASSIGNED/ACCEPTED/PICKED_UP） */
export interface RiderTaskListItem {
  taskId: number
  taskNo: string
  orderId: number
  status: RiderTaskStatus
  /** 乐观锁版本（动作必带 expectedVersion） */
  version: number
  /** 接单确认时限（毫秒时间戳） */
  confirmDeadline: number
  deliveryPointName: string
  /** "lng,lat" 字符串 */
  deliveryPointGeo: string | null
  shopId: number
  shopName: string
}

/** GET /rider/tasks/{id} 详情（取件码/收货码后端不下发，骑手输入门店/学生出示的码） */
export interface RiderTaskDetail {
  taskId: number
  taskNo: string
  orderId: number
  status: RiderTaskStatus
  version: number
  assignedAt: number | null
  acceptedAt: number | null
  pickedAt: number | null
  deliveredAt: number | null
  confirmDeadline: number
  deliveryPointName: string
  deliveryPointGeo: string | null
  /** 订单状态（详情页联动展示） */
  orderStatus: string
}

export type RiderAction = 'ACCEPT' | 'REJECT' | 'PICKUP' | 'DELIVER' | 'REPORT_ISSUE'

/** POST /rider/tasks/{id}/actions 请求体 */
export interface RiderActionInput {
  action: RiderAction
  expectedVersion?: number
  /** PICKUP：输入门店出示的取件码 */
  pickupCode?: string
  /** DELIVER：输入学生出示的收货码 */
  recvCode?: string
  /** REJECT / REPORT_ISSUE 备注 */
  note?: string
}

/** POST /rider/tasks/{id}/locations 请求体（seq 单调；采样时间毫秒） */
export interface RiderLocationInput {
  taskVersion: number
  seq: number
  sampledAt: number
  lng: number
  lat: number
  accuracy?: number
}

/** 收入统计（演示级 mock；后端接口落地后替换，待办 #15） */
export interface RiderEarnings {
  /** 今日完成单数 */
  todayCount: number
  /** 今日收入（分，演示估算口径） */
  todayCents: number
  /** 近 7 日收入（分） */
  weekCents: number
  /** 累计完成单数 */
  totalCount: number
}
