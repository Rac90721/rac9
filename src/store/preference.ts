import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useUserStore } from '@/store/user'
import { defaultPreferences, sanitizePreferences } from '@/utils/preference'
import type { UserPreferences } from '@/types/preference'

const KEY_PREFIX = 'campus_delivery_preference'

export function preferenceKeyOf(userId: number): string {
  return `${KEY_PREFIX}_${userId}`
}

function readPreferences(key: string): UserPreferences {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return defaultPreferences()
    const parsed = JSON.parse(raw) as Partial<UserPreferences>
    if (parsed.version !== 1) return defaultPreferences()
    return sanitizePreferences(parsed)
  } catch {
    return defaultPreferences()
  }
}

/**
 * 口味偏好 store（v4.1 P2：按 userId 隔离 + version + 可重置）。
 */
export const usePreferenceStore = defineStore('preference', () => {
  const userStore = useUserStore()

  const preferences = ref<UserPreferences>(defaultPreferences())
  /** 修订号（推荐引擎/结算联动感知变化） */
  const revision = ref(0)
  let currentKey: string | null = null

  function loadForCurrentUser(): void {
    const userId = userStore.userInfo?.userId
    currentKey = userId !== null && userId !== undefined ? preferenceKeyOf(userId) : null
    preferences.value = currentKey ? readPreferences(currentKey) : defaultPreferences()
  }

  function save(next: UserPreferences): void {
    preferences.value = next
    revision.value += 1
    if (currentKey) {
      try {
        localStorage.setItem(currentKey, JSON.stringify(next))
      } catch {
        // QuotaExceeded：保持内存态，不回退会话
      }
    }
  }

  /** 部分更新（sanitize 兜底非法值） */
  function update(input: Partial<UserPreferences>): void {
    save(sanitizePreferences({ ...preferences.value, ...input }))
  }

  /** 重置默认（清空联动：推荐恢复原排序、结算 chips 恢复默认） */
  function reset(): void {
    save(defaultPreferences())
  }

  watch(
    () => userStore.userInfo?.userId ?? null,
    () => loadForCurrentUser(),
    { immediate: true },
  )

  const hasCustomized = computed(
    () =>
      JSON.stringify(preferences.value) !== JSON.stringify(defaultPreferences()),
  )

  return { preferences, revision, hasCustomized, loadForCurrentUser, update, reset }
})
