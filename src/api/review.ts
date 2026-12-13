/**
 * 评价接口（批次 3-1，演示级实现）。
 *
 * ⚠️ 后端暂无评价体系（联调清单 #8 未解决）——本文件为**本地 mock 实现**：
 * - 函数签名按 REST 形态设计（getShopReviews / createReview），
 * - 延时模拟网络（列表 300ms / 提交 1s），数据内置逼真种子（含长评/中评/差评/图文），
 *   TODO: 等待后端评价接口后仅替换本文件实现（页面层无感知）。
 */
import dayjs from 'dayjs'
import { svgPlaceholderDataUri } from '@/constants/svg-placeholder'
import type {
  CreateReviewInput,
  CreateReviewResult,
  ShopReviewsResult,
} from '@/types/review'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** 评价图片（SVG data URI：零外部图床依赖，AppImage/预览组件渲染） */
function reviewImage(seed: string, index: number) {
  const palettes: Array<[string, string]> = [
    ['#FF9A62', '#FF6B35'],
    ['#F6A6C1', '#F0719B'],
    ['#7ED9A0', '#43C26E'],
    ['#9DB8FF', '#6E8EF7'],
    ['#FFC46B', '#FF9F43'],
  ]
  const icons: Array<'bowl' | 'cup' | 'bag' | 'star' | 'bottle'> = ['bowl', 'cup', 'bag', 'star', 'bottle']
  const seedNum = (seed.length + index * 7) % palettes.length
  return {
    id: index,
    url: svgPlaceholderDataUri(palettes[seedNum] ?? palettes[0], icons[index % icons.length] ?? 'star', 300, 300),
  }
}

/** 逼真评价种子（按 shopId 切片轮换，保证各档口都有内容） */
const REVIEW_SEEDS: Array<Omit<ShopReviewsResult['reviews'][number], 'id'>> = [
  {
    userId: 101,
    userName: '干饭人小王',
    rating: 5,
    content:
      '宫保鸡丁饭真的很顶！鸡肉给的量足，花生米脆脆的，微辣刚刚好，米饭也是热的。就是高峰期排队出餐慢了点，建议错峰下单。整体五星推荐！',
    images: [reviewImage('review-a', 1), reviewImage('review-a', 2), reviewImage('review-a', 3)],
    likes: 24,
    createdAt: dayjs().subtract(2, 'hour').toISOString(),
  },
  {
    userId: 102,
    userName: '图书馆常驻选手',
    rating: 5,
    content: '送餐速度很快，从下单到送到楼下只用了 18 分钟。包装很用心，汤汁一点没洒。味道赞！',
    images: [reviewImage('review-b', 1), reviewImage('review-b', 2)],
    likes: 31,
    createdAt: dayjs().subtract(1, 'day').toISOString(),
  },
  {
    userId: 103,
    userName: '卷卷卷',
    rating: 4,
    content: '味道不错，分量对得起价格。就是微辣对我这个广东人来说还是有点辣，下次选不辣试试。',
    images: [reviewImage('review-c', 1)],
    likes: 8,
    createdAt: dayjs().subtract(2, 'day').toISOString(),
  },
  {
    userId: 104,
    userName: '早起困难户',
    rating: 3,
    content: '中规中矩吧，配送费 2 块钱可以接受，就是打包盒有点软，拿到手的时候有一点点变形，不影响吃。',
    images: [],
    likes: 3,
    createdAt: dayjs().subtract(3, 'day').toISOString(),
  },
  {
    userId: 105,
    userName: '夜宵选手',
    rating: 2,
    content:
      '等了快 40 分钟才送到，奶茶到的时候冰都化完了，珍珠也坨在一起。口味是不错，但体验真的需要改进，希望档口能优化一下出餐和配送的衔接。',
    images: [reviewImage('review-d', 1), reviewImage('review-d', 2)],
    likes: 12,
    createdAt: dayjs().subtract(5, 'day').toISOString(),
  },
  {
    userId: 106,
    userName: '食堂老饕',
    rating: 5,
    content:
      '回购第三次了！这家是学校里少有的出餐快又稳定的档口。推荐大杯奶茶加布丁，甜度刚好不会腻。配送小哥也很负责，每次都会电话确认位置。',
    images: [reviewImage('review-e', 1), reviewImage('review-e', 2), reviewImage('review-e', 3)],
    likes: 47,
    createdAt: dayjs().subtract(6, 'day').toISOString(),
  },
]

const SUMMARY_SEEDS = [
  {
    avgRating: 4.8,
    total: 326,
    tags: [
      { text: '味道赞', count: 128 },
      { text: '分量足', count: 96 },
      { text: '送餐快', count: 74 },
      { text: '包装好', count: 51 },
      { text: '性价比高', count: 43 },
    ],
  },
  {
    avgRating: 4.6,
    total: 512,
    tags: [
      { text: '味道赞', count: 210 },
      { text: '送餐快', count: 154 },
      { text: '分量足', count: 132 },
      { text: '服务好', count: 66 },
      { text: '干净卫生', count: 58 },
    ],
  },
  {
    avgRating: 4.9,
    total: 1203,
    tags: [
      { text: '品类全', count: 402 },
      { text: '价格实惠', count: 355 },
      { text: '送餐快', count: 288 },
      { text: '包装好', count: 121 },
    ],
  },
]

/** GET 商家评价列表（mock：延时 300ms，按 shopId 轮换种子并错峰排序） */
export async function getShopReviews(shopId: number): Promise<ShopReviewsResult> {
  await delay(300)
  const summary = SUMMARY_SEEDS[(shopId - 1) % SUMMARY_SEEDS.length] ?? SUMMARY_SEEDS[0]!
  // 轮换切片：让每个档口的评价内容有差异
  const offset = (shopId - 1) % 2
  const reviews = [...REVIEW_SEEDS.slice(offset), ...REVIEW_SEEDS.slice(0, offset)].map((r, i) => ({
    ...r,
    id: shopId * 1000 + i + 1,
  }))
  return { summary, reviews }
}

/** POST 提交评价（mock：延时 1s，返回新评价 id；演示级不落库，故入参暂未使用） */
export async function createReview(_input: CreateReviewInput): Promise<CreateReviewResult> {
  await delay(1000)
  return { reviewId: Date.now() }
}
