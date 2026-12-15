import { describe, expect, it } from 'vitest'
import { bannerItemOf, DEFAULT_BANNER_GRADIENT, homeBannersOf } from '@/utils/cms'
import type { HomeBannerItem } from '@/types/home'

const fallback: HomeBannerItem[] = [
  {
    id: 'local-1',
    title: '本地兜底',
    subtitle: '',
    imageUrl: 'https://example.com/a.jpg',
    gradient: ['#111111', '#222222'],
    link: '/student/home',
  },
]

describe('bannerItemOf：后端 banner 行归一', () => {
  it('完整行：字段直通 + 图片解析', () => {
    const item = bannerItemOf({
      id: 'banner-1',
      title: '开学季',
      subtitle: '满减',
      imageUrl: '/uploads/seed/b1.jpg',
      gradient: ['#FF6B35', '#FF9A3D'],
      link: '/student/search?keyword=套餐',
      available: true,
    })
    expect(item).toEqual({
      id: 'banner-1',
      title: '开学季',
      subtitle: '满减',
      imageUrl: '/uploads/seed/b1.jpg',
      gradient: ['#FF6B35', '#FF9A3D'],
      link: '/student/search?keyword=套餐',
      available: true,
    })
  })

  it('gradient 缺失回退品牌渐变；空值安全兜底', () => {
    const item = bannerItemOf({
      id: 'b2',
      title: '',
      subtitle: null,
      imageUrl: null,
      gradient: null,
      link: null,
      available: false,
    })
    expect(item.title).toBe('')
    expect(item.subtitle).toBe('')
    expect(item.imageUrl).toBeUndefined()
    expect(item.gradient).toEqual(DEFAULT_BANNER_GRADIENT)
    expect(item.link).toBe('')
  })
})

describe('homeBannersOf：Banner 数据源选择（保留降级）', () => {
  it('后端有 banner 用后端', () => {
    const data = {
      banners: [
        {
          id: 'banner-1',
          title: '开学季',
          subtitle: '',
          imageUrl: null,
          gradient: null,
          link: '',
          available: true,
        },
      ],
      kingkong: [],
    }
    expect(homeBannersOf(data, fallback)).toHaveLength(1)
    expect(homeBannersOf(data, fallback)[0]?.id).toBe('banner-1')
  })

  it('后端为空数组回退本地静态', () => {
    expect(homeBannersOf({ banners: [], kingkong: [] }, fallback)).toEqual(fallback)
  })

  it('接口失败（null/undefined）回退本地静态', () => {
    expect(homeBannersOf(null, fallback)).toEqual(fallback)
    expect(homeBannersOf(undefined, fallback)).toEqual(fallback)
  })
})
