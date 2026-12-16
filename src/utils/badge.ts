/**
 * 成就徽章纯函数（v4.1 P3，全部可单测）。
 * 六枚徽章：干饭新星 / 夜宵达人 / 拼单王 / 省钱小能手 / 连续签到 / 好评达人。
 */
import type { BadgeState, BadgeStats } from '@/types/badge'

interface BadgeDef {
  key: string
  name: string
  description: string
  target: number
  progressOf: (stats: BadgeStats) => number
}

const BADGE_DEFS: BadgeDef[] = [
  {
    key: 'order1',
    name: '干饭新星',
    description: '完成第 1 笔订单',
    target: 1,
    progressOf: (s) => s.orderCount,
  },
  {
    key: 'order10',
    name: '夜宵达人',
    description: '累计完成 10 笔订单',
    target: 10,
    progressOf: (s) => s.orderCount,
  },
  {
    key: 'footprint20',
    name: '探店达人',
    description: '逛过 20 家档口',
    target: 20,
    progressOf: (s) => s.footprintCount,
  },
  {
    key: 'streak7',
    name: '连续签到',
    description: '连续签到 7 天',
    target: 7,
    progressOf: (s) => s.streak,
  },
  {
    key: 'group3',
    name: '拼单王',
    description: '发起或参与 3 次拼单',
    target: 3,
    progressOf: (s) => s.groupCount,
  },
  {
    key: 'coupon5',
    name: '省钱小能手',
    description: '使用优惠券 5 次',
    target: 5,
    progressOf: (s) => s.couponUsedCount,
  },
  {
    key: 'review5',
    name: '好评达人',
    description: '发表 5 条评价',
    target: 5,
    progressOf: (s) => s.reviewCount,
  },
]

/** 计算全部徽章（进度钳位 0~target，解锁 = 达到阈值） */
export function computeBadges(stats: BadgeStats): BadgeState[] {
  return BADGE_DEFS.map((def) => {
    const raw = def.progressOf(stats)
    const progress = Math.max(0, Math.min(Math.floor(raw), def.target))
    return {
      key: def.key,
      name: def.name,
      description: def.description,
      unlocked: progress >= def.target,
      progress,
      target: def.target,
    }
  })
}

/** 已点亮数量（个人中心摘要） */
export function unlockedBadgeCountOf(badges: BadgeState[]): number {
  return badges.reduce((sum, b) => sum + (b.unlocked ? 1 : 0), 0)
}
