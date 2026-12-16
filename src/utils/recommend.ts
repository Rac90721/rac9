/**
 * 本地推荐引擎纯函数（三期批次 B，全部可单测）。
 * 打分加权：品类偏好(30) + 时段匹配(20) + 月售归一(15) + 回购率(10) + 随机扰动(0~5) + 基础(50)；
 * 输出：分数降序 → 店铺多样性去重 → 售罄置底；理由标签按最高贡献维度生成。
 * 「换一批」= 换随机种子（确定性伪随机：同种子结果恒定，便于测试与曝光去重）。
 */
import type {
  MealSlot,
  RecommendCandidate,
  RecommendContext,
  RecommendedItem,
} from '@/types/recommend'

export const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  night: '夜宵',
}

/** 时段 → 匹配品类（候选 category 关键词） */
const SLOT_CATEGORIES: Record<MealSlot, string[]> = {
  breakfast: ['bread', 'water', 'snack', 'rice'],
  lunch: ['food', 'rice', 'noodle', 'set'],
  dinner: ['food', 'rice', 'noodle', 'set', 'salad'],
  night: ['snack', 'milkTea', 'drink', 'dessert', 'fruit'],
}

/** 品类中文标签（理由文案用；含门店粗品类 FOOD/RETAIL 与细分品类） */
const CATEGORY_LABEL: Record<string, string> = {
  FOOD: '快餐',
  RETAIL: '便利零售',
  food: '快餐',
  rice: '米饭',
  noodle: '面食',
  set: '套餐',
  milkTea: '奶茶',
  drink: '饮品',
  dessert: '甜品',
  snack: '零食',
  fruit: '水果',
  salad: '轻食',
  bread: '面包',
  water: '水饮',
}

/** 用餐时段推导：早 6-10 / 午 10-14 / 晚 14-20 / 夜 20-次日 6 */
export function timeSlotOf(hour: number): MealSlot {
  const h = ((Math.floor(hour) % 24) + 24) % 24
  if (h >= 6 && h < 10) return 'breakfast'
  if (h >= 10 && h < 14) return 'lunch'
  if (h >= 14 && h < 20) return 'dinner'
  return 'night'
}

/** 品类计数 → 归一化权重（sum=1；空/全零返回空表） */
export function categoryWeightsOf(counts: Record<string, number>): Record<string, number> {
  const entries = Object.entries(counts).filter(([, n]) => Number.isFinite(n) && n > 0)
  const total = entries.reduce((sum, [, n]) => sum + n, 0)
  if (total <= 0) return {}
  const weights: Record<string, number> = {}
  for (const [cat, n] of entries) weights[cat] = n / total
  return weights
}

/** 确定性伪随机（mulberry32）：同种子恒定序列（测试可复现） */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface ScoreStats {
  maxSales: number
  /** 0~1 扰动随机数（由外层 RNG 流提供） */
  jitter: number
}

/** 偏好加权档位（v4.1 P2）：常吃品类 +15 / 忌口冲突 −20 */
export const PREFERENCE_BONUS = 15
export const AVOID_PENALTY = -20

/** 单候选打分（确定性：除 jitter 外全部由输入决定） */
export function scoreCandidate(
  candidate: RecommendCandidate,
  ctx: RecommendContext,
  stats: ScoreStats,
): number {
  let score = 50
  const weight = ctx.categoryWeights[candidate.shopCategory]
  if (weight !== undefined) score += weight * 30
  if (SLOT_CATEGORIES[ctx.timeSlot].includes(candidate.category)) score += 20
  if (stats.maxSales > 0) {
    score += Math.min(Math.max(candidate.monthlySales, 0) / stats.maxSales, 1) * 15
  }
  score += Math.min(Math.max(candidate.repurchaseRate, 0), 1) * 10
  // v4.1 P2：口味偏好加权（空偏好零影响 → 恢复原排序）
  const prefs = ctx.preferences
  if (prefs && prefs.favoriteCategories.includes(candidate.category)) {
    score += PREFERENCE_BONUS
  }
  if (prefs && prefs.avoid.some((key) => (candidate.tags ?? []).includes(key))) {
    score += AVOID_PENALTY
  }
  score += stats.jitter * 5
  return score
}

/** 理由标签：按优先级取最高贡献维度 */
export function reasonLabelOf(candidate: RecommendCandidate, ctx: RecommendContext): string {
  if (ctx.orderedSkuIds.includes(candidate.skuId)) return '最近买过'
  if (ctx.preferences && ctx.preferences.favoriteCategories.includes(candidate.category)) {
    return '合你口味'
  }
  const top = topCategoryOf(ctx.categoryWeights)
  if (top !== null && top === candidate.shopCategory) {
    return `你常看${CATEGORY_LABEL[top] ?? top}`
  }
  if (SLOT_CATEGORIES[ctx.timeSlot].includes(candidate.category)) {
    return `${SLOT_LABEL[ctx.timeSlot]}热销`
  }
  if (candidate.repurchaseRate >= 0.9) return '98%人回购'
  return '人气推荐'
}

/** 权重最高的品类；空表返回 null */
export function topCategoryOf(weights: Record<string, number>): string | null {
  let top: string | null = null
  let best = -1
  for (const [cat, w] of Object.entries(weights)) {
    if (w > best) {
      best = w
      top = cat
    }
  }
  return top
}

/** 店铺多样性去重：保序、每店最多 maxPerShop 个 */
export function diversify<T extends { shopId: number }>(items: T[], maxPerShop = 2): T[] {
  const counts = new Map<number, number>()
  const out: T[] = []
  for (const item of items) {
    const n = counts.get(item.shopId) ?? 0
    if (n >= maxPerShop) continue
    counts.set(item.shopId, n + 1)
    out.push(item)
  }
  return out
}

export interface RecommendOptions {
  /** 返回条数上限 */
  limit?: number
  /** 随机种子（换一批 = 换种子） */
  seed?: number
  /** 每店最多条数（多样性） */
  maxPerShop?: number
  /** 曝光去重集合（已见过的 skuId 不再返回） */
  seenIds?: ReadonlySet<number>
}

/**
 * 推荐主流程：
 * 候选分「可售」（过滤下架/售罄/已曝光 → 打分排序）与「售罄」（置底、-1 分、理由固定）；
 * 可售部分经多样性去重后与售罄拼接，最后截断 limit。
 */
export function recommend(
  candidates: RecommendCandidate[],
  ctx: RecommendContext,
  options: RecommendOptions = {},
): RecommendedItem[] {
  const { limit = 20, seed = 1, maxPerShop = 2, seenIds } = options
  const rng = mulberry32(seed)
  const available = candidates.filter(
    (c) => c.status === 'ON' && c.sellable > 0 && !(seenIds?.has(c.skuId) ?? false),
  )
  const soldOut = candidates.filter((c) => c.status !== 'ON' || c.sellable <= 0)
  const maxSales = available.reduce((max, c) => Math.max(max, c.monthlySales), 0)
  const scored: RecommendedItem[] = available
    .map((c) => ({
      ...c,
      score: scoreCandidate(c, ctx, { maxSales, jitter: rng() }),
      reasonLabel: reasonLabelOf(c, ctx),
    }))
    .sort((a, b) => b.score - a.score)
  const diversified = diversify(scored, maxPerShop)
  const soldOutItems: RecommendedItem[] = soldOut.map((c) => ({
    ...c,
    score: -1,
    reasonLabel: '已售罄',
  }))
  return [...diversified, ...soldOutItems].slice(0, limit)
}
