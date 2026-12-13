/**
 * 商家端接口（真实后端 merchant 组，批次 B-1 直接联调）。
 * 鉴权：SHOP token（后端从会话取 shopId 自动归属本店）。
 */
import { get, patch, post } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type {
  MerchantActionParams,
  MerchantOrder,
  MerchantOrderDetail,
  MerchantPickupCode,
  MerchantProductInput,
  SkuPatchParams,
} from '@/types/merchant'

/** GET /merchant/orders：本店订单（按状态筛选；后端 LIMIT 200 无分页） */
export function getMerchantOrders(
  params?: { status?: string },
  options?: RequestOptions,
): Promise<MerchantOrder[]> {
  return get<MerchantOrder[]>(API.MERCHANT_ORDERS, params, options)
}

/** GET /merchant/orders/{id}：本店订单详情（含成交商品行） */
export function getMerchantOrderDetail(
  orderId: number,
  options?: RequestOptions,
): Promise<MerchantOrderDetail> {
  return get<MerchantOrderDetail>(API.merchantOrder(orderId), undefined, options)
}

/** POST /merchant/orders/{id}/actions：ACCEPT / REJECT（reason 必填）/ READY（带期望版本） */
export function merchantOrderAction(
  orderId: number,
  body: MerchantActionParams,
  options?: RequestOptions,
): Promise<{ orderId: number; status: string }> {
  return post<{ orderId: number; status: string }>(API.merchantOrderActions(orderId), body, options)
}

/** GET /merchant/orders/{id}/pickup-code：门店出示取件码（仅 READY_FOR_PICKUP 状态可查） */
export function getMerchantPickupCode(
  orderId: number,
  options?: RequestOptions,
): Promise<MerchantPickupCode> {
  return get<MerchantPickupCode>(API.merchantPickupCode(orderId), undefined, options)
}

/** PATCH /merchant/skus/{id}：改价 / 调库存（差额记流水）/ 上下架 */
export function patchSku(
  skuId: number,
  body: SkuPatchParams,
  options?: RequestOptions,
): Promise<{ skuId: number; updated: boolean }> {
  return patch<{ skuId: number; updated: boolean }>(API.merchantSku(skuId), body, options)
}

/** POST /merchant/products：新建商品（类目 FOOD/RETAIL） */
export function createMerchantProduct(
  body: MerchantProductInput,
  options?: RequestOptions,
): Promise<{ productId: number; name: string; category: string }> {
  return post<{ productId: number; name: string; category: string }>(API.MERCHANT_PRODUCTS, body, options)
}
