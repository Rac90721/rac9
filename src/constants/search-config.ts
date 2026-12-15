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
