/**
 * v6 菜品图物对应映射（US-01 / R-01）；v8 起一菜一图优先。
 *
 * 33 张品类图（主理人 ImageGen → scripts/build-assets-v6.py → dishes/gen-*.webp；D-06 追加 4 张水果图）；
 * v8 追加 191 张按菜名检索的实物图（dishes/named/nNNN.webp，见 dishNamedImages.ts，9 个 fallback 除外）。
 * 规则（硬）：
 * - `resolveDishArt(name, kind?)` 先按**有序关键词**命中（先命中先用），未命中回落类目默认图；
 * - `resolveDishImage(name, kind?)`：菜名在 v8 一菜一图名单（含别名）→ 本地 named 实物图；
 *   否则（含 9 个 fallback）回落 art 品类图 `dishes/gen-*`（禁止 dish-3/4/5、rice-*、guess-*、shop-*）；
 * - 不在此模块顶层调用 getLocalImages（vite config 依赖链会崩）——函数内 try/catch。
 */
import { getLocalImages } from './localImages'
import { DISH_NAME_ALIASES, DISH_NAMED_IMAGES } from './dishNamedImages'

/** 33 张品类图 key（webp 文件 = dishes/gen-{key}.webp） */
export const DISH_ART_KEYS = [
  'gongbao',
  'huangmenji',
  'gaifan',
  'curry-rice',
  'chicken-rice',
  'beef-noodle',
  'mixed-noodle',
  'wonton',
  'burger',
  'fried-chicken',
  'fries',
  'milk-tea',
  'fruit-tea',
  'coffee',
  'water',
  'cola',
  'fruit-platter',
  'fruit-cup',
  'snack-chips',
  'snack-nuts',
  'snack',
  'malatang',
  'salad',
  'breakfast',
  'cake',
  'bread',
  'icecream',
  'daily',
  'oden',
  'fruit-mango',
  'fruit-berry',
  'fruit-watermelon',
  'fruit-box',
] as const

export type DishArtKey = (typeof DISH_ART_KEYS)[number]

/** 有序关键词 → 图 key（顺序即优先级，先命中先用） */
export const DISH_ART_RULES: ReadonlyArray<{ art: DishArtKey; keywords: string[] }> = [
  { art: 'gongbao', keywords: ['宫保', '宫爆', '鸡丁'] },
  { art: 'huangmenji', keywords: ['黄焖鸡'] },
  { art: 'gaifan', keywords: ['盖饭', '盖浇', '卤肉', '烧腊', '叉烧', '排骨', '鸭腿', '小炒', '便当', '米饭套餐'] },
  { art: 'curry-rice', keywords: ['咖喱'] },
  { art: 'chicken-rice', keywords: ['鸡排饭', '鸡腿饭', '照烧鸡', '卤鸡腿'] },
  { art: 'beef-noodle', keywords: ['牛肉面', '拉面', '汤面', '牛腩面'] },
  { art: 'mixed-noodle', keywords: ['拌面', '热干面', '炸酱', '葱油', '凉面', '刀削'] },
  { art: 'wonton', keywords: ['馄饨', '云吞', '抄手', '水饺', '饺子'] },
  { art: 'burger', keywords: ['汉堡', '堡'] },
  { art: 'fried-chicken', keywords: ['炸鸡', '鸡翅', '鸡腿', '鸡排', '鸡块'] },
  { art: 'fries', keywords: ['薯条', '薯角', '鸡米花', '洋葱圈'] },
  { art: 'milk-tea', keywords: ['奶茶', '珍珠', '奶盖', '波霸', '奶绿'] },
  { art: 'fruit-mango', keywords: ['杨枝甘露', '芒果'] },
  { art: 'fruit-watermelon', keywords: ['西瓜', '哈密瓜'] },
  { art: 'fruit-box', keywords: ['什锦', '水果盒', '果切', '果盒'] },
  { art: 'fruit-tea', keywords: ['果茶', '柠檬茶', '水果茶', '百香果'] },
  { art: 'coffee', keywords: ['咖啡', '拿铁', '美式', '摩卡'] },
  { art: 'water', keywords: ['矿泉水', '纯净水', '饮用水'] },
  { art: 'cola', keywords: ['可乐', '汽水', '雪碧', '气泡水', '芬达'] },
  { art: 'fruit-platter', keywords: ['水果拼盘', '果盘'] },
  { art: 'fruit-cup', keywords: ['水果捞', '酸奶杯', '酸奶'] },
  { art: 'snack-chips', keywords: ['薯片', '爆米花', '虾条'] },
  { art: 'snack-nuts', keywords: ['坚果', '果干', '瓜子', '花生'] },
  { art: 'snack', keywords: ['零食', '辣条', '饼干', '锅巴', '巧克力'] },
  { art: 'malatang', keywords: ['麻辣烫', '冒菜', '麻辣拌', '串串'] },
  { art: 'salad', keywords: ['沙拉', '轻食', '鸡胸', '杂粮饭', '波奇'] },
  { art: 'breakfast', keywords: ['早餐', '包子', '豆浆', '油条', '粥', '煎饼', '手抓饼', '烧麦'] },
  { art: 'cake', keywords: ['蛋糕', '慕斯', '提拉米苏', '瑞士卷'] },
  { art: 'bread', keywords: ['面包', '吐司', '可颂', '贝果'] },
  { art: 'icecream', keywords: ['冰淇淋', '雪糕', '圣代', '甜筒'] },
  { art: 'fruit-berry', keywords: ['草莓', '蓝莓'] },
  { art: 'daily', keywords: ['纸巾', '湿巾', '日用', '垃圾袋', '洗发水', '牙膏', '电池', '口罩'] },
  { art: 'oden', keywords: ['关东煮', '烤肠', '鱼丸', '萝卜'] },
]

/** 类目默认图（8 类目 + 兼容 FOOD/RETAIL） */
export const CATEGORY_DEFAULT_ART: Record<string, DishArtKey> = {
  快餐: 'gaifan',
  面食: 'beef-noodle',
  奶茶: 'milk-tea',
  炸鸡: 'fried-chicken',
  水果: 'fruit-platter',
  零食: 'snack',
  饮品: 'water',
  便利店: 'daily',
  FOOD: 'gaifan',
  RETAIL: 'daily',
}

/** 8 类目封面图池（新店封面：池内第 id % pool.length 张） */
export const KIND_COVER_POOL: Record<string, DishArtKey[]> = {
  快餐: ['gaifan', 'gongbao', 'huangmenji', 'curry-rice', 'chicken-rice'],
  面食: ['beef-noodle', 'mixed-noodle', 'wonton'],
  奶茶: ['milk-tea', 'fruit-tea', 'coffee'],
  炸鸡: ['fried-chicken', 'burger', 'fries'],
  水果: ['fruit-platter', 'fruit-cup', 'fruit-mango', 'fruit-berry', 'fruit-watermelon', 'fruit-box'],
  零食: ['snack', 'snack-chips', 'snack-nuts', 'icecream'],
  饮品: ['water', 'cola', 'fruit-tea', 'coffee'],
  便利店: ['snack', 'snack-chips', 'snack-nuts', 'water', 'cola', 'icecream', 'daily', 'oden', 'bread', 'cake'],
}

/** 店铺封面：优先后端 image_url；新店（image_url 空）走本地品类图 */
export function resolveShopCoverOf(kind: string | null | undefined, id: number, imageUrl?: string | null): string {
  if (imageUrl) return imageUrl
  const pool = KIND_COVER_POOL[kind ?? ''] ?? KIND_COVER_POOL['快餐']!
  return resolveShopCover(kind, id, pool)
}

/** 纯函数：菜名 + 类目 → 品类图 key（先关键词命中，再类目默认，最后兜底 gaifan） */
export function resolveDishArt(name: string, kind?: string | null): DishArtKey {
  const text = (name ?? '').trim()
  if (text) {
    for (const rule of DISH_ART_RULES) {
      if (rule.keywords.some((kw) => text.includes(kw))) return rule.art
    }
  }
  if (kind) {
    const mapped = CATEGORY_DEFAULT_ART[kind] ?? CATEGORY_DEFAULT_ART[keyOfKindAlias(kind)]
    if (mapped) return mapped
  }
  return 'gaifan'
}

/** 别名归一（kind 可能传 8 类目中文或英文 key） */
function keyOfKindAlias(kind: string): string {
  if (/^[a-z-]+$/i.test(kind)) return kind
  return kind
}

/** 按 art key 直接取本地图 URL（店封面/列表等非菜名场景） */
export function dishArtImage(art: DishArtKey | string): string {
  const key = `dishes/gen-${art}`
  try {
    const map = getLocalImages()
    const hit = map[key]
    if (hit) return hit
  } catch {
    // 非 vite 运行时（config 打包上下文）→ 相对路径兜底
  }
  return `/src/assets/images/${key}.webp`
}

/**
 * v8：菜名（或别名）→ 本地实物图 id（`nNNN`）；不在 200 名单或属 9 个 fallback 时返回 null。
 * 仅查表（纯函数，无 IO）：`DISH_NAMED_IMAGES[name]`，miss 再查 `DISH_NAME_ALIASES[name]`（正名或 id）。
 */
export function resolveDishNamedId(name: string): string | null {
  const text = (name ?? '').trim()
  if (!text) return null
  const direct = DISH_NAMED_IMAGES[text]
  if (direct) return direct
  const aliased = DISH_NAME_ALIASES[text]
  if (!aliased) return null
  const mapped = DISH_NAMED_IMAGES[aliased] ?? (/^n\d{3}$/.test(aliased) ? aliased : null)
  return mapped ?? null
}

/** v8：按实物图 id 取本地打包 URL（`getLocalImages()['dishes/named/'+id]`；缺失同口径兜底相对路径） */
export function dishNamedImageFile(id: string): string {
  const key = `dishes/named/${id}`
  try {
    const map = getLocalImages()
    const hit = map[key]
    if (hit) return hit
  } catch {
    // 非 vite 运行时（config 打包上下文 / 纯 node）→ 相对路径兜底
  }
  return `/src/assets/images/${key}.webp`
}

/** v8：菜名 → 本地实物图 URL；非 named 名单（含 9 个 fallback）返回 null（由调用方回落 art） */
export function resolveDishNamed(name: string): string | null {
  const id = resolveDishNamedId(name)
  return id ? dishNamedImageFile(id) : null
}

/**
 * v8：菜名 → 本地素材 key（无扩展名，供 withLocalFallback 用）。
 * named 名单 → `dishes/named/nNNN`；否则 → `dishes/gen-<art>`。
 */
export function resolveDishLocalKey(name: string, kind?: string | null): string {
  const id = resolveDishNamedId(name)
  if (id) return `dishes/named/${id}`
  return `dishes/gen-${resolveDishArt(name, kind)}`
}

/** 新店封面（v6：本类目池内第 id % pool.length 个品类图；具体池由调用方传入） */
export function resolveShopCover(kind: string | null | undefined, id: number, pool: DishArtKey[]): string {
  const list = pool.length > 0 ? pool : (['gaifan'] as DishArtKey[])
  return dishArtImage(list[Math.abs(id) % list.length]!)
}

/**
 * 菜名 → 本地打包图 URL。
 * v8 一菜一图优先：名单内（含别名）→ `dishes/named/nNNN.webp`；否则（9 个 fallback / 未知菜名）
 * 回落 v6 品类图 `dishes/gen-*.webp`。
 */
export function resolveDishImage(name: string, kind?: string | null): string {
  const namedId = resolveDishNamedId(name)
  if (namedId) return dishNamedImageFile(namedId)
  const art = resolveDishArt(name, kind)
  return dishArtImage(art)
}
