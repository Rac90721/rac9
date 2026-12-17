import type { RouteRecordRaw } from 'vue-router'

/**
 * 路由表：单应用按端分区（学生端 /student 为第一期实现，其余端占位）。
 * meta.public: true 的路由免登录。
 */
export const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/student/home' },

  // 登录（免登录）
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/pages/login/index.vue'),
    meta: { public: true, title: '登录' },
  },

  // 协议静态页（免登录）
  {
    path: '/agreement',
    name: 'Agreement',
    component: () => import('@/pages/common/agreement/index.vue'),
    meta: { public: true, title: '协议' },
  },

  // 学生端
  {
    path: '/student',
    component: () => import('@/layouts/StudentLayout.vue'),
    children: [
      {
        path: 'home',
        name: 'StudentHome',
        component: () => import('@/pages/student/home/index.vue'),
        // 白名单：游客可浏览首页（含搜索）
        meta: { public: true, title: '校园外卖' },
      },
      {
        path: 'search',
        name: 'StudentSearch',
        component: () => import('@/pages/search/index.vue'),
        // 白名单：游客可搜索浏览（结果点击进档口/加购时才要求登录）
        meta: { public: true, title: '搜索' },
      },
      {
        path: 'coupons-center',
        name: 'StudentCouponsCenter',
        component: () => import('@/pages/student/coupons-center/index.vue'),
        meta: { public: true, title: '神券中心' },
      },
      {
        // 三期批次 A：我的足迹（需登录：历史按 userId 隔离）
        path: 'history',
        name: 'StudentHistory',
        component: () => import('@/pages/student/history/index.vue'),
        meta: { title: '我的足迹' },
      },
      {
        // v6：拼单主页（底栏「拼单」入口：创建 / 房码加入 / 我的拼单）
        path: 'group',
        name: 'StudentGroupHome',
        component: () => import('@/pages/student/group/index.vue'),
        meta: { title: '宿舍拼单' },
      },
      {
        // 三期批次 C：拼单房间（分享链接直达；需登录）
        path: 'group/:roomId',
        name: 'StudentGroupRoom',
        component: () => import('@/pages/student/group/room.vue'),
        meta: { title: '宿舍拼单' },
      },
      {
        // 三期批次 C：拼单记录
        path: 'group-history',
        name: 'StudentGroupHistory',
        component: () => import('@/pages/student/group/history.vue'),
        meta: { title: '拼单记录' },
      },
      {
        path: 'shop/:id',
        name: 'StudentShop',
        component: () => import('@/pages/student/shop/index.vue'),
        // 白名单：游客可浏览档口菜单（后端 menu 接口本身匿名）
        meta: { public: true, title: '档口' },
      },
      {
        path: 'settle/:shopId',
        name: 'StudentSettle',
        component: () => import('@/pages/student/settle/index.vue'),
        meta: { title: '确认订单' },
      },
      {
        path: 'pay/:orderId',
        name: 'StudentPay',
        component: () => import('@/pages/student/checkout/index.vue'),
        meta: { title: '收银台' },
      },
      {
        path: 'orders',
        name: 'StudentOrders',
        component: () => import('@/pages/student/orders/index.vue'),
        meta: { title: '我的订单' },
      },
      {
        path: 'order-detail/:id',
        name: 'StudentOrderDetail',
        component: () => import('@/pages/student/order-detail/index.vue'),
        meta: { title: '订单详情' },
      },
      {
        path: 'delivery-track/:orderId',
        name: 'StudentDeliveryTrack',
        component: () => import('@/pages/student/delivery-track/index.vue'),
        meta: { title: '配送进度' },
      },
      {
        path: 'user',
        name: 'StudentUser',
        component: () => import('@/pages/user/index.vue'),
        meta: { title: '个人中心' },
      },
      {
        // 四期 B：消息中心
        path: 'message-center',
        name: 'StudentMessageCenter',
        component: () => import('@/pages/student/message-center/index.vue'),
        meta: { title: '消息中心' },
      },
      {
        // 四期 C：邀请有奖
        path: 'invite',
        name: 'StudentInvite',
        component: () => import('@/pages/student/invite/index.vue'),
        meta: { title: '邀请有奖' },
      },
      {
        // 四期 C：晒单广场
        path: 'review-square',
        name: 'StudentReviewSquare',
        component: () => import('@/pages/student/review-square/index.vue'),
        meta: { title: '晒单广场' },
      },
      {
        path: 'user/address-list',
        name: 'StudentAddressList',
        component: () => import('@/pages/user/address-list/index.vue'),
        meta: { title: '收货地址' },
      },
      {
        path: 'user/address-edit/:id?',
        name: 'StudentAddressEdit',
        component: () => import('@/pages/user/address-edit/index.vue'),
        meta: { title: '编辑地址' },
      },
      {
        // v4.1 P1：编辑资料（昵称/头像/签名/主页背景）
        path: 'user/profile-edit',
        name: 'StudentProfileEdit',
        component: () => import('@/pages/user/profile-edit/index.vue'),
        meta: { title: '编辑资料' },
      },
      {
        // v4.1 P2：口味偏好（联动结算备注与推荐引擎）
        path: 'user/preference',
        name: 'StudentPreference',
        component: () => import('@/pages/user/preference/index.vue'),
        meta: { title: '口味偏好' },
      },
      {
        // v4.1 P3：快捷短语管理
        path: 'user/phrases',
        name: 'StudentPhrases',
        component: () => import('@/pages/user/phrases/index.vue'),
        meta: { title: '快捷短语' },
      },
      {
        path: 'user/coupons',
        name: 'StudentCoupons',
        component: () => import('@/pages/user/coupons/index.vue'),
        meta: { title: '我的优惠券' },
      },
      {
        path: 'user/membership',
        name: 'StudentMembership',
        component: () => import('@/pages/user/membership/index.vue'),
        meta: { title: '我的会员' },
      },
      {
        path: 'after-sales/:orderId',
        name: 'StudentAfterSales',
        component: () => import('@/pages/student/after-sales/index.vue'),
        meta: { title: '申请售后' },
      },
      {
        // v5 N3：服务工单（带编号 + 时间轴 + 催办；本地 mock 持久）
        path: 'support-ticket/:id?',
        name: 'StudentSupportTicket',
        component: () => import('@/pages/student/support-ticket/index.vue'),
        meta: { title: '服务工单' },
      },
      {
        path: 'review/:orderId',
        name: 'StudentReview',
        component: () => import('@/pages/student/review/index.vue'),
        meta: { title: '发表评价' },
      },
      {
        // v6：等级体系（横滑 6 档 + 进度 + 规则 + 流水）
        path: 'level',
        name: 'StudentLevel',
        component: () => import('@/pages/student/level/index.vue'),
        meta: { title: '我的等级' },
      },
      {
        // v6：7 天无理由退货申请
        path: 'return-apply/:orderId',
        name: 'StudentReturnApply',
        component: () => import('@/pages/student/return/index.vue'),
        meta: { title: '申请退货' },
      },
      {
        // v6：7 天无理由退货进度
        path: 'return-detail/:id',
        name: 'StudentReturnDetail',
        component: () => import('@/pages/student/return-detail/index.vue'),
        meta: { title: '退货进度' },
      },
      {
        path: 'chat/:orderId?',
        name: 'StudentChat',
        component: () => import('@/pages/student/chat/index.vue'),
        meta: { title: '在线客服' },
      },
    ],
  },

  // 商家端（批次 B-1：订单工作台 + 菜品管理，桌面两栏布局）
  {
    path: '/admin',
    component: () => import('@/layouts/AdminLayout.vue'),
    meta: { requiresShop: true },
    children: [
      { path: '', redirect: '/admin/orders' },
      {
        path: 'orders',
        name: 'AdminOrders',
        component: () => import('@/pages/admin/orders/index.vue'),
        meta: { requiresShop: true, title: '订单工作台' },
      },
      {
        path: 'menu',
        name: 'AdminMenu',
        component: () => import('@/pages/admin/menu/index.vue'),
        meta: { requiresShop: true, title: '菜品管理' },
      },
    ],
  },

  // 兼容旧占位（保留跳转，指向商家端）
  {
    path: '/merchant',
    redirect: '/admin/orders',
  },

  // 骑手端（四期 A：任务大厅 + 收入统计，真实后端 rider 域）
  {
    path: '/rider',
    component: () => import('@/layouts/RiderLayout.vue'),
    meta: { requiresRider: true },
    children: [
      {
        path: '',
        name: 'RiderHome',
        component: () => import('@/pages/rider/index.vue'),
        meta: { requiresRider: true, title: '骑手工作台' },
      },
    ],
  },

  // 运营端（占位）
  {
    path: '/ops',
    name: 'OpsPlaceholder',
    component: () => import('@/pages/Placeholder.vue'),
    meta: { title: '运营端' },
  },

  // 404
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/pages/NotFound.vue'),
    meta: { public: true, title: '页面不存在' },
  },
]
