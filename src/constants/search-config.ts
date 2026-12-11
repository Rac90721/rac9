/**
 * 热门搜索词（前端本地配置）。
 * 后端暂无热词接口——配置化便于后续切换为接口数据（见《后端终极催办清单》）。
 */
import type { HotKeyword } from '@/types/search'

export const HOT_KEYWORDS: HotKeyword[] = [
  { id: 1, text: '黄焖鸡' },
  { id: 2, text: '奶茶' },
  { id: 3, text: '麻辣烫' },
  { id: 4, text: '套餐' },
  { id: 5, text: '矿泉水' },
]
