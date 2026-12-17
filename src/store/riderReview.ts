/**
 * 骑手星级评价 store（v5 N4 · 演示级：localStorage 持久，非后端）。
 * 键：`campus_rider_rate_v5`；结构 `{ [orderId]: { stars, reasons, at } }`。
 * 口径：一单一评（重复提交覆盖），刷新不丢。
 */
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

const STORAGE_KEY = 'campus_rider_rate_v5'

export interface RiderRating {
  stars: number
  reasons: string[]
  at: number
}

/** 差评（≤2 星）可选原因 */
export const RIDER_BAD_REASONS: string[] = ['送餐慢', '态度差', '包装破损', '其他']

type RatingMap = Record<string, RiderRating>

function readRatings(): RatingMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: RatingMap = {}
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const item = value as { stars?: unknown; reasons?: unknown; at?: unknown }
      const stars = Number(item?.stars)
      if (!Number.isFinite(stars)) continue
      out[key] = {
        stars: Math.max(1, Math.min(5, Math.round(stars))),
        reasons: Array.isArray(item?.reasons) ? item.reasons.map((r) => String(r)) : [],
        at: Number.isFinite(Number(item?.at)) ? Number(item?.at) : 0,
      }
    }
    return out
  } catch {
    return {}
  }
}

function writeRatings(map: RatingMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Quota / 隐私模式：降级内存态
  }
}

export const useRiderReviewStore = defineStore('riderReview', () => {
  const ratings = ref<RatingMap>(readRatings())

  function persist(): void {
    writeRatings(ratings.value)
  }

  /** 提交评价（1–5 星；≤2 星可带原因） */
  function rate(orderId: number, stars: number, reasons: string[] = []): void {
    const key = String(orderId)
    const clamped = Math.max(1, Math.min(5, Math.round(stars)))
    ratings.value = {
      ...ratings.value,
      [key]: { stars: clamped, reasons: clamped <= 2 ? [...reasons] : [], at: Date.now() },
    }
    persist()
  }

  /** 该单已评星级；未评返回 null */
  function ratingOf(orderId: number): number | null {
    return ratings.value[String(orderId)]?.stars ?? null
  }

  function reasonsOf(orderId: number): string[] {
    return ratings.value[String(orderId)]?.reasons ?? []
  }

  const count = computed(() => Object.keys(ratings.value).length)

  function reload(): void {
    ratings.value = readRatings()
  }

  return { ratings, count, rate, ratingOf, reasonsOf, reload }
})
