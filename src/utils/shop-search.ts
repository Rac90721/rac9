/**
 * 店铺关键词命中（v6 US-12 / D-05，纯函数可单测）。
 * 规则：空词 / 「全部」放行；否则命中 店名 ∨ tags ∨ kind ∨ 别名表 ∨ 任一商品名。
 */

export interface ShopSearchTarget {
  name: string
  kind?: string | null
  tags?: string[] | null
  category?: string | null
}

/** 8 类目别名词表（金刚区词 / 口语词 → 命中类目） */
export const KIND_ALIASES: Record<string, string[]> = {
  快餐: ['盖饭', '盒饭', '套餐', '米饭', '便当', '小炒', '快餐'],
  面食: ['面', '粉', '馄饨', '饺子', '拉面', '面食'],
  奶茶: ['茶饮', '新茶饮', '果茶', '奶茶', '咖啡', '奶盖'],
  炸鸡: ['炸鸡', '汉堡', '薯条', '鸡排', '鸡腿'],
  水果: ['果切', '果盘', '水果捞', '水果'],
  零食: ['零食', '薯片', '坚果', '辣条'],
  饮品: ['饮料', '水', '汽水', '饮品', '可乐'],
  便利店: ['便利店', '超市', '零售', '日用', '百货'],
}

/** 关键词归一（去空白、小写；保留中文） */
export function normalizeKeyword(keyword?: string | null): string {
  return (keyword ?? '').trim().toLowerCase()
}

/**
 * 店铺是否命中关键词。
 * @param shop 店铺（名称/类目/标签）
 * @param keyword 搜索词
 * @param productNames 该店商品名列表
 */
export function matchShopKeyword(
  shop: ShopSearchTarget,
  keyword?: string | null,
  productNames: string[] = [],
): boolean {
  const kw = normalizeKeyword(keyword)
  if (!kw || kw === '全部') return true
  if (shop.name.toLowerCase().includes(kw)) return true
  const tags = shop.tags ?? []
  if (tags.some((t) => t.toLowerCase().includes(kw))) return true
  const kind = (shop.kind ?? '').trim()
  if (kind && kind.toLowerCase().includes(kw)) return true
  if (kind) {
    const aliases = KIND_ALIASES[kind] ?? []
    if (aliases.some((a) => a.toLowerCase().includes(kw) || kw.includes(a.toLowerCase()))) return true
  }
  if (productNames.some((n) => n.toLowerCase().includes(kw))) return true
  return false
}
