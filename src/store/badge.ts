import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useHistoryStore } from '@/store/history'
import { useGroupStore } from '@/store/group'
import { useUserStore } from '@/store/user'
import { readSignState, signinKeyOf, streakOf } from '@/utils/signin'
import { computeBadges, unlockedBadgeCountOf } from '@/utils/badge'
import type { BadgeState, BadgeStats } from '@/types/badge'

const STATS_KEY_PREFIX = 'campus_delivery_badge_stats'

interface PersistedStats {
  orderCount: number
  couponUsedCount: number
  reviewCount: number
}

function statsKeyOf(userId: number): string {
  return `${STATS_KEY_PREFIX}_${userId}`
}

function readPersisted(key: string | null): PersistedStats {
  try {
    if (!key) return { orderCount: 0, couponUsedCount: 0, reviewCount: 0 }
    const raw = localStorage.getItem(key)
    if (!raw) return { orderCount: 0, couponUsedCount: 0, reviewCount: 0 }
    const parsed = JSON.parse(raw) as Partial<PersistedStats>
    return {
      orderCount: typeof parsed.orderCount === 'number' ? parsed.orderCount : 0,
      couponUsedCount: typeof parsed.couponUsedCount === 'number' ? parsed.couponUsedCount : 0,
      reviewCount: typeof parsed.reviewCount === 'number' ? parsed.reviewCount : 0,
    }
  } catch {
    return { orderCount: 0, couponUsedCount: 0, reviewCount: 0 }
  }
}

function writePersisted(key: string, stats: PersistedStats): void {
  try {
    localStorage.setItem(key, JSON.stringify(stats))
  } catch {
    // Quota 兜底：内存态仍生效
  }
}

/**
 * 成就徽章 store（v4.1 P3：多源聚合，按 userId 隔离）。
 * 实时推导：足迹（history）、拼单（group history）、签到（signin）；
 * 持久化计数：订单数 / 用券数 / 评价数（各业务动作成功后 +1）。
 */
export const useBadgeStore = defineStore('badge', () => {
  const userStore = useUserStore()
  const historyStore = useHistoryStore()
  const groupStore = useGroupStore()

  const persisted = ref<PersistedStats>({ orderCount: 0, couponUsedCount: 0, reviewCount: 0 })
  /** 修订号（外部动作计数后自增，触发徽章重算） */
  const revision = ref(0)
  let currentKey: string | null = null

  function loadForCurrentUser(): void {
    const userId = userStore.userInfo?.userId
    currentKey = userId !== null && userId !== undefined ? statsKeyOf(userId) : null
    persisted.value = readPersisted(currentKey)
  }

  function bump(input: Partial<PersistedStats>): void {
    persisted.value = { ...persisted.value, ...input }
    if (currentKey) writePersisted(currentKey, persisted.value)
    revision.value += 1
  }

  /** 建单成功：订单数 +1；用券 +1（settle onSuccess 调用） */
  function recordOrder(usedCoupon: boolean): void {
    bump({
      orderCount: persisted.value.orderCount + 1,
      couponUsedCount: usedCoupon ? persisted.value.couponUsedCount + 1 : persisted.value.couponUsedCount,
    })
  }

  /** 评价提交成功：评价数 +1（review 页调用） */
  function recordReview(): void {
    bump({ reviewCount: persisted.value.reviewCount + 1 })
  }

  const badges = computed<BadgeState[]>(() => {
    void revision.value
    void historyStore.shops.length
    void groupStore.historyRecords.length
    const userId = userStore.userInfo?.userId ?? null
    const signState = readSignState(signinKeyOf(userId))
    const stats: BadgeStats = {
      orderCount: persisted.value.orderCount,
      footprintCount: historyStore.shops.length,
      streak: streakOf(signState),
      groupCount: groupStore.historyRecords.length,
      couponUsedCount: persisted.value.couponUsedCount,
      reviewCount: persisted.value.reviewCount,
    }
    return computeBadges(stats)
  })

  const unlockedCount = computed(() => unlockedBadgeCountOf(badges.value))

  watch(
    () => userStore.userInfo?.userId ?? null,
    () => loadForCurrentUser(),
    { immediate: true },
  )

  return { badges, unlockedCount, revision, loadForCurrentUser, recordOrder, recordReview }
})
