/**
 * 签到纯函数（神券中心，可单测）。
 * localStorage 持久化：最后签到日期 + 连续天数（按自然日判定）。
 */
import dayjs from 'dayjs'

const KEY = 'campus_delivery_signin'

export interface SignState {
  /** 最后签到日期（YYYY-MM-DD）；从未签到为 null */
  lastSignDate: string | null
  /** 连续签到天数 */
  streak: number
}

export function readSignState(): SignState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { lastSignDate: null, streak: 0 }
    const parsed = JSON.parse(raw) as Partial<SignState>
    if (typeof parsed.lastSignDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(parsed.lastSignDate)) {
      return { lastSignDate: null, streak: 0 }
    }
    return {
      lastSignDate: parsed.lastSignDate,
      streak: typeof parsed.streak === 'number' && parsed.streak > 0 ? parsed.streak : 0,
    }
  } catch {
    return { lastSignDate: null, streak: 0 }
  }
}

function write(state: SignState): void {
  localStorage.setItem(KEY, JSON.stringify(state))
}

/** 今天是否已签到（跨天判定） */
export function canSignToday(state: SignState, today = dayjs().format('YYYY-MM-DD')): boolean {
  return state.lastSignDate !== today
}

/**
 * 执行签到：昨天签过 → 连续 +1；否则重置为 1。
 * 同一天重复签到：返回原状态（幂等）。
 */
export function signToday(state: SignState, today = dayjs().format('YYYY-MM-DD')): SignState {
  if (state.lastSignDate === today) return state
  const yesterday = dayjs(today, 'YYYY-MM-DD').subtract(1, 'day').format('YYYY-MM-DD')
  const streak = state.lastSignDate === yesterday ? state.streak + 1 : 1
  const next = { lastSignDate: today, streak }
  write(next)
  return next
}
