/**
 * 口味偏好接口（v4.1 P2：真实接口切换点）。
 * ⚠️ 后端无偏好域 → 演示级本地实现（store/preference.ts + localStorage 按 userId 隔离）。
 * TODO（已登记 docs/后端遗留待办清单.md #20）：
 *   GET /users/me/preferences → { spicy, avoid[], sweetness, ice, favorite_categories[] }
 *   PUT /users/me/preferences → 部分更新
 */
import { usePreferenceStore } from '@/store/preference'
import type { UserPreferences } from '@/types/preference'

/** GET 偏好（本地实现） */
export async function getPreferences(): Promise<UserPreferences> {
  const store = usePreferenceStore()
  return { ...store.preferences }
}

/** PUT 偏好（本地实现：sanitize + 持久化） */
export async function updatePreferences(input: Partial<UserPreferences>): Promise<UserPreferences> {
  const store = usePreferenceStore()
  store.update(input)
  return { ...store.preferences }
}

/** 重置默认 */
export async function resetPreferences(): Promise<UserPreferences> {
  const store = usePreferenceStore()
  store.reset()
  return { ...store.preferences }
}
