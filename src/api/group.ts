/**
 * 宿舍拼单接口（三期批次 C：真实接口切换点）。
 *
 * ⚠️ 后端无房间域（d1d8dd7 源码确认：无 group/room 相关端点）——
 * 当前实现委托本地 store（Pinia + localStorage 注册表 + BroadcastChannel 多标签同步）。
 *
 * TODO（已登记 docs/后端遗留待办清单.md #14）：
 * 后端补充房间域后，仅需替换本文件实现（页面/store 签名不变）：
 *   POST   /groups                        → 创建房间（shopId + 首行）→ { roomId }
 *   POST   /groups/{roomId}/join          → 加入房间
 *   GET    /groups/{roomId}               → 房间快照（含 version）
 *   PUT    /groups/{roomId}/lines         → 行级变更（含乐观 version）
 *   POST   /groups/{roomId}/settle        → leader 结算
 *   WS     /api/v1/ws/groups/{roomId}     → 实时推送（替代 BroadcastChannel）
 */
import { useGroupStore } from '@/store/group'
import type { GroupRoom } from '@/types/group'

export interface CreateGroupInput {
  shopId: number
  shopName: string
  lines: Array<{ skuId: number; skuName: string; priceCents: number; qty: number; imageUrl?: string | null }>
}

/** POST /groups（本地实现：创建房间并锁定 shopId） */
export async function createGroupRoom(input: CreateGroupInput): Promise<GroupRoom> {
  const store = useGroupStore()
  return store.createRoom(input.shopId, input.shopName, input.lines)
}

/** POST /groups/{roomId}/join（本地实现） */
export async function joinGroupRoom(
  roomId: string,
): Promise<{ ok: boolean; reason?: string }> {
  const store = useGroupStore()
  return store.joinRoom(roomId)
}

/** GET /groups/{roomId}（本地实现：打开房间） */
export async function getGroupRoom(
  roomId: string,
): Promise<{ ok: boolean; reason?: string }> {
  const store = useGroupStore()
  return store.openRoom(roomId)
}
