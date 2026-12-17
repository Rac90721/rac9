/**
 * 页面滚动锁薄封装（基于 VueUse useScrollLock）。
 *
 * 背景：Vant 4 的 van-popup / van-action-sheet 默认自带 lock-scroll（只加
 * 只给 body 挂 `van-overflow-hidden` class），本项目所有自研弹层
 * （DeliveryPointSheet / CartPopup / MenuSkuPopup）基于 van-popup，
 * 弹层场景的底层滚动锁定已由 Vant 处理。
 * 本 hook 用于**非弹层场景**：结算页提交中锁定整页、菜单页左右滚动容器互斥等。
 *
 * 用法：
 *   const locked = ref(false)
 *   usePageScrollLock(locked)
 *   // 提交中：locked.value = true；结束：locked.value = false（卸载自动解锁）
 *
 * v5 F5 修复：`useScrollLock` 的第一个参数是 **目标元素**（或元素 ref），
 * 不是"是否锁定"的布尔 ref。旧实现把 `Ref<boolean>` 当元素传入，提交订单一刻
 * `locked=true` 后 VueUse 会对 `true.style.overflow` 取值 → 抛
 * "Cannot read properties of undefined (reading 'overflow')"（点单链路 console 红字根因）。
 * 正确姿势：元素固定为 document.body，用返回的 isLocked ref 作为开关。
 */
import { useScrollLock } from '@vueuse/core'
import { onUnmounted, watch, type Ref } from 'vue'

export function usePageScrollLock(locked: Ref<boolean>): void {
  const isLocked = useScrollLock(document.body)

  watch(
    locked,
    (value) => {
      isLocked.value = value
    },
    { immediate: true },
  )

  onUnmounted(() => {
    isLocked.value = false
  })
}
