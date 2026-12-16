/**
 * 个性化聚合接口（v4.1 P3：真实接口切换点）。
 * ⚠️ 后端无徽章统计/快捷短语域 → 演示级本地实现（store/badge.ts、store/phrase.ts 按 userId 隔离）；
 * 主题为纯前端（CSS 变量），无后端依赖。
 * TODO（已登记 docs/后端遗留待办清单.md #21）：
 *   GET /users/me/badges     → 徽章统计（可选：后端聚合订单/足迹/签到等）
 *   GET/PUT/DELETE /users/me/quick-phrases → 快捷短语
 */
import { useBadgeStore } from '@/store/badge'
import { usePhraseStore } from '@/store/phrase'
import type { BadgeState } from '@/types/badge'
import type { QuickPhrase } from '@/types/phrase'

/** GET 徽章（本地实现：多源聚合推导） */
export async function getBadges(): Promise<BadgeState[]> {
  const store = useBadgeStore()
  return [...store.badges]
}

/** GET 快捷短语（本地实现） */
export async function getQuickPhrases(): Promise<QuickPhrase[]> {
  return [...usePhraseStore().phrases]
}
