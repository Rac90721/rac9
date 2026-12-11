import { defineStore } from 'pinia'
import { ref } from 'vue'
import { FulfillType } from '@/constants/enums'

/**
 * 首页用户偏好：选中的交付点、取餐方式（localStorage 持久化）。
 * 自取（SELF_PICKUP）后端未实现，UI 上禁用，此处仅允许 DELIVERY。
 */
const POINT_KEY = 'campus_delivery_point_id'

function readPointId(): number | null {
  const raw = localStorage.getItem(POINT_KEY)
  const n = raw === null ? NaN : Number(raw)
  return Number.isInteger(n) && n > 0 ? n : null
}

export const useHomeStore = defineStore('home', () => {
  const selectedPointId = ref<number | null>(readPointId())
  const fulfillType = ref<FulfillType>(FulfillType.DELIVERY)

  function selectPoint(id: number): void {
    selectedPointId.value = id
    localStorage.setItem(POINT_KEY, String(id))
  }

  return { selectedPointId, fulfillType, selectPoint }
})
