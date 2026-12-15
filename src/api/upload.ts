/**
 * 图片上传接口（批次 G2：接真实后端 V4 契约）。
 * POST /uploads：multipart 字段名 file，≤5MB（超出 422 UPLOAD_TOO_LARGE），
 * 响应 { id, url }（url 为 /uploads/... 相对路径，经 resolveImageUrl 归一）。
 * 演示/失败场景由页面层降级（本地 base64 预览不阻断提交流程）。
 */
import { post } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'

export interface UploadResult {
  id: number
  url: string
}

/** 上传单张图片（multipart/form-data；由 axios 自动设置边界） */
export function uploadImage(file: File, options?: RequestOptions): Promise<UploadResult> {
  const form = new FormData()
  form.append('file', file)
  return post<UploadResult>(API.UPLOADS, form, options)
}
