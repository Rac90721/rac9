import { describe, expect, it } from 'vitest'
import { avatarKindOf, displayNicknameOf, mergeProfile, validateBio, validateNickname } from '@/utils/profile'
import { avatarTargetSizeOf, dataUrlWithinBudget } from '@/utils/image-compress'
import { defaultProfile } from '@/types/profile'

describe('validateNickname：昵称校验', () => {
  it('2~16 字符合法（去空格后计算）', () => {
    expect(validateNickname('干饭人').valid).toBe(true)
    expect(validateNickname('  阿伟  ').valid).toBe(true)
    expect(validateNickname('a'.repeat(16)).valid).toBe(true)
  })

  it('边界外拒绝：1 字 / 17 字 / 全空格', () => {
    expect(validateNickname('啊').valid).toBe(false)
    expect(validateNickname('a'.repeat(17)).valid).toBe(false)
    expect(validateNickname('   ').valid).toBe(false)
  })
})

describe('validateBio：签名校验', () => {
  it('≤50 字合法，51 字拒绝', () => {
    expect(validateBio('x'.repeat(50)).valid).toBe(true)
    expect(validateBio('x'.repeat(51)).valid).toBe(false)
  })
})

describe('mergeProfile：部分更新', () => {
  it('只改提供的字段，version 保持 1，updatedAt 刷新', () => {
    const base = { ...defaultProfile(), nickname: '旧昵称', bio: '旧签名' }
    const merged = mergeProfile(base, { nickname: ' 新昵称 ' }, '2026-12-16T10:00:00')
    expect(merged.nickname).toBe('新昵称')
    expect(merged.bio).toBe('旧签名')
    expect(merged.version).toBe(1)
    expect(merged.updatedAt).toBe('2026-12-16T10:00:00')
  })
})

describe('avatarKindOf / displayNicknameOf：头像与昵称判定', () => {
  it('内置/上传/空三态', () => {
    expect(avatarKindOf('avatar-3')).toBe('builtin')
    expect(avatarKindOf('data:image/webp;base64,xxx')).toBe('upload')
    expect(avatarKindOf(null)).toBe('empty')
    expect(avatarKindOf('avatar-')).toBe('upload') // 非法内置 key 按上传处理
  })

  it('昵称回退', () => {
    expect(displayNicknameOf('', '同学')).toBe('同学')
    expect(displayNicknameOf(null, '同学')).toBe('同学')
    expect(displayNicknameOf(' 小王 ', '同学')).toBe('小王')
  })
})

describe('avatarTargetSizeOf / dataUrlWithinBudget：压缩尺寸与预算', () => {
  it('等比缩放到 ≤200（大图）', () => {
    expect(avatarTargetSizeOf(1000, 500)).toEqual({ width: 200, height: 100 })
    expect(avatarTargetSizeOf(300, 400)).toEqual({ width: 150, height: 200 })
  })

  it('小图不放大', () => {
    expect(avatarTargetSizeOf(100, 80)).toEqual({ width: 100, height: 80 })
  })

  it('dataURL 预算（80k 字符上限）', () => {
    expect(dataUrlWithinBudget('x'.repeat(80_000))).toBe(true)
    expect(dataUrlWithinBudget('x'.repeat(80_001))).toBe(false)
  })
})
