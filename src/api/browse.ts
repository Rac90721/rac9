/**
 * 浏览域接口（匿名可访问：无需登录）。
 * 每个接口函数末参统一接受 RequestOptions（signal 由 useRequest 注入 / 手动取消）。
 */
import { get } from './request'
import { API } from '@/constants/api'
import type { Campus, DeliveryPoint, DeliverySlot, MenuData, Shop, ShopListParams } from '@/types/browse'
import type { RequestOptions } from '@/types/api'

/** GET /delivery-points：交付点列表 */
export function getDeliveryPoints(options?: RequestOptions): Promise<DeliveryPoint[]> {
  return get<DeliveryPoint[]>(API.DELIVERY_POINTS, undefined, options)
}

/** GET /shops/{id}/delivery-slots：学生端可用配送时段（V3 新增，清单 P0-2） */
export function getDeliverySlots(
  shopId: number,
  params?: { date?: string; deliveryPointId?: number },
  options?: RequestOptions,
): Promise<DeliverySlot[]> {
  return get<DeliverySlot[]>(API.shopDeliverySlots(shopId), params, options)
}

/** GET /campuses：校区列表（V3 新增，清单 #18） */
export function getCampuses(options?: RequestOptions): Promise<Campus[]> {
  return get<Campus[]>(API.CAMPUSES, undefined, options)
}

/** GET /shops：门店列表（keyword 搜索 / deliveryPointId 筛选可送状态） */
export function getShopList(params?: ShopListParams, options?: RequestOptions): Promise<Shop[]> {
  return get<Shop[]>(API.SHOPS, params, options)
}

/** GET /shops/{id}/menu：门店菜单（商品 → 规格，含实时可售量） */
export function getShopMenu(shopId: number, options?: RequestOptions): Promise<MenuData> {
  return get<MenuData>(API.shopMenu(shopId), undefined, options)
}
