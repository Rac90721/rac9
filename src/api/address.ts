/**
 * 地址簿接口（V3 后端真实实现，清单 #6 已解决）。
 * 后端契约：/api/v1/users/me/addresses（CRUD + 默认地址），
 * 字段：contact_name / contact_phone / campus_id / delivery_point_id / detail / is_default。
 * 旧的本地 localStorage 实现已移除（不留兼容代码）。
 */
import { del, get, post, put } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type { Address, AddressInput } from '@/types/address'

/** 地址列表（默认地址排首） */
export function getAddressList(options?: RequestOptions): Promise<Address[]> {
  return get<Address[]>(API.ADDRESSES, undefined, options)
}

/** 新建地址（isDefault=true 时后端自动清旧默认） */
export function createAddress(input: AddressInput, options?: RequestOptions): Promise<Address> {
  return post<Address>(API.ADDRESSES, input, options)
}

/** 更新地址（部分字段；isDefault=true 触发后端唯一默认逻辑） */
export function updateAddress(
  id: number,
  patch: Partial<AddressInput> & { isDefault?: boolean },
  options?: RequestOptions,
): Promise<Address> {
  return put<Address>(API.addressItem(id), patch, options)
}

/** 删除地址；删默认地址后后端自动提升最早一条为默认 */
export function deleteAddress(
  id: number,
  options?: RequestOptions,
): Promise<{ deleted: boolean; id: number }> {
  return del<{ deleted: boolean; id: number }>(API.addressItem(id), options)
}

/** 设为默认（复用更新接口的 isDefault 语义） */
export async function setDefaultAddress(id: number): Promise<Address> {
  return updateAddress(id, { isDefault: true })
}
