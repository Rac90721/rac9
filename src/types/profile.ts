/**
 * 用户资料类型（v4.1 P1：昵称/头像/个性签名/主页背景）。
 * 演示级本地实现：store/user.ts 扩展 + localStorage 按 userId 隔离（version 化）。
 * 真实接口切换点：api/profile.ts（欠债 #19）。
 */

export const NICKNAME_MIN = 2
export const NICKNAME_MAX = 16
export const BIO_MAX = 50

export interface UserProfile {
  version: 1
  /** 昵称（2~16 字符，去首尾空格） */
  nickname: string
  /** 头像：内置头像 key（avatar-1..8）| 上传图（data URL）；null = 未设置 */
  avatar: string | null
  /** 个性签名（≤50 字） */
  bio: string
  /** 主页背景 key（bg-1..6，内置渐变主题卡） */
  homeBackgroundId: string
  updatedAt: string
}

export interface ProfileInput {
  nickname?: string
  avatar?: string | null
  bio?: string
  homeBackgroundId?: string
}

/** 默认资料（未设置时兜底展示） */
export function defaultProfile(): UserProfile {
  return {
    version: 1,
    nickname: '',
    avatar: null,
    bio: '',
    homeBackgroundId: 'bg-1',
    updatedAt: '',
  }
}
