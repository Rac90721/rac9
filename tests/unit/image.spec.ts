import { describe, expect, it } from 'vitest'
import { resolveImageUrl, withLocalFallback } from '@/utils/image'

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

describe('withLocalFallback：本地素材优先（四期任务二）', () => {
  const fakeSource = {
    'banners/banner-1': '/assets/banner.webp',
    'dishes/dish-3': '/assets/dish.webp',
  }

  it('本地命中取本地（按 key 顺序）', () => {
    expect(withLocalFallback('https://x/a.jpg', ['banners/banner-1'], fakeSource)).toBe(
      '/assets/banner.webp',
    )
    expect(withLocalFallback('https://x/a.jpg', ['missing', 'dishes/dish-3'], fakeSource)).toBe(
      '/assets/dish.webp',
    )
  })

  it('全部未命中回退远程源（目录不存在/单图缺失零报错）', () => {
    expect(withLocalFallback('https://x/a.jpg', ['missing'], fakeSource)).toBe('https://x/a.jpg')
    expect(withLocalFallback('https://x/a.jpg', [], fakeSource)).toBe('https://x/a.jpg')
    expect(withLocalFallback('https://x/a.jpg', ['missing'], {})).toBe('https://x/a.jpg')
  })
})
