/**
 * 头像上传压缩（v4.1 P1 硬性约束：≤2MB 原始图 → canvas 缩到 200×200 → WebP/JPEG 质量 0.8
 * → dataURL 控制在 30–50KB；QuotaExceededError 捕获提示回退，绝不拖垮 store）。
 * canvas 相关为浏览器实现；目标尺寸/质量/预算计算为纯函数（可单测）。
 */

export const AVATAR_UPLOAD_MAX_BYTES = 2 * 1024 * 1024
export const AVATAR_TARGET_DIM = 200
export const AVATAR_TARGET_QUALITY = 0.8
/** dataURL 预算上限（超出则压缩失败回退内置头像） */
export const AVATAR_DATAURL_MAX_CHARS = 80_000

export interface CompressResult {
  ok: boolean
  /** 成功：data URL；失败：原始错误码 */
  dataUrl?: string
  reason?: 'TOO_LARGE' | 'UNSUPPORTED' | 'QUOTA_EXCEEDED' | 'ENCODE_FAILED'
}

/** 目标尺寸计算（等比缩放到 ≤target；已小于目标则保持原样，避免放大糊图） */
export function avatarTargetSizeOf(width: number, height: number, target: number = AVATAR_TARGET_DIM): {
  width: number
  height: number
} {
  const w = Math.max(1, Math.floor(width))
  const h = Math.max(1, Math.floor(height))
  const scale = Math.min(1, target / Math.max(w, h))
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) }
}

/** dataURL 预算校验（约 1.37 倍于字节数；超预算拒绝写入） */
export function dataUrlWithinBudget(dataUrl: string, maxChars: number = AVATAR_DATAURL_MAX_CHARS): boolean {
  return dataUrl.length <= maxChars
}

/**
 * 浏览器端压缩主流程：
 * File → 校验 ≤2MB → createImageBitmap/Image 加载 → canvas 200×200 缩放 → toDataURL(webp/0.8)
 * → 预算校验 → resolve；任何一步失败返回错误码（调用方回退内置头像）。
 */
export async function compressAvatarFile(file: File): Promise<CompressResult> {
  if (file.size > AVATAR_UPLOAD_MAX_BYTES) return { ok: false, reason: 'TOO_LARGE' }
  try {
    const bitmap = await createImageBitmap(file)
    const size = avatarTargetSizeOf(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return { ok: false, reason: 'UNSUPPORTED' }
    ctx.drawImage(bitmap, 0, 0, size.width, size.height)
    bitmap.close()
    // WebP 优先；浏览器不支持时回退 JPEG（同样质量 0.8）
    const dataUrl = canvas.toDataURL('image/webp', AVATAR_TARGET_QUALITY)
    const final = dataUrl.startsWith('data:image/webp')
      ? dataUrl
      : canvas.toDataURL('image/jpeg', AVATAR_TARGET_QUALITY)
    if (!dataUrlWithinBudget(final)) return { ok: false, reason: 'QUOTA_EXCEEDED' }
    return { ok: true, dataUrl: final }
  } catch {
    return { ok: false, reason: 'ENCODE_FAILED' }
  }
}
