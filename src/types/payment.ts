/**
 * 支付域类型（对齐数据字典 §3.4 发起支付响应）。
 * 注意：channel 当前恒 MOCK（真实微信/支付宝未签约）；
 * 真实渠道接入后 prepayId 形态会变为渠道支付参数（前端按不解析内容透传预留）。
 */

/** POST /orders/{id}/payments 响应 */
export interface PaymentResult {
  paymentId: number
  /** Mock 形态：MOCK-PREPAY-{orderId}-{paymentId}；真实渠道后为支付参数/表单 URL */
  prepayId: string
  amountCents: number
  /** 渠道：当前恒 MOCK */
  channel: string
  /** 回调路径（仅信息） */
  callbackPath: string
  /** 支付截止 ISO 字符串（理论上必返回；non_null 下按可选处理） */
  payDeadline?: string | null
}

/** 支付渠道选择（枚举见 constants/enums.ts PayChannel；后端当前不读该参数，预留） */
export type PayChannelChoice = 'WECHAT' | 'ALIPAY'

/** POST /debug/payments/{id}/mock-success 响应（V3 新增，走真实入账链路） */
export interface MockPaySuccessResult {
  received: boolean
  /** 入账后的订单状态（PENDING_ACCEPT） */
  orderStatus: string
}
