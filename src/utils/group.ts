/**
 * 宿舍拼单纯函数（三期批次 C，全部可单测）。
 * - 房码生成（剔除易混字符，可注入随机源）
 * - 合计金额（分整数加法，零精度损失）
 * - 加房校验（不存在/已关闭/满员/超时/已是成员）
 * - 跨店校验 / 行归属
 */
import {
  GROUP_MEMBER_MAX,
  GROUP_ROOM_CODE_LENGTH,
  GROUP_TIMEOUT_MS,
  type GroupCartLine,
  type GroupRoom,
  type JoinCheck,
} from '@/types/group'

/** 易混字符剔除（0/O/1/I/L） */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

/** 6 位房码；可注入随机源（测试确定性） */
export function genRoomCode(rng: () => number = Math.random): string {
  let code = ''
  for (let i = 0; i < GROUP_ROOM_CODE_LENGTH; i++) {
    code += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)]
  }
  return code
}

/** 合并行合计（分整数加法，绝无浮点参与） */
export function groupTotalCents(lines: GroupCartLine[]): number {
  return lines.reduce((sum, line) => sum + Math.round(line.priceCents) * Math.round(line.qty), 0)
}

/** 加房校验（顺序：不存在 → 已关闭/超时 → 满员 → 已是成员） */
export function checkJoin(
  room: GroupRoom | null | undefined,
  userId: number,
  now: number = Date.now(),
): JoinCheck {
  if (!room) return { ok: false, reason: 'ROOM_NOT_FOUND' }
  if (room.status === 'CLOSED' || room.status === 'FINISHED') {
    return { ok: false, reason: 'ROOM_CLOSED' }
  }
  if (isRoomTimedOut(room, now)) return { ok: false, reason: 'ROOM_TIMEOUT' }
  if (room.members.length >= GROUP_MEMBER_MAX && !room.members.some((m) => m.userId === userId)) {
    return { ok: false, reason: 'ROOM_FULL' }
  }
  if (room.members.some((m) => m.userId === userId)) return { ok: true, alreadyMember: true }
  return { ok: true }
}

/** 24h 未结算判定（SETTLING 中的不判超时——结算进行中） */
export function isRoomTimedOut(room: GroupRoom, now: number = Date.now()): boolean {
  if (room.status !== 'OPEN') return false
  const created = new Date(room.createdAt).valueOf()
  if (!Number.isFinite(created)) return false
  return now - created > GROUP_TIMEOUT_MS
}

/** 跨店加购校验：房已锁定 shopId */
export function checkShopConflict(room: GroupRoom | null, shopId: number): 'ok' | 'SHOP_CONFLICT' {
  if (!room) return 'ok'
  return room.shopId === shopId ? 'ok' : 'SHOP_CONFLICT'
}

/** 行归属（成员只能操作自己的行；leader 可操作任意行） */
export function canOperateLine(line: GroupCartLine, userId: number, isLeader: boolean): boolean {
  return isLeader || line.ownerUserId === userId
}

/** 状态文案（房间页/历史记录展示） */
export function groupStatusTextOf(status: GroupRoom['status']): string {
  const map: Record<GroupRoom['status'], string> = {
    OPEN: '拼单中',
    SETTLING: '结算中',
    FINISHED: '已完成',
    CLOSED: '已关闭',
  }
  return map[status]
}
