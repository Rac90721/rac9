/**
 * 等级体系纯函数（v6 N-01 / US-14 / D.3，可单测）。
 * 规则：每消费 1 元 = 10 经验 → exp = floor(payCents / 10)；新用户 LV1 / 0 经验。
 */

export interface LevelDef {
  /** 等级 1–6 */
  level: number
  /** 等级名 */
  name: string
  /** 累计经验门槛 */
  threshold: number
  /** 权益（演示口径，页面展示） */
  benefit: string
}

export const LEVEL_TABLE: LevelDef[] = [
  { level: 1, name: '新芽', threshold: 0, benefit: '新人首单券 ¥3' },
  { level: 2, name: '常客', threshold: 200, benefit: '每月 1 张 ¥3 无门槛券' },
  { level: 3, name: '老友', threshold: 500, benefit: '每月 2 张免配送费券 + 评价双倍经验' },
  { level: 4, name: '熟客', threshold: 1000, benefit: '专属客服入口置顶 + 满减加码 ¥1' },
  { level: 5, name: '铁粉', threshold: 2000, benefit: '每月 3 张 ¥5 券 + 生日月双倍经验' },
  { level: 6, name: '校园食神', threshold: 5000, benefit: '专属价商品 ≥3 个 + 客服承诺 30 分钟 → 10 分钟' },
]

/** 消费实付（分）→ 获得经验：exp = floor(payCents / 10)（1 元 = 10 经验） */
export function expForAmountCents(payCents: number): number {
  if (!Number.isFinite(payCents) || payCents <= 0) return 0
  return Math.floor(payCents / 10)
}

/** 累计经验 → 满足门槛的最高档（未知/负值回落 LV1） */
export function levelOf(exp: number): LevelDef {
  const safe = Number.isFinite(exp) && exp > 0 ? exp : 0
  let current = LEVEL_TABLE[0]!
  for (const def of LEVEL_TABLE) {
    if (safe >= def.threshold) current = def
  }
  return current
}

export interface LevelProgress {
  exp: number
  level: number
  name: string
  /** 当前等级门槛 */
  currentThreshold: number
  /** 下一级门槛（已满级 null） */
  nextThreshold: number | null
  /** 下一级名（已满级 null） */
  nextName: string | null
  /** 距下一级还差多少经验（已满级 0） */
  toNext: number
  /** 当前等级内进度百分比 0–100 */
  percent: number
  /** 是否已满级 */
  maxed: boolean
}

/** 进度派生（进度条 / 还差多少 / 是否可升级） */
export function progressOf(exp: number): LevelProgress {
  const safe = Number.isFinite(exp) && exp > 0 ? Math.floor(exp) : 0
  const cur = levelOf(safe)
  const next = LEVEL_TABLE.find((d) => d.threshold > safe) ?? null
  if (!next) {
    return {
      exp: safe,
      level: cur.level,
      name: cur.name,
      currentThreshold: cur.threshold,
      nextThreshold: null,
      nextName: null,
      toNext: 0,
      percent: 100,
      maxed: true,
    }
  }
  const span = next.threshold - cur.threshold
  const done = safe - cur.threshold
  return {
    exp: safe,
    level: cur.level,
    name: cur.name,
    currentThreshold: cur.threshold,
    nextThreshold: next.threshold,
    nextName: next.name,
    toNext: next.threshold - safe,
    percent: span > 0 ? Math.min(100, Math.max(0, Math.round((done / span) * 100))) : 0,
    maxed: false,
  }
}
