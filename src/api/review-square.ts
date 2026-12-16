/**
 * 评价晒单广场接口（四期 C：真实接口切换点）。
 * ⚠️ 后端无晒单广场聚合端点（评价域仅店铺列表/订单提交）→ 演示级本地实现（种子聚合）。
 * TODO（已登记 docs/后端遗留待办清单.md #18）：
 *   GET  /reviews/square?filter=all|good|photo&cursor= → 聚合晒单（跨店）
 *   POST /reviews/{id}/like                            → 点赞
 */
import { REVIEW_IMAGES } from '@/constants/unsplash'

export interface SquarePost {
  id: number
  userName: string
  rating: number
  content: string
  images: string[]
  likes: number
  shopName: string
  createdAt: string
  /** 本端点赞态（会话级） */
  liked?: boolean
}

export type SquareFilter = 'all' | 'good' | 'photo'

const SEEDS: SquarePost[] = [
  {
    id: 1,
    userName: '干饭人小王',
    rating: 5,
    content: '宫保鸡丁饭真的很顶！鸡肉给的量足，花生米脆脆的，微辣刚刚好。高峰期记得错峰下单～',
    images: [REVIEW_IMAGES[0]!, REVIEW_IMAGES[1]!],
    likes: 24,
    shopName: '第一食堂快餐',
    createdAt: '2026-12-15T12:00:00',
  },
  {
    id: 2,
    userName: '奶茶续命选手',
    rating: 4,
    content: '大杯奶茶加布丁 yyds，甜度刚好不会腻，配送也快。',
    images: [REVIEW_IMAGES[2]!],
    likes: 17,
    shopName: '第一食堂快餐',
    createdAt: '2026-12-15T10:30:00',
  },
  {
    id: 3,
    userName: '图书馆常驻',
    rating: 5,
    content: '黑椒牛肉面 18 分钟送到，汤汁一点没洒，包装很用心！',
    images: [REVIEW_IMAGES[3]!, REVIEW_IMAGES[4]!],
    likes: 31,
    shopName: '二食堂套餐窗口',
    createdAt: '2026-12-14T18:00:00',
  },
  {
    id: 4,
    userName: '夜宵选手',
    rating: 3,
    content: '中规中矩，打包盒有点软，不影响吃。',
    images: [],
    likes: 3,
    shopName: '校园便利店',
    createdAt: '2026-12-13T22:00:00',
  },
]

/** GET 晒单列表（本地实现：种子 + 筛选；后端就绪后替换） */
export async function getSquarePosts(filter: SquareFilter = 'all'): Promise<SquarePost[]> {
  await new Promise((resolve) => setTimeout(resolve, 300))
  if (filter === 'good') return SEEDS.filter((p) => p.rating >= 4)
  if (filter === 'photo') return SEEDS.filter((p) => p.images.length > 0)
  return [...SEEDS]
}

/** POST 点赞（本地实现：会话级状态；后端就绪后替换） */
export async function likeSquarePost(postId: number): Promise<{ liked: boolean; likes: number }> {
  const post = SEEDS.find((p) => p.id === postId)
  if (!post) return { liked: false, likes: 0 }
  post.liked = !post.liked
  post.likes += post.liked ? 1 : -1
  return { liked: post.liked, likes: post.likes }
}
