/**
 * API 路径常量（对齐 docs/前端数据字典.md 第 2 节端点清单）。
 * baseURL 由 request.ts 提供（/api/v1），此处为相对路径。
 */
export const API = {
  // 浏览
  DELIVERY_POINTS: '/delivery-points',
  SHOPS: '/shops',
  shopMenu: (shopId: number) => `/shops/${shopId}/menu`,
  shopDeliverySlots: (shopId: number) => `/shops/${shopId}/delivery-slots`,
  CAMPUSES: '/campuses',
  // 认证
  SESSIONS: '/sessions',
  SESSIONS_CURRENT: '/sessions/current',
  SMS_SEND: '/auth/sms/send',
  REGISTER: '/auth/register',
  OAUTH_BIND: '/auth/oauth/bind',
  // 地址簿（V3）
  ADDRESSES: '/users/me/addresses',
  addressItem: (id: number) => `/users/me/addresses/${id}`,
  // 商家端（批次 B-1，真实 merchant 接口）
  MERCHANT_ORDERS: '/merchant/orders',
  merchantOrder: (id: number) => `/merchant/orders/${id}`,
  merchantOrderActions: (id: number) => `/merchant/orders/${id}/actions`,
  merchantPickupCode: (id: number) => `/merchant/orders/${id}/pickup-code`,
  MERCHANT_PRODUCTS: '/merchant/products',
  merchantSku: (id: number) => `/merchant/skus/${id}`,
  // 购物车
  CART: '/cart',
  cartItem: (skuId: number) => `/cart/items/${skuId}`,
  // 结算
  QUOTES: '/quotes',
  ORDERS: '/orders',
  orderDetail: (orderId: number) => `/orders/${orderId}`,
  orderCancel: (orderId: number) => `/orders/${orderId}/cancel`,
  orderPayments: (orderId: number) => `/orders/${orderId}/payments`,
  debugMockSuccess: (paymentId: number) => `/debug/payments/${paymentId}/mock-success`,
  orderTracking: (orderId: number) => `/orders/${orderId}/tracking`,
  orderAfterSales: (orderId: number) => `/orders/${orderId}/after-sales`,
} as const
