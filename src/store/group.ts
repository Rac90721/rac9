import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useUserStore } from '@/store/user'
import { useMessageStore } from '@/store/message'
import { usePolling } from '@/hooks/usePolling'
import {
  checkJoin,
  checkShopConflict,
  genRoomCode,
  groupTotalCents,
  isRoomTimedOut,
} from '@/utils/group'
import {
  GROUP_REGISTRY_MAX,
  type GroupHistoryRecord,
  type GroupRoom,
} from '@/types/group'

const ROOMS_KEY = 'campus_delivery_group_rooms'
const HISTORY_KEY_PREFIX = 'campus_delivery_group_history'
const CHANNEL_NAME = 'campus_delivery_group_sync'

export function groupHistoryKeyOf(userId: number): string {
  return `${HISTORY_KEY_PREFIX}_${userId}`
}

function readRegistry(): GroupRoom[] {
  try {
    const raw = localStorage.getItem(ROOMS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (r): r is GroupRoom =>
        typeof r === 'object' && r !== null && typeof (r as GroupRoom).roomId === 'string',
    )
  } catch {
    return []
  }
}

function writeRegistry(rooms: GroupRoom[]): void {
  localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms.slice(0, GROUP_REGISTRY_MAX)))
}

function readHistory(key: string): GroupHistoryRecord[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as GroupHistoryRecord[]) : []
  } catch {
    return []
  }
}

/**
 * 宿舍拼单 store（三期批次 C）。
 *
 * 同步机制（后端无房间接口 → 演示级，欠债 #14）：
 * - 活动房间注册表存 localStorage（多标签共享）；
 * - 写路径：更新注册表 + BroadcastChannel 广播（同浏览器实时）；
 * - 读路径：BroadcastChannel 消息 + window storage 事件 + 2s 轮询兜底（三者任一命中即刷新）；
 * - 房间带 version 乐观比对：仅当远端版本更新才覆盖本地（无变化不重渲染）。
 *
 * 断网/单页可用：localStorage 即数据源，无网络依赖。
 */
export const useGroupStore = defineStore('group', () => {
  const userStore = useUserStore()

  /** 当前房间（本端展示态） */
  const room = ref<GroupRoom | null>(null)
  /** 本端已见版本（乐观比对） */
  const seenVersion = ref(0)
  /** 历史拼单记录（按 userId 隔离持久化，上限 50） */
  const historyRecords = ref<GroupHistoryRecord[]>([])
  /** v6：我在进行中的拼单房间（OPEN / SETTLING，按创建时间倒序） */
  const myRooms = ref<GroupRoom[]>([])

  function refreshMyRooms(): void {
    const me = userStore.userInfo?.userId ?? 0
    myRooms.value = readRegistry()
      .filter(
        (r) =>
          ['OPEN', 'SETTLING'].includes(r.status) &&
          (r.leaderId === me || r.members.some((m) => m.userId === me)),
      )
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  }

  let channel: BroadcastChannel | null = null
  let currentHistoryKey: string | null = null
  /** 通道/监听器/轮询只注册一次（initSync 幂等） */
  let syncReady = false

  // ---------- 持久化与同步 ----------

  function historyKeyOfCurrentUser(): string | null {
    const userId = userStore.userInfo?.userId
    return userId !== null && userId !== undefined ? groupHistoryKeyOf(userId) : null
  }

  function loadHistoryForCurrentUser(): void {
    currentHistoryKey = historyKeyOfCurrentUser()
    historyRecords.value = currentHistoryKey ? readHistory(currentHistoryKey) : []
  }

  function persistHistory(): void {
    if (!currentHistoryKey) return
    localStorage.setItem(currentHistoryKey, JSON.stringify(historyRecords.value.slice(0, 50)))
  }

  /** 写注册表 + 广播（同标签不触发 storage 事件，靠 channel 与轮询兜底） */
  function syncRegistry(next: GroupRoom): void {
    const rooms = readRegistry()
    const index = rooms.findIndex((r) => r.roomId === next.roomId)
    if (index >= 0) rooms[index] = next
    else rooms.unshift(next)
    writeRegistry(rooms)
    channel?.postMessage({ roomId: next.roomId, version: next.version })
  }

  /** 版本自增并落库 */
  function bump(next: GroupRoom): GroupRoom {
    next.version += 1
    syncRegistry(next)
    if (room.value?.roomId === next.roomId) {
      room.value = next
      seenVersion.value = next.version
    }
    refreshMyRooms()
    return next
  }

  /** 从注册表重载当前房间（version 乐观比对：旧版本不覆盖新状态） */
  function reloadRoom(roomId: string): void {
    const found = readRegistry().find((r) => r.roomId === roomId) ?? null
    if (!found) {
      if (room.value?.roomId === roomId) {
        room.value = null
        seenVersion.value = 0
      }
      return
    }
    if (room.value?.roomId !== roomId || found.version > seenVersion.value) {
      room.value = found
      seenVersion.value = found.version
    }
  }

  /** 初始化同步通道（store 首次实例化时调用一次） */
  function initSync(): void {
    // 通道/监听/轮询仅注册一次（重复调用幂等）
    if (!syncReady) {
      syncReady = true
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(CHANNEL_NAME)
        channel.onmessage = (event: MessageEvent<{ roomId: string; version: number }>) => {
          const msg = event.data
          if (msg && typeof msg.roomId === 'string' && typeof msg.version === 'number') {
            // 远端版本不高于本端已见版本 → 跳过（不重渲染）
            if (room.value?.roomId === msg.roomId && msg.version <= seenVersion.value) return
            reloadRoom(msg.roomId)
          }
        }
      }
      if (typeof window !== 'undefined') {
        window.addEventListener('storage', (event) => {
          if (event.key !== ROOMS_KEY) return
          const roomId = room.value?.roomId
          if (roomId) reloadRoom(roomId)
        })
      }
      // 2s 轮询兜底：storage/广播事件丢失时仍能收敛
      usePolling(() => {
        const roomId = room.value?.roomId
        if (roomId) reloadRoom(roomId)
      }, { intervalMs: 2_000 })
    }
    // 每次调用都重载历史（多标签页可能在他页写入新记录）
    loadHistoryForCurrentUser()
    refreshMyRooms()
  }

  // ---------- 房间动作 ----------

  function currentUser(): { userId: number; nickname: string } {
    const info = userStore.userInfo
    return {
      userId: info?.userId ?? 0,
      nickname: info?.nickname || `同学${info?.userId ?? '?'}`,
    }
  }

  /** 发起拼单：以个人购物车行创建房间（锁定 shopId），返回房码 */
  function createRoom(
    shopId: number,
    shopName: string,
    lines: Array<{ skuId: number; skuName: string; priceCents: number; qty: number; imageUrl?: string | null }>,
  ): GroupRoom {
    const me = currentUser()
    const now = new Date().toISOString()
    const room: GroupRoom = {
      roomId: genRoomCode(),
      shopId,
      shopName,
      leaderId: me.userId,
      leaderName: me.nickname,
      members: [{ userId: me.userId, nickname: me.nickname, joinedAt: now, isLeader: true }],
      lines: lines.map((l) => ({
        skuId: l.skuId,
        skuName: l.skuName,
        priceCents: l.priceCents,
        qty: l.qty,
        ownerUserId: me.userId,
        ownerName: me.nickname,
        imageUrl: l.imageUrl ?? null,
      })),
      status: 'OPEN',
      version: 0,
      createdAt: now,
      closedAt: null,
      orderId: null,
    }
    bump(room)
    return room
  }

  /** 加入拼单（新成员或已是成员直进）；失败返回错误原因 */
  function joinRoom(roomId: string): { ok: boolean; reason?: string } {
    const found = readRegistry().find((r) => r.roomId === roomId) ?? null
    const me = currentUser()
    const check = checkJoin(found, me.userId)
    if (!check.ok) {
      // 房间存在但超时 → 本地标记关闭（leader 视角也会惰性关闭）
      if (check.reason === 'ROOM_TIMEOUT' && found) {
        found.status = 'CLOSED'
        bump(found)
      }
      return { ok: false, reason: check.reason }
    }
    room.value = found
    seenVersion.value = found.version
    if (!check.alreadyMember) {
      found.members.push({ userId: me.userId, nickname: me.nickname, joinedAt: new Date().toISOString(), isLeader: false })
      bump(found)
      // 四期 B：拼单邀请/加入通知 → 发起人消息中心（跨用户写入 + 去重）
      useMessageStore().pushTo(found.leaderId, {
        type: 'group',
        title: '拼单有新成员',
        body: `${me.nickname} 加入了你的拼单房间 ${found.roomId}`,
        link: `/student/group/${found.roomId}`,
        dedupeKey: `group-${found.roomId}-${me.userId}`,
      })
    }
    return { ok: true }
  }

  /** 打开房间（本端直接以注册表房间进入；不存在 → 错误） */
  function openRoom(roomId: string): { ok: boolean; reason?: string } {
    const found = readRegistry().find((r) => r.roomId === roomId) ?? null
    if (!found) return { ok: false, reason: 'ROOM_NOT_FOUND' }
    if (isRoomTimedOut(found)) {
      found.status = 'CLOSED'
      bump(found)
    }
    room.value = found
    seenVersion.value = found.version
    return { ok: true }
  }

  /** 加购（拼单模式：合并同 sku+owner 行；跨店拒绝） */
  function addLine(
    input: { skuId: number; skuName: string; priceCents: number; imageUrl?: string | null },
    qty = 1,
  ): 'ok' | 'SHOP_CONFLICT' | 'ROOM_CLOSED' {
    const current = room.value
    if (!current) return 'ok' // 无活动房间：由调用方走个人购物车
    if (current.status !== 'OPEN') return 'ROOM_CLOSED'
    const me = currentUser()
    const existing = current.lines.find((l) => l.skuId === input.skuId && l.ownerUserId === me.userId)
    if (existing) {
      existing.qty += qty
    } else {
      current.lines.push({
        skuId: input.skuId,
        skuName: input.skuName,
        priceCents: input.priceCents,
        qty,
        ownerUserId: me.userId,
        ownerName: me.nickname,
        imageUrl: input.imageUrl ?? null,
      })
    }
    bump(current)
    return 'ok'
  }

  /** 减购（仅自己的行）；qty 归零移除 */
  function minusLine(skuId: number): void {
    const current = room.value
    if (!current || current.status !== 'OPEN') return
    const me = currentUser()
    const line = current.lines.find((l) => l.skuId === skuId && l.ownerUserId === me.userId)
    if (!line) return
    line.qty -= 1
    if (line.qty <= 0) {
      current.lines = current.lines.filter((l) => l !== line)
    }
    bump(current)
  }

  /** 清行（leader 任意行 / 成员自己的行） */
  function removeLine(skuId: number, ownerUserId: number): void {
    const current = room.value
    if (!current || current.status !== 'OPEN') return
    const me = currentUser()
    const isLeader = current.leaderId === me.userId
    const line = current.lines.find((l) => l.skuId === skuId && l.ownerUserId === ownerUserId)
    if (!line) return
    if (!isLeader && line.ownerUserId !== me.userId) return
    current.lines = current.lines.filter((l) => l !== line)
    bump(current)
  }

  /** leader 发起结算：状态 → SETTLING */
  function settleRoom(): { ok: boolean; reason?: string } {
    const current = room.value
    if (!current) return { ok: false, reason: 'ROOM_NOT_FOUND' }
    if (current.leaderId !== currentUser().userId) return { ok: false, reason: 'NOT_LEADER' }
    if (current.status !== 'OPEN') return { ok: false, reason: 'ROOM_CLOSED' }
    if (current.lines.length === 0) return { ok: false, reason: 'EMPTY_CART' }
    current.status = 'SETTLING'
    bump(current)
    return { ok: true }
  }

  /** 支付成功：房间完成 + 历史记录 */
  function finishRoom(orderId: number): void {
    const current = room.value
    if (!current) return
    current.status = 'FINISHED'
    current.orderId = orderId
    current.closedAt = new Date().toISOString()
    bump(current)
    historyRecords.value = [
      {
        roomId: current.roomId,
        shopName: current.shopName,
        memberNames: current.members.map((m) => m.nickname),
        totalCents: groupTotalCents(current.lines),
        status: 'FINISHED',
        createdAt: current.createdAt,
        orderId,
      },
      ...historyRecords.value,
    ].slice(0, 50)
    persistHistory()
  }

  /** leader 关闭房间（未结算前可关闭） */
  function closeRoom(): { ok: boolean; reason?: string } {
    const current = room.value
    if (!current) return { ok: false, reason: 'ROOM_NOT_FOUND' }
    if (current.leaderId !== currentUser().userId) return { ok: false, reason: 'NOT_LEADER' }
    if (current.status !== 'OPEN' && current.status !== 'SETTLING') return { ok: false, reason: 'ROOM_CLOSED' }
    current.status = 'CLOSED'
    current.closedAt = new Date().toISOString()
    bump(current)
    historyRecords.value = [
      {
        roomId: current.roomId,
        shopName: current.shopName,
        memberNames: current.members.map((m) => m.nickname),
        totalCents: groupTotalCents(current.lines),
        status: 'CLOSED',
        createdAt: current.createdAt,
        orderId: null,
      },
      ...historyRecords.value,
    ].slice(0, 50)
    persistHistory()
    return { ok: true }
  }

  /** 成员退出（移除本人与本人商品行；leader 退出 = 关闭房间） */
  function leaveRoom(): void {
    const current = room.value
    if (!current) return
    const me = currentUser()
    if (current.leaderId === me.userId) {
      closeRoom()
      return
    }
    current.members = current.members.filter((m) => m.userId !== me.userId)
    current.lines = current.lines.filter((l) => l.ownerUserId !== me.userId)
    bump(current)
    room.value = null
    seenVersion.value = 0
  }

  /** 结算失败回退（SETTLING → OPEN，成员可继续操作） */
  function revertSettling(): void {
    const current = room.value
    if (!current || current.status !== 'SETTLING') return
    current.status = 'OPEN'
    bump(current)
  }

  // ---------- 派生 ----------

  const totalCents = computed(() => groupTotalCents(room.value?.lines ?? []))
  const currentUserId = computed(() => userStore.userInfo?.userId ?? 0)
  const isLeader = computed(
    () => room.value !== null && room.value.leaderId === currentUserId.value,
  )
  /** 当前用户是否已在房间内 */
  const isMember = computed(
    () => room.value !== null && room.value.members.some((m) => m.userId === currentUserId.value),
  )

  return {
    room,
    historyRecords,
    myRooms,
    refreshMyRooms,
    totalCents,
    currentUserId,
    isLeader,
    isMember,
    initSync,
    createRoom,
    joinRoom,
    openRoom,
    addLine,
    minusLine,
    removeLine,
    settleRoom,
    finishRoom,
    closeRoom,
    leaveRoom,
    revertSettling,
    checkShopConflict,
  }
})
