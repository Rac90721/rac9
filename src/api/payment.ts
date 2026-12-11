/**
 * 支付域接口。
 * 注意：POST /orders/{id}/payments 重复发起返回同一有效支付单（后端幂等）；
 * channel 字段为预留（后端当前恒 MOCK 渠道，不读该参数）。
 */
import { post } from './request'
import { API } from '@/constants/api'
import { newIdempotencyKey } from '@/utils/idempotency'
import type { RequestOptions } from '@/types/api'
import type { MockPaySuccessResult, PaymentResult, PayChannelChoice } from '@/types/payment'

export interface CreatePaymentOptions extends RequestOptions {
  /** 重试沿用同键（同 createOrder 策略） */
  idempotencyKey?: string
}

/** POST /orders/{id}/payments：发起支付 */
export function createPayment(
  orderId: number,
  params: { channel?: PayChannelChoice } = {},
  options: CreatePaymentOptions = {},
): Promise<PaymentResult> {
  const { idempotencyKey = newIdempotencyKey(), ...config } = options
  return post<PaymentResult>(
    API.orderPayments(orderId),
    params,
    { ...config, headers: { 'Idempotency-Key': idempotencyKey } },
  )
}

/**
 * POST /debug/payments/{id}/mock-success：模拟支付成功（V3 新增，清单 P0-1）。
 * 走真实入账链路（复用回调处理），订单真实变为 PENDING_ACCEPT；
 * 仅联调环境可用（后端 mock-pay.enabled 开关，生产关闭后 404）。
 */
export function postMockSuccess(
  paymentId: number,
  options?: RequestOptions,
): Promise<MockPaySuccessResult> {
  return post<MockPaySuccessResult>(API.debugMockSuccess(paymentId), undefined, options)
}
