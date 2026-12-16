/**
 * 用户资料纯函数（v4.1 P1，全部可单测）。
 */
import {
  BIO_MAX,
  NICKNAME_MAX,
  NICKNAME_MIN,
  type ProfileInput,
  type UserProfile,
} from '@/types/profile'

/** 昵称校验：2~16 字符（去首尾空格后计算） */
export function validateNickname(nickname: string): { valid: boolean; message?: string } {
  const trimmed = nickname.trim()
  if (trimmed.length < NICKNAME_MIN) {
    return { valid: false, message: `昵称至少 ${NICKNAME_MIN} 个字符` }
  }
  if (trimmed.length > NICKNAME_MAX) {
    return { valid: false, message: `昵称最多 ${NICKNAME_MAX} 个字符` }
  }
  return { valid: true }
}

/** 个性签名校验：≤50 字（去首尾空格） */
export function validateBio(bio: string): { valid: boolean; message?: string } {
  if (bio.trim().length > BIO_MAX) {
    return { valid: false, message: `签名最多 ${BIO_MAX} 个字` }
  }
  return { valid: true }
}

/** 部分更新合并（version 保持，updatedAt 刷新；未提供的字段不变） */
export function mergeProfile(current: UserProfile, input: ProfileInput, now = new Date().toISOString()): UserProfile {
  return {
    version: 1,
    nickname: input.nickname !== undefined ? input.nickname.trim() : current.nickname,
    avatar: input.avatar !== undefined ? input.avatar : current.avatar,
    bio: input.bio !== undefined ? input.bio.trim() : current.bio,
    homeBackgroundId: input.homeBackgroundId ?? current.homeBackgroundId,
    updatedAt: now,
  }
}

/** 头像来源判定：内置 key（avatar-N）/ data URL 上传图 / 空 */
export type AvatarKind = 'builtin' | 'upload' | 'empty'
export function avatarKindOf(avatar: string | null | undefined): AvatarKind {
  if (!avatar) return 'empty'
  if (/^avatar-\d+$/.test(avatar)) return 'builtin'
  return 'upload'
}

/** 展示昵称：资料昵称优先，回退登录兜底（学生/同学 id） */
export function displayNicknameOf(profileNickname: string | null | undefined, fallback: string): string {
  const trimmed = profileNickname?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : fallback
}
