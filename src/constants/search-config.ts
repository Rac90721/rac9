/**
 * 热门搜索词（后端 GET /search/hot 的降级数据源）。
 * 接口失败/返回空时回退本常量（形状与后端响应项一致：keyword + score）。
 */
import type { HotKeyword } from '@/types/search'

export const HOT_KEYWORDS: HotKeyword[] = [
  { keyword: '黄焖鸡', score: 120 },
  { keyword: '奶茶', score: 98 },
  { keyword: '麻辣烫', score: 76 },
  { keyword: '套餐', score: 55 },
  { keyword: '矿泉水', score: 30 },
]

/**
 * 输入联想词池（v5 N6）：本地热词 + 名称包含匹配的上限来源。
 * 不依赖接口（search/suggest 保留但不阻塞输入联想）。
 */
export const SEARCH_SUGGEST_POOL: string[] = [
  '奶茶',
  '奶盖',
  '珍珠奶茶',
  '炸鸡',
  '黄焖鸡',
  '麻辣烫',
  '套餐',
  '矿泉水',
]

/** 热词角标（v5 · G5）：给热词胶囊加信息增量标签（快/券/热） */
export const HOT_TAG_MAP: Record<string, '快' | '券' | '热'> = {
  黄焖鸡: '热',
  奶茶: '券',
  麻辣烫: '热',
  套餐: '券',
  矿泉水: '快',
  炸鸡: '快',
  奶盖: '券',
  珍珠奶茶: '热',
}

/** 取热词角标（无映射返回空串） */
export function hotTagOf(keyword: string): string {
  return HOT_TAG_MAP[keyword.trim()] ?? ''
}
