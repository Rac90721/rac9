import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import {
  canOperateLine,
  checkJoin,
  checkShopConflict,
  genRoomCode,
  groupStatusTextOf,
  groupTotalCents,
  isRoomTimedOut,
} from '@/utils/group'
import { GROUP_MEMBER_MAX, type GroupCartLine, type GroupRoom } from '@/types/group'

const room = (over: Partial<GroupRoom> = {}): GroupRoom => ({
  roomId: 'ABC234',
  shopId: 1,
  shopName: '测试店',
  leaderId: 1,
  leaderName: '同学A',
  members: [{ userId: 1, nickname: '同学A', joinedAt: '2026-12-15T10:00:00', isLeader: true }],
  lines: [],
  status: 'OPEN',
  version: 1,
  createdAt: dayjs().subtract(1, 'hour').toISOString(),
  ...over,
})

const line = (over: Partial<GroupCartLine> = {}): GroupCartLine => ({
  skuId: 1,
  skuName: '测试品',
  priceCents: 1000,
  qty: 2,
  ownerUserId: 2,
  ownerName: '同学B',
  imageUrl: null,
  ...over,
})

describe('genRoomCode：房码生成', () => {
  it('6 位且不含易混字符', () => {
    const code = genRoomCode()
    expect(code).toHaveLength(6)
    expect(code).not.toMatch(/[01OIL]/)
  })

  it('确定性（注入随机源）', () => {
    const rng = (): number => 0 // 恒取字母表第一个
    expect(genRoomCode(rng)).toBe('222222')
  })
})

describe('groupTotalCents：合计精度', () => {
  it('分整数加法零精度损失', () => {
    const lines = [line({ priceCents: 1380, qty: 2 }), line({ priceCents: 900, qty: 1 })]
    expect(groupTotalCents(lines)).toBe(3660)
  })

  it('空行合计 0', () => {
    expect(groupTotalCents([])).toBe(0)
  })
})

describe('checkJoin：加房校验', () => {
  it('房间不存在', () => {
    expect(checkJoin(null, 1)).toEqual({ ok: false, reason: 'ROOM_NOT_FOUND' })
  })

  it('已关闭/已完成不可加入', () => {
    expect(checkJoin(room({ status: 'CLOSED' }), 2)).toEqual({ ok: false, reason: 'ROOM_CLOSED' })
    expect(checkJoin(room({ status: 'FINISHED' }), 2)).toEqual({ ok: false, reason: 'ROOM_CLOSED' })
  })

  it('24h 超时不可加入', () => {
    const stale = room({ createdAt: dayjs().subtract(25, 'hour').toISOString() })
    expect(checkJoin(stale, 2)).toEqual({ ok: false, reason: 'ROOM_TIMEOUT' })
  })

  it('满员不可加入（成员数 = 上限且非成员）', () => {
    const members = Array.from({ length: GROUP_MEMBER_MAX }, (_, i) => ({
      userId: i + 1,
      nickname: `同学${i + 1}`,
      joinedAt: '2026-12-15T10:00:00',
      isLeader: i === 0,
    }))
    expect(checkJoin(room({ members }), 99)).toEqual({ ok: false, reason: 'ROOM_FULL' })
  })

  it('已是成员 → alreadyMember；新成员可加入', () => {
    expect(checkJoin(room(), 1)).toEqual({ ok: true, alreadyMember: true })
    expect(checkJoin(room(), 2)).toEqual({ ok: true })
  })
})

describe('isRoomTimedOut：超时判定', () => {
  it('OPEN 且超 24h → true；SETTLING 不判超时', () => {
    const stale = room({ createdAt: dayjs().subtract(25, 'hour').toISOString() })
    expect(isRoomTimedOut(stale)).toBe(true)
    expect(isRoomTimedOut(room())).toBe(false)
    expect(isRoomTimedOut(room({ status: 'SETTLING', createdAt: dayjs().subtract(25, 'hour').toISOString() }))).toBe(false)
  })
})

describe('checkShopConflict / canOperateLine：跨店与行归属', () => {
  it('跨店加购拒绝', () => {
    expect(checkShopConflict(room({ shopId: 1 }), 2)).toBe('SHOP_CONFLICT')
    expect(checkShopConflict(room({ shopId: 1 }), 1)).toBe('ok')
    expect(checkShopConflict(null, 2)).toBe('ok')
  })

  it('成员仅自己的行；leader 任意行', () => {
    const l = line({ ownerUserId: 2 })
    expect(canOperateLine(l, 2, false)).toBe(true)
    expect(canOperateLine(l, 3, false)).toBe(false)
    expect(canOperateLine(l, 3, true)).toBe(true)
  })
})

describe('groupStatusTextOf：状态文案', () => {
  it('四态文案', () => {
    expect(groupStatusTextOf('OPEN')).toBe('拼单中')
    expect(groupStatusTextOf('SETTLING')).toBe('结算中')
    expect(groupStatusTextOf('FINISHED')).toBe('已完成')
    expect(groupStatusTextOf('CLOSED')).toBe('已关闭')
  })
})
