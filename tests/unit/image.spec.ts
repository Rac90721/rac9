import { describe, expect, it } from 'vitest'
import { resolveImageUrl } from '@/utils/image'

describe('resolveImageUrl', () => {
  it('空值返回 undefined（调用方走占位兜底）', () => {
    expect(resolveImageUrl(undefined)).toBeUndefined()
    expect(resolveImageUrl(null)).toBeUndefined()
    expect(resolveImageUrl('')).toBeUndefined()
  })

  it('完整外链原样返回（mock 模式 Unsplash 图）', () => {
    const url = 'https://images.unsplash.com/photo-xxx?w=200&q=60'
    expect(resolveImageUrl(url)).toBe(url)
  })

  it('data URI 原样返回', () => {
    const uri = 'data:image/png;base64,AAAA'
    expect(resolveImageUrl(uri)).toBe(uri)
  })

  it('后端种子图 /uploads/ 默认同源原样返回', () => {
    expect(resolveImageUrl('/uploads/seed/set-a.jpg')).toBe('/uploads/seed/set-a.jpg')
  })

  it('无前导斜杠的相对路径补斜杠', () => {
    expect(resolveImageUrl('uploads/seed/a.jpg')).toBe('/uploads/seed/a.jpg')
  })
})
