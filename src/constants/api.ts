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
  // 商家端 G1：栏目管理 / 时段维护 / 日对账单（v5/D、P2-15/16 真实端点）
  merchantShopSections: (shopId: number) => `/merchant/shops/${shopId}/sections`,
  merchantShopSection: (shopId: number, sectionId: number) =>
    `/merchant/shops/${shopId}/sections/${sectionId}`,
  merchantSectionProducts: (shopId: number, sectionId: number) =>
    `/merchant/shops/${shopId}/sections/${sectionId}/products`,
  merchantSlot: (slotId: number) => `/merchant/slots/${slotId}`,
  MERCHANT_STATEMENTS: '/merchant/statements',
  // 购物车
  CART: '/cart',
  cartItem: (skuId: number) => `/cart/items/${skuId}`,
  // 结算
  QUOTES: '/quotes',
  ORDERS: '/orders',
  orderDetail: (orderId: number) => `/orders/${orderId}`,
  orderCancel: (orderId: number) => `/orders/${orderId}/cancel`,
  orderUrge: (orderId: number) => `/orders/${orderId}/urge`,
  orderPayments: (orderId: number) => `/orders/${orderId}/payments`,
  debugMockSuccess: (paymentId: number) => `/debug/payments/${paymentId}/mock-success`,
  orderTracking: (orderId: number) => `/orders/${orderId}/tracking`,
  orderAfterSales: (orderId: number) => `/orders/${orderId}/after-sales`,
  // 骑手端（四期 A：真实后端 rider 域）
  RIDER_TASKS: '/rider/tasks',
  riderTask: (taskId: number) => `/rider/tasks/${taskId}`,
  riderTaskActions: (taskId: number) => `/rider/tasks/${taskId}/actions`,
  riderTaskLocations: (taskId: number) => `/rider/tasks/${taskId}/locations`,
  // 搜索（V4 真实端点；批次 1 接入）
  SEARCH_PRODUCTS: '/search/products',
  SEARCH_HOT: '/search/hot',
  SEARCH_SUGGEST: '/search/suggest',
  shopProductSearch: (shopId: number) => `/shops/${shopId}/products/search`,
  // 评价（V4 真实端点；批次 2 接入）
  shopReviews: (shopId: number) => `/shops/${shopId}/reviews`,
  orderReviews: (orderId: number) => `/orders/${orderId}/reviews`,
  // 优惠券（V4 真实端点；批次 2 接入）
  COUPONS: '/coupons',
  couponClaim: (templateId: number) => `/coupons/${templateId}/claim`,
  // 个性化推荐（V5 真实端点；批次 4 接入）
  RECOMMENDATIONS: '/users/me/recommendations',
  // CMS 首页装修（V4 真实端点；批次 4 接入）
  CMS_HOME: '/cms/home',
  // 客服通道（V4 真实端点；批次 4 接入；匿名可访问）
  SUPPORT_CHANNELS: '/support',
  AGREEMENTS: '/agreements',
  // 图片上传（V4 真实端点；批次 G2 接入；multipart file ≤5MB）
  UPLOADS: '/uploads',
  // 7 天无理由退货（v6 N-02 契约；页面状态源在 store/return.ts localStorage）
  RETURNS: '/returns',
  returnDetail: (id: number) => `/returns/${id}`,
  returnAdvance: (id: number) => `/returns/${id}/advance`,
  returnUrge: (id: number) => `/returns/${id}/urge`,
} as const
