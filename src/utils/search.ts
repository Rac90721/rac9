/**
 * 搜索纯函数（关键词高亮分割 / 搜索历史管理 / 热词降级），全部可单测。
 */
import type { HotKeyword, TextPart } from '@/types/search'
import { HOT_KEYWORDS, SEARCH_SUGGEST_POOL } from '@/constants/search-config'

/**
 * 输入联想（v5 N6）：本地热词池 + 传入词池（商品/商家名）里包含关键词的候选。
 * 规则：去重 → 不区分大小写包含匹配 → **前缀命中的排前**（短词优先）→ 最多 limit 条。
 * 空关键词返回空数组（不联想）。
 */
export function suggestOf(
  keyword: string,
  pool: string[] = SEARCH_SUGGEST_POOL,
  limit = 5,
): string[] {
  const kw = keyword.trim().toLowerCase()
  if (!kw) return []
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 5

  const seen = new Set<string>()
  const candidates: string[] = []
  const sources = [...pool, ...SEARCH_SUGGEST_POOL, ...HOT_KEYWORDS.map((h) => h.keyword)]
  for (const raw of sources) {
    const text = (raw ?? '').trim()
    if (!text) continue
    const lower = text.toLowerCase()
    if (!lower.includes(kw)) continue
    if (seen.has(lower)) continue
    seen.add(lower)
    candidates.push(text)
  }

  const prefixHits = candidates.filter((c) => c.toLowerCase().startsWith(kw))
  const tailHits = candidates.filter((c) => !c.toLowerCase().startsWith(kw))
  const ordered = [...prefixHits.sort((a, b) => a.length - b.length), ...tailHits.sort((a, b) => a.length - b.length)]
  return ordered.slice(0, safeLimit)
}

/** 猜你想吃（v5 N6 空结果兜底）：取候选商品的头部 limit 条（默认 3） */
export function guessFoodOf<T>(list: T[], limit = 3): T[] {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 3
  return list.slice(0, safeLimit)
}

const HISTORY_KEY = 'campus_delivery_search_history'
const HISTORY_MAX = 10

/**
 * 热词降级选择（批次 1）：后端 /search/hot 成功且有词时用后端数据；
 * 接口失败（data 为 null）/ 返回空数组时回退本地常量，保证搜索页热词区永不空白。
 */
export function hotWordsOf(
  data: { keywords: HotKeyword[] } | null | undefined,
  fallback: HotKeyword[],
): HotKeyword[] {
  return data && data.keywords.length > 0 ? data.keywords : fallback
}

/**
 * 关键词高亮分割：大小写不敏感地切分文本，命中片段标 highlight。
 * 无关键词或未命中时返回单一非高亮片段。
 */
export function splitKeyword(text: string, keyword: string): TextPart[] {
  if (!text) return []
  const kw = keyword.trim()
  if (!kw) return [{ text, highlight: false }]
  const lowerText = text.toLowerCase()
  const lowerKw = kw.toLowerCase()

  const parts: TextPart[] = []
  let pos = 0
  let idx = lowerText.indexOf(lowerKw)
  while (idx !== -1) {
    if (idx > pos) parts.push({ text: text.slice(pos, idx), highlight: false })
    parts.push({ text: text.slice(idx, idx + kw.length), highlight: true })
    pos = idx + kw.length
    idx = lowerText.indexOf(lowerKw, pos)
  }
  if (pos < text.length) parts.push({ text: text.slice(pos), highlight: false })
  return parts
}

/** 读取搜索历史（localStorage） */
export function readSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((w): w is string => typeof w === 'string' && w.trim() !== '').slice(0, HISTORY_MAX)
  } catch {
    return []
  }
}

/**
 * 追加搜索历史（纯函数）：空词忽略、去重前置、最多保留 10 条。
 * 返回新数组，由调用方决定是否持久化。
 */
export function addSearchHistory(list: string[], word: string): string[] {
  const kw = word.trim()
  if (!kw) return list
  const next = [kw, ...list.filter((w) => w !== kw)]
  return next.slice(0, HISTORY_MAX)
}

/** 持久化搜索历史 */
export function writeSearchHistory(list: string[]): void {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX)))
}

/** 清空搜索历史 */
export function clearSearchHistory(): void {
  localStorage.removeItem(HISTORY_KEY)
}
