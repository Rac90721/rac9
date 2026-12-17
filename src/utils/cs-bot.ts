/**
 * v6 智能客服 reducer（N-03 / US-04 / K16 · 纯函数，nowMs 可注入 → 可单测）。
 *
 * 12 意图：order_status / urge / refund / return / coupon / fee / address / rider /
 *          member / human / recommend / greeting（+ 兜底转人工）。
 * 约定：
 * - 所有数字（订单号 / ¥ / 分钟 / HH:mm / 商家名）来自 ctx，不写死当订单数据；
 * - effects 由页面执行（建工单 / 催办 / 退款工单），执行后再 push 一条消息；
 * - 多轮上下文保存在 session（选单 → 选原因 → 工单号；改地址选地址）。
 */
import { ORDER_STATUS_TEXT } from '@/constants/enums'
import { canApplyReturn } from '@/utils/return'

export type CsIntent =
  | 'order_status'
  | 'urge'
  | 'refund'
  | 'return'
  | 'coupon'
  | 'fee'
  | 'address'
  | 'rider'
  | 'member'
  | 'human'
  | 'recommend'
  | 'greeting'

export interface CsOrderBrief {
  id: number
  orderNo: string
  status: string
  totalCents: number
  shopName: string
  /** 预计送达分钟数（ETA） */
  etaMinutes?: number
  /** 签收时间（毫秒；退货准入判定） */
  deliveredAt?: number | null
  /** 店铺快照（RETAIL + supports7DayReturn） */
  shop?: { category?: string | null; supports7DayReturn?: boolean } | null
  address?: string
  /** 店铺真实费用（fee 意图用；来自 /shops 真实字段） */
  shopFees?: { minOrderCents: number; packingFeeCents: number; deliveryFeeCents: number }
}

export interface CsCouponBrief {
  name: string
  amountCents: number
  minOrderCents: number
  expireDate?: string | null
}

export interface CsCartBrief {
  shopName: string
  minOrderCents: number
  deliveryFeeCents: number
  packingFeeCents: number
  totalCents: number
}

export interface CsAddressBrief {
  id: number
  contactName?: string
  detail: string
}

export interface CsShopBrief {
  id: number
  name: string
  kind?: string
  /** 真实菜品（该店首个在售 SKU）价格（分） */
  priceCents: number
  dishName?: string
  monthlySales?: number
  etaMinutes?: number
  fees?: { minOrderCents: number; packingFeeCents: number; deliveryFeeCents: number }
}

export interface CsContext {
  nowMs: number
  orders: CsOrderBrief[]
  coupons: CsCouponBrief[]
  cart?: CsCartBrief | null
  addresses: CsAddressBrief[]
  membership: { active: boolean; priceCents: number }
  orderCountLastMonth: number
  preferences: string[]
  historyKinds: string[]
  shops: CsShopBrief[]
  rider?: { name: string } | null
  /** 催办冷却（毫秒；默认 5 分钟） */
  urgeCooldownMs?: number
  /** 下一次工单序号（与 ticketStore.createTicket 当日序号同步，D-09） */
  ticketSeq?: number
}

export interface CsSession {
  intent?: CsIntent
  step?: number
  orderId?: number
  /** orderId → 上次催办时刻（毫秒） */
  urgedAt?: Record<number, number>
  /** 改地址槽位（待选地址） */
  pendingAddress?: string
}

export interface CsEffect {
  type: 'CREATE_TICKET' | 'CREATE_URGE' | 'CREATE_REFUND_TICKET'
  orderId?: number
  reason?: string
  ticketType?: string
}

export interface CsReply {
  text: string
  quickReplies?: string[]
  /** 动作型芯片：label → 跳转路由（D-04；点击直接 router.push，不再当文本发送） */
  nav?: Record<string, string>
  effects?: CsEffect[]
}

export interface CsReplyResult {
  session: CsSession
  reply: CsReply
}

export const CS_QUICK_REPLIES = ['我的订单到哪了', '怎么退款', '催单', '转人工', '优惠券怎么用']

const DEFAULT_URGE_COOLDOWN_MS = 5 * 60 * 1000
const REFUND_REASONS = ['少送/漏送', '餐品洒漏', '出餐超时', '商品与描述不符', '其他']

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** 毫秒时间戳 → HH:mm（本地时区） */
export function clockOf(nowMs: number): string {
  const d = new Date(nowMs)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/** 月-日 时:分（v7 R2 N-07：已送达时间带日期，避免隔日订单只看到 HH:mm） */
export function dateClockOf(nowMs: number): string {
  const d = new Date(nowMs)
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${clockOf(nowMs)}`
}

/** 工单号（GD + yyMMdd + 4 位序号） */
export function ticketNoAt(nowMs: number, seq = 1): string {
  const d = new Date(nowMs)
  const yy = String(d.getFullYear()).slice(2)
  return `GD${yy}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}${String(seq).padStart(4, '0')}`
}

/** 金额（分）→ ¥xx.xx */
export function moneyText(cents: number): string {
  return `¥${(Math.max(0, cents) / 100).toFixed(2)}`
}

function statusTextOf(status: string): string {
  return ORDER_STATUS_TEXT[status as keyof typeof ORDER_STATUS_TEXT] ?? status
}

const INTENT_RULES: Array<{ intent: CsIntent; keywords: string[] }> = [
  { intent: 'human', keywords: ['人工', '投诉', '真人', '找客服'] },
  { intent: 'urge', keywords: ['催单', '催一下', '怎么还没到', '还没到', '快点', '催'] },
  { intent: 'return', keywords: ['退货', '7天', '7 天', '七天', '无理由', '不想要了'] },
  { intent: 'refund', keywords: ['退款', '售后', '吃不了', '少送', '漏送', '退钱'] },
  { intent: 'rider', keywords: ['骑手', '隐私号', '电话', '联系不上'] },
  { intent: 'address', keywords: ['改地址', '换地址', '送错', '地址不对', '修改地址'] },
  { intent: 'coupon', keywords: ['优惠券', '红包', '券', '抵扣'] },
  { intent: 'fee', keywords: ['配送费', '起送', '打包费', '这么贵', '费用'] },
  { intent: 'member', keywords: ['会员', '月费', '划算吗', '权益'] },
  { intent: 'recommend', keywords: ['吃什么', '推荐', '饿了', '有什么好吃', '吃点啥'] },
  { intent: 'order_status', keywords: ['到哪', '我的订单', '订单', '进度', '多久到', '状态'] },
  { intent: 'greeting', keywords: ['你好', '在吗', '客服', 'help', 'hi', 'hello'] },
]

/** 意图识别（按优先级；未命中返回 null → 兜底） */
export function detectIntent(input: string): CsIntent | null {
  const text = input.trim().toLowerCase()
  if (!text) return null
  for (const rule of INTENT_RULES) {
    if (rule.keywords.some((kw) => text.includes(kw.toLowerCase()))) return rule.intent
  }
  return null
}

function latestOrderOf(ctx: CsContext): CsOrderBrief | null {
  return ctx.orders.length > 0 ? ctx.orders[0]! : null
}

function findOrder(ctx: CsContext, orderId: number | undefined): CsOrderBrief | null {
  if (orderId === undefined) return null
  return ctx.orders.find((o) => o.id === orderId) ?? null
}

function etaTextOf(order: CsOrderBrief, ctx: CsContext): string {
  const address = order.address ?? '交付点'
  const minutes =
    typeof order.etaMinutes === 'number' && order.etaMinutes > 0 ? order.etaMinutes : null
  if (minutes === null) return `送至${address}`
  const etaClock = clockOf(ctx.nowMs + minutes * 60_000)
  return `预计 ${etaClock} 送到${address}（约 ${minutes} 分钟）`
}

function greetingsReply(ctx: CsContext): CsReply {
  const latest = latestOrderOf(ctx)
  const parts: string[] = []
  parts.push(`你好，我是校园外卖智能客服小满～`)
  if (latest) {
    parts.push(`你最近的订单 ${latest.orderNo} 当前${statusTextOf(latest.status)}。`)
  }
  if (ctx.coupons.length > 0) {
    parts.push(`你有 ${ctx.coupons.length} 张可用优惠券（最高 ${moneyText(ctx.coupons[0]!.amountCents)}）。`)
  }
  parts.push(`会员 ${moneyText(ctx.membership.priceCents)}/月，30 分钟内响应售后。`)
  return { text: parts.join(''), quickReplies: CS_QUICK_REPLIES }
}

function orderStatusReply(order: CsOrderBrief, ctx: CsContext): CsReply {
  // v6 R3 N-03：已送达 / 已取消 / 已终止 不再给「预计…送到」；仅进行中订单给真实 ETA
  const terminal = ['DELIVERED', 'CANCELLED', 'TERMINATED'].includes(order.status)
  if (terminal) {
    const deliveredAtText =
      order.status === 'DELIVERED' && typeof order.deliveredAt === 'number'
        ? `（${dateClockOf(order.deliveredAt)} 送达）`
        : ''
    const label = order.status === 'DELIVERED' ? '已送达' : statusTextOf(order.status)
    return {
      text: `订单 #${order.orderNo}（${order.shopName}）${label}${deliveredAtText}，实付 ${moneyText(order.totalCents)}。`,
      quickReplies: ['怎么退款', '还有什么问题', '转人工'],
      nav: { 还有什么问题: '/student/support-ticket' },
    }
  }
  return {
    text: `订单 #${order.orderNo}（${order.shopName}）当前${statusTextOf(order.status)}，${etaTextOf(order, ctx)}，实付 ${moneyText(order.totalCents)}。`,
    quickReplies: ['催单', '还有什么问题', '转人工'],
    nav: { 还有什么问题: '/student/support-ticket' },
  }
}

function urgeReply(order: CsOrderBrief, ctx: CsContext, session: CsSession): CsReplyResult {
  // v6 R3 N-03：终态订单不催单、不出现预计送达
  if (['DELIVERED', 'CANCELLED', 'TERMINATED'].includes(order.status)) {
    const label = order.status === 'DELIVERED' ? '已送达' : statusTextOf(order.status)
    return {
      session,
      reply: {
        text: `订单 #${order.orderNo}（${order.shopName}）${label}，无需催单（实付 ${moneyText(order.totalCents)}）。`,
        quickReplies: CS_QUICK_REPLIES,
      },
    }
  }
  const cooldown = ctx.urgeCooldownMs ?? DEFAULT_URGE_COOLDOWN_MS
  const urgedAt = session.urgedAt?.[order.id]
  if (typeof urgedAt === 'number' && ctx.nowMs - urgedAt < cooldown) {
    const remainMin = Math.ceil((cooldown - (ctx.nowMs - urgedAt)) / 60_000)
    return {
      session,
      reply: {
        text: `已在 ${clockOf(urgedAt)} 为订单 #${order.orderNo} 催过单了，商家 ${order.shopName} 正在处理，约 ${remainMin} 分钟后可再次催单（实付 ${moneyText(order.totalCents)}）。`,
        quickReplies: CS_QUICK_REPLIES,
      },
    }
  }
  const next: CsSession = {
    ...session,
    intent: 'urge',
    orderId: order.id,
    urgedAt: { ...(session.urgedAt ?? {}), [order.id]: ctx.nowMs },
  }
  const etaPart =
    typeof order.etaMinutes === 'number' && order.etaMinutes > 0
      ? `预计约 ${order.etaMinutes} 分钟送达（${clockOf(ctx.nowMs + order.etaMinutes * 60_000)}）`
      : etaTextOf(order, ctx)
  return {
    session: next,
    reply: {
      // v7 R2 N-07：去掉嵌套括号（原「（预计…（HH:mm））」）
      text: `已为订单 #${order.orderNo}（${order.shopName}）催单，已通知商家优先处理；5 分钟内无进展将自动升级。${etaPart}。`,
      quickReplies: CS_QUICK_REPLIES,
      effects: [{ type: 'CREATE_URGE', orderId: order.id, reason: `用户催单：${order.orderNo}` }],
    },
  }
}

function refundReply(
  ctx: CsContext,
  session: CsSession,
  input: string,
  starting = false,
): CsReplyResult | null {
  const step = session.step ?? 0
  if (!starting && session.intent === 'refund' && step === 0) {
    const found = ctx.orders.find((o) => input.includes(o.orderNo) || input.includes(String(o.id)))
    if (!found) return null
    return {
      session: { ...session, intent: 'refund', step: 1, orderId: found.id },
      reply: {
        text: `已选择订单 #${found.orderNo}（${found.shopName}，实付 ${moneyText(found.totalCents)}），请选择退款原因：`,
        quickReplies: REFUND_REASONS,
      },
    }
  }
  if (!starting && session.intent === 'refund' && step === 1) {
    const order = findOrder(ctx, session.orderId) ?? latestOrderOf(ctx)
    if (!order) return null
    const reason = input.trim() || '其他'
    const ticketNo = ticketNoAt(ctx.nowMs, ctx.ticketSeq ?? 1)
    return {
      session: { intent: 'refund', step: 0, orderId: order.id, urgedAt: session.urgedAt },
      reply: {
        text: `已为订单 #${order.orderNo}（${order.shopName}，实付 ${moneyText(order.totalCents)}）提交退款申请（原因：${reason}），工单号 ${ticketNo}，承诺 30 分钟内回复。`,
        quickReplies: ['查看工单进度', '转人工', '还有什么问题'],
        effects: [{ type: 'CREATE_REFUND_TICKET', orderId: order.id, reason }],
      },
    }
  }
  // 首轮：给出候选订单
  if (ctx.orders.length === 0) {
    return {
      session,
      reply: {
        text: '你当前没有可申请退款的订单；如有疑问可点「转人工」，客服 30 分钟内回复。',
        quickReplies: ['转人工', '优惠券怎么用', '推荐吃什么'],
      },
    }
  }
  const candidates = ctx.orders.slice(0, 3)
  const list = candidates
    .map((o) => `#${o.orderNo} ${o.shopName} ${moneyText(o.totalCents)}（${statusTextOf(o.status)}）`)
    .join('；')
  return {
    session: { ...session, intent: 'refund', step: 0 },
    reply: {
      text: `可以申请退款，请先选择订单：${list}`,
      quickReplies: candidates.map((o) => `订单 ${o.orderNo}`),
    },
  }
}

function returnReply(ctx: CsContext): CsReply {
  const eligible = ctx.orders
    .map((order) => ({ order, check: canApplyReturn(order, ctx.nowMs) }))
    .filter((x) => x.check.ok)
  if (eligible.length > 0) {
    const lines = eligible
      .slice(0, 3)
      .map(
        ({ order, check }) =>
          `#${order.orderNo}（${order.shopName}，已签收 ${check.daysSince ?? 0} 天，剩 ${check.daysLeft ?? 0} 天）`,
      )
      .join('；')
    const target = eligible[0]!.order
    return {
      text: `便利店零售订单支持 7 天无理由退货，可申请：${lines}。点「去申请退货」直接进入申请页（剩 ${eligible[0]!.check.daysLeft ?? 0} 天）。`,
      quickReplies: ['去申请退货', '转人工', '我的订单到哪了'],
      nav: { 去申请退货: `/student/return-apply/${target.id}` },
      effects: [{ type: 'CREATE_TICKET', orderId: target.id, reason: '用户咨询 7 天无理由退货' }],
    }
  }
  const foodOrder = ctx.orders.find((o) => o.shop && o.shop.category !== 'RETAIL')
  if (foodOrder) {
    return {
      text: `订单 #${foodOrder.orderNo}（${foodOrder.shopName}）属食品类，不支持无理由退货，如有洒漏/少送可点「申请售后」；实付 ${moneyText(foodOrder.totalCents)}。`,
      quickReplies: ['申请售后', '转人工', '我的订单到哪了'],
      nav: { 申请售后: `/student/after-sales/${foodOrder.id}` },
    }
  }
  return {
    text: '当前没有可申请 7 天无理由退货的便利店订单；食品类订单可申请售后，客服 30 分钟内回复。',
    quickReplies: ['申请售后', '转人工', '推荐吃什么'],
  }
}

function couponReply(ctx: CsContext): CsReply {
  const coupons = ctx.coupons
  if (coupons.length === 0) {
    return {
      text: '你当前没有可用优惠券，去神券中心看看满 20 减 5 吧。',
      quickReplies: ['去神券中心', '推荐吃什么', '转人工'],
      nav: { 去神券中心: '/student/coupons-center' },
    }
  }
  const top = [...coupons].sort((a, b) => b.amountCents - a.amountCents)[0]!
  const total = ctx.cart?.totalCents ?? ctx.orders[0]?.totalCents ?? 0
  // v7 R2 F-10：门槛措辞不再自相矛盾（未达门槛明确「未达门槛/还差」，可用时才算减免）
  const rule =
    top.minOrderCents > 0 ? `满 ${moneyText(top.minOrderCents)} 可用` : '无门槛可用'
  let after: string
  if (total <= 0) {
    after = `下单结算时自动匹配最优惠一张。`
  } else if (total >= top.minOrderCents) {
    after = `本单 ${moneyText(total)} 已达门槛，可用 ${top.name}，预计减 ${moneyText(top.amountCents)} 后实付 ${moneyText(total - top.amountCents)}。`
  } else {
    after = `本单 ${moneyText(total)} 未达门槛（还差 ${moneyText(top.minOrderCents - total)}），凑单后可抵扣。`
  }
  return {
    text: `你有 ${coupons.length} 张优惠券：${top.name}（${rule}）；${after}`,
    quickReplies: CS_QUICK_REPLIES,
  }
}

function feeReply(ctx: CsContext): CsReply {
  const cart = ctx.cart
  // v7 R2 F-05 / R3：与 /quotes 真实计价一致——配送费按店铺收取，无「满 ¥30 免配送费」规则
  const feeNote = '配送费按所选店铺收取（常见 ¥2），结算页会明确列出；暂无满额免配送费活动'
  if (cart) {
    return {
      text: `本店 ${cart.shopName}：起送 ${moneyText(cart.minOrderCents)} / 打包 ${moneyText(cart.packingFeeCents)} / 配送 ${moneyText(cart.deliveryFeeCents)}；${feeNote}。`,
      quickReplies: CS_QUICK_REPLIES,
    }
  }
  const order = latestOrderOf(ctx)
  const fees =
    order?.shopFees ??
    ctx.shops.find((s) => s.name === order?.shopName)?.fees ??
    ctx.shops.find((s) => s.fees)?.fees
  if (order && fees) {
    return {
      text: `订单 #${order.orderNo}（${order.shopName}）：起送 ${moneyText(fees.minOrderCents)} / 打包 ${moneyText(fees.packingFeeCents)} / 配送 ${moneyText(fees.deliveryFeeCents)}，本单实付 ${moneyText(order.totalCents)}；${feeNote}。`,
      quickReplies: CS_QUICK_REPLIES,
    }
  }
  if (fees) {
    const s = ctx.shops.find((x) => x.fees)!
    return {
      text: `${s.name}：起送 ${moneyText(fees.minOrderCents)} / 打包 ${moneyText(fees.packingFeeCents)} / 配送 ${moneyText(fees.deliveryFeeCents)}；${feeNote}。`,
      quickReplies: CS_QUICK_REPLIES,
    }
  }
  return {
    text: `当前暂无进行中订单，费用以店铺页为准；会员 ${moneyText(ctx.membership.priceCents)}/月可免配送费。`,
    quickReplies: CS_QUICK_REPLIES,
  }
}

function addressReply(ctx: CsContext, session: CsSession, input: string): CsReplyResult {
  const order = findOrder(ctx, session.orderId) ?? latestOrderOf(ctx)
  if (session.intent === 'address' && session.step === 1 && order) {
    const chosen = ctx.addresses.find((a) => input.includes(a.detail) || input.includes(String(a.id))) ?? ctx.addresses[0]
    const detail = chosen?.detail ?? input.trim()
    return {
      session: { intent: 'address', step: 0, orderId: order.id, urgedAt: session.urgedAt },
      reply: {
        text: `已把订单 #${order.orderNo}（${order.shopName}）的配送地址改为「${detail}」，未出餐前生效，实付 ${moneyText(order.totalCents)}。`,
        quickReplies: CS_QUICK_REPLIES,
      },
    }
  }
  if (!order) {
    return {
      session,
      reply: {
        text: `你当前没有进行中的订单，可先下单再修改地址（会员 ${moneyText(ctx.membership.priceCents)}/月）。`,
        quickReplies: CS_QUICK_REPLIES,
      },
    }
  }
  if (['DELIVERED', 'CANCELLED', 'TERMINATED'].includes(order.status)) {
    return {
      session,
      reply: {
        text: `订单 #${order.orderNo}（${order.shopName}）${statusTextOf(order.status)}，地址已不可修改（实付 ${moneyText(order.totalCents)}），可转人工处理。`,
        quickReplies: ['转人工', '怎么退款', '我的订单到哪了'],
      },
    }
  }
  if (['DELIVERING', 'READY_FOR_PICKUP'].includes(order.status)) {
    return {
      session,
      reply: {
        text: `订单 #${order.orderNo}（${order.shopName}）已${statusTextOf(order.status)}，地址不可修改，可点击「联系骑手」或转人工（30 分钟内回复）。`,
        quickReplies: ['联系骑手', '转人工', '我的订单到哪了'],
      },
    }
  }
  if (ctx.addresses.length === 0) {
    return {
      session,
      reply: {
        text: `订单 #${order.orderNo} 尚未出餐，可以修改地址；你的地址簿为空，请在地址管理中新增地址后再来。`,
        quickReplies: ['转人工', '我的订单到哪了'],
      },
    }
  }
  const list = ctx.addresses
    .slice(0, 3)
    .map((a) => `#${a.id} ${a.detail}`)
    .join('；')
  return {
    session: { ...session, intent: 'address', step: 1, orderId: order.id },
    reply: {
      text: `订单 #${order.orderNo} 尚未出餐，请选择新地址：${list}`,
      quickReplies: ctx.addresses.slice(0, 3).map((a) => a.detail),
    },
  }
}

function riderReply(ctx: CsContext): CsReply {
  const order = latestOrderOf(ctx)
  const riderName = ctx.rider?.name ?? '配送骑手'
  const orderText = order ? `订单 #${order.orderNo}（${order.shopName}）` : '当前订单'
  return {
    text: `${orderText}由${riderName}配送，已开启隐私号转接（号码已保护，不显示真实手机号），有效期至订单完成后 30 分钟。`,
    quickReplies: ['催单', '我的订单到哪了', '转人工'],
  }
}

function memberReply(ctx: CsContext): CsReply {
  const price = ctx.membership.priceCents
  const count = ctx.orderCountLastMonth
  const perOrder = count > 0 ? Math.round(count * 2.4) : 0
  const status = ctx.membership.active ? '你已是会员' : '你尚未开通会员'
  // v7 R2 F-12：按真实订单数措辞（0 单不再说「上月 N 单」；有预置演示单时标明口径）
  const estimate =
    count > 0
      ? `你目前共 ${count} 单历史订单（含演示预置单），按月估算可用回约 ¥${perOrder}`
      : '你目前还没有历史订单，开通后即可享受上述权益'
  return {
    text: `${status}：会员 ${moneyText(price)}/月，每月 6 张无门槛券 + 9 折 + 免配送；${estimate}。`,
    quickReplies: ['去开通会员', '优惠券怎么用', '转人工'],
    nav: { 去开通会员: '/student/user/membership' },
  }
}

function humanReply(ctx: CsContext, session: CsSession, input: string): CsReplyResult {
  const order = latestOrderOf(ctx)
  const ticketNo = ticketNoAt(ctx.nowMs, ctx.ticketSeq ?? 1)
  return {
    session: { intent: 'human', step: 0, orderId: order?.id, urgedAt: session.urgedAt },
    reply: {
      text: `已为你转人工，工单号 ${ticketNo}，承诺 30 分钟内回复，当前排队 2 人${order ? `（关联订单 #${order.orderNo}，实付 ${moneyText(order.totalCents)}）` : ''}。`,
      quickReplies: ['查看工单进度', '我的订单到哪了', '还有什么问题'],
      nav: { 查看工单进度: '/student/support-ticket' },
      effects: [{ type: 'CREATE_TICKET', orderId: order?.id, reason: input.trim() || '转人工' }],
    },
  }
}

function recommendReply(ctx: CsContext): CsReply {
  const topKind = ctx.historyKinds[0] ?? ctx.preferences[0] ?? ''
  const pool = ctx.shops.filter((s) => !topKind || s.kind === topKind)
  const pick = (pool.length > 0 ? pool : ctx.shops)[0]
  if (!pick) {
    return {
      text: '还没有可推荐的档口，先去首页逛逛吧～',
      quickReplies: CS_QUICK_REPLIES,
    }
  }
  const reason = topKind ? `你近期偏好${topKind}，试试` : '人气推荐'
  const eta = typeof pick.etaMinutes === 'number' ? `约 ${pick.etaMinutes} 分钟达` : '尽快送达'
  const dish = pick.dishName ? `${pick.dishName} ` : ''
  return {
    text: `${reason}${pick.name}：${dish}${moneyText(pick.priceCents)}，月售 ${pick.monthlySales ?? 500}+，${eta}。`,
    quickReplies: ['看这家店', '换一个推荐', '我的订单到哪了'],
    nav: { 看这家店: `/student/shop/${pick.id}` },
  }
}

/**
 * 客服 reducer：输入 + 上下文 + 会话 → 新会话 + 回复（纯函数）。
 */
export function replyTo(input: string, ctx: CsContext, session: CsSession): CsReplyResult {
  const text = input.trim()
  if (!text) {
    return { session, reply: greetingsReply(ctx) }
  }
  // 多轮续接（退款选单/选原因；改地址选地址）
  if (session.intent === 'refund') {
    const continued = refundReply(ctx, session, text)
    if (continued) return continued
  }
  if (session.intent === 'address' && session.step === 1) {
    return addressReply(ctx, session, text)
  }

  const intent = detectIntent(text)
  switch (intent) {
    case 'order_status': {
      const order = latestOrderOf(ctx)
      if (!order) {
        return {
          session: { ...session, intent },
          reply: {
            text: `你还没有订单，去首页挑一家档口下单吧～（会员 ${moneyText(ctx.membership.priceCents)}/月，可免配送费）`,
            quickReplies: CS_QUICK_REPLIES,
          },
        }
      }
      return { session: { ...session, intent, orderId: order.id }, reply: orderStatusReply(order, ctx) }
    }
    case 'urge': {
      const order = latestOrderOf(ctx)
      if (!order) {
        return {
          session: { ...session, intent },
          reply: {
            text: `你还没有进行中的订单，暂无单可催～（会员 ${moneyText(ctx.membership.priceCents)}/月）`,
            quickReplies: CS_QUICK_REPLIES,
          },
        }
      }
      return urgeReply(order, ctx, session)
    }
    case 'refund':
      return (
        refundReply(ctx, { ...session, intent: 'refund', step: 0 }, text, true) ?? {
          session,
          reply: greetingsReply(ctx),
        }
      )
    case 'return':
      return { session: { ...session, intent }, reply: returnReply(ctx) }
    case 'coupon':
      return { session: { ...session, intent }, reply: couponReply(ctx) }
    case 'fee':
      return { session: { ...session, intent }, reply: feeReply(ctx) }
    case 'address':
      return addressReply(ctx, { ...session, intent: 'address', step: 0 }, text)
    case 'rider':
      return { session: { ...session, intent }, reply: riderReply(ctx) }
    case 'member':
      return { session: { ...session, intent }, reply: memberReply(ctx) }
    case 'human':
      return humanReply(ctx, session, text)
    case 'recommend':
      return { session: { ...session, intent }, reply: recommendReply(ctx) }
    case 'greeting':
      return { session: { ...session, intent }, reply: greetingsReply(ctx) }
    default:
      // 兜底：转人工（建工单 + 30 分钟承诺）
      return humanReply(ctx, { ...session, intent: 'human' }, `未识别问题：${text}`)
  }
}
