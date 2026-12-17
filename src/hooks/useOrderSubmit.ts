import { computed, ref, shallowRef } from 'vue'
import { createOrder, createQuote } from '@/api/order'
import { useRequest } from '@/api/useRequest'
import { newIdempotencyKey } from '@/utils/idempotency'
import { normalizeError, type ApiError } from '@/utils/error'
import type { CreateOrderResult, QuoteRequest, QuoteResult } from '@/types/order'

/** 报价有效期（后端固定 15 分钟；响应不含 expires_at，前端本地计时） */
const QUOTE_TTL_MS = 15 * 60 * 1000

export interface UseOrderSubmitOptions {
  /** 建单成功回调（页面在此跳转支付并清理购物车） */
  onSuccess?: (order: CreateOrderResult, quote: QuoteResult) => void
}

/**
 * 订单提交流程 hook（报价 → 幂等建单）。
 *
 * - 防重复提交：submitting 锁；幂等键策略——同一笔订单的失败重试沿用同键
 *   （后端同键同内容返回原订单，防「网络超时但实际已建单」产生重复单），
 *   建单成功后才清除键，下一次提交生成新键。
 * - 报价新鲜度：报价超 15 分钟自动重新报价（价格快照过期），保证以服务端最新价成交。
 * - 错误处理：Toast 由请求层统一弹（非 silent）；本 hook 记录 submitError 供页面展示。
 * - 组件卸载时进行中的请求被 useRequest 自动取消。
 */
export function useOrderSubmit(options: UseOrderSubmitOptions = {}) {
  const { onSuccess } = options

  const submitting = ref(false)
  const submitError = shallowRef<ApiError | null>(null)

  const {
    data: quote,
    loading: quoting,
    error: quoteError,
    run: runQuote,
  } = useRequest(createQuote, { manual: true })

  /** 本地报价时间（响应无 expires_at，以此估算 15 分钟有效期） */
  let quoteAt = 0
  let idempotencyKey: string | null = null

  /** 报价是否已过期（过期需重新报价再建单） */
  const quoteExpired = computed(
    () => quote.value !== undefined && Date.now() - quoteAt >= QUOTE_TTL_MS,
  )

  /** 手动报价（切换交付点/点击「重新计价」）；成功刷新 quoteAt */
  async function doQuote(params: QuoteRequest): Promise<QuoteResult | undefined> {
    // v6 R3 N-01：params 必填（TS 约束 + 运行时兜底），禁止无 items 的报价掩盖错价
    if (!params || !Array.isArray(params.items) || params.items.length === 0) return undefined
    const result = await runQuote(params)
    if (result) quoteAt = Date.now()
    return result
  }

  /**
   * 提交订单（V3：remark/utensils 随单提交）。
   * 返回 CreateOrderResult 表示成功；undefined 表示失败（错误见 submitError/Toast）。
   */
  async function submit(
    params: QuoteRequest,
    extra?: {
      remark?: string
      utensils?: number
      couponId?: number
      /** 履约方式（批次 3：V4.1 契约，落库 take_type 透传；缺省 DELIVERY） */
      takeType?: 'DELIVERY' | 'SELF_PICKUP'
    },
  ): Promise<CreateOrderResult | undefined> {
    // 防重复提交
    if (submitting.value) return undefined
    // 防御性校验（页面已做 UI 校验；这里兜底不产生无效请求）
    if (params.items.length === 0 || params.deliveryPointId === null || params.deliveryPointId === undefined) {
      return undefined
    }

    submitting.value = true
    submitError.value = null
    try {
      // 报价不存在或已过期 → 重新报价，确保以服务端最新价成交
      const freshQuote = !quote.value || quoteExpired.value ? await runQuote(params) : quote.value
      if (!freshQuote) return undefined

      // 幂等键：失败重试沿用同键；成功才清键
      const key = idempotencyKey ?? newIdempotencyKey()
      idempotencyKey = key

      const order = await createOrder(
        {
          quoteId: freshQuote.quoteId,
          remark: extra?.remark,
          utensils: extra?.utensils,
          couponId: extra?.couponId,
          takeType: extra?.takeType,
        },
        { idempotencyKey: key, silent: true }, // 建单失败由页面按 submitError 展示
      )
      if (order) {
        idempotencyKey = null
        onSuccess?.(order, freshQuote)
      }
      return order
    } catch (err) {
      submitError.value = normalizeError(err)
      return undefined
    } finally {
      submitting.value = false
    }
  }

  return { submitting, submitError, quote, quoting, quoteError, quoteExpired, doQuote, submit }
}
