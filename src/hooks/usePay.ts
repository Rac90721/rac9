import { ref, shallowRef } from 'vue'
import { createPayment, postMockSuccess } from '@/api/payment'
import { useRequest } from '@/api/useRequest'
import { newIdempotencyKey } from '@/utils/idempotency'
import { normalizeError, type ApiError } from '@/utils/error'
import type { MockPaySuccessResult, PaymentResult, PayChannelChoice } from '@/types/payment'

export interface UsePayOptions {
  /** 支付入账成功后的回调（页面在此弹「支付成功」并跳转订单详情） */
  onSuccess?: (payment: PaymentResult, mockResult: MockPaySuccessResult) => void
}

/**
 * 支付流程 hook（发起支付 → mock-success 真实入账）。
 *
 * V3 后端已补联调端点 POST /debug/payments/{paymentId}/mock-success（清单 P0-1）：
 * 走真实入账链路，订单真实变为 PENDING_ACCEPT——不再需要前端「模拟成功」弹窗兜底。
 * 注意：该端点仅联调环境可用（后端 mock-pay.enabled 开关，生产关闭后 404，
 * 此时真实渠道应已签约，前端接入渠道调起流程）。
 *
 * - 防重复：paying 锁；幂等键策略同建单（失败重试沿用同键）。
 * - 失败：payError 记录，Toast 由页面统一展示（请求层 silent 避免双弹）。
 */
export function usePay(options: UsePayOptions = {}) {
  const { onSuccess } = options

  const paying = ref(false)
  const payError = shallowRef<ApiError | null>(null)

  const { data: payment, run: runCreatePayment } = useRequest(createPayment, { manual: true })
  const { run: runMockSuccess } = useRequest(postMockSuccess, { manual: true })

  let idempotencyKey: string | null = null

  async function pay(
    orderId: number,
    channel: PayChannelChoice,
  ): Promise<PaymentResult | undefined> {
    if (paying.value) return undefined
    paying.value = true
    payError.value = null
    try {
      const key = idempotencyKey ?? newIdempotencyKey()
      idempotencyKey = key

      // 1. 发起支付：重复发起返回同一有效支付单（后端幂等）
      const result = await runCreatePayment(orderId, { channel }, { idempotencyKey: key, silent: true })
      if (!result) return undefined

      // 联调观察：打印支付参数（真实渠道后改为调起 SDK）
      console.log('[pay] 支付参数:', JSON.stringify(result, null, 2))

      // 2. mock-success 真实入账：订单 → PENDING_ACCEPT
      const mockResult = await runMockSuccess(result.paymentId, { silent: true })
      if (!mockResult) return undefined

      idempotencyKey = null
      onSuccess?.(result, mockResult)
      return result
    } catch (err) {
      payError.value = normalizeError(err)
      return undefined
    } finally {
      paying.value = false
    }
  }

  return { paying, payError, payment, pay }
}
