/**
 * 签到纯函数（神券中心 + 四期 C 签到日历，可单测）。
 * localStorage 持久化：最后签到日期 + 连续天数（按自然日判定）；
 * 四期 C：按 userId 隔离（signinKeyOf）、月历网格、连续天数推导、奖励档位。
 */
import dayjs from 'dayjs'

const LEGACY_KEY = 'campus_delivery_signin'

export interface SignState {
  /** 最后签到日期（YYYY-MM-DD）；从未签到为 null */
  lastSignDate: string | null
  /** 连续签到天数 */
  streak: number
}

/** 按 userId 隔离的存储键（未登录回退旧键） */
export function signinKeyOf(userId?: number | null): string {
  return userId === null || userId === undefined ? LEGACY_KEY : `campus_delivery_signin_${userId}`
}

export function readSignState(key: string = LEGACY_KEY): SignState {
  try {
    const raw = localStorage.getItem(key)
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

function write(key: string, state: SignState): void {
  localStorage.setItem(key, JSON.stringify(state))
}

/** 今天是否已签到（跨天判定） */
export function canSignToday(state: SignState, today = dayjs().format('YYYY-MM-DD')): boolean {
  return state.lastSignDate !== today
}

/**
 * 执行签到：昨天签过 → 连续 +1；否则重置为 1。
 * 同一天重复签到：返回原状态（幂等）。
 */
export function signToday(
  state: SignState,
  today = dayjs().format('YYYY-MM-DD'),
  key: string = LEGACY_KEY,
): SignState {
  if (state.lastSignDate === today) return state
  const yesterday = dayjs(today, 'YYYY-MM-DD').subtract(1, 'day').format('YYYY-MM-DD')
  const streak = state.lastSignDate === yesterday ? state.streak + 1 : 1
  const next = { lastSignDate: today, streak }
  write(key, next)
  return next
}

// ==================== 四期 C：签到日历 ====================

export interface MonthCell {
  /** YYYY-MM-DD；非当月补位格为 null */
  date: string | null
  inMonth: boolean
}

/** 月历网格（6×7=42 格，周一开头；首尾补位格 date 为 null） */
export function buildMonthGrid(year: number, month: number): MonthCell[] {
  const first = dayjs(`${year}-${String(month).padStart(2, '0')}-01`, 'YYYY-MM-DD')
  const daysInMonth = first.daysInMonth()
  const lead = (first.day() + 6) % 7 // 周一开头：周日=6 个前置格
  const cells: MonthCell[] = []
  for (let i = 0; i < lead; i++) cells.push({ date: null, inMonth: false })
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: first.date(d).format('YYYY-MM-DD'), inMonth: true })
  }
  while (cells.length < 42) cells.push({ date: null, inMonth: false })
  return cells
}

/** 已签到日期集合（由 lastSignDate + streak 倒推连续 N 天） */
export function signedDatesOf(state: SignState): Set<string> {
  const dates = new Set<string>()
  if (!state.lastSignDate) return dates
  const end = dayjs(state.lastSignDate, 'YYYY-MM-DD')
  for (let i = 0; i < Math.max(1, state.streak); i++) {
    dates.add(end.subtract(i, 'day').format('YYYY-MM-DD'))
  }
  return dates
}

/** 当前连续天数（今天未签 → 以昨天为终点推算） */
export function streakOf(state: SignState, today = dayjs().format('YYYY-MM-DD')): number {
  if (state.lastSignDate === null) return 0
  const last = dayjs(state.lastSignDate, 'YYYY-MM-DD')
  const t = dayjs(today, 'YYYY-MM-DD')
  // 断签（最后签到不是今天/昨天）→ 0
  if (last.isBefore(t.subtract(1, 'day'), 'day')) return 0
  return state.streak
}

/** 奖励档位（演示口径：按当前连续天数） */
export function signinRewardOf(streak: number): number {
  if (streak >= 7) return 100
  if (streak >= 3) return 30
  return 10
}

/** 昨日是否漏签（今天未签且昨天未签、但有签到历史） */
export function missedYesterday(state: SignState, today = dayjs().format('YYYY-MM-DD')): boolean {
  if (!state.lastSignDate) return false
  const t = dayjs(today, 'YYYY-MM-DD')
  return state.lastSignDate !== today && state.lastSignDate !== t.subtract(1, 'day').format('YYYY-MM-DD')
}
