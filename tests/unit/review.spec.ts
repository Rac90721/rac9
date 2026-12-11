import { describe, expect, it } from 'vitest'
import { formatAvgRating, REVIEW_IMAGE_MAX, validateReviewInput } from '@/utils/review'

describe('validateReviewInput：评价表单校验', () => {
  it('合法输入（星级 + 空内容 + 无图）', () => {
    expect(validateReviewInput({ rating: 5, content: '', images: [] })).toEqual({ valid: true })
  })

  it('星级越界 / 非整数', () => {
    expect(validateReviewInput({ rating: 0, content: '', images: [] }).valid).toBe(false)
    expect(validateReviewInput({ rating: 6, content: '', images: [] }).valid).toBe(false)
    expect(validateReviewInput({ rating: 4.5, content: '', images: [] }).valid).toBe(false)
  })

  it('内容超长', () => {
    const content = 'x'.repeat(201)
    expect(validateReviewInput({ rating: 5, content, images: [] }).valid).toBe(false)
    expect(validateReviewInput({ rating: 5, content: 'x'.repeat(200), images: [] }).valid).toBe(true)
  })

  it('图片数量限制', () => {
    const images = Array.from({ length: REVIEW_IMAGE_MAX + 1 }, () => 'data:image/png;base64,x')
    expect(validateReviewInput({ rating: 5, content: '', images }).valid).toBe(false)
    expect(
      validateReviewInput({ rating: 5, content: '', images: images.slice(0, REVIEW_IMAGE_MAX) }).valid,
    ).toBe(true)
  })
})

describe('formatAvgRating：平均分格式化', () => {
  it('保留一位小数（四舍五入）', () => {
    expect(formatAvgRating(4.75)).toBe('4.8')
    expect(formatAvgRating(4)).toBe('4.0')
    // 浮点注意：4.85 在二进制中为 4.8499...，toFixed(1) 为 '4.8'
    expect(formatAvgRating(4.85)).toBe('4.8')
  })

  it('无数据返回 --', () => {
    expect(formatAvgRating(null)).toBe('--')
    expect(formatAvgRating(undefined)).toBe('--')
  })
})
