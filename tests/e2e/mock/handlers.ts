/**
 * API Mock 核心处理器（E2E 与 dev 演示共用同一套逻辑）。
 * - E2E 场景：tests/e2e/mock/api.ts 通过 Playwright route 调用
 * - Dev 演示场景：mock/dev-mock.ts（vite 插件）在无后端时接管 /api/v1 请求
 * 数据对齐 V3 后端真实响应契约（snake_case 行 + camelCase 手工字段混用、non_null 语义）。
 */
import dayjs from 'dayjs'
import { DISH_IMAGES, SHOP_COVERS } from '../../../src/constants/unsplash'

export interface MockState {
  orderCount: number
  /** 订单状态机：建单 PENDING_PAYMENT → mock-success 入账后 PENDING_ACCEPT（与 V3 真实后端一致） */
  lastOrder: { orderId: number; orderNo: string; status: string } | null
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
}

export function createMockState(): MockState {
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
    // 商家搜索：模糊匹配（keyword 包含于店名）
    const kw = (query.keyword ?? '').trim()
    if (!kw) return allShops
    return allShops.filter((s) => s.name.includes(kw))
  }
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/menu$/.test(path)) {
    const shopId = Number(path.match(/shops\/(\d+)/)?.[1] ?? 1)
    const shop = [
      { id: 1, name: '第一食堂快餐', packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, announcement: '欢迎光临！出餐高峰期约 15 分钟，请耐心等候～', rating: 4.8, monthly_sales: 326 },
      { id: 2, name: '二食堂套餐窗口', packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, announcement: '本窗口支持微辣/中辣/特辣，米饭可免费续', rating: 4.6, monthly_sales: 512 },
      { id: 3, name: '校园便利店', packing_fee_cents: 0, delivery_fee_cents: 200, min_order_cents: 0, announcement: '24 小时营业，夜宵补给站', rating: 4.9, monthly_sales: 1203 },
    ][shopId - 1] ?? { id: shopId, name: '档口', packing_fee_cents: 100, delivery_fee_cents: 200, min_order_cents: 1000, announcement: null, rating: null, monthly_sales: null }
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
    }
  }
  if (method === 'GET' && /^\/api\/v1\/shops\/\d+\/delivery-slots$/.test(path)) {
    const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD')
    return [
      { campus_slot_id: 101, biz_date: tomorrow, time_window: '11:00-11:30', campus_quota: 6, campus_reserved: 1, campus_status: 'OPEN', shop_slot_id: 201, shop_quota: 10, shop_reserved: 2, shop_status: 'OPEN' },
      { campus_slot_id: 102, biz_date: tomorrow, time_window: '11:30-12:00', campus_quota: 6, campus_reserved: 0, campus_status: 'OPEN', shop_slot_id: 202, shop_quota: 10, shop_reserved: 0, shop_status: 'OPEN' },
    ]
  }
  if (method === 'GET' && path === '/api/v1/campuses') {
    return [{ id: 1, name: '滨海校区', status: 'ACTIVE' }]
  }

  // ---- 认证域 ----
  if (method === 'POST' && path === '/api/v1/sessions') {
    return { token: 'mock-token-dev-0001', principal: 'STUDENT', userId: 1 }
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
    const req = (body ?? {}) as { couponId?: number }
    const totalCents = req.couponId === 4 ? 1300 : 1600
    state.lastOrder = {
      orderId: 100 + state.orderCount,
      orderNo: `ORDdemo${String(state.orderCount).padStart(4, '0')}`,
      status: 'PENDING_PAYMENT',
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
    if (state.lastOrder) state.lastOrder.status = 'PENDING_ACCEPT'
    return { received: true, orderStatus: 'PENDING_ACCEPT' }
  }

  // ---- 订单查询 ----
  if (method === 'GET' && path === '/api/v1/orders') {
    if (!state.lastOrder) return { items: [], nextCursor: null }
    return {
      items: [
        {
          id: state.lastOrder.orderId,
          order_no: state.lastOrder.orderNo,
          shop_id: 1,
          status: state.lastOrder.status,
          total_cents: 1600,
          biz_date: dayjs().add(1, 'day').format('YYYY-MM-DD'),
          time_window: '11:00-11:30',
          created_at: iso(dayjs()),
        },
      ],
      nextCursor: null,
    }
  }
  if (method === 'GET' && /^\/api\/v1\/orders\/\d+$/.test(path)) {
    const orderId = Number(path.split('/').pop())
    return {
      order: {
        id: orderId,
        order_no: state.lastOrder?.orderNo ?? 'ORDdemo0001',
        user_id: 1,
        shop_id: 1,
        delivery_point_id: 1,
        delivery_point_name: '东区 3 栋南门',
        delivery_point_geo: '113.93642,22.54601',
        biz_date: dayjs().add(1, 'day').format('YYYY-MM-DD'),
        time_window: '11:00-11:30',
        status: state.lastOrder?.status ?? 'PENDING_PAYMENT',
        version: 0,
        item_amount_cents: 1300,
        packing_fee_cents: 100,
        delivery_fee_cents: 200,
        total_cents: 1600,
        promise_window: '11:00-11:30',
        pay_deadline: iso(dayjs().add(10, 'minute')),
        cancel_reason: null,
        created_at: iso(dayjs()),
      },
      items: [{ id: 1, sku_id: 3, sku_name: '微辣', unit_price_cents: 1300, qty: 1, line_amount_cents: 1300, refunded_cents: 0 }],
      timeline: [{ event_no: 1, actor: 'STUDENT', action: 'CREATE', detail_json: '{}', created_at: iso(dayjs()) }],
      refunds: [],
      deliveryTask: null,
      afterSales: [],
    }
  }
  if (method === 'GET' && /^\/api\/v1\/orders\/\d+\/tracking$/.test(path)) {
    return { orderId: Number(path.split('/')[4]), orderStatus: state.lastOrder?.status ?? 'PENDING_PAYMENT', sharing: false }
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
    const id = Number(path.split('/')[4])
    const req = (body ?? {}) as { action?: string }
    const order = state.merchantOrders.find((o) => o.id === id)
    if (!order) return undefined
    if (req.action === 'ACCEPT') order.status = 'PREPARING'
    if (req.action === 'READY') order.status = 'READY_FOR_PICKUP'
    if (req.action === 'REJECT') order.status = 'CANCELLED'
    order.version += 1
    return { orderId: id, status: order.status }
  }
  if (method === 'GET' && /^\/api\/v1\/merchant\/orders\/\d+\/pickup-code$/.test(path)) {
    return { orderId: Number(path.split('/')[4]), pickupCode: '48291357' }
  }
  if (method === 'PATCH' && /^\/api\/v1\/merchant\/skus\/\d+$/.test(path)) {
    return { skuId: Number(path.split('/').pop()), updated: true }
  }
  if (method === 'POST' && path === '/api/v1/merchant/products') {
    const req = (body ?? {}) as { name?: string; category?: string }
    return { productId: 99, name: req.name ?? '新商品', category: req.category ?? 'FOOD' }
  }

  return undefined
}
