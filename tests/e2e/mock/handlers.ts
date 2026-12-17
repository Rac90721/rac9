/**
 * API Mock 核心处理器（E2E 与 dev 演示共用同一套逻辑）。
 * - E2E 场景：tests/e2e/mock/api.ts 通过 Playwright route 调用
 * - Dev 演示场景：mock/dev-mock.ts（vite 插件）在无后端时接管 /api/v1 请求
 * 数据对齐 V3 后端真实响应契约（snake_case 行 + camelCase 手工字段混用、non_null 语义）。
 */
import dayjs from 'dayjs'
import { BANNER_IMAGES, DISH_IMAGES, REVIEW_IMAGES, SHOP_COVERS } from '../../../src/constants/unsplash'
import { resolveDishImage } from '../../../src/constants/dishImage'
import { KIND_ALIASES, matchShopKeyword } from '../../../src/utils/shop-search'
import { getV6Shop, getV6Shops, type V6Shop } from './seed-v6'

/** 商品搜索种子（批次 1：/search/products 与店内搜索共用，对齐菜单域商品） */
const SEARCH_PRODUCT_SEEDS = [
  { sku_id: 3, sku_name: '微辣', product_id: 3, product_name: '宫保鸡丁饭', price_cents: 1300, shop_id: 1, shop_name: '第一食堂快餐', sellable: 25, status: 'ON', image_url: DISH_IMAGES[3] },
  { sku_id: 4, sku_name: '550ml', product_id: 4, product_name: '矿泉水 550ml', price_cents: 200, shop_id: 3, shop_name: '校园便利店', sellable: 50, status: 'ON', image_url: DISH_IMAGES[4] },
  { sku_id: 51, sku_name: '中杯', product_id: 5, product_name: '珍珠奶茶', price_cents: 900, shop_id: 1, shop_name: '第一食堂快餐', sellable: 40, status: 'ON', image_url: DISH_IMAGES[5] },
  { sku_id: 61, sku_name: '标准份', product_id: 6, product_name: '黄焖鸡米饭', price_cents: 1500, shop_id: 2, shop_name: '二食堂套餐窗口', sellable: 30, status: 'ON', image_url: DISH_IMAGES[3] },
  { sku_id: 62, sku_name: '标准份', product_id: 7, product_name: '麻辣烫', price_cents: 1200, shop_id: 2, shop_name: '二食堂套餐窗口', sellable: 20, status: 'ON', image_url: DISH_IMAGES[5] },
  // v5 F3：补一条「炸鸡」种子（原数据无任何炸鸡商品 → 搜「炸鸡」恒 0 条/商家恒 3 家）
  { sku_id: 71, sku_name: '标准份', product_id: 8, product_name: '香辣炸鸡', price_cents: 1800, shop_id: 2, shop_name: '二食堂套餐窗口', sellable: 18, status: 'ON', image_url: DISH_IMAGES[3] },
]

/**
 * 评价种子（v7：按该店「现有商品」生成 —— 每条评价引用的菜品必 ∈ 本店菜单）。
 * - 菜名来源：shopProductNames(shopId) = getV6Shop(shopId).products（与 /shops/{id}/menu 同源）；
 * - 3 条正文分别引用本店 3 个不同在售商品（主推销位优先从菜单前 5 个里取），杜绝「奶茶店评价出现黄焖鸡」；
 * - 标签槽位固定：槽 0 = 味道赞/分量足/性价比高；槽 1 = 味道赞/送餐快/包装好；槽 2 = 分量足/送餐快/包装好
 *   （标签计数仍 2/2/2/2/1，K9 筛选口径不变）；评分/均分/总数口径保持 v6（avg_rating = 店头 rating）。
 */
const REVIEW_USERS = ['干饭人小王', '图书馆常驻选手', '匿名用户', '夜宵搭子阿哲', '三食堂常客', '篮球场小李', '实验室小陈']
/** 未知店兜底（不指向任何真实店的菜品，避免跨店错配） */
const REVIEW_FALLBACK_DISHES = ['招牌套餐', '招牌小食', '招牌饮品']

/** 本店菜单商品名（/shops/{id}/menu 与 /shops/{id}/reviews 的共享数据源：getV6Shop(shopId).products） */
export function shopProductNames(shopId: number): string[] {
  const shop = getV6Shop(shopId)
  return shop ? shop.products.map((p) => p.name) : []
}

function reviewSeedsOf(shopId: number) {
  const base = dayjs()
  const names = shopProductNames(shopId)
  const menu = names.length > 0 ? names : REVIEW_FALLBACK_DISHES
  const pick = (list: string[], offset: number): string => list[Math.abs(shopId + offset) % list.length]!
  // 3 条评价各取一个本店商品：槽 0 主推销位限定菜单前 5 个（更贴近「招牌」），槽 1/2 全菜单轮转；尽量不重复
  const used: string[] = []
  const takeDish = (seed: number, limit: number): string => {
    const pool = menu.slice(0, Math.min(Math.max(limit, 1), menu.length))
    for (let k = 0; k < pool.length; k++) {
      const candidate = pool[(seed + k) % pool.length]!
      if (!used.includes(candidate)) {
        used.push(candidate)
        return candidate
      }
    }
    const fallback = pool[seed % pool.length]!
    used.push(fallback)
    return fallback
  }
  const dishes = [takeDish(shopId, 5), takeDish(shopId + 1, menu.length), takeDish(shopId + 2, menu.length)] as const
  const shopKind = getV6Shop(shopId)?.kind ?? null
  const mk = (i: number) => {
    const dish = dishes[i]!
    const user = i === 2 && shopId % 2 === 0 ? '匿名用户' : pick(REVIEW_USERS, i)
    const fast = 15 + ((shopId + i) % 9)
    const imgStart = (shopId + i) % 3
    return [
      {
        id: shopId * 1000 + i + 1,
        user_id: user === '匿名用户' ? 0 : 100 + ((shopId + i) % 40),
        user_name: user,
        rating: i === 2 ? 3 + (shopId % 2) : 5,
        dish,
        // v7 R2 F-09：去掉内部编号尾巴，文案更像真实用户评价
        content: `这家的${dish}真的很顶！分量足味道赞，回购好几次了。就是高峰期出餐慢了点，建议错峰下单。`,
        tags: ['味道赞', '分量足', '性价比高'],
        images: [
          // v7 R2 F-09：首图 = 该条 dish 对应的本地品类图 gen-*（图物对应）；其余仍晒图轮换
          { id: 1, url: resolveDishImage(dish, shopKind) },
          { id: 2, url: REVIEW_IMAGES[imgStart] },
          { id: 3, url: REVIEW_IMAGES[(imgStart + 1) % REVIEW_IMAGES.length] },
        ],
        likes: 18 + ((shopId * 3 + i) % 20),
        created_at: base.subtract(2 + i, 'hour').toISOString(),
        reply: { content: '感谢支持！高峰期我们会加派人手，欢迎再来～', created_at: base.subtract(1, 'hour').toISOString() },
      },
      {
        id: shopId * 1000 + i + 1,
        user_id: user === '匿名用户' ? 0 : 120 + ((shopId + i) % 40),
        user_name: user,
        rating: 5,
        dish,
        content: `送餐速度很快，从下单到送到楼下只用了 ${fast} 分钟。点的${dish}包装很用心，一点没洒。味道赞！`,
        tags: ['味道赞', '送餐快', '包装好'],
        images: [
          // v7 R3：服务型评价首图也与该条 dish 对齐 gen-*（同 F-09 口径），次图仍晒图轮换
          { id: 1, url: resolveDishImage(dish, shopKind) },
          { id: 2, url: REVIEW_IMAGES[(imgStart + 1) % REVIEW_IMAGES.length] },
        ],
        likes: 24 + ((shopId * 5 + i) % 25),
        created_at: base.subtract(1, 'day').toISOString(),
      },
      {
        id: shopId * 1000 + i + 1,
        user_id: 0, // 匿名
        user_name: '匿名用户',
        rating: 3 + (shopId % 2),
        dish,
        content: `中规中矩吧，${dish}口味还行，配送费 2 块钱可以接受，就是打包有点简陋，不影响。`,
        tags: ['分量足', '送餐快', '包装好'],
        images: [],
        likes: 2 + (shopId % 6),
        created_at: base.subtract(3, 'day').toISOString(),
      },
    ][i]!
  }
  return [
    { ...mk(0), id: shopId * 1000 + 1 },
    { ...mk(1), id: shopId * 1000 + 2 },
    { ...mk(2), id: shopId * 1000 + 3 },
  ]
}

export interface MockState {
  orderCount: number
  /** 最近一次报价合计（POST /orders 回显；券 4 → -300 演示） */
  lastQuoteTotalCents: number | null
  /** v6 R3 N-01：最近一次报价明细（订单详情/金额守恒回显真实商品与单价） */
  lastQuoteDetail: {
    itemAmountCents: number
    packingFeeCents: number
    deliveryFeeCents: number
    items: Array<{ skuId: number; skuName: string; productName: string; unitPriceCents: number; qty: number }>
  } | null
  /** 最近一次报价所选配送窗（D-17：订单承接同一配送窗，settle/详情/跟踪同源） */
  lastQuoteWindow: { bizDate: string; timeWindow: string } | null
  /** 退货演示单（契约镜像；页面状态源在 store/return.ts localStorage） */
  returns: Array<{
    id: number
    return_no: string
    order_id: number
    status: string
    items: Array<{ sku_id: number; sku_name: string; qty: number }>
    reason: string
    note: string
    pickup: string
    applied_at: string
    reviewed_at: string | null
    approved_at: string | null
    shipped_at: string | null
    received_at: string | null
    refunded_at: string | null
    urged_at: number | null
    urge_count: number
  }>
  /** 订单状态机：建单 PENDING_PAYMENT → mock-success 入账后 PENDING_ACCEPT（与 V3 真实后端一致） */
  lastOrder: {
    orderId: number
    orderNo: string
    status: string
    shopId: number
    /** 订单实付（分；v6 新增，旧构造可省 → 默认 1600） */
    totalCents?: number
    /** v6 R2 D-17：下单时选定的配送日 / 配送窗（旧构造可省 → 动态窗） */
    bizDate?: string
    timeWindow?: string
    /** v6 R3 N-01：下单快照（真实商品/金额，详情与经验同源） */
    itemAmountCents?: number
    packingFeeCents?: number
    deliveryFeeCents?: number
    items?: Array<{ skuId: number; skuName: string; productName: string; unitPriceCents: number; qty: number }>
    /** 履约方式（批次 3：随建单透传，自取单不走骑手轨迹） */
    takeType: string
    createdAt: string
    /** 商家备好时刻（履约演示计时起点：60s 骑手轨迹周期） */
    riderStartedAt: number | null
  } | null
  /** 商家端订单（批次 B-1 mock：预置一笔待接单，动作流转接单/拒单/出餐） */
  merchantOrders: Array<{
    id: number
    order_no: string
    status: string
    version: number
    total_cents: number
    biz_date: string
    time_window: string
    delivery_point_name: string
    created_at: string
  }>
  /** 券包（批次 2 mock：AVAILABLE 领取后转 OWNED，与后端四态语义一致） */
  coupons: Array<{
    id: number
    name: string
    amount_cents: number
    min_order_cents: number
    expire_date: string
    shop_id: number | null
    status: string
  }>
  /** 商品栏目（批次 G1 mock：v5/D 形状，PUT 挂商品仅回显） */
  merchantSections: Array<{
    shop_id: number
    section_id: number
    name: string
    sort: number
    status: string
  }>
  /** 时段行（批次 G1 mock：状态化，PUT /merchant/slots/{id} 修改后学生端时段同步变化） */
  shopSlots: Array<{
    campus_slot_id: number
    biz_date: string
    time_window: string
    campus_quota: number
    campus_reserved: number
    campus_status: string
    shop_slot_id: number
    shop_quota: number
    shop_reserved: number
    shop_status: string
  }>
  /** 骑手任务（四期 A mock：真实形状；DELIVER 后联动学生 lastOrder 状态） */
  riderTasks: Array<{
    id: number
    task_no: string
    order_id: number
    status: string
    version: number
    confirm_deadline: number
    delivery_point_name: string
    delivery_point_geo: string
    shop_id: number
    shop_name: string
  }>
}

export function createMockState(): MockState {
  const in30 = dayjs().add(30, 'day').format('YYYY-MM-DD')
  const in15 = dayjs().add(15, 'day').format('YYYY-MM-DD')
  const in7 = dayjs().add(7, 'day').format('YYYY-MM-DD')
  return {
    orderCount: 0,
    lastQuoteTotalCents: null,
    lastQuoteDetail: null,
    lastQuoteWindow: null,
    returns: [],
    lastOrder: null,
    merchantOrders: [
      {
        id: 501,
        order_no: 'ORDmerchant0001',
        status: 'PENDING_ACCEPT',
        version: 1,
        total_cents: 1600,
        biz_date: dayjs().format('YYYY-MM-DD'),
        time_window: '11:00-11:30',
        delivery_point_name: '东区 3 栋南门',
        created_at: iso(dayjs()),
      },
    ],
    coupons: [
      { id: 1, name: '满 20 减 5', amount_cents: 500, min_order_cents: 2000, expire_date: in30, shop_id: null, status: 'AVAILABLE' },
      { id: 2, name: '满 30 减 8', amount_cents: 800, min_order_cents: 3000, expire_date: in30, shop_id: null, status: 'AVAILABLE' },
      { id: 3, name: '无门槛 3 元券', amount_cents: 300, min_order_cents: 0, expire_date: in15, shop_id: null, status: 'AVAILABLE' },
      { id: 4, name: '满 25 减 3', amount_cents: 300, min_order_cents: 2500, expire_date: in7, shop_id: null, status: 'OWNED' },
      { id: 5, name: '无门槛 1 元券', amount_cents: 100, min_order_cents: 0, expire_date: dayjs().subtract(2, 'day').format('YYYY-MM-DD'), shop_id: null, status: 'USED' },
      { id: 6, name: '满 10 减 2', amount_cents: 200, min_order_cents: 1000, expire_date: dayjs().subtract(1, 'day').format('YYYY-MM-DD'), shop_id: null, status: 'EXPIRED' },
    ],
    merchantSections: [
      { shop_id: 1, section_id: 1, name: '招牌套餐', sort: 1, status: 'ACTIVE' },
      { shop_id: 1, section_id: 2, name: '饮品', sort: 2, status: 'ACTIVE' },
      { shop_id: 2, section_id: 3, name: '今日特惠', sort: 1, status: 'ACTIVE' },
      { shop_id: 3, section_id: 4, name: '零食饮料', sort: 1, status: 'ACTIVE' },
    ],
    shopSlots: [
      { campus_slot_id: 101, biz_date: dayjs().add(1, 'day').format('YYYY-MM-DD'), time_window: '11:00-11:30', campus_quota: 6, campus_reserved: 1, campus_status: 'OPEN', shop_slot_id: 201, shop_quota: 10, shop_reserved: 2, shop_status: 'OPEN' },
      { campus_slot_id: 102, biz_date: dayjs().add(1, 'day').format('YYYY-MM-DD'), time_window: '11:30-12:00', campus_quota: 6, campus_reserved: 0, campus_status: 'OPEN', shop_slot_id: 202, shop_quota: 10, shop_reserved: 0, shop_status: 'OPEN' },
    ],
    riderTasks: [
      { id: 6001, task_no: 'TSKdemo6001', order_id: 900, status: 'ASSIGNED', version: 0, confirm_deadline: Date.now() + 120_000, delivery_point_name: '东区 3 栋南门', delivery_point_geo: '113.93642,22.54601', shop_id: 2, shop_name: '二食堂套餐窗口' },
      { id: 6002, task_no: 'TSKdemo6002', order_id: 901, status: 'ACCEPTED', version: 1, confirm_deadline: Date.now() + 120_000, delivery_point_name: '北门交接区', delivery_point_geo: '113.9401,22.55132', shop_id: 1, shop_name: '第一食堂快餐' },
    ],
  }
}

function iso(dt: dayjs.Dayjs): string {
  return dt.format('YYYY-MM-DDTHH:mm:ss.SSS')
}

/**
 * 动态配送窗（v6 R2 D-17）：从「当前时刻 +20 分钟」向上取整到 10 分钟刻度，
 * 生成 30 分钟一档的时段（首档 / 次档），下单/结算/详情/跟踪同源使用。
 */
function windowOf(nowMs: number = Date.now()): { bizDate: string; timeWindow: string; secondWindow: string } {
  const step = 10 * 60 * 1000
  const start = Math.ceil((nowMs + 20 * 60 * 1000) / step) * step
  const end = start + 30 * 60 * 1000
  const end2 = end + 30 * 60 * 1000
  const fmt = (ms: number): string => {
    const d = new Date(ms)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  return {
    bizDate: dayjs(start).format('YYYY-MM-DD'),
    timeWindow: `${fmt(start)}-${fmt(end)}`,
    secondWindow: `${fmt(end)}-${fmt(end2)}`,
  }
}

// ==================== v6 种子辅助（seed-v6 派生） ====================

/** 店铺行（GET /shops 元素，snake_case raw → 响应拦截器 camelize） */
function shopRowOf(shop: V6Shop): Record<string, unknown> {
  return {
    id: shop.id,
    campus_id: shop.campusId,
    name: shop.name,
    status: 'OPEN',
    image_url: shop.id <= 3 ? SHOP_COVERS[shop.id] : null,
    lng: shop.lng,
    lat: shop.lat,
    category: shop.category,
    phone: `0755-8601${String(shop.id).padStart(4, '0')}`,
    packing_fee_cents: shop.packingFeeCents,
    delivery_fee_cents: shop.deliveryFeeCents,
    min_order_cents: shop.minOrderCents,
    deliverable: true,
    reason: '可送',
    announcement: shop.announcement,
    eta_minutes: shop.etaMinutes,
    rating: shop.rating,
    monthly_sales: shop.monthlySales,
    kind: shop.kind,
    tags: shop.tags,
    supports_7_day_return: shop.supports7DayReturn,
  }
}

/** 店铺快照（订单详情 shop 字段，退货准入判定用） */
function shopSnapshotOf(shop: V6Shop): Record<string, unknown> {
  return {
    id: shop.id,
    name: shop.name,
    kind: shop.kind,
    category: shop.category,
    lng: shop.lng,
    lat: shop.lat,
    supports_7_day_return: shop.supports7DayReturn,
  }
}

/** skuId → { sku, product, shop } 索引（/quotes 按新 SKU 价计算） */
let skuIndexCache: Map<number, { skuName: string; priceCents: number; productName: string; shopId: number; shopName: string }> | null = null
function skuIndexOf(skuId: number) {
  if (!skuIndexCache) {
    skuIndexCache = new Map()
    for (const shop of getV6Shops()) {
      for (const product of shop.products) {
        for (const sku of product.skus) {
          skuIndexCache.set(sku.id, {
            skuName: sku.name,
            priceCents: sku.priceCents,
            productName: product.name,
            shopId: shop.id,
            shopName: shop.name,
          })
        }
      }
    }
  }
  return skuIndexCache.get(skuId) ?? null
}

/** v7 R2 F-06：类目词/同义词 → 商品池归属（商品搜索 Tab 不再对类目词恒 0） */
const PRODUCT_CATEGORY_EXTRA: Record<string, string[]> = {
  甜点: ['蛋糕', '慕斯', '提拉米苏', '瑞士卷', '吐司', '面包', '可颂', '贝果', '冰淇淋', '雪糕', '圣代', '甜筒'],
  甜品: ['蛋糕', '慕斯', '提拉米苏', '瑞士卷', '吐司', '面包', '可颂', '贝果', '冰淇淋', '雪糕', '圣代', '甜筒'],
}

/** 商品是否命中类目词（8 类目 kind 或其口语别名；未命中返回 false，不存在的词仍 0 条） */
function productMatchesCategory(shopId: number, productName: string, kw: string): boolean {
  const kind = getV6Shop(shopId)?.kind ?? ''
  if (kind && (kind.toLowerCase() === kw || (KIND_ALIASES[kind] ?? []).includes(kw))) return true
  const extra = PRODUCT_CATEGORY_EXTRA[kw]
  return !!extra && extra.some((word) => productName.includes(word))
}

/** 商品搜索全集：既有 SEARCH_PRODUCT_SEEDS + v6 生成目录（新品 id ≥1001） */
function allSearchSeeds(): Array<Record<string, unknown>> {
  const extra: Array<Record<string, unknown>> = []
  for (const shop of getV6Shops()) {
    for (const product of shop.products) {
      if (product.id < 1001) continue
      const sku = product.skus[0]
      if (!sku) continue
      extra.push({
        sku_id: sku.id,
        sku_name: sku.name,
        product_id: product.id,
        product_name: product.name,
        price_cents: sku.priceCents,
        shop_id: shop.id,
        shop_name: shop.name,
        sellable: sku.sellable,
        status: 'ON',
        image_url: sku.imageUrl,
      })
    }
  }
  return [...SEARCH_PRODUCT_SEEDS, ...extra]
}

/** 预置历史单（v6 K15）：920 = RETAIL 已签收 2 天 / 921 = FOOD 已签收 1 天 */
export const PRESET_ORDER_IDS = [920, 921] as const

function lastOrderRowOf(state: MockState): Record<string, unknown> {
  const lo = state.lastOrder!
  return {
    id: lo.orderId,
    order_no: lo.orderNo,
    shop_id: lo.shopId,
    status: lo.status,
    total_cents: lo.totalCents ?? 1600,
    biz_date: lo.bizDate ?? windowOf().bizDate,
    time_window: lo.timeWindow ?? windowOf().timeWindow,
    take_type: lo.takeType,
    created_at: lo.createdAt,
  }
}

/** 预置历史单（K15）：920 RETAIL 已签收 2 天 / 921 FOOD 已签收 1 天 */
function presetOrderDetailOf(orderId: number): Record<string, unknown> {
  const isRetail = orderId === 920
  const shop = getV6Shop(isRetail ? 3 : 1)!
  const deliveredAtMs = Date.now() - (isRetail ? 2 : 1) * 24 * 3600 * 1000
  const deliveredAt = iso(dayjs(deliveredAtMs))
  const createdAt = iso(dayjs(deliveredAtMs - 40 * 60 * 1000))
  const win = windowOf(deliveredAtMs)
  let item: Record<string, unknown>
  if (isRetail) {
    const product = shop.products.find((p) => p.skus.some((s) => s.priceCents > 0))!
    const sku = product.skus.find((s) => s.priceCents > 0)!
    item = {
      id: 9201,
      sku_id: sku.id,
      sku_name: `${product.name}（${sku.name}）`,
      unit_price_cents: sku.priceCents,
      qty: 1,
      line_amount_cents: sku.priceCents,
      refunded_cents: 0,
    }
  } else {
    item = { id: 9211, sku_id: 3, sku_name: '微辣', unit_price_cents: 1300, qty: 1, line_amount_cents: 1300, refunded_cents: 0 }
  }
  const itemAmount = Number(item.line_amount_cents)
  const packing = shop.packingFeeCents
  const delivery = shop.deliveryFeeCents
  const total = itemAmount + packing + delivery
  return {
    order: {
      id: orderId,
      order_no: isRetail ? 'ORD920RETAIL' : 'ORD921FOOD',
      user_id: 1,
      shop_id: shop.id,
      delivery_point_id: 1,
      delivery_point_name: '东区 3 栋南门',
      delivery_point_geo: '113.93642,22.54601',
      biz_date: win.bizDate,
      time_window: win.timeWindow,
      status: 'DELIVERED',
      take_type: 'DELIVERY',
      version: 0,
      item_amount_cents: itemAmount,
      packing_fee_cents: packing,
      delivery_fee_cents: delivery,
      total_cents: total,
      promise_window: win.timeWindow,
      pay_deadline: null,
      cancel_reason: null,
      created_at: createdAt,
    },
    shop: shopSnapshotOf(shop),
    items: [item],
    timeline: [
      { event_no: 1, actor: 'STUDENT', action: 'CREATE', detail_json: '{}', created_at: createdAt },
      { event_no: 2, actor: 'SHOP', action: 'ACCEPT', detail_json: '{}', created_at: iso(dayjs(deliveredAtMs - 30 * 60 * 1000)) },
      { event_no: 3, actor: 'RIDER', action: 'DELIVERED', detail_json: '{}', created_at: deliveredAt },
    ],
    refunds: [],
    deliveryTask: null,
    afterSales: [],
  }
}

function presetOrderListRowOf(orderId: number): Record<string, unknown> {
  const detail = presetOrderDetailOf(orderId)
  const order = detail.order as Record<string, unknown>
  return {
    id: order.id,
    order_no: order.order_no,
    shop_id: order.shop_id,
    status: order.status,
    total_cents: order.total_cents,
    biz_date: order.biz_date,
    time_window: order.time_window,
    take_type: order.take_type,
    created_at: order.created_at,
  }
}

export function handle(
  method: string,
  path: string,
  query: Record<string, string>,
  body: unknown,
  state: MockState,
): unknown {
  // ---- 浏览域 ----
  if (method === 'GET' && path === '/api/v1/delivery-points') {
    return [
      { id: 1, campus_id: 1, name: '东区 3 栋南门', lng: 113.93642, lat: 22.54601, coord_sys: 'GCJ-02', note: '宿舍区南门交接台', status: 'OPEN' },
      { id: 2, campus_id: 1, name: '北门交接区', lng: 113.9401, lat: 22.55132, coord_sys: 'GCJ-02', note: null, status: 'OPEN' },
    ]
  }
  if (method === 'GET' && path === '/api/v1/shops') {
    // v6（D-01/D-02）：56 家店由 seed-v6 确定性生成；GET /shops 仍返回 Shop[] 数组
    // 支持 query: keyword（店名/tags/kind/别名/商品名）· kind（8 类目精确）· category（FOOD/RETAIL）· page/pageSize（切片）
    const shops = getV6Shops()
    const kw = (query.keyword ?? '').trim()
    const kind = (query.kind ?? '').trim()
    const category = (query.category ?? '').trim()
    let list = shops
    if (kw && kw !== '全部') {
      const kwLower = kw.toLowerCase()
      // v7 R2 F-02：相关性稳定排序（店名完全相等 > 前缀 > 包含 > 标签/类目/商品命中），同分保持原序
      const rankOf = (s: V6Shop): number => {
        const name = s.name.toLowerCase()
        if (name === kwLower) return 4
        if (name.startsWith(kwLower)) return 3
        if (name.includes(kwLower)) return 2
        return 1
      }
      list = list
        .filter((s) => matchShopKeyword(s, kw, s.products.map((p) => p.name)))
        .map((shop, index) => ({ shop, index, rank: rankOf(shop) }))
        .sort((a, b) => b.rank - a.rank || a.index - b.index)
        .map((entry) => entry.shop)
    }
    if (kind && kind !== '全部') {
      list = list.filter((s) => s.kind === kind)
    }
    if (category) {
      list = list.filter((s) => s.category === category)
    }
    const rows = list.map(shopRowOf)
    const page = Number(query.page ?? 0)
    const pageSize = Number(query.pageSize ?? 0)
    if (page > 0 && pageSize > 0) {
      const start = (page - 1) * pageSize
      return rows.slice(start, start + pageSize)
    }
    return rows
  }
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/menu$/.test(path)) {
    const shopId = Number(path.match(/shops\/(\d+)/)?.[1] ?? 1)
    const shop = getV6Shop(shopId)
    if (!shop) return undefined
    const skus = shop.products.flatMap((p) => p.skus)
    const base = {
      shop: {
        id: shop.id,
        name: shop.name,
        status: 'OPEN',
        image_url: shop.id <= 3 ? SHOP_COVERS[shop.id] : null,
        category: shop.category,
        packing_fee_cents: shop.packingFeeCents,
        delivery_fee_cents: shop.deliveryFeeCents,
        min_order_cents: shop.minOrderCents,
        announcement: shop.announcement,
        rating: shop.rating,
        monthly_sales: shop.monthlySales,
        kind: shop.kind,
        lng: shop.lng,
        lat: shop.lat,
        supports_7_day_return: shop.supports7DayReturn,
      },
      products: shop.products.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        status: 'ON',
        description: p.description,
      })),
      skus: skus.map((s) => ({
        id: s.id,
        product_id: s.productId,
        name: s.name,
        price_cents: s.priceCents,
        sellable: s.sellable,
        status: s.status,
        image_url: s.imageUrl,
      })),
    }
    if (shopId !== 1) {
      // v6 K8：非 1 号店按 6 个栏目分组（侧边栏 6 分组滚动联动）
      const names = ['招牌推荐', '热销榜', '主食', '小吃', '饮品', '其他']
      const ids = shop.products.map((p) => p.id)
      const n = ids.length
      const baseSize = Math.floor(n / names.length)
      const rem = n % names.length
      let cursor = 0
      const sections = names
        .map((name, i) => {
          const size = baseSize + (i < rem ? 1 : 0)
          const productIds = ids.slice(cursor, cursor + size)
          cursor += size
          return { id: i + 1, name, sort: i + 1, product_ids: productIds }
        })
        .filter((sec) => sec.product_ids.length > 0)
      return { ...base, sections }
    }
    // 1 号店保留 v5 多规格分组 / 加料 / 栏目演示（既有 E2E 断言）
    const skuOf = (id: number) => {
      const s = skus.find((x) => x.id === id)
      return s
        ? { id: s.id, product_id: s.productId, name: s.name, price_cents: s.priceCents, sellable: s.sellable, status: s.status }
        : null
    }
    const groupSkus = (ids: number[]) => ids.map(skuOf).filter((x): x is NonNullable<typeof x> => x !== null)
    return {
      ...base,
      sku_groups: [
        { name: '辣度', skus: groupSkus([3]) },
        { name: '杯型', skus: groupSkus([51, 52]) },
        { name: '冰量', skus: groupSkus([53, 54, 55]) },
      ],
      toppings: [
        { id: 11, name: '珍珠', price_cents: 200 },
        { id: 12, name: '椰果', price_cents: 200 },
        { id: 13, name: '布丁', price_cents: 300 },
      ],
      sections: [
        { id: 1, name: '招牌套餐', sort: 1, product_ids: [3, 5] },
        { id: 2, name: '饮品', sort: 2, product_ids: [4] },
      ],
    }
  }
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/delivery-slots$/.test(path)) {
    // 批次 G1：状态化（PUT /merchant/slots/{id} 修改后此处同步变化，学生端时段选择联动）
    // v6 R2 D-17：时段窗按当前时刻动态生成（首档 = now+20min 取整后的 30 分钟窗；次档顺延），
    // 保留 shop_slot_id / 配额 / 状态等 state 字段不变（商户端修改仍联动）。
    const win = windowOf(Date.now())
    return state.shopSlots.map((s, idx) => ({
      ...s,
      biz_date: win.bizDate,
      time_window: idx === 0 ? win.timeWindow : win.secondWindow,
    }))
  }
  if (method === 'GET' && path === '/api/v1/campuses') {
    return [{ id: 1, name: '滨海校区', status: 'ACTIVE' }]
  }

  // ---- 搜索域（批次 1：对齐真实后端 /search/* 形状） ----
  if (method === 'GET' && path === '/api/v1/search/hot') {
    return {
      keywords: [
        { keyword: '黄焖鸡', score: 120 },
        { keyword: '奶茶', score: 98 },
        { keyword: '麻辣烫', score: 76 },
        { keyword: '套餐', score: 55 },
        { keyword: '矿泉水', score: 30 },
      ],
    }
  }
  if (method === 'GET' && path === '/api/v1/search/suggest') {
    const kw = (query.keyword ?? '').trim()
    const pool = ['黄焖鸡米饭', '珍珠奶茶', '麻辣烫', '套餐', '矿泉水']
    return { suggestions: kw ? pool.filter((s) => s.includes(kw)) : [] }
  }
  if (method === 'GET' && path === '/api/v1/search/products') {
    const kw = (query.keyword ?? '').trim().toLowerCase()
    if (!kw) return { items: [], next_cursor: null }
    const items = allSearchSeeds()
      .filter((s) => {
        const name = String(s.product_name)
        return (
          name.toLowerCase().includes(kw) ||
          String(s.sku_name).toLowerCase().includes(kw) ||
          // v7 R2 F-06：8 类目词/同义词 → 商品池归属（快餐/面食/奶茶/炸鸡/水果/零食/饮品/便利店 + 甜点等）
          productMatchesCategory(Number(s.shop_id), name, kw)
        )
      })
      .slice(0, 60)
    return { items, next_cursor: null }
  }
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/products\/search$/.test(path)) {
    const shopId = Number(path.match(/shops\/(\d+)/)?.[1] ?? 1)
    const kw = (query.keyword ?? '').trim().toLowerCase()
    const items = kw
      ? allSearchSeeds()
          .filter(
            (s) =>
              s.shop_id === shopId &&
              (String(s.product_name).toLowerCase().includes(kw) ||
                String(s.sku_name).toLowerCase().includes(kw)),
          )
          .slice(0, 60)
      : []
    return { items, next_cursor: null }
  }

  // ---- 评价域（批次 2：对齐真实后端 /shops/{id}/reviews 形状） ----
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/reviews$/.test(path)) {
    const shopId = Number(path.match(/shops\/(\d+)/)?.[1] ?? 1)
    const reviews = reviewSeedsOf(shopId)
    // v6：标签计数由评价数据算（每条评价带 tags）
    const tagOrder = ['味道赞', '分量足', '送餐快', '包装好', '性价比高']
    const tagCounts = new Map<string, number>()
    for (const r of reviews) {
      for (const t of r.tags ?? []) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1)
    }
    // v6 R2 D-13：均分 = 本店 rating；总条数随 shopId 变化（不再 56 家同源）
    const shop = getV6Shop(shopId)
    const avgRating = shop ? Number(shop.rating.toFixed(1)) : 4.8
    const totalReviews = 30 + ((shopId * 41) % 280)
    return {
      summary: {
        avg_rating: avgRating,
        total: totalReviews,
        tags: tagOrder.map((text) => ({ text, count: tagCounts.get(text) ?? 0 })),
      },
      reviews,
      next_cursor: null,
    }
  }
  if (method === 'POST' && /^\/api\/v1\/orders\/\d+\/reviews$/.test(path)) {
    const orderId = Number(path.match(/orders\/(\d+)/)?.[1] ?? 0)
    return { reviewId: 900000 + orderId }
  }

  // ---- 券域（批次 2：对齐真实后端 /coupons 四态合成） ----
  if (method === 'GET' && path === '/api/v1/coupons') {
    return { coupons: state.coupons.map((c) => ({ ...c })) }
  }
  if (method === 'POST' && /^\/api\/v1\/coupons\/\d+\/claim$/.test(path)) {
    const templateId = Number(path.match(/coupons\/(\d+)/)?.[1] ?? 0)
    const coupon = state.coupons.find((c) => c.id === templateId && c.status === 'AVAILABLE')
    if (coupon) coupon.status = 'OWNED'
    return { couponId: coupon?.id ?? templateId, claimed: true }
  }

  // ---- CMS 首页装修（批次 4：对齐真实后端 /cms/home 形状） ----
  if (method === 'GET' && path === '/api/v1/cms/home') {
    return {
      banners: [
        // v5 R2 D-03：Banner 改用 banners/banner-*（原用门店封面 → banners 三张素材零生效）
        { id: 'banner-1', title: '开学季立减', subtitle: '满 20 减 5 · 全场通用', image_url: BANNER_IMAGES.banner1, gradient: ['#FF6B35', '#FF9A3D'], link: '/student/search?keyword=套餐', available: true },
        { id: 'banner-2', title: '奶茶半价', subtitle: '下午茶能量补给', image_url: BANNER_IMAGES.banner2, gradient: ['#FF9A3D', '#FFC53D'], link: '/student/search?keyword=奶茶', available: true },
        { id: 'banner-3', title: '夜宵补给', subtitle: '便利店 24 小时营业', image_url: BANNER_IMAGES.banner3, gradient: ['#FF9F43', '#F0719B'], link: '/student/shop/3', available: true },
      ],
      kingkong: [],
    }
  }

  // ---- 个性化推荐（批次 4：对齐真实后端 order_page 场景，数组响应） ----
  if (method === 'GET' && path === '/api/v1/users/me/recommendations') {
    return [
      {
        reason: 'RECENT_BUY',
        reason_text: '你 3 天前买过，复购好评率高',
        score: 0.92,
        shop: { id: 1, name: '第一食堂快餐', image_url: SHOP_COVERS[1], lng: 113.9352, lat: 22.5489, category: 'FOOD', phone: '0755-86010001', status: 'OPEN', packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, rating: 4.8, monthly_sales: 326 },
        product: { id: 3, name: '宫保鸡丁饭', category: 'FOOD', description: '微辣鲜香' },
        sku: { id: 3, name: '微辣', price_cents: 1300, sellable: 25, status: 'ON', image_url: DISH_IMAGES[3] },
      },
      {
        reason: 'POPULAR',
        reason_text: '同校同学都在点',
        score: 0.88,
        shop: { id: 1, name: '第一食堂快餐', image_url: SHOP_COVERS[1], lng: 113.9352, lat: 22.5489, category: 'FOOD', phone: '0755-86010001', status: 'OPEN', packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, rating: 4.8, monthly_sales: 326 },
        product: { id: 5, name: '珍珠奶茶', category: 'FOOD', description: 'Q 弹珍珠' },
        sku: { id: 51, name: '中杯', price_cents: 900, sellable: 40, status: 'ON', image_url: DISH_IMAGES[5] },
      },
      {
        reason: 'POPULAR',
        reason_text: '晚高峰下单热榜',
        score: 0.79,
        shop: { id: 2, name: '二食堂套餐窗口', image_url: SHOP_COVERS[2], lng: 113.9398, lat: 22.5502, category: 'FOOD', phone: '0755-86010002', status: 'OPEN', packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, rating: 4.6, monthly_sales: 512 },
        product: { id: 6, name: '黄焖鸡米饭', category: 'FOOD', description: '浓香入味' },
        sku: { id: 61, name: '标准份', price_cents: 1500, sellable: 30, status: 'ON', image_url: DISH_IMAGES[3] },
      },
    ]
  }

  // ---- 客服通道（批次 4：对齐真实后端 /support 形状，匿名可访问） ----
  if (method === 'GET' && path === '/api/v1/support') {
    return {
      phone: '400-800-2026',
      channels: [
        { type: 'QQ', value: '800123456' },
        { type: 'WECHAT', value: 'campus-delivery' },
      ],
    }
  }
  // ---- 协议文本（批次 G2：对齐真实后端 /agreements 形状，匿名可访问） ----
  if (method === 'GET' && path === '/api/v1/agreements') {
    const type = query.type === 'privacy' ? 'privacy' : 'user'
    return {
      type,
      title: type === 'privacy' ? '校园外卖购物平台隐私政策' : '校园外卖购物平台用户服务协议',
      content:
        type === 'privacy'
          ? '一、信息收集。我们仅收集完成订单履约所必需的信息（手机号、交付点、支付凭证）。\n二、信息使用。你的信息仅用于订单履约、售后处理与平台安全风控。\n三、信息共享。未经你授权，我们不会向第三方提供你的个人信息。\n四、联系方式。如有隐私相关问题，请通过订单售后入口联系平台客服。'
          : '一、协议的接受与修改。欢迎使用校园外卖购物平台。您通过注册账号、实际使用本平台服务，即视为您已充分阅读、理解并接受本协议的全部内容。\n二、账号与使用规范。您应当以真实身份信息注册账号，并妥善保管账号口令与短信验证码。\n三、订单规则。下单支付后请留意配送时段；取消与售后规则以订单页面展示为准。\n四、联系方式。如有疑问，请通过订单售后入口联系平台客服。',
      updatedAt: '2026-12-11',
    }
  }
  // ---- 图片上传（批次 G2：对齐真实后端 POST /uploads 形状；演示返回可展示图源） ----
  if (method === 'POST' && path === '/api/v1/uploads') {
    return { id: 900001, url: REVIEW_IMAGES[0] }
  }

  // ---- 认证域 ----
  if (method === 'POST' && path === '/api/v1/sessions') {
    // 按登录身份回发 principal（批次 B-1 商家端 + V6 登录分流演示必需）
    const req = (body ?? {}) as { principal?: string; userId?: number }
    const isShop = req.principal === 'SHOP'
    const isRider = req.principal === 'RIDER'
    return {
      token: isShop
        ? 'mock-token-shop-0010'
        : isRider
          ? 'mock-token-rider-0001'
          : 'mock-token-dev-0001',
      principal: isShop ? 'SHOP' : isRider ? 'RIDER' : 'STUDENT',
      userId: isShop ? (req.userId ?? 10) : isRider ? (req.userId ?? 1) : (req.userId ?? 1),
    }
  }
  if (method === 'POST' && path === '/api/v1/auth/sms/send') {
    return { sent: true }
  }

  // ---- 报价 / 建单 / 支付 ----
  if (method === 'POST' && path === '/api/v1/quotes') {
    // v6：按 shopId 取打包/配送费 + 按 seed SKU 索引取真实单价
    const req = (body ?? {}) as {
      shopId?: number
      items?: Array<{ skuId: number; qty: number }>
      date?: string
      timeWindow?: string
    }
    const shopId = typeof req.shopId === 'number' ? req.shopId : 1
    const shop = getV6Shop(shopId)
    // v6 R3 N-01：缺 items 或未知 SKU 一律 4xx（返回 undefined → mock 层 404），
    // 不得静默回落默认 sku3 / 200 分（曾导致非 ¥13 菜品按 ¥13 结算）。
    const rawItems = Array.isArray(req.items) ? req.items : []
    if (rawItems.length === 0) return undefined
    const looked = rawItems.map((it) => ({ it, found: skuIndexOf(it.skuId) }))
    if (looked.some((x) => !x.found)) return undefined
    const items = looked.map(({ it, found }) => ({
      skuId: it.skuId,
      skuName: found!.skuName,
      productName: found!.productName,
      qty: it.qty,
      unitPriceCents: found!.priceCents,
    }))
    const itemAmount = items.reduce((sum, i) => sum + i.unitPriceCents * i.qty, 0)
    const packingFeeCents = shop?.packingFeeCents ?? 100
    const deliveryFeeCents = shop?.deliveryFeeCents ?? 200
    const totalCents = itemAmount + packingFeeCents + deliveryFeeCents
    state.lastQuoteTotalCents = totalCents
    state.lastQuoteDetail = {
      itemAmountCents: itemAmount,
      packingFeeCents,
      deliveryFeeCents,
      items: items.map((i) => ({
        skuId: i.skuId,
        skuName: i.skuName,
        productName: i.productName,
        unitPriceCents: i.unitPriceCents,
        qty: i.qty,
      })),
    }
    // v6 R2 D-17：配送窗优先取请求所选时段（与 /delivery-slots 同源），缺省按当前时刻动态生成
    const win = windowOf(Date.now())
    const bizDate = (req.date ?? '').trim() || win.bizDate
    const timeWindow = (req.timeWindow ?? '').trim() || win.timeWindow
    state.lastQuoteWindow = { bizDate, timeWindow }
    return {
      quoteId: 9001,
      itemAmountCents: itemAmount,
      packingFeeCents,
      deliveryFeeCents,
      totalCents,
      items,
      deliveryPoint: { id: 1, name: '东区 3 栋南门', lng: 113.93642, lat: 22.54601 },
      bizDate,
      timeWindow,
    }
  }
  if (method === 'POST' && path === '/api/v1/orders') {
    state.orderCount += 1
    // 批次 4-1 演示：mock 读 couponId 折扣（券 4 = 满 25 减 3）；v6：回显最近一次报价合计
    const req = (body ?? {}) as { couponId?: number; takeType?: string }
    const base = state.lastQuoteTotalCents ?? 1600
    const totalCents = req.couponId === 4 ? Math.max(0, base - 300) : base
    const win = state.lastQuoteWindow ?? windowOf(Date.now())
    const detail = state.lastQuoteDetail
    state.lastOrder = {
      orderId: 100 + state.orderCount,
      orderNo: `ORDdemo${String(state.orderCount).padStart(4, '0')}`,
      status: 'PENDING_PAYMENT',
      shopId: 1,
      totalCents,
      bizDate: win.bizDate,
      timeWindow: win.timeWindow,
      ...(detail
        ? {
            itemAmountCents: detail.itemAmountCents,
            packingFeeCents: detail.packingFeeCents,
            deliveryFeeCents: detail.deliveryFeeCents,
            items: detail.items,
          }
        : {}),
      takeType: req.takeType === 'SELF_PICKUP' ? 'SELF_PICKUP' : 'DELIVERY',
      createdAt: iso(dayjs()),
      riderStartedAt: null,
    }
    return {
      orderId: state.lastOrder.orderId,
      orderNo: state.lastOrder.orderNo,
      status: 'PENDING_PAYMENT',
      totalCents,
      payDeadline: iso(dayjs().add(10, 'minute')),
    }
  }
  if (method === 'POST' && /^\/api\/v1\/orders\/\d+\/payments$/.test(path)) {
    return {
      paymentId: 7001,
      prepayId: 'MOCK-PREPAY-101-7001',
      amountCents: state.lastOrder?.totalCents ?? 1600,
      channel: 'MOCK',
      callbackPath: '/api/v1/callbacks/payments',
      payDeadline: iso(dayjs().add(10, 'minute')),
    }
  }
  if (method === 'POST' && /^\/api\/v1\/debug\/payments\/\d+\/mock-success$/.test(path)) {
    const lo = state.lastOrder
    if (lo) {
      lo.status = 'PENDING_ACCEPT'
      // 演示履约链：支付后的订单同步进商家工作台（商家接单/备好推动状态机）
      if (!state.merchantOrders.some((o) => o.id === lo.orderId)) {
        state.merchantOrders.unshift({
          id: lo.orderId,
          order_no: lo.orderNo,
          status: 'PENDING_ACCEPT',
          version: 0,
          total_cents: lo.totalCents ?? 1600,
          biz_date: lo.bizDate ?? windowOf().bizDate,
          time_window: lo.timeWindow ?? windowOf().timeWindow,
          delivery_point_name: '东区 3 栋南门',
          created_at: iso(dayjs()),
        })
      }
    }
    return { received: true, orderStatus: 'PENDING_ACCEPT' }
  }

  // ---- 订单查询 ----
  if (method === 'GET' && path === '/api/v1/orders') {
    // v6：预置历史单 920（RETAIL 已签收 2 天）/ 921（FOOD 已签收 1 天）+ 本次会话下过的单
    const presets = PRESET_ORDER_IDS.map((id) => presetOrderListRowOf(id))
    const items = [
      ...(state.lastOrder ? [lastOrderRowOf(state)] : []),
      ...presets,
    ]
    // v5 F3（G4）：status 条件生效（依赖 adapter 把 config.params 并入 query）
    const status = (query.status ?? '').trim()
    if (!status) return { items, nextCursor: null }
    return { items: items.filter((it) => it.status === status), nextCursor: null }
  }
  if (method === 'GET' && /^\/api\/v1\/orders\/\d+$/.test(path)) {
    const orderId = Number(path.split('/').pop())
    if ((PRESET_ORDER_IDS as readonly number[]).includes(orderId)) {
      return presetOrderDetailOf(orderId)
    }
    const lo = state.lastOrder
    const status = lo?.status ?? 'PENDING_PAYMENT'
    const shop = getV6Shop(lo?.shopId ?? 1)
    const win = windowOf(Date.now())
    const bizDate = lo?.bizDate ?? win.bizDate
    const timeWindow = lo?.timeWindow ?? win.timeWindow
    // 配送链路进行中：详情附配送任务（骑手卡/取餐码/时间轴数据源）
    const inFulfill = status === 'READY_FOR_PICKUP' || status === 'DELIVERING' || status === 'DELIVERED'
    return {
      order: {
        id: orderId,
        order_no: lo?.orderNo ?? 'ORDdemo0001',
        user_id: 1,
        shop_id: 1,
        delivery_point_id: 1,
        delivery_point_name: '东区 3 栋南门',
        delivery_point_geo: '113.93642,22.54601',
        biz_date: bizDate,
        time_window: timeWindow,
        status,
        take_type: lo?.takeType ?? 'DELIVERY',
        version: 0,
        item_amount_cents: lo?.itemAmountCents ?? 1300,
        packing_fee_cents: lo?.packingFeeCents ?? 100,
        delivery_fee_cents: lo?.deliveryFeeCents ?? 200,
        total_cents: lo?.totalCents ?? 1600,
        promise_window: timeWindow,
        pay_deadline: iso(dayjs().add(10, 'minute')),
        cancel_reason: null,
        created_at: lo?.createdAt ?? iso(dayjs()),
      },
      shop: shop ? shopSnapshotOf(shop) : undefined,
      items: (lo?.items && lo.items.length > 0
        ? lo.items
        : [{ skuId: 3, skuName: '微辣', productName: '宫保鸡丁饭', unitPriceCents: 1300, qty: 1 }]
      ).map((it, idx) => ({
        id: idx + 1,
        sku_id: it.skuId,
        sku_name: `${it.productName} · ${it.skuName}`,
        unit_price_cents: it.unitPriceCents,
        qty: it.qty,
        line_amount_cents: it.unitPriceCents * it.qty,
        refunded_cents: 0,
      })),
      timeline: [{ event_no: 1, actor: 'STUDENT', action: 'CREATE', detail_json: '{}', created_at: lo?.createdAt ?? iso(dayjs()) }],
      refunds: [],
      deliveryTask: inFulfill && (lo?.takeType ?? 'DELIVERY') !== 'SELF_PICKUP'
        ? {
            taskId: 7,
            status: status === 'DELIVERED' ? 'DELIVERED' : 'PICKED_UP',
            rider: { id: 6, name: '骑手六号', phone: '13600000006' },
            recvCode: '48291357',
          }
        : null,
      afterSales: [],
    }
  }
  if (method === 'GET' && /^\/api\/v1\/orders\/\d+\/tracking$/.test(path)) {
    const lo = state.lastOrder
    const orderId = Number(path.split('/')[4])
    const status = lo?.status ?? 'PENDING_PAYMENT'
    // 自取单：无骑手轨迹（与真实后端 take_type 语义一致）
    if (lo?.takeType === 'SELF_PICKUP') {
      return { orderId, orderStatus: status, sharing: false }
    }
    // 演示履约轨迹：商家备好起 60s 内骑手沿 档口→交付点 匀速移动，抵达即送达
    if ((status === 'READY_FOR_PICKUP' || status === 'DELIVERING') && lo.riderStartedAt !== null) {
      const CYCLE_MS = 60_000
      const start = { lng: 113.9352, lat: 22.5489 } // 第一食堂（shop 1）
      const end = { lng: 113.93642, lat: 22.54601 } // 东区 3 栋南门
      const elapsed = Date.now() - lo.riderStartedAt
      if (elapsed >= CYCLE_MS) {
        lo.status = 'DELIVERED'
        return { orderId, orderStatus: 'DELIVERED', sharing: false }
      }
      const frac = elapsed / CYCLE_MS
      // ageSeconds 周期性 0~35 循环：>30 时 stale=true（真实「位置更新有延迟」演示语义）
      const ageSeconds = Math.floor((elapsed / 1000) % 35)
      return {
        orderId,
        orderStatus: 'DELIVERING',
        sharing: true,
        taskId: 7,
        taskStatus: 'PICKED_UP',
        point: {
          taskId: 7,
          taskVersion: 2,
          seq: Math.floor(elapsed / 10_000) + 1,
          sampledAt: Date.now() - ageSeconds * 1000,
          receivedAt: Date.now(),
          lng: start.lng + (end.lng - start.lng) * frac,
          lat: start.lat + (end.lat - start.lat) * frac,
          accuracyM: 20,
          coordSys: 'GCJ-02',
          ageSeconds,
          stale: ageSeconds > 30,
        },
      }
    }
    return { orderId, orderStatus: status, sharing: false }
  }

  // ---- 地址簿 ----
  if (method === 'GET' && path === '/api/v1/users/me/addresses') {
    return []
  }
  if (method === 'POST' && path === '/api/v1/users/me/addresses') {
    const req = (body ?? {}) as Record<string, unknown>
    return {
      id: 1,
      contact_name: req.contactName ?? '同学',
      contact_phone: req.contactPhone ?? '13800000001',
      campus_id: 1,
      delivery_point_id: null,
      detail: req.detail ?? '',
      is_default: 1,
    }
  }
  if (method === 'PUT' && /^\/api\/v1\/users\/me\/addresses\/\d+$/.test(path)) {
    const req = (body ?? {}) as Record<string, unknown>
    return {
      id: Number(path.split('/').pop()),
      contact_name: req.contactName ?? '同学',
      contact_phone: req.contactPhone ?? '13800000001',
      campus_id: 1,
      delivery_point_id: null,
      detail: req.detail ?? '',
      is_default: 1,
    }
  }
  if (method === 'DELETE' && /^\/api\/v1\/users\/me\/addresses\/\d+$/.test(path)) {
    return { deleted: true, id: Number(path.split('/').pop()) }
  }

  // ---- 登出 ----
  if (method === 'DELETE' && path === '/api/v1/sessions/current') {
    return { ok: true }
  }

  // ---- 商家端（批次 B-1 mock：真实联调优先，本组为无后端演示兜底） ----
  if (method === 'GET' && path === '/api/v1/merchant/orders') {
    const status = query.status
    return state.merchantOrders.filter((o) => !status || o.status === status)
  }
  if (method === 'GET' && /^\/api\/v1\/merchant\/orders\/\d+$/.test(path)) {
    const id = Number(path.split('/').pop())
    const order = state.merchantOrders.find((o) => o.id === id) ?? state.merchantOrders[0]
    if (!order) return undefined
    return {
      ...order,
      item_amount_cents: 1300,
      packing_fee_cents: 100,
      delivery_fee_cents: 200,
      items: [{ skuId: 3, skuName: '微辣', unitPriceCents: 1300, qty: 1 }],
    }
  }
  if (method === 'POST' && /^\/api\/v1\/merchant\/orders\/\d+\/actions$/.test(path)) {
    const id = Number(path.split('/')[5])
    const req = (body ?? {}) as { action?: string }
    const order = state.merchantOrders.find((o) => o.id === id)
    if (!order) return undefined
    if (req.action === 'ACCEPT') order.status = 'PREPARING'
    if (req.action === 'READY') {
      order.status = 'READY_FOR_PICKUP'
      // 学生端状态同步 + 履约演示计时起点（60s 骑手轨迹）
      if (state.lastOrder && state.lastOrder.orderId === id) {
        state.lastOrder.status = 'READY_FOR_PICKUP'
        state.lastOrder.riderStartedAt = Date.now()
      }
    }
    if (req.action === 'REJECT') {
      order.status = 'CANCELLED'
      if (state.lastOrder && state.lastOrder.orderId === id) state.lastOrder.status = 'CANCELLED'
    }
    order.version += 1
    return { orderId: id, status: order.status }
  }
  if (method === 'GET' && /^\/api\/v1\/merchant\/orders\/\d+\/pickup-code$/.test(path)) {
    return { orderId: Number(path.split('/')[5]), pickupCode: '48291357' }
  }
  if (method === 'PATCH' && /^\/api\/v1\/merchant\/skus\/\d+$/.test(path)) {
    return { skuId: Number(path.split('/').pop()), updated: true }
  }
  if (method === 'POST' && path === '/api/v1/merchant/products') {
    const req = (body ?? {}) as { name?: string; category?: string }
    return { productId: 99, name: req.name ?? '新商品', category: req.category ?? 'FOOD' }
  }

  // ---- 商家端 G1：栏目管理（v5/D 形状：sectionView camelCase） ----
  if (method === 'GET' && /^\/api\/v1\/merchant\/shops\/\d+\/sections$/.test(path)) {
    const shopId = Number(path.split('/')[5])
    return state.merchantSections
      .filter((s) => s.shop_id === shopId)
      .sort((a, b) => a.sort - b.sort)
      .map((s) => ({ sectionId: s.section_id, name: s.name, sort: s.sort, status: s.status }))
  }
  if (method === 'POST' && /^\/api\/v1\/merchant\/shops\/\d+\/sections$/.test(path)) {
    const shopId = Number(path.split('/')[5])
    const req = (body ?? {}) as { name?: string; sort?: number }
    const sectionId = 900 + state.merchantSections.length + 1
    const row = {
      shop_id: shopId,
      section_id: sectionId,
      name: (req.name ?? '新栏目').trim(),
      sort: req.sort ?? 0,
      status: 'ACTIVE',
    }
    state.merchantSections.push(row)
    return { sectionId, name: row.name, sort: row.sort, status: row.status }
  }
  if (method === 'PUT' && /^\/api\/v1\/merchant\/shops\/\d+\/sections\/\d+\/products$/.test(path)) {
    const sectionId = Number(path.split('/').pop())
    const req = (body ?? {}) as { productIds?: number[] }
    return { sectionId, productIds: req.productIds ?? [] }
  }
  if (method === 'PUT' && /^\/api\/v1\/merchant\/shops\/\d+\/sections\/\d+$/.test(path)) {
    const sectionId = Number(path.split('/').pop())
    const req = (body ?? {}) as { name?: string; sort?: number; status?: string }
    const row = state.merchantSections.find((s) => s.section_id === sectionId)
    if (!row) return undefined
    if (req.name !== undefined) row.name = req.name
    if (req.sort !== undefined) row.sort = req.sort
    if (req.status !== undefined) row.status = req.status
    return { sectionId, name: row.name, sort: row.sort, status: row.status }
  }
  if (method === 'DELETE' && /^\/api\/v1\/merchant\/shops\/\d+\/sections\/\d+$/.test(path)) {
    const sectionId = Number(path.split('/').pop())
    state.merchantSections = state.merchantSections.filter((s) => s.section_id !== sectionId)
    return { deleted: true, sectionId }
  }

  // ---- 商家端 G1：时段维护（P2-15） ----
  if (method === 'PUT' && /^\/api\/v1\/merchant\/slots\/\d+$/.test(path)) {
    const slotId = Number(path.split('/').pop())
    const req = (body ?? {}) as { quota?: number; status?: string }
    const row = state.shopSlots.find((s) => s.shop_slot_id === slotId)
    if (!row) return undefined
    if (typeof req.quota === 'number') row.shop_quota = Math.max(req.quota, row.shop_reserved)
    if (req.status !== undefined) row.shop_status = req.status
    return { id: slotId, quota: row.shop_quota, reserved_count: row.shop_reserved, status: row.shop_status }
  }

  // ---- 商家端 G1：日对账单（P2-16） ----
  if (method === 'GET' && path === '/api/v1/merchant/statements') {
    const date = query.date ?? dayjs().format('YYYY-MM-DD')
    return [
      {
        biz_date: date,
        orders: 12,
        receivable_cents: 23400,
        delivered_cents: 20000,
        received_cents: 18000,
        refunded_cents: 3400,
      },
    ]
  }

  // ---- 骑手域（四期 A：对齐真实后端 /rider/tasks 形状；动作推进真实状态机 + 学生端联动） ----
  if (method === 'GET' && path === '/api/v1/rider/tasks') {
    return {
      tasks: state.riderTasks
        .filter((t) => ['ASSIGNED', 'ACCEPTED', 'PICKED_UP'].includes(t.status))
        .map((t) => ({
          task_id: t.id,
          task_no: t.task_no,
          order_id: t.order_id,
          status: t.status,
          version: t.version,
          confirm_deadline: t.confirm_deadline,
          delivery_point_name: t.delivery_point_name,
          delivery_point_geo: t.delivery_point_geo,
          shop_id: t.shop_id,
          shop_name: t.shop_name,
        })),
    }
  }
  if (method === 'GET' && /^\/api\/v1\/rider\/tasks\/\d+$/.test(path)) {
    const taskId = Number(path.split('/').pop())
    const task = state.riderTasks.find((t) => t.id === taskId)
    if (!task) return undefined
    return {
      task_id: task.id,
      task_no: task.task_no,
      order_id: task.order_id,
      status: task.status,
      version: task.version,
      assigned_at: Date.now() - 60_000,
      accepted_at: task.status === 'ACCEPTED' || task.status === 'PICKED_UP' || task.status === 'DELIVERED' ? Date.now() - 30_000 : null,
      picked_at: task.status === 'PICKED_UP' || task.status === 'DELIVERED' ? Date.now() - 15_000 : null,
      delivered_at: task.status === 'DELIVERED' ? Date.now() : null,
      confirm_deadline: task.confirm_deadline,
      delivery_point_name: task.delivery_point_name,
      delivery_point_geo: task.delivery_point_geo,
      order_status: state.lastOrder && state.lastOrder.orderId === task.order_id ? state.lastOrder.status : 'PENDING_ACCEPT',
    }
  }
  if (method === 'POST' && /^\/api\/v1\/rider\/tasks\/\d+\/actions$/.test(path)) {
    const taskId = Number(path.split('/')[5])
    const req = (body ?? {}) as { action?: string; expectedVersion?: number }
    const task = state.riderTasks.find((t) => t.id === taskId)
    if (!task) return undefined
    if (req.expectedVersion !== undefined && req.expectedVersion !== task.version) return undefined
    if (req.action === 'ACCEPT') task.status = 'ACCEPTED'
    if (req.action === 'REJECT') task.status = 'CANCELLED'
    if (req.action === 'PICKUP') task.status = 'PICKED_UP'
    if (req.action === 'DELIVER') {
      task.status = 'DELIVERED'
      // 学生端联动：演示订单送达 → 学生 tracking/详情自然终态
      if (state.lastOrder && state.lastOrder.orderId === task.order_id) {
        state.lastOrder.status = 'DELIVERED'
      }
    }
    task.version += 1
    return { taskId, status: task.status }
  }
  if (method === 'POST' && /^\/api\/v1\/rider\/tasks\/\d+\/locations$/.test(path)) {
    return { accepted: true }
  }

  // ---- 催单（四期 B：演示级，欠债 #17） ----
  if (method === 'POST' && /^\/api\/v1\/orders\/\d+\/urge$/.test(path)) {
    return { urged: true }
  }

  // ---- 7 天无理由退货（v6 N-02 / D-07：契约镜像，页面状态源在 store/return.ts localStorage） ----
  if (method === 'POST' && path === '/api/v1/returns') {
    const req = (body ?? {}) as {
      orderId?: number
      items?: Array<{ skuId?: number; skuName?: string; qty?: number }>
      reason?: string
      note?: string
      pickup?: string
    }
    const id = state.returns.length + 1
    const now = iso(dayjs())
    const row = {
      id,
      return_no: `RT${dayjs().format('YYMMDD')}${String(id).padStart(4, '0')}`,
      order_id: req.orderId ?? 0,
      status: 'APPLIED',
      items: (req.items ?? []).map((it) => ({ sku_id: it.skuId ?? 0, sku_name: it.skuName ?? '', qty: it.qty ?? 1 })),
      reason: req.reason ?? '',
      note: req.note ?? '',
      pickup: req.pickup ?? 'PICKUP',
      applied_at: now,
      reviewed_at: null,
      approved_at: null,
      shipped_at: null,
      received_at: null,
      refunded_at: null,
      urged_at: null,
      urge_count: 0,
    }
    state.returns.push(row)
    return row
  }
  if (method === 'GET' && path === '/api/v1/returns') {
    const orderId = Number(query.orderId ?? 0)
    const rows = orderId ? state.returns.filter((r) => r.order_id === orderId) : state.returns
    return rows.map((r) => ({ ...r }))
  }
  if (method === 'POST' && /^\/api\/v1\/returns\/\d+\/advance$/.test(path)) {
    const id = Number(path.split('/')[4])
    const row = state.returns.find((r) => r.id === id)
    if (!row) return undefined
    const nextMap: Record<string, string> = {
      APPLIED: 'REVIEWING',
      REVIEWING: 'APPROVED',
      APPROVED: 'RETURNING',
      RETURNING: 'RECEIVED',
      RECEIVED: 'REFUNDED',
    }
    const next = nextMap[row.status]
    if (next) {
      row.status = next
      const now = iso(dayjs())
      if (next === 'REVIEWING') row.reviewed_at = now
      if (next === 'APPROVED') row.approved_at = now
      if (next === 'RETURNING') row.shipped_at = now
      if (next === 'RECEIVED') row.received_at = now
      if (next === 'REFUNDED') row.refunded_at = now
    }
    return { ...row }
  }
  if (method === 'POST' && /^\/api\/v1\/returns\/\d+\/urge$/.test(path)) {
    const id = Number(path.split('/')[4])
    const row = state.returns.find((r) => r.id === id)
    if (!row) return undefined
    row.urged_at = Date.now()
    row.urge_count += 1
    return { ...row }
  }
  if (method === 'GET' && /^\/api\/v1\/returns\/\d+$/.test(path)) {
    const id = Number(path.split('/')[4])
    const row = state.returns.find((r) => r.id === id)
    return row ? { ...row } : undefined
  }

  return undefined
}
