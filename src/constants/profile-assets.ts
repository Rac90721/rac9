/**
 * 内置头像与主页背景（v4.1 P1）。
 * 头像：8 个内联 SVG data-URI（渐变 + 简笔元素）——零网络、零碎图、AppImage 直接可用；
 * 背景：6 套主页渐变主题卡（id → CSS background 字符串）。
 */

const svgDataUri = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`

const avatarSvg = (from: string, to: string, emoji: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100" height="100" rx="50" fill="url(#g)"/><circle cx="50" cy="42" r="20" fill="rgba(255,255,255,0.9)"/><path d="M20 90c4-14 16-20 30-20s26 6 30 20" fill="rgba(255,255,255,0.9)"/><text x="50" y="47" text-anchor="middle" font-size="18">${emoji}</text></svg>`

/** 内置头像（avatar-1..8） */
export const BUILTIN_AVATARS: Record<string, string> = {
  'avatar-1': svgDataUri(avatarSvg('#FF6B35', '#FF9A3D', '🍚')),
  'avatar-2': svgDataUri(avatarSvg('#3B82F6', '#06B6D4', '🍜')),
  'avatar-3': svgDataUri(avatarSvg('#07C160', '#10B981', '🥗')),
  'avatar-4': svgDataUri(avatarSvg('#F59E0B', '#F97316', '🍔')),
  'avatar-5': svgDataUri(avatarSvg('#8B5CF6', '#EC4899', '🧋')),
  'avatar-6': svgDataUri(avatarSvg('#0EA5E9', '#6366F1', '🥤')),
  'avatar-7': svgDataUri(avatarSvg('#EF4444', '#F43F5E', '🍗')),
  'avatar-8': svgDataUri(avatarSvg('#14B8A6', '#84CC16', '🍓')),
}

/** 主页背景（bg-1..6：id → CSS background 字符串） */
export const PROFILE_BACKGROUNDS: Record<string, string> = {
  'bg-1': 'linear-gradient(135deg, #FF6B35 0%, #FF9A3D 100%)',
  'bg-2': 'linear-gradient(135deg, #07C160 0%, #10B981 100%)',
  'bg-3': 'linear-gradient(135deg, #3B82F6 0%, #06B6D4 100%)',
  'bg-4': 'linear-gradient(135deg, #8B5CF6 0%, #EC4899 100%)',
  'bg-5': 'linear-gradient(135deg, #F59E0B 0%, #F97316 100%)',
  'bg-6': 'linear-gradient(135deg, #0F172A 0%, #334155 100%)',
}

/** 内置头像 key 列表（宫格渲染顺序） */
export const BUILTIN_AVATAR_KEYS = Object.keys(BUILTIN_AVATARS)

/** 背景 key 列表（横滑预览顺序） */
export const PROFILE_BACKGROUND_KEYS = Object.keys(PROFILE_BACKGROUNDS)
