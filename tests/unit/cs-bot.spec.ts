import { describe, expect, it } from 'vitest'
import {
  CS_QUICK_REPLIES,
  clockOf,
  detectIntent,
  replyTo,
  ticketNoAt,
  type CsContext,
  type CsIntent,
  type CsSession,
} from '@/utils/cs-bot'

const NOW = new Date('2026-12-17T11:44:00').getTime()
const DAY = 24 * 3600 * 1000
const DATA_RE = /ORD\w+|#\d+|¥\d|\d+\s?分钟|\d{2}:\d{2}/

function baseCtx(overrides: Partial<CsContext> = {}): CsContext {
  return {
    nowMs: NOW,
    orders: [
      {
        id: 101,
        orderNo: 'ORDdemo0001',
        status: 'DELIVERING',
        totalCents: 1600,
        shopName: '第一食堂快餐',
        etaMinutes: 8,
        address: '东区 3 栋南门',
        shop: { category: 'FOOD', supports7DayReturn: false },
      },
      {
        id: 920,
        orderNo: 'ORD920RETAIL',
        status: 'DELIVERED',
        totalCents: 400,
        shopName: '校园便利店',
        deliveredAt: NOW - 2 * DAY,
        shop: { category: 'RETAIL', supports7DayReturn: true },
      },
      {
        id: 921,
        orderNo: 'ORD921FOOD',
        status: 'DELIVERED',
        totalCents: 1600,
        shopName: '第一食堂快餐',
        deliveredAt: NOW - 1 * DAY,
        shop: { category: 'FOOD', supports7DayReturn: false },
      },
    ],
    coupons: [{ name: '满 20 减 5', amountCents: 500, minOrderCents: 2000 }],
    cart: {
      shopName: '第一食堂快餐',
      minOrderCents: 1000,
      deliveryFeeCents: 200,
      packingFeeCents: 100,
      totalCents: 2240,
    },
    addresses: [{ id: 1, detail: '东区 3 栋 502' }],
    membership: { active: false, priceCents: 3000 },
    orderCountLastMonth: 18,
    preferences: [],
    historyKinds: ['面食'],
    shops: [
      { id: 111, name: '西门·兰州牛肉面馆', kind: '面食', priceCents: 1200, monthlySales: 1200, etaMinutes: 28 },
    ],
    rider: { name: '李师傅' },
    urgeCooldownMs: 5 * 60_000,
    ...overrides,
  }
}

const CASES: Array<{ intent: CsIntent; inputs: string[] }> = [
  { intent: 'order_status', inputs: ['我的订单到哪了', '订单进度怎么样了'] },
  { intent: 'urge', inputs: ['催单', '怎么还没到'] },
  { intent: 'refund', inputs: ['怎么退款', '我要申请售后'] },
  { intent: 'return', inputs: ['7天无理由退货怎么弄', '不想要了可以退货吗'] },
  { intent: 'coupon', inputs: ['优惠券怎么用', '我的红包在哪'] },
  { intent: 'fee', inputs: ['配送费多少', '为什么这么贵'] },
  { intent: 'address', inputs: ['我要改地址', '送错地方了'] },
  { intent: 'rider', inputs: ['怎么联系骑手', '骑手电话是多少'] },
  { intent: 'member', inputs: ['会员多少钱', '开会员划算吗'] },
  { intent: 'human', inputs: ['转人工', '我要投诉'] },
  { intent: 'recommend', inputs: ['吃什么好', '我饿了推荐一下'] },
  { intent: 'greeting', inputs: ['你好', '在吗'] },
]

describe('cs-bot：12 意图 × 2 正例/近义句（K16）', () => {
  for (const { intent, inputs } of CASES) {
    for (const input of inputs) {
      it(`「${input}」→ ${intent}，回复引用真实数据`, () => {
        expect(detectIntent(input)).toBe(intent)
        const { reply } = replyTo(input, baseCtx(), {})
        expect(reply.text.length).toBeGreaterThan(8)
        expect(reply.text).toMatch(DATA_RE)
        expect(reply.text).not.toMatch(/1[3-9]\d{9}/)
        expect((reply.quickReplies ?? []).length).toBeGreaterThanOrEqual(1)
      })
    }
  }
})

describe('cs-bot：多轮 / 冷却 / 兜底（K16）', () => {
  it('退款 3 轮：选单 → 选原因（5 项）→ 工单号 + 30 分钟承诺', () => {
    let session: CsSession = {}
    const first = replyTo('怎么退款', baseCtx(), session)
    session = first.session
    expect(first.reply.text).toContain('#ORDdemo0001')
    expect(first.reply.text).toContain('¥16.00')
    expect((first.reply.quickReplies ?? []).length).toBeGreaterThanOrEqual(2)

    const pick = first.reply.quickReplies![0]!
    const second = replyTo(pick, baseCtx(), session)
    session = second.session
    expect(second.reply.text).toContain('#ORDdemo0001')
    expect(second.reply.text).toContain('请选择退款原因')
    expect(second.reply.quickReplies).toHaveLength(5)

    const third = replyTo(second.reply.quickReplies![1]!, baseCtx(), session)
    expect(third.reply.text).toMatch(/工单号 GD\d{10}/)
    expect(third.reply.text).toContain('30 分钟')
    expect(third.reply.text).toContain('¥16.00')
    expect(third.reply.effects?.[0]?.type).toBe('CREATE_REFUND_TICKET')
    expect(third.reply.effects?.[0]?.orderId).toBe(101)
  })

  it('催单：首次建催办（CREATE_URGE），5 分钟内冷却不重复建单并回上次时间', () => {
    const first = replyTo('催单', baseCtx(), {})
    expect(first.reply.effects?.[0]?.type).toBe('CREATE_URGE')
    expect(first.reply.text).toContain('#ORDdemo0001')
    expect(first.reply.text).toContain('5 分钟')

    const cooling = replyTo('催单', baseCtx(), first.session)
    expect(cooling.reply.effects).toBeUndefined()
    expect(cooling.reply.text).toContain(clockOf(NOW))
    expect(cooling.reply.text).toContain('#ORDdemo0001')

    const later = replyTo('催单', baseCtx({ nowMs: NOW + 6 * 60_000 }), cooling.session)
    expect(later.reply.effects?.[0]?.type).toBe('CREATE_URGE')
  })

  it('退货：RETAIL 已签收 2 天 → 列单 + 剩 5 天；纯 FOOD 订单 → 不支持 + 引导售后', () => {
    const ok = replyTo('7天无理由', baseCtx(), {})
    expect(ok.reply.text).toContain('ORD920RETAIL')
    expect(ok.reply.text).toContain('已签收 2 天，剩 5 天')

    const foodOnly = baseCtx({ orders: [baseCtx().orders[2]!] })
    const no = replyTo('我要退货', foodOnly, {})
    expect(no.reply.text).toContain('食品类')
    expect(no.reply.text).toContain('不支持无理由退货')
    expect(no.reply.quickReplies).toContain('申请售后')
  })

  it('改地址：未出餐列表选地址，下一轮落地址', () => {
    const pending = baseCtx({
      orders: [{ ...baseCtx().orders[0]!, status: 'PENDING_ACCEPT' }],
    })
    const first = replyTo('改地址', pending, {})
    expect(first.reply.text).toContain('#ORDdemo0001')
    expect(first.reply.text).toContain('东区 3 栋 502')
    expect(first.reply.quickReplies).toContain('东区 3 栋 502')

    const second = replyTo('东区 3 栋 502', pending, first.session)
    expect(second.reply.text).toContain('已把订单 #ORDdemo0001')
    expect(second.reply.text).toContain('东区 3 栋 502')
  })

  it('兜底：识别不了 → 转人工（CREATE_TICKET + 工单号 + 30 分钟）', () => {
    const result = replyTo('外星语哈哈哈哈', baseCtx(), {})
    expect(result.reply.effects?.[0]?.type).toBe('CREATE_TICKET')
    expect(result.reply.text).toMatch(/工单号 GD\d{10}/)
    expect(result.reply.text).toContain('30 分钟')
  })

  it('欢迎语：≥4 个快捷问 chips', () => {
    expect(CS_QUICK_REPLIES.length).toBeGreaterThanOrEqual(4)
    const { reply } = replyTo('你好', baseCtx(), {})
    expect((reply.quickReplies ?? []).length).toBeGreaterThanOrEqual(4)
  })

  it('客服/会员文案：¥30/月（不出现 9.9）；骑手隐私号不出现 11 位手机号', () => {
    const member = replyTo('会员多少钱', baseCtx(), {})
    expect(member.reply.text).toContain('¥30.00/月')
    expect(member.reply.text).not.toContain('9.9')
    const rider = replyTo('联系骑手', baseCtx(), {})
    expect(rider.reply.text).toContain('隐私号')
    expect(rider.reply.text).not.toMatch(/1[3-9]\d{9}/)
  })

  it('工单号 / 时钟格式：GD + yyMMdd + 4 位序号；HH:mm', () => {
    expect(ticketNoAt(NOW)).toBe('GD2612170001')
    expect(clockOf(NOW)).toBe('11:44')
  })
})

describe('cs-bot R2：动作芯片 / 真实数据纠偏（D-04/05/09/10/11/12）', () => {
  const richCtx = () =>
    baseCtx({
      ticketSeq: 7,
      cart: null,
      preferences: [],
      historyKinds: ['快餐'],
      orders: [
        {
          ...baseCtx().orders[0]!,
          shopFees: { minOrderCents: 1200, packingFeeCents: 150, deliveryFeeCents: 250 },
        },
        ...baseCtx().orders.slice(1),
      ],
      shops: [
        {
          id: 101,
          name: '三食堂·老陈盖浇饭',
          kind: '快餐',
          priceCents: 1990,
          dishName: '宫保鸡丁饭',
          monthlySales: 800,
          etaMinutes: 25,
          fees: { minOrderCents: 1200, packingFeeCents: 150, deliveryFeeCents: 250 },
        },
      ],
    })

  it('动作型芯片带 nav 路由：去申请退货 / 去开通会员 / 查看工单进度 / 看这家店', () => {
    const ret = replyTo('退货', richCtx(), {})
    expect(ret.reply.nav?.['去申请退货']).toBe('/student/return-apply/920')
    const mem = replyTo('会员多少钱', richCtx(), {})
    expect(mem.reply.nav?.['去开通会员']).toBe('/student/user/membership')
    const human = replyTo('转人工', richCtx(), {})
    expect(human.reply.nav?.['查看工单进度']).toBe('/student/support-ticket')
    const rec = replyTo('推荐吃什么', richCtx(), {})
    expect(rec.reply.nav?.['看这家店']).toBe('/student/shop/101')
  })

  it('推荐不泄漏内部枚举且用真实菜品价（非起送价）', () => {
    const rec = replyTo('推荐吃什么', richCtx(), {})
    expect(rec.reply.text).toContain('宫保鸡丁饭')
    expect(rec.reply.text).toContain('¥19.90')
    expect(rec.reply.text).not.toContain('FOOD')
    expect(rec.reply.text).toContain('快餐')
    expect(rec.reply.text).toContain('25 分钟')
  })

  it('工单号与 ticketStore 当日序号同步（ticketSeq 注入）', () => {
    const human = replyTo('转人工', richCtx(), {})
    expect(human.reply.text).toMatch(/工单号 GD\d{6}0007/)
  })

  it('fee 用订单/购物车真实起送/打包/配送（非写死）', () => {
    const fee = replyTo('配送费怎么算', richCtx(), {})
    expect(fee.reply.text).toContain('¥12.00')
    expect(fee.reply.text).toContain('¥1.50')
    expect(fee.reply.text).toContain('¥2.50')
  })

  it('无历史用户推荐话术为「人气推荐」且仍带真实菜品价', () => {
    const rec = replyTo('吃什么', baseCtx(), {})
    expect(rec.reply.text).toContain('¥12.00')
    expect(rec.reply.text).toMatch(/\d+ 分钟/)
  })
})

describe('cs-bot R3：N-03 已送达/已取消单不出现「预计…送到」', () => {
  const deliveredCtx = () =>
    baseCtx({
      orders: [
        {
          id: 920,
          orderNo: 'ORD920RETAIL',
          status: 'DELIVERED',
          totalCents: 400,
          shopName: '校园便利店',
          deliveredAt: NOW - 2 * DAY,
          shop: { category: 'RETAIL', supports7DayReturn: true },
        },
      ],
    })

  it('「我到哪了」→ 已送达（送达时间）+ 实付，无「预计/送到」', () => {
    const { reply } = replyTo('我的订单到哪了', deliveredCtx(), {})
    expect(reply.text).toContain('已送达')
    expect(reply.text).toContain('实付 ¥4.00')
    expect(reply.text).toContain('ORD920RETAIL')
    expect(reply.text).not.toContain('预计')
    expect(reply.text).not.toMatch(/\d+ 分钟/)
  })

  it('已取消单 → 已取消，不给 ETA', () => {
    const ctx = deliveredCtx()
    ctx.orders[0] = { ...ctx.orders[0]!, status: 'CANCELLED' }
    const { reply } = replyTo('我的订单到哪了', ctx, {})
    expect(reply.text).toContain('已取消')
    expect(reply.text).not.toContain('预计')
  })

  it('已送达单催单 → 无需催单（不出现预计送达）', () => {
    const { reply } = replyTo('催单', deliveredCtx(), {})
    expect(reply.text).toContain('无需催单')
    expect(reply.text).not.toContain('预计')
  })

  it('进行中单仍给真实 ETA（约 N 分钟 + HH:mm）', () => {
    const { reply } = replyTo('我的订单到哪了', baseCtx(), {})
    expect(reply.text).toContain('预计')
    expect(reply.text).toMatch(/\d+\s?分钟/)
    expect(reply.text).toMatch(/\d{2}:\d{2}/)
  })
})

describe('cs-bot v7 R2：用户实测文案纠偏（F-05/F-10/F-12/N-06/N-07）', () => {
  const feeCtx = (overrides: Partial<CsContext> = {}) =>
    baseCtx({
      cart: null,
      orders: [
        {
          ...baseCtx().orders[0]!,
          shopFees: { minOrderCents: 1000, packingFeeCents: 100, deliveryFeeCents: 200 },
        },
      ],
      ...overrides,
    })

  it('F-05 配送费三路回复均不承诺「满 ¥30 免配送费」，与 /quotes 计价一致', () => {
    for (const ctx of [baseCtx(), feeCtx(), baseCtx({ orders: [], cart: null })]) {
      const { reply } = replyTo('配送费怎么算', ctx, {})
      expect(reply.text).not.toMatch(/满 ?¥?30 ?免配送费/)
      expect(reply.text).not.toContain('已满 ¥30')
    }
    const cart = replyTo('配送费多少', baseCtx(), {}).reply.text
    expect(cart).toContain('配送 ¥2.00')
    expect(cart).toContain('配送费按所选店铺收取')
    expect(cart).not.toContain('会员权益')
    const order = replyTo('配送费多少', feeCtx(), {}).reply.text
    expect(order).toContain('配送 ¥2.00')
    expect(order).toContain('配送费按所选店铺收取')
    expect(order).not.toContain('会员权益')
    const shopOnly = replyTo(
      '配送费多少',
      baseCtx({
        cart: null,
        orders: [],
        shops: [
          {
            id: 101,
            name: '三食堂·老陈盖浇饭',
            kind: '快餐',
            priceCents: 1990,
            fees: { minOrderCents: 1000, packingFeeCents: 100, deliveryFeeCents: 200 },
          },
        ],
      }),
      {},
    ).reply.text
    expect(shopOnly).toContain('三食堂·老陈盖浇饭')
    expect(shopOnly).toContain('配送费按所选店铺收取')
    expect(shopOnly).toContain('暂无满额免配送费活动')
    expect(shopOnly).not.toContain('会员权益')
    expect(shopOnly).not.toMatch(/满 ?¥?30 ?免配送费/)
  })

  it('F-10 券回复：未达门槛明确「未达门槛/还差」，不再「优惠券可用…满 ¥30 可用」自相矛盾', () => {
    const below = baseCtx({
      coupons: [{ name: '满 30 减 8', amountCents: 800, minOrderCents: 3000 }],
      cart: { ...baseCtx().cart!, totalCents: 400 },
    })
    const low = replyTo('优惠券怎么用', below, {}).reply.text
    expect(low).toContain('未达门槛')
    expect(low).toContain('还差 ¥26.00')
    expect(low).not.toMatch(/张优惠券可用：/)
    expect(low).not.toMatch(/本单 ¥4\.00 满 ¥30\.00 可用/)

    const above = baseCtx({
      coupons: [{ name: '满 30 减 8', amountCents: 800, minOrderCents: 3000 }],
      cart: { ...baseCtx().cart!, totalCents: 3200 },
    })
    const high = replyTo('优惠券怎么用', above, {}).reply.text
    expect(high).toContain('已达门槛')
    expect(high).toContain('预计减 ¥8.00')
    expect(high).toContain('实付 ¥24.00')
  })

  it('F-12 会员话术按真实订单数：0 单说「还没有历史订单」，N 单说「共 N 单」，不再虚构「上月」', () => {
    const none = replyTo('会员多少钱', baseCtx({ orderCountLastMonth: 0 }), {}).reply.text
    expect(none).toContain('还没有历史订单')
    expect(none).not.toContain('上月')
    const some = replyTo('会员多少钱', baseCtx({ orderCountLastMonth: 2 }), {}).reply.text
    expect(some).toContain('共 2 单历史订单')
    expect(some).not.toContain('上月')
  })

  it('N-07 已送达时间带日期（MM-DD HH:mm 送达），催单回复无嵌套括号', () => {
    const deliveredCtx = baseCtx({ orders: [baseCtx().orders[1]!] })
    const delivered = replyTo('我的订单到哪了', deliveredCtx, {}).reply.text
    expect(delivered).toContain('已送达')
    expect(delivered).toMatch(/\d{2}-\d{2} \d{2}:\d{2} 送达/)
    const urged = replyTo('催单', baseCtx(), {}).reply.text
    expect(urged).toContain('5 分钟内无进展')
    expect(urged).not.toMatch(/（[^（）]*（/)
    expect(urged).toMatch(/预计约 \d+ 分钟送达（\d{2}:\d{2}）/)
  })
})
