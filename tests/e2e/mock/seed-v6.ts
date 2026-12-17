/**
 * v6 种子数据生成器（US-13 / R-06 / K1·K4·K5·K18）。
 *
 * ⚠️ 运行时确定性生成（mulberry32(20261217)，无 Math.random / Date.now），
 * 不落 840 条字面量（bundle 体积 K21）；模块级 memo 保证 /shops 反复调用不重算。
 *
 * 兼容约束：
 * - 既有 3 家店（id 1/2/3）店名 / 既有 SKU / 既有价格保持不变（358 单测基线）；
 * - 新店 id 101+（101–153，共 53 家 → 总 56 家）；新商品 id 1001+；新 SKU id 5001+；
 * - 菜品名按「artKey → 菜名模板」反向生成 + resolveDishArt 可反查（图物一致 100%）。
 */
import { resolveDishArt, resolveDishImage, type DishArtKey } from '../../../src/constants/dishImage'
import { KIND_PRICE_BANDS, PRICE_BANDS, ANCHOR_BANDS, type PriceBand } from '../../../src/constants/v6-price-band'

/** 确定性 PRNG（同 seed 同序列） */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type V6Kind = '快餐' | '面食' | '奶茶' | '炸鸡' | '水果' | '零食' | '饮品' | '便利店'

/** 8 类目 art 池（D.1） */
export const KIND_ART_POOLS: Record<V6Kind, DishArtKey[]> = {
  快餐: ['gaifan', 'gongbao', 'huangmenji', 'curry-rice', 'chicken-rice', 'breakfast', 'salad'],
  面食: ['beef-noodle', 'mixed-noodle', 'wonton'],
  奶茶: ['milk-tea', 'fruit-tea', 'coffee'],
  炸鸡: ['fried-chicken', 'burger', 'fries'],
  水果: ['fruit-platter', 'fruit-cup', 'fruit-mango', 'fruit-berry', 'fruit-watermelon', 'fruit-box'],
  零食: ['snack', 'snack-chips', 'snack-nuts', 'icecream'],
  饮品: ['water', 'cola', 'fruit-tea', 'coffee'],
  便利店: ['snack', 'snack-chips', 'snack-nuts', 'water', 'cola', 'icecream', 'daily', 'oden', 'bread', 'cake'],
}

/** artKey → 菜名模板（每个名字经 resolveDishArt 必回到同一 art） */
export const ART_NAMES: Record<string, string[]> = {
  gaifan: ['卤肉饭', '烧腊双拼饭', '叉烧饭', '排骨饭', '鸭腿饭', '小炒肉盖饭', '台式便当', '米饭套餐'],
  gongbao: ['宫保鸡丁饭', '宫爆鸡丁盖饭', '宫保鸡丁套餐', '宫保鸡丁小炒'],
  huangmenji: ['黄焖鸡米饭', '黄焖鸡小份', '黄焖鸡加土豆', '黄焖鸡套餐'],
  'curry-rice': ['咖喱鸡排饭', '咖喱牛肉饭', '咖喱鱼蛋饭', '咖喱鸡肉饭'],
  'chicken-rice': ['照烧鸡腿饭', '鸡排饭', '鸡腿饭', '卤鸡腿饭'],
  'beef-noodle': ['兰州牛肉面', '红烧牛肉面', '牛腩面', '番茄汤面', '日式豚骨拉面', '清汤牛肉面'],
  'mixed-noodle': ['武汉热干面', '老北京炸酱面', '葱油拌面', '鸡丝凉面', '刀削面', '麻酱拌面'],
  wonton: ['鲜肉馄饨', '吉祥馄饨面', '红油抄手', '白菜猪肉水饺', '虾仁云吞', '三鲜馄饨面'],
  'milk-tea': ['珍珠奶茶', '黑糖波霸奶茶', '芝士奶盖茶', '茉莉奶绿', '红豆珍珠奶茶', '烤奶珍珠'],
  'fruit-tea': ['满杯百香果茶', '柠檬茶', '多肉葡萄水果茶', '青提果茶', '橙子柠檬茶', '蜜桃果茶'],
  'fruit-mango': ['杨枝甘露', '芒果鲜果杯', '芒果双拼杯', '芒果西米露', '杨枝甘露鲜果杯', '芒果布丁杯', '芒果鲜果碗'],
  'fruit-watermelon': ['西瓜切块', '哈密瓜切片', '西瓜鲜切', '哈密瓜鲜切', '西瓜双拼', '哈密瓜双拼', '西瓜鲜果碗'],
  'fruit-box': ['缤纷果切盒', '什锦果切', '水果盒子', '双拼果切', '鲜果切盒', '什锦鲜果盒', '果切拼盒'],
  'fruit-berry': ['草莓蓝莓鲜果杯', '蓝莓鲜果杯', '草莓鲜果杯', '草莓蓝莓双拼杯', '蓝莓鲜果碗', '草莓鲜果碗', '草莓蓝莓果碗'],
  salad: ['鸡胸肉轻食沙拉', '轻食鸡胸沙拉', '牛油果波奇饭', '杂粮饭轻食碗', '凯撒沙拉', '低脂鸡胸轻食碗'],
  breakfast: ['晨光早餐套餐', '鲜肉包子', '现磨豆浆', '脆香油条', '皮蛋瘦肉粥', '杂粮煎饼', '手抓饼', '烧麦'],
  coffee: ['美式咖啡', '生椰拿铁', '摩卡咖啡', '焦糖拿铁', '丝绒拿铁', '冰美式咖啡'],
  'fried-chicken': ['脆皮炸鸡', '香辣炸鸡', '炸鸡翅', '炸鸡腿', '炸鸡块', '蜂蜜炸鸡'],
  burger: ['芝士牛肉汉堡', '香辣鸡腿堡', '培根蛋堡', '双层牛肉堡', '板烧鸡腿堡', '脆鸡堡'],
  fries: ['黄金薯条', '薯角', '鸡米花', '洋葱圈', '大薯条', '粗薯条'],
  'fruit-platter': ['缤纷水果拼盘', '鲜切果盘', '双拼水果拼盘', '迷你果盘', '家庭装果盘', '水果拼盘大份', '火龙果果盘'],
  'fruit-cup': ['草莓水果捞', '蓝莓酸奶', '原味酸奶', '黄桃酸奶杯', '黄桃水果捞', '火龙果酸奶杯', '燕麦酸奶杯', '红豆酸奶', '椰果酸奶杯'],
  snack: ['辣条', '苏打饼干', '巧克力', '锅巴', '零食大礼包', '曲奇饼干', '夹心饼干'],
  'snack-chips': ['乐事薯片', '焦糖爆米花', '虾条', '原味薯片', '黄瓜味薯片', '海苔薯片'],
  'snack-nuts': ['每日坚果', '混合果干', '香瓜子', '鱼皮花生', '巴旦木坚果', '腰果果干', '开心果坚果'],
  icecream: ['香草冰淇淋', '草莓雪糕', '圣代', '甜筒', '原味冰淇淋', '抹茶甜筒'],
  water: ['矿泉水 550ml', '纯净水 550ml', '饮用水 1.5L', '天然饮用水 1L', '矿泉水 1.5L'],
  cola: ['可口可乐', '雪碧', '芬达橙味汽水', '元气气泡水', '百事可乐', '无糖可乐'],
  daily: ['纸巾 3 包', '湿巾', '垃圾袋', '洗发水', '牙膏', '5 号电池', '医用口罩', '日用收纳盒'],
  oden: ['关东煮', '烤肠', '鱼丸', '萝卜'],
  bread: ['全麦吐司', '可颂', '贝果', '肉松面包', '红豆吐司', '奶香面包'],
  cake: ['草莓蛋糕', '提拉米苏', '芝士慕斯', '抹茶瑞士卷', '芝士蛋糕', '水果蛋糕'],
}

export interface V6Sku {
  id: number
  productId: number
  name: string
  priceCents: number
  sellable: number
  status: string
  imageUrl: string
}

export interface V6Product {
  id: number
  shopId: number
  name: string
  category: 'FOOD' | 'RETAIL'
  description: string
  art: string
  skus: V6Sku[]
}

export interface V6Shop {
  id: number
  campusId: number
  name: string
  kind: V6Kind
  category: 'FOOD' | 'RETAIL'
  tags: string[]
  rating: number
  monthlySales: number
  etaMinutes: number
  distanceKm: number
  minOrderCents: number
  packingFeeCents: number
  deliveryFeeCents: number
  promos: string[]
  announcement: string
  lng: number
  lat: number
  supports7DayReturn: boolean
  products: V6Product[]
}

/** 新店（id 101+）名称表：8 类目各 N 家，真实校园周边感 */
const NEW_SHOP_NAMES: Array<{ kind: V6Kind; names: string[] }> = [
  {
    kind: '快餐',
    names: ['三食堂·老陈盖浇饭', '学府路·阿香卤肉饭', '南苑·小炒肉便当', '东门·叉烧烧腊饭', '夜宵档·排骨饭铺', '桂香园·台式便当', '西苑·咖喱鸡排饭', '美食街·黄焖鸡工坊', '北门·淮南牛肉汤饭', '教工餐厅·照烧鸡腿饭'],
  },
  {
    kind: '面食',
    names: ['西门·兰州牛肉面馆', '夜猫子热干面', '老北京炸酱面馆', '巷口·葱油拌面', '陈记馄饨铺', '沙县小吃·拌面王', '手工刀削面坊', '江南汤面馆', '东北饺子馆', '重庆小面·面食铺'],
  },
  { kind: '奶茶', names: ['茶小满·奶茶铺', '一杯鲜果茶', '黑糖波霸工坊', '古早味奶盖茶', '清爽柠檬茶', '校园咖啡角', '生椰拿铁站', '杨枝甘露小铺'] },
  { kind: '炸鸡', names: ['脆皮炸鸡研究所', '华莱炸鸡汉堡', '香辣鸡翅屋', '黄金薯条·汉堡', '双层牛肉堡店', '蜂蜜芥末炸鸡'] },
  { kind: '水果', names: ['鲜果捞·水果切', '每日果切铺', '缤纷水果拼盘店', '酸奶水果捞工坊', '阳光鲜果屋'] },
  { kind: '零食', names: ['零食很忙·校园店', '坚果铺子', '薯片仓库', '童年小卖部'] },
  { kind: '饮品', names: ['清爽饮品站', '冰镇汽水铺', '农夫山泉·饮水站', '现磨咖啡车', '鲜榨果汁吧'] },
  { kind: '便利店', names: ['东区24h便利店', '宿舍楼下小超市', '校园生活便利店', '深夜补给站', '生活日用百货'] },
]

const KIND_TAGS: Record<V6Kind, string[]> = {
  快餐: ['快餐', '盖饭', '套餐', '米饭', '小炒'],
  面食: ['面食', '面', '粉', '馄饨', '饺子'],
  奶茶: ['奶茶', '茶饮', '果茶', '奶盖', '咖啡'],
  炸鸡: ['炸鸡', '汉堡', '薯条', '鸡排'],
  水果: ['水果', '果切', '果盘', '水果捞'],
  零食: ['零食', '薯片', '坚果', '辣条'],
  饮品: ['饮品', '饮料', '汽水', '咖啡'],
  便利店: ['便利店', '超市', '零售', '日用', '零食', '饮料'],
}

const KIND_ANNOUNCEMENT: Record<V6Kind, string> = {
  快餐: '现炒现卖，米饭可免费续，高峰期约 15 分钟出餐～',
  面食: '手工拉面现点现煮，汤底每日现熬，可免费加葱花香菜',
  奶茶: '现萃茶底，甜度冰量可选，下午茶时段第二杯半价',
  炸鸡: '现炸出炉，撒料可选，套餐更划算～',
  水果: '当日鲜果现切，冷链配送，坏果包赔',
  零食: '零食饮料日用好物一站购齐，24 小时营业',
  饮品: '冰镇饮品现取现送，整箱更优惠',
  便利店: '24 小时营业，夜宵补给站，零食日用一站购齐',
}

/** 有效价格带 = art 价格带 ∩ 类目价格带 */
function effectiveBand(art: string, kind: V6Kind): PriceBand {
  const artBand = PRICE_BANDS[art] ?? { minCents: 500, maxCents: 2000 }
  const kindBand = KIND_PRICE_BANDS[kind] ?? { minCents: 200, maxCents: 2600 }
  return {
    minCents: Math.max(artBand.minCents, kindBand.minCents),
    maxCents: Math.min(artBand.maxCents, kindBand.maxCents),
  }
}

function roundCents(value: number): number {
  return Math.round(value / 10) * 10
}

/** 在有效价格带内派生价格（锚点价优先；同一菜名同店保持同价规则） */
function priceOf(name: string, art: string, kind: V6Kind, rng: () => number, pos: 'low' | 'high' | 'any'): number {
  const band = effectiveBand(art, kind)
  const width = band.maxCents - band.minCents
  const anchor = ANCHOR_BANDS[name]
  if (anchor) {
    const lo = Math.max(band.minCents, anchor.minCents)
    const hi = Math.min(band.maxCents, anchor.maxCents)
    if (hi >= lo) return roundCents(lo + rng() * (hi - lo))
  }
  let raw: number
  if (pos === 'low') raw = band.minCents + rng() * width * 0.15
  else if (pos === 'high') raw = band.maxCents - rng() * width * 0.15
  else raw = band.minCents + rng() * width
  const cents = roundCents(raw)
  return Math.min(band.maxCents, Math.max(band.minCents, cents))
}

const EXISTING_SKUS: Record<number, Array<{ id: number; productId: number; name: string; priceCents: number; sellable: number }>> = {
  3: [{ id: 3, productId: 3, name: '微辣', priceCents: 1300, sellable: 25 }],
  5: [
    { id: 51, productId: 5, name: '中杯', priceCents: 900, sellable: 40 },
    { id: 52, productId: 5, name: '大杯', priceCents: 1200, sellable: 40 },
    { id: 53, productId: 5, name: '去冰', priceCents: 0, sellable: 99 },
    { id: 54, productId: 5, name: '少冰', priceCents: 0, sellable: 99 },
    { id: 55, productId: 5, name: '正常冰', priceCents: 0, sellable: 99 },
  ],
  4: [{ id: 4, productId: 4, name: '550ml', priceCents: 200, sellable: 50 }],
  6: [{ id: 61, productId: 6, name: '标准份', priceCents: 1500, sellable: 30 }],
  7: [{ id: 62, productId: 7, name: '标准份', priceCents: 1200, sellable: 20 }],
  8: [{ id: 71, productId: 8, name: '标准份', priceCents: 1800, sellable: 18 }],
}

function existingProduct(id: number, shopId: number, name: string, category: 'FOOD' | 'RETAIL', desc: string): V6Product {
  const skus = (EXISTING_SKUS[id] ?? []).map((s) => ({
    ...s,
    status: 'ON',
    imageUrl: resolveDishImage(name, category),
  }))
  return { id, shopId, name, category, description: desc, art: resolveDishArt(name), skus }
}

interface ShopSeed {
  id: number
  name: string
  kind: V6Kind
  category: 'FOOD' | 'RETAIL'
  tags: string[]
  rating: number
  monthlySales: number
  etaMinutes: number
  distanceKm: number
  minOrderCents: number
  packingFeeCents: number
  deliveryFeeCents: number
  lng: number
  lat: number
  announcement: string
  supports7DayReturn: boolean
  existing: V6Product[]
}

function existingShops(): ShopSeed[] {
  return [
    {
      id: 1,
      name: '第一食堂快餐',
      kind: '快餐',
      category: 'FOOD',
      tags: ['快餐', '盖饭', '套餐', '小炒'],
      rating: 4.8,
      monthlySales: 326,
      etaMinutes: 22,
      distanceKm: 0.4,
      minOrderCents: 1000,
      packingFeeCents: 100,
      deliveryFeeCents: 200,
      lng: 113.9352,
      lat: 22.5489,
      announcement: '欢迎光临！出餐高峰期约 15 分钟，请耐心等候～',
      supports7DayReturn: false,
      existing: [
        existingProduct(3, 1, '宫保鸡丁饭', 'FOOD', '微辣鲜香，鸡肉花生足量'),
        existingProduct(5, 1, '珍珠奶茶', 'FOOD', 'Q 弹珍珠，现煮红茶'),
      ],
    },
    {
      id: 2,
      name: '二食堂套餐窗口',
      kind: '快餐',
      category: 'FOOD',
      tags: ['快餐', '套餐', '米饭', '小炒', '黄焖鸡', '麻辣烫', '炸鸡'],
      rating: 4.6,
      monthlySales: 512,
      etaMinutes: 25,
      distanceKm: 0.6,
      minOrderCents: 1000,
      packingFeeCents: 100,
      deliveryFeeCents: 200,
      lng: 113.9398,
      lat: 22.5502,
      announcement: '本窗口支持微辣/中辣/特辣，米饭可免费续',
      supports7DayReturn: false,
      existing: [
        existingProduct(6, 2, '黄焖鸡米饭', 'FOOD', '浓香入味，鸡肉软嫩'),
        existingProduct(7, 2, '麻辣烫', 'FOOD', '自选食材，麻辣鲜香'),
        existingProduct(8, 2, '香辣炸鸡', 'FOOD', '外酥里嫩，现炸出锅'),
      ],
    },
    {
      id: 3,
      name: '校园便利店',
      kind: '便利店',
      category: 'RETAIL',
      tags: ['便利店', '零食', '饮料', '日用', '零售'],
      rating: 4.9,
      monthlySales: 1203,
      etaMinutes: 20,
      distanceKm: 0.3,
      minOrderCents: 0,
      packingFeeCents: 0,
      deliveryFeeCents: 200,
      lng: 113.9415,
      lat: 22.5471,
      announcement: '24 小时营业，夜宵补给站',
      supports7DayReturn: true,
      existing: [existingProduct(4, 3, '矿泉水 550ml', 'RETAIL', '550ml 饮用天然水')],
    },
  ]
}

let nextProductId = 1001
let nextSkuId = 5001

function generateShopProducts(
  shop: ShopSeed,
  rng: () => number,
  targetCount: number,
  startOffset: number,
): V6Product[] {
  const pool = KIND_ART_POOLS[shop.kind]
  const usedNames = new Set(shop.existing.map((p) => p.name))
  const nameCursor: Record<string, number> = {}
  const products: V6Product[] = [...shop.existing]
  const need = Math.max(0, targetCount - products.length)
  const added: Array<{ product: V6Product; art: string }> = []

  for (let i = 0; i < need; i++) {
    const art = pool[(startOffset + i) % pool.length]!
    const names = ART_NAMES[art] ?? []
    let cursor = nameCursor[art] ?? 0
    let name = ''
    while (cursor < names.length) {
      const candidate = names[cursor]!
      cursor += 1
      if (!usedNames.has(candidate) && resolveDishArt(candidate) === art) {
        name = candidate
        break
      }
    }
    nameCursor[art] = cursor
    if (!name) {
      // 理论上不触发（名单余量充足）；兜底保证不重复
      name = `${names[0] ?? '招牌菜'}#${i + 1}`
    }
    usedNames.add(name)
    const imageUrl = resolveDishImage(name, shop.kind)
    const productId = nextProductId++
    const skuId = nextSkuId++
    const product: V6Product = {
      id: productId,
      shopId: shop.id,
      name,
      category: shop.category,
      description: `${shop.kind}现做 · ${name}`.slice(0, 24),
      art,
      skus: [{ id: skuId, productId, name: '标准份', priceCents: 0, sellable: 20 + Math.floor(rng() * 60), status: 'ON', imageUrl }],
    }
    added.push({ product, art })
  }

  // 价格派生：先全量随机，再在新品中锁定「低价位 / 高价位」两件 → 保证整店跨度 ≥ 类目价格带 50%
  for (const entry of added) {
    const sku = entry.product.skus[0]!
    sku.priceCents = priceOf(entry.product.name, entry.art, shop.kind, rng, 'any')
  }
  if (added.length >= 2) {
    // 锚点价商品（宫保鸡丁饭 / 珍珠奶茶 / 脆皮炸鸡 / 馄饨面）不参与跨度锁定
    const pool = added.filter((a) => !ANCHOR_BANDS[a.product.name])
    const candidates = pool.length >= 2 ? pool : added
    let lowEntry = candidates[0]!
    let highEntry = candidates[1] ?? candidates[0]!
    for (const entry of candidates) {
      const band = effectiveBand(entry.art, shop.kind)
      if (band.minCents < effectiveBand(lowEntry.art, shop.kind).minCents) lowEntry = entry
      if (band.maxCents > effectiveBand(highEntry.art, shop.kind).maxCents) highEntry = entry
    }
    if (lowEntry === highEntry) highEntry = candidates.find((a) => a !== lowEntry) ?? highEntry
    lowEntry.product.skus[0]!.priceCents = priceOf(lowEntry.product.name, lowEntry.art, shop.kind, rng, 'low')
    highEntry.product.skus[0]!.priceCents = priceOf(highEntry.product.name, highEntry.art, shop.kind, rng, 'high')
  }
  products.push(...added.map((a) => a.product))
  return products
}

/** 生成 56 家店（含商品/SKU）；同 seed 两次 JSON.stringify 全等 */
export function generateV6Shops(seed = 20261217): V6Shop[] {
  const rng = mulberry32(seed)
  nextProductId = 1001
  nextSkuId = 5001
  const seeds: ShopSeed[] = existingShops()
  let nextId = 101
  for (const group of NEW_SHOP_NAMES) {
    for (const name of group.names) {
      const id = nextId++
      seeds.push({
        id,
        name,
        kind: group.kind,
        category: group.kind === '便利店' ? 'RETAIL' : 'FOOD',
        tags: Array.from(new Set([...KIND_TAGS[group.kind], group.kind])).slice(0, 6),
        rating: 0,
        monthlySales: 0,
        etaMinutes: 0,
        distanceKm: 0,
        minOrderCents: group.kind === '便利店' ? 0 : 1000,
        packingFeeCents: group.kind === '便利店' ? 0 : 100,
        deliveryFeeCents: 200,
        lng: 0,
        lat: 0,
        announcement: KIND_ANNOUNCEMENT[group.kind],
        supports7DayReturn: group.kind === '便利店',
        existing: [],
      })
    }
  }

  return seeds.map((seedShop) => {
    const isExisting = seedShop.id <= 3
    const rating = isExisting ? seedShop.rating : Number((4.2 + rng() * 0.7).toFixed(1))
    const monthlySales = isExisting ? seedShop.monthlySales : 300 + Math.floor(rng() * 3500)
    const etaMinutes = isExisting ? seedShop.etaMinutes : 20 + Math.floor(rng() * 26)
    const distanceKm = isExisting ? seedShop.distanceKm : Number((0.2 + rng() * 2.6).toFixed(1))
    const lng = isExisting ? seedShop.lng : 113.933 + rng() * 0.014
    const lat = isExisting ? seedShop.lat : 22.544 + rng() * 0.01
    const targetCount = 15 + Math.floor(rng() * 4) // 15–18 品
    const pool = KIND_ART_POOLS[seedShop.kind]
    let startOffset = seedShop.id % pool.length
    // 既有店：首个新增菜位避开最后一个既有菜品的图（相邻不同图）
    const lastExistingArt = seedShop.existing[seedShop.existing.length - 1]?.art
    if (lastExistingArt && pool[startOffset] === lastExistingArt) {
      startOffset = (startOffset + 1) % pool.length
    }
    const products = generateShopProducts(seedShop, rng, isExisting ? Math.max(16, targetCount) : targetCount, startOffset)
    return {
      id: seedShop.id,
      campusId: 1,
      name: seedShop.name,
      kind: seedShop.kind,
      category: seedShop.category,
      tags: seedShop.tags,
      rating,
      monthlySales,
      etaMinutes,
      distanceKm,
      minOrderCents: seedShop.minOrderCents,
      packingFeeCents: seedShop.packingFeeCents,
      deliveryFeeCents: seedShop.deliveryFeeCents,
      promos: seedShop.minOrderCents > 0 ? ['满20减5', '满30减8', '满50减12'] : ['满30减8', '首单立减3'],
      announcement: seedShop.announcement,
      lng,
      lat,
      supports7DayReturn: seedShop.supports7DayReturn,
      products,
    }
  })
}

// ---------- memo（默认 seed；/shops 反复调用不重算） ----------
let memoShops: V6Shop[] | null = null
let memoIndex: Map<number, V6Shop> | null = null

export function getV6Shops(): V6Shop[] {
  if (!memoShops) memoShops = generateV6Shops()
  return memoShops
}

export function getV6Shop(shopId: number): V6Shop | null {
  if (!memoIndex) {
    memoIndex = new Map<number, V6Shop>()
    for (const shop of getV6Shops()) memoIndex.set(shop.id, shop)
  }
  return memoIndex.get(shopId) ?? null
}

/** 全部 SKU 数（K1 断言用） */
export function v6SkuCount(): number {
  return getV6Shops().reduce((sum, s) => sum + s.products.reduce((n, p) => n + p.skus.length, 0), 0)
}
