/**
 * API Mock 核心处理器（E2E 与 dev 演示共用同一套逻辑）。
 * - E2E 场景：tests/e2e/mock/api.ts 通过 Playwright route 调用
 * - Dev 演示场景：mock/dev-mock.ts（vite 插件）在无后端时接管 /api/v1 请求
 * 数据对齐 V3 后端真实响应契约（snake_case 行 + camelCase 手工字段混用、non_null 语义）。
 */
import dayjs from 'dayjs'
import { BANNER_IMAGES, DISH_IMAGES, REVIEW_IMAGES, SHOP_COVERS } from '../../../src/constants/unsplash'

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

/** 评价种子（批次 2：/shops/{id}/reviews 与提交评价共用；对齐后端 snake_case 形状） */
function reviewSeedsOf(shopId: number) {
  const base = dayjs()
  return [
    {
      id: shopId * 1000 + 1,
      user_id: 101,
      user_name: '干饭人小王',
      rating: 5,
      content: '宫保鸡丁饭真的很顶！鸡肉给的量足，花生米脆脆的，微辣刚刚好，米饭也是热的。就是高峰期排队出餐慢了点，建议错峰下单。整体五星推荐！',
      images: [{ id: 1, url: REVIEW_IMAGES[0] }, { id: 2, url: REVIEW_IMAGES[1] }, { id: 3, url: REVIEW_IMAGES[2] }],
      likes: 24,
      created_at: base.subtract(2, 'hour').toISOString(),
      reply: { content: '感谢支持！高峰期我们会加派人手，欢迎再来～', created_at: base.subtract(1, 'hour').toISOString() },
    },
    {
      id: shopId * 1000 + 2,
      user_id: 102,
      user_name: '图书馆常驻选手',
      rating: 5,
      content: '送餐速度很快，从下单到送到楼下只用了 18 分钟。包装很用心，汤汁一点没洒。味道赞！',
      images: [{ id: 1, url: REVIEW_IMAGES[3] }, { id: 2, url: REVIEW_IMAGES[4] }],
      likes: 31,
      created_at: base.subtract(1, 'day').toISOString(),
    },
    {
      id: shopId * 1000 + 3,
      user_id: 0, // 匿名
      user_name: '匿名用户',
      rating: 3,
      content: '中规中矩吧，配送费 2 块钱可以接受，就是打包盒有点软，拿到手的时候有一点点变形，不影响吃。',
      images: [],
      likes: 3,
      created_at: base.subtract(3, 'day').toISOString(),
    },
  ]
}

export interface MockState {
  orderCount: number
  /** 订单状态机：建单 PENDING_PAYMENT → mock-success 入账后 PENDING_ACCEPT（与 V3 真实后端一致） */
  lastOrder: {
    orderId: number
    orderNo: string
    status: string
    shopId: number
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
      { id: 4, name: '满 15 减 3', amount_cents: 300, min_order_cents: 1500, expire_date: in7, shop_id: null, status: 'OWNED' },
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
    const allShops = [
      { id: 1, campus_id: 1, name: '第一食堂快餐', status: 'OPEN', image_url: SHOP_COVERS[1], lng: 113.9352, lat: 22.5489, category: 'FOOD', phone: '0755-86010001', packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, deliverable: true, reason: '可送' },
      { id: 2, campus_id: 1, name: '二食堂套餐窗口', status: 'OPEN', image_url: SHOP_COVERS[2], lng: 113.9398, lat: 22.5502, category: 'FOOD', phone: '0755-86010002', packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, deliverable: true, reason: '可送' },
      { id: 3, campus_id: 1, name: '校园便利店', status: 'OPEN', image_url: SHOP_COVERS[3], lng: 113.9415, lat: 22.5471, category: 'RETAIL', phone: '0755-86010003', packing_fee_cents: 0, delivery_fee_cents: 200, min_order_cents: 0, deliverable: true, reason: '可送' },
    ]
    // 商家搜索：模糊匹配（keyword 命中店名 **或** 该店任一商品名 → 搜「炸鸡」能出档口）
    const kw = (query.keyword ?? '').trim()
    if (!kw) return allShops
    return allShops.filter(
      (s) =>
        s.name.includes(kw) ||
        SEARCH_PRODUCT_SEEDS.some((p) => p.shop_id === s.id && p.product_name.includes(kw)),
    )
  }
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/menu$/.test(path)) {
    const shopId = Number(path.match(/shops\/(\d+)/)?.[1] ?? 1)
    // v5 R2 D-03：菜单域同样下发门店封面（v5 档口 hero 头图数据源；键名对齐 /shops 的 image_url）
    const shop = [
      { id: 1, name: '第一食堂快餐', image_url: SHOP_COVERS[1], packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, announcement: '欢迎光临！出餐高峰期约 15 分钟，请耐心等候～', rating: 4.8, monthly_sales: 326 },
      { id: 2, name: '二食堂套餐窗口', image_url: SHOP_COVERS[2], packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, announcement: '本窗口支持微辣/中辣/特辣，米饭可免费续', rating: 4.6, monthly_sales: 512 },
      { id: 3, name: '校园便利店', image_url: SHOP_COVERS[3], packing_fee_cents: 0, delivery_fee_cents: 200, min_order_cents: 0, announcement: '24 小时营业，夜宵补给站', rating: 4.9, monthly_sales: 1203 },
    ][shopId - 1] ?? { id: shopId, name: '档口', image_url: null, packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, announcement: null, rating: null, monthly_sales: null }
    // 二期 1-2：SKU 分组演示（多组联动：辣度/杯型/冰量/加料；真实后端无分组字段时前端降级单组）
    return {
      shop: { ...shop, status: 'OPEN' },
      products: [
        { id: 3, name: '宫保鸡丁饭', category: 'FOOD', status: 'ON' },
        { id: 4, name: '矿泉水 550ml', category: 'RETAIL', status: 'ON' },
        { id: 5, name: '珍珠奶茶', category: 'FOOD', status: 'ON' },
      ],
      skus: [
        { id: 3, product_id: 3, name: '微辣', price_cents: 1300, sellable: 25, status: 'ON', image_url: DISH_IMAGES[3] },
        { id: 4, product_id: 4, name: '550ml', price_cents: 200, sellable: 50, status: 'ON', image_url: DISH_IMAGES[4] },
        { id: 51, product_id: 5, name: '中杯', price_cents: 900, sellable: 40, status: 'ON', image_url: DISH_IMAGES[5] },
        { id: 52, product_id: 5, name: '大杯', price_cents: 1200, sellable: 40, status: 'ON', image_url: DISH_IMAGES[5] },
        { id: 53, product_id: 5, name: '去冰', price_cents: 0, sellable: 99, status: 'ON', image_url: DISH_IMAGES[5] },
        { id: 54, product_id: 5, name: '少冰', price_cents: 0, sellable: 99, status: 'ON', image_url: DISH_IMAGES[5] },
        { id: 55, product_id: 5, name: '正常冰', price_cents: 0, sellable: 99, status: 'ON', image_url: DISH_IMAGES[5] },
      ],
      sku_groups: [
        {
          name: '辣度',
          skus: [{ id: 3, product_id: 3, name: '微辣', price_cents: 1300, sellable: 25, status: 'ON' }],
        },
        {
          name: '杯型',
          skus: [
            { id: 51, product_id: 5, name: '中杯', price_cents: 900, sellable: 40, status: 'ON' },
            { id: 52, product_id: 5, name: '大杯', price_cents: 1200, sellable: 40, status: 'ON' },
          ],
        },
        {
          name: '冰量',
          skus: [
            { id: 53, product_id: 5, name: '去冰', price_cents: 0, sellable: 99, status: 'ON' },
            { id: 54, product_id: 5, name: '少冰', price_cents: 0, sellable: 99, status: 'ON' },
            { id: 55, product_id: 5, name: '正常冰', price_cents: 0, sellable: 99, status: 'ON' },
          ],
        },
      ],
      // 加料（店铺级；带价格追加计算，二期 1-2 演示）
      toppings: [
        { id: 11, name: '珍珠', price_cents: 200 },
        { id: 12, name: '椰果', price_cents: 200 },
        { id: 13, name: '布丁', price_cents: 300 },
      ],
      // 栏目分组元数据（批次 G2：仅 1 号店有 → 演示 sections 分组；2/3 号店键消失 → 回退 category）
      ...(shopId === 1
        ? {
            // v5 R2 D-14：一个商品只挂一个栏目（原 5 同时挂「招牌套餐」「饮品」→ 菜单同菜品重复出现）
            sections: [
              { id: 1, name: '招牌套餐', sort: 1, product_ids: [3, 5] },
              { id: 2, name: '饮品', sort: 2, product_ids: [4] },
            ],
          }
        : {}),
    }
  }
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/delivery-slots$/.test(path)) {
    // 批次 G1：状态化（PUT /merchant/slots/{id} 修改后此处同步变化，学生端时段选择联动）
    return state.shopSlots.map((s) => ({ ...s }))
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
    const items = SEARCH_PRODUCT_SEEDS.filter(
      (s) => s.product_name.toLowerCase().includes(kw) || s.sku_name.toLowerCase().includes(kw),
    )
    return { items, next_cursor: null }
  }
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/products\/search$/.test(path)) {
    const shopId = Number(path.match(/shops\/(\d+)/)?.[1] ?? 1)
    const kw = (query.keyword ?? '').trim().toLowerCase()
    const items = kw
      ? SEARCH_PRODUCT_SEEDS.filter(
          (s) =>
            s.shop_id === shopId &&
            (s.product_name.toLowerCase().includes(kw) || s.sku_name.toLowerCase().includes(kw)),
        )
      : []
    return { items, next_cursor: null }
  }

  // ---- 评价域（批次 2：对齐真实后端 /shops/{id}/reviews 形状） ----
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/reviews$/.test(path)) {
    const shopId = Number(path.match(/shops\/(\d+)/)?.[1] ?? 1)
    const reviews = reviewSeedsOf(shopId)
    return {
      summary: {
        avg_rating: 4.8,
        total: 326,
        tags: [
          { text: '味道赞', count: 128 },
          { text: '分量足', count: 96 },
          { text: '送餐快', count: 74 },
          { text: '包装好', count: 51 },
          { text: '性价比高', count: 43 },
        ],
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
    const req = (body ?? {}) as { items?: Array<{ skuId: number; qty: number }> }
    const rawItems = req.items && req.items.length > 0 ? req.items : [{ skuId: 3, qty: 1 }]
    const items = rawItems.map((it) => ({
      skuId: it.skuId,
      skuName: it.skuId === 3 ? '微辣' : '550ml',
      qty: it.qty,
      unitPriceCents: it.skuId === 3 ? 1300 : 200,
    }))
    const itemAmount = items.reduce((sum, i) => sum + i.unitPriceCents * i.qty, 0)
    return {
      quoteId: 9001,
      itemAmountCents: itemAmount,
      packingFeeCents: 100,
      deliveryFeeCents: 200,
      totalCents: itemAmount + 300,
      items,
      deliveryPoint: { id: 1, name: '东区 3 栋南门', lng: 113.93642, lat: 22.54601 },
      bizDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
      timeWindow: '11:00-11:30',
    }
  }
  if (method === 'POST' && path === '/api/v1/orders') {
    state.orderCount += 1
    // 批次 4-1 演示：mock 读 couponId 折扣（券 4 = 满 15 减 3），保证前端展示与订单金额一致
    const req = (body ?? {}) as { couponId?: number; takeType?: string }
    const totalCents = req.couponId === 4 ? 1300 : 1600
    state.lastOrder = {
      orderId: 100 + state.orderCount,
      orderNo: `ORDdemo${String(state.orderCount).padStart(4, '0')}`,
      status: 'PENDING_PAYMENT',
      shopId: 1,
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
      amountCents: 1600,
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
          total_cents: 1600,
          biz_date: dayjs().format('YYYY-MM-DD'),
          time_window: '11:00-11:30',
          delivery_point_name: '东区 3 栋南门',
          created_at: iso(dayjs()),
        })
      }
    }
    return { received: true, orderStatus: 'PENDING_ACCEPT' }
  }

  // ---- 订单查询 ----
  if (method === 'GET' && path === '/api/v1/orders') {
    if (!state.lastOrder) return { items: [], nextCursor: null }
    const items = [
      {
        id: state.lastOrder.orderId,
        order_no: state.lastOrder.orderNo,
        shop_id: 1,
        status: state.lastOrder.status,
        total_cents: 1600,
        biz_date: dayjs().add(1, 'day').format('YYYY-MM-DD'),
        time_window: '11:00-11:30',
        take_type: state.lastOrder.takeType,
        created_at: state.lastOrder.createdAt,
      },
    ]
    // v5 F3（G4）：status 条件生效（依赖 adapter 把 config.params 并入 query）
    const status = (query.status ?? '').trim()
    if (!status) return { items, nextCursor: null }
    return { items: items.filter((it) => it.status === status), nextCursor: null }
  }
  if (method === 'GET' && /^\/api\/v1\/orders\/\d+$/.test(path)) {
    const orderId = Number(path.split('/').pop())
    const lo = state.lastOrder
    const status = lo?.status ?? 'PENDING_PAYMENT'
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
        biz_date: dayjs().add(1, 'day').format('YYYY-MM-DD'),
        time_window: '11:00-11:30',
        status,
        take_type: lo?.takeType ?? 'DELIVERY',
        version: 0,
        item_amount_cents: 1300,
        packing_fee_cents: 100,
        delivery_fee_cents: 200,
        total_cents: 1600,
        promise_window: '11:00-11:30',
        pay_deadline: iso(dayjs().add(10, 'minute')),
        cancel_reason: null,
        created_at: lo?.createdAt ?? iso(dayjs()),
      },
      items: [{ id: 1, sku_id: 3, sku_name: '微辣', unit_price_cents: 1300, qty: 1, line_amount_cents: 1300, refunded_cents: 0 }],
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

  return undefined
}
