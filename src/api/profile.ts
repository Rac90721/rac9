/**
 * 用户资料接口（v4.1 P1：真实接口切换点）。
 * ⚠️ 后端 /users/me 暂无资料写接口（仅登录响应基础字段）→ 演示级本地实现（store/user.ts + localStorage 按 userId）。
 * TODO（已登记 docs/后端遗留待办清单.md #19）：
 *   GET /users/me/profile  → { nickname, avatar, bio, home_background_id }
 *   PUT /users/me/profile  → 部分更新（头像可先走既有 POST /uploads 拿 url）
 */
import { useUserStore } from '@/store/user'
import type { ProfileInput, UserProfile } from '@/types/profile'

/** GET 资料（本地实现：从 user store 合并读取） */
export async function getProfile(): Promise<UserProfile | null> {
  const store = useUserStore()
  const info = store.userInfo
  if (!info) return null
  return {
    version: 1,
    nickname: info.nickname ?? '',
    avatar: info.avatar ?? null,
    bio: info.bio ?? '',
    homeBackgroundId: info.homeBackgroundId ?? 'bg-1',
    updatedAt: '',
  }
}

/** PUT 资料（本地实现：委托 userStore.updateProfile，含校验与 Quota 兜底） */
export async function updateProfile(input: ProfileInput): Promise<{ ok: boolean; message?: string }> {
  return useUserStore().updateProfile(input)
}
