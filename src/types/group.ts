/**
 * 宿舍拼单域类型（三期批次 C）。
 * 后端无房间接口 → 演示级本地实现（Pinia + localStorage 注册表 + BroadcastChannel 多标签同步）。
 * 真实接口切换点：api/group.ts（REST/WS 签名预留，欠债 #14）。
 */

export type GroupRoomStatus = 'OPEN' | 'SETTLING' | 'FINISHED' | 'CLOSED'

export const GROUP_ROOM_CODE_LENGTH = 6
export const GROUP_MEMBER_MAX = 5
/** 24h 未结算自动关闭（打开房间时惰性判断） */
export const GROUP_TIMEOUT_MS = 24 * 60 * 60 * 1000
/** localStorage 活动房间注册表上限（防膨胀） */
export const GROUP_REGISTRY_MAX = 20

export interface GroupMember {
  userId: number
  nickname: string
  joinedAt: string
  isLeader: boolean
}

export interface GroupCartLine {
  skuId: number
  skuName: string
  /** 单价（分，加购快照） */
  priceCents: number
  qty: number
  /** 贡献者（成员只能操作自己的行；leader 可清任意行） */
  ownerUserId: number
  ownerName: string
  imageUrl: string | null
}

export interface GroupRoom {
  /** 6 位房码（易混字符剔除） */
  roomId: string
  /** 锁定档口：跨店加购直接拒绝 */
  shopId: number
  shopName: string
  leaderId: number
  leaderName: string
  members: GroupMember[]
  lines: GroupCartLine[]
  status: GroupRoomStatus
  /** 乐观比对版本：仅当远端版本更新才覆盖本地状态（无变化不重渲染） */
  version: number
  createdAt: string
  /** 关闭/完成时刻 */
  closedAt?: string | null
  /** 结算生成的订单 id（FINISHED 时写入） */
  orderId?: number | null
}

export interface GroupHistoryRecord {
  roomId: string
  shopName: string
  memberNames: string[]
  totalCents: number
  status: GroupRoomStatus
  createdAt: string
  orderId?: number | null
}

/** 加房校验结果（房间不存在/已关闭/已满员/超时/已是成员） */
export type JoinCheck =
  | { ok: true }
  | { ok: false; reason: 'ROOM_NOT_FOUND' | 'ROOM_CLOSED' | 'ROOM_FULL' | 'ROOM_TIMEOUT' }
  | { ok: true; alreadyMember: true }
