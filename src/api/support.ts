/**
 * 客服通道接口（批次 4：接真实后端 V4 契约）。
 * GET /support（匿名可访问）→ { phone, channels }。
 */
import { get } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type { SupportInfo } from '@/types/support'

export function getSupportInfo(options?: RequestOptions): Promise<SupportInfo> {
  return get<SupportInfo>(API.SUPPORT_CHANNELS, undefined, options)
}
