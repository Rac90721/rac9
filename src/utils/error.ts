/**
 * 业务错误归一化 + 错误码文案映射。
 *
 * 后端约定（数据字典 §1.1）：
 * - 成功：HTTP 2xx 直接返回业务数据（无包络）
 * - 失败：HTTP 4xx/5xx + 统一错误体 { code, message, details }
 * - message 是面向开发的中文文案，不能直接展示给用户；以 code 查映射表，
 *   未知 code 用兜底文案（原始 message 仅在 console 输出，便于联调）。
 */
import { camelizeKeys } from '@/utils/camelize'

export class ApiError extends Error {
  readonly httpStatus: number
  readonly code: string
  readonly details: unknown
  /** 是否为请求被主动取消（AbortController），调用方可忽略 */
  readonly isCanceled: boolean

  constructor(httpStatus: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.httpStatus = httpStatus
    this.code = code
    this.details = details
    this.isCanceled = code === 'CANCELED'
  }
}

/** 错误响应体（后端 ErrorBody） */
interface ErrorBody {
  code: string
  message: string
  details?: unknown
}

/** 将任意抛出的错误归一化为 ApiError */
export function normalizeError(err: unknown): ApiError {
  // 已是归一化错误（如 useRequest 内部转抛）
  if (err instanceof ApiError) return err

  const axiosErr = err as {
    code?: string
    message?: string
    response?: { status: number; data?: unknown }
  } | null

  // 主动取消（axios AbortController / AbortError）
  if (axiosErr?.code === 'ERR_CANCELED' || (err instanceof DOMException && err.name === 'AbortError')) {
    return new ApiError(0, 'CANCELED', '请求已取消')
  }

  // 有 HTTP 响应：读后端统一错误体
  if (axiosErr?.response) {
    const body = camelizeKeys(axiosErr.response.data ?? {}) as Partial<ErrorBody>
    const code = typeof body.code === 'string' ? body.code : 'HTTP_ERROR'
    const message =
      typeof body.message === 'string' && body.message ? body.message : `请求失败（${axiosErr.response.status}）`
    return new ApiError(axiosErr.response.status, code, message, body.details)
  }

  // 无响应：网络错误 / 超时 / 后端未启动
  const isTimeout = axiosErr?.code === 'ECONNABORTED' || /timeout/i.test(axiosErr?.message ?? '')
  return new ApiError(
    0,
    isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
    isTimeout ? '请求超时，请稍后重试' : '网络异常，请检查网络连接',
  )
}

type ErrorText = string | ((details: unknown) => string)

/** 后端错误码 → 用户文案（学生端高频码；完整清单见 docs/前端数据字典.md 附录 A） */
const ERROR_TEXT: Record<string, ErrorText> = {
  // 会话
  UNAUTHORIZED: '登录已过期，请重新登录',
  // 登录/注册
  LOGIN_REQUIRED: '请输入手机号',
  PASSWORD_REQUIRED: '请输入密码',
  UNKNOWN_STUDENT: '账号不存在',
  NOT_IN_TRIAL: '当前账号不在试点名单内',
  PHONE_REGISTERED: '该手机号已注册',
  SMS_THROTTLED: '发送过于频繁，请 60 秒后再试',
  SMS_CODE_EXPIRED: '验证码已过期，请重新获取',
  SMS_CODE_WRONG: '验证码错误',
  BAD_PHONE: '手机号格式不正确',
  BAD_TICKET: '绑定已失效，请重新登录',
  TICKET_USED: '绑定已失效，请重新登录',
  TICKET_EXPIRED: '绑定已过期，请重新登录',
  // 浏览/购物车/报价
  SHOP_CLOSED: '门店当前不营业',
  POINT_CLOSED: '该交付点已关闭',
  NO_AVAILABLE_WINDOW: '该门店暂无可用的配送时段',
  BAD_DATE: '配送日期格式不正确',
  BAD_TIME_WINDOW: '配送时段格式不正确',
  DATE_IN_PAST: '配送日期不能早于今天',
  SKU_UNAVAILABLE: '该商品已停售',
  SKU_NOT_IN_SHOP: '商品与门店不匹配',
  EMPTY_ITEMS: '请先选择商品',
  ITEMS_LIMIT: '单次结算的商品种类过多',
  BAD_QTY: '数量不正确',
  QTY_LIMIT: '单个商品最多购买 99 件',
  INSUFFICIENT_STOCK: (d) => sellableText(d, '库存不足'),
  BELOW_MIN_ORDER: (d) => {
    const details = asRecord(d)
    const diff = Number(details?.itemAmountCents) - Number(details?.minOrderCents)
    return Number.isFinite(diff) && diff < 0 ? `还差 ¥${(-diff / 100).toFixed(2)} 起送` : '未达起送额'
  },
  // 报价/建单/支付
  QUOTE_CONDITION_CHANGED: (d) => sellableText(d, '商品库存已变化，请重新确认'),
  QUOTE_EXPIRED: '报价已过期，请重新提交',
  QUOTE_NOT_ACTIVE: '报价已失效，请重新提交',
  QUOTE_ALREADY_USED: '该报价已使用',
  WINDOW_CLOSED: '该配送时段已截止，请选择其他时段',
  PENDING_PAYMENT_EXISTS: '该门店已有一笔待支付订单，请先支付或取消',
  MISSING_IDEMPOTENCY_KEY: '缺少幂等键，请重试',
  PAY_EXPIRED: '支付已超时，订单即将自动关闭',
  ALREADY_PAID: '订单已支付，请勿重复支付',
  PAYMENT_NOT_ALLOWED: '当前订单状态不可支付',
  // 取消/售后
  CANCEL_NOT_ALLOWED: '当前状态不可取消，如有问题请申请售后',
  AFTERSALE_NOT_ALLOWED: '当前订单状态不支持申请售后',
  BAD_TYPE: '售后类型不正确',
  // 其他
  BAD_JSON: '请求格式错误',
  SLOT_EXHAUSTED: '该时段名额已满，请选择其他时段',
  SKU_SOLD_OUT: '商品已售罄',
  STOCK_EXHAUSTED: '库存不足',
  ORDER_VERSION_CONFLICT: '订单状态已变化，请刷新后重试',
  DUPLICATE: '请勿重复提交',
}

function asRecord(details: unknown): Record<string, unknown> | null {
  return typeof details === 'object' && details !== null ? (details as Record<string, unknown>) : null
}

/** INSUFFICIENT_STOCK / QUOTE_CONDITION_CHANGED 共用：details 里有 sellable 时给出剩余数量 */
function sellableText(details: unknown, fallback: string): string {
  const d = asRecord(details)
  const sellable = Number(d?.sellable)
  return Number.isFinite(sellable) && sellable > 0
    ? `可售数量已变化，仅剩 ${sellable} 件`
    : fallback
}

/** 兜底文案（原始 message 面向开发，不直接展示） */
export const FALLBACK_ERROR_TEXT = '操作失败，请稍后重试'

/** ApiError → 用户可展示文案 */
export function errorMessage(err: unknown): string {
  const apiError = err instanceof ApiError ? err : normalizeError(err)
  const text = ERROR_TEXT[apiError.code]
  if (typeof text === 'function') {
    try {
      const result = text(apiError.details)
      if (result) return result
    } catch {
      // 映射函数异常时走兜底
    }
  }
  if (typeof text === 'string' && text) return text
  console.warn('[api] 未映射的错误码:', apiError.code, apiError.message, apiError.details)
  return FALLBACK_ERROR_TEXT
}
