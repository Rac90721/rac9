/**
 * 签到接口（四期 C：真实接口切换点）。
 * ⚠️ 后端无签到域 → 演示级本地实现（utils/signin.ts 纯函数 + localStorage 按 userId 隔离）。
 * TODO（已登记 docs/后端遗留待办清单.md #18）：
 *   GET  /users/me/signin/state   → { last_sign_date, streak, signed_dates[] }
 *   POST /users/me/signin         → { streak, reward_cents }（幂等：同日重复返回当前状态）
 */
import dayjs from 'dayjs'
import { useUserStore } from '@/store/user'
import { readSignState, signinKeyOf, signToday, type SignState } from '@/utils/signin'

/** GET 签到状态（本地实现） */
export async function getSigninState(): Promise<SignState> {
  const userId = useUserStore().userInfo?.userId ?? null
  return readSignState(signinKeyOf(userId))
}

/** POST 签到（本地实现：同天幂等） */
export async function doSignin(): Promise<SignState> {
  const userId = useUserStore().userInfo?.userId ?? null
  const key = signinKeyOf(userId)
  return signToday(readSignState(key), dayjs().format('YYYY-MM-DD'), key)
}
