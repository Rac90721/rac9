/**
 * 图片 URL 解析（批次 0：真实后端种子图 /uploads/** 静态资源接入）。
 *
 * 后端 V4.1+ 返回的 image_url 有三种形态：
 * - 完整外链（https://…，如 mock 模式下的 Unsplash 图）：原样返回；
 * - 后端本地种子图（/uploads/seed/*.jpg，V6 种子）：同源部署经 nginx/vite proxy 反代，原样返回；
 *   跨域部署时可通过 VITE_API_ORIGIN 指定后端源站拼接；
 * - 无前导斜杠的相对路径（uploads/xx.jpg）：补前导斜杠；
 * - 空/null/undefined：返回 undefined（调用方走 AppImage 占位兜底）。
 */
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
