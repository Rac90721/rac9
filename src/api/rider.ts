/**
 * 骑手端接口（四期 A：真实后端 rider 域全量对接）。
 * 鉴权：RIDER token（后端从会话取 riderId 自动归属本人）。
 * - getRiderTasks / getRiderTaskDetail / riderTaskAction / reportRiderLocation：真实接口
 * - getRiderEarnings：后端暂无收入接口 → 演示级本地聚合（api 签名预留，待办 #15）
 */
import { get, post } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type {
  RiderActionInput,
  RiderEarnings,
  RiderLocationInput,
  RiderTaskDetail,
  RiderTaskListItem,
} from '@/types/rider'

/** GET /rider/tasks：我的活动任务（ASSIGNED/ACCEPTED/PICKED_UP） */
export function getRiderTasks(options?: RequestOptions): Promise<{ tasks: RiderTaskListItem[] }> {
  return get<{ tasks: RiderTaskListItem[] }>(API.RIDER_TASKS, undefined, options)
}

/** GET /rider/tasks/{id}：任务详情（取件码/收货码永不下发） */
export function getRiderTaskDetail(
  taskId: number,
  options?: RequestOptions,
): Promise<RiderTaskDetail> {
  return get<RiderTaskDetail>(API.riderTask(taskId), undefined, options)
}

/** POST /rider/tasks/{id}/actions：ACCEPT/REJECT/PICKUP(pickupCode)/DELIVER(recvCode)/REPORT_ISSUE */
export function riderTaskAction(
  taskId: number,
  body: RiderActionInput,
  options?: RequestOptions,
): Promise<{ taskId: number; status: string }> {
  return post<{ taskId: number; status: string }>(API.riderTaskActions(taskId), body, options)
}

/** POST /rider/tasks/{id}/locations：位置上报（seq 单调，采样时间毫秒） */
export function reportRiderLocation(
  taskId: number,
  body: RiderLocationInput,
  options?: RequestOptions,
): Promise<{ accepted: boolean }> {
  return post<{ accepted: boolean }>(API.riderTaskLocations(taskId), body, options)
}

/**
 * GET 骑手收入统计（演示级本地实现）。
 * TODO（待办 #15）：后端收入接口落地后仅替换本文件实现。
 */
export async function getRiderEarnings(): Promise<RiderEarnings> {
  const { useRiderStore } = await import('@/store/rider')
  return useRiderStore().earnings
}
