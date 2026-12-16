/**
 * 图片 URL 解析（批次 0：真实后端种子图 /uploads/** 静态资源接入；
 * 四期任务二：本地素材 withLocalFallback）。
 *
 * 后端 V4.1+ 返回的 image_url 有三种形态：
 * - 完整外链（https://…，如 mock 模式下的 Unsplash 图）：原样返回；
 * - 后端本地种子图（/uploads/seed/*.jpg，V6 种子）：同源部署经 nginx/vite proxy 反代，原样返回；
 *   跨域部署时可通过 VITE_API_ORIGIN 指定后端源站拼接；
 * - 无前导斜杠的相对路径（uploads/xx.jpg）：补前导斜杠；
 * - 空/null/undefined：返回 undefined（调用方走 AppImage 占位兜底）。
 */
import { getLocalImages } from '../constants/localImages'

/**
 * 本地素材优先（四期任务二）：按 localKeys 顺序查本地图（assets/images 约定目录），
 * 命中返回打包后 URL；全部未命中（目录不存在/单图缺失）返回远程源，绝不抛错。
 * 测试可注入 source 映射（默认惰性读 glob 映射；vite.config 依赖链上下文下 glob 不可用 → catch 回退空表）。
 */
export function withLocalFallback(
  remoteUrl: string,
  localKeys: string[],
  source?: Record<string, string>,
): string {
  let map = source
  if (map === undefined) {
    try {
      map = getLocalImages()
    } catch {
      map = {} // config 打包上下文无 glob 宏：安全回退远程源
    }
  }
  for (const key of localKeys) {
    const local = map[key]
    if (local) return local
  }
  return remoteUrl
}

export function resolveImageUrl(url?: string | null): string | undefined {
  if (!url) return undefined
  // 外链 / data URI：原样
  if (/^https?:\/\//i.test(url) || /^data:/i.test(url)) return url
  // 后端种子图：默认同源反代原样；配置了 VITE_API_ORIGIN（跨域后端）则拼接
  if (url.startsWith('/uploads/')) {
    const origin = (import.meta.env.VITE_API_ORIGIN as string | undefined) ?? ''
    if (origin) return origin.replace(/\/+$/, '') + url
    return url
  }
  // 绝对路径原样
  if (url.startsWith('/')) return url
  // 相对路径补前导斜杠
  return `/${url}`
}
