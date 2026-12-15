/**
 * CMS 首页装修接口（批次 4：接真实后端 V4 契约）。
 * GET /cms/home?campusId=1：Banner + 金刚区数据源（匿名可访问）。
 * 失败/空回退本地静态配置由页面层处理（保留降级）。
 */
import { get } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type { CmsHomeResult } from '@/types/cms'

export function getCmsHome(
  campusId = 1,
  options?: RequestOptions,
): Promise<CmsHomeResult> {
  return get<CmsHomeResult>(API.CMS_HOME, { campusId }, options)
}
