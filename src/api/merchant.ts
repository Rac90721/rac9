/**
 * 商家端接口（真实后端 merchant 组，批次 B-1 联调 + 批次 G1 补全）。
 * 鉴权：SHOP token（后端从会话取 shopId 自动归属本店）。
 * G1 新增：栏目管理（v5/D）、时段维护（P2-15）、日对账单（P2-16）。
 */
import { del, get, patch, post, put } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type {
  AttachProductsInput,
  MerchantActionParams,
  MerchantOrder,
  MerchantOrderDetail,
  MerchantPickupCode,
  MerchantProductInput,
  MerchantSlotInput,
  MerchantSlotRow,
  MerchantStatement,
  ShopSection,
  ShopSectionInput,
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

// ==================== G1：栏目管理（v5/D，店铺路径参数须为本店，否则 404） ====================

/** GET /merchant/shops/{shopId}/sections：本店栏目列表（sort 升序） */
export function getShopSections(
  shopId: number,
  options?: RequestOptions,
): Promise<ShopSection[]> {
  return get<ShopSection[]>(API.merchantShopSections(shopId), undefined, options)
}

/** POST /merchant/shops/{shopId}/sections：新建栏目（重名 409） */
export function createShopSection(
  shopId: number,
  body: ShopSectionInput,
  options?: RequestOptions,
): Promise<ShopSection> {
  return post<ShopSection>(API.merchantShopSections(shopId), body, options)
}

/** PUT /merchant/shops/{shopId}/sections/{sectionId}：改栏目（name/sort/status 部分更新） */
export function updateShopSection(
  shopId: number,
  sectionId: number,
  body: ShopSectionInput,
  options?: RequestOptions,
): Promise<ShopSection> {
  return put<ShopSection>(API.merchantShopSection(shopId, sectionId), body, options)
}

/** DELETE /merchant/shops/{shopId}/sections/{sectionId}：删栏目（商品自动脱挂） */
export function deleteShopSection(
  shopId: number,
  sectionId: number,
  options?: RequestOptions,
): Promise<{ deleted: boolean; sectionId: number }> {
  return del<{ deleted: boolean; sectionId: number }>(
    API.merchantShopSection(shopId, sectionId),
    options,
  )
}

/** PUT /merchant/shops/{shopId}/sections/{sectionId}/products：全量替换栏目商品 */
export function attachSectionProducts(
  shopId: number,
  sectionId: number,
  body: AttachProductsInput,
  options?: RequestOptions,
): Promise<{ sectionId: number; productIds: number[] }> {
  return put<{ sectionId: number; productIds: number[] }>(
    API.merchantSectionProducts(shopId, sectionId),
    body,
    options,
  )
}

// ==================== G1：时段维护（P2-15） ====================

/** PUT /merchant/slots/{id}：店长改配额/状态（quota 低于已订自动钳位） */
export function putMerchantSlot(
  slotId: number,
  body: MerchantSlotInput,
  options?: RequestOptions,
): Promise<MerchantSlotRow> {
  return put<MerchantSlotRow>(API.merchantSlot(slotId), body, options)
}

// ==================== G1：日对账单（P2-16） ====================

/** GET /merchant/statements?date=yyyy-MM-dd：本店日对账单（无数据返回空数组） */
export function getMerchantStatements(
  params?: { date?: string },
  options?: RequestOptions,
): Promise<MerchantStatement[]> {
  return get<MerchantStatement[]>(API.MERCHANT_STATEMENTS, params, options)
}
