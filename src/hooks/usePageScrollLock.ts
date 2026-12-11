import { useScrollLock } from '@vueuse/core'
import { onUnmounted, type Ref } from 'vue'

/**
 * 页面滚动锁薄封装（基于 VueUse useScrollLock）。
 *
 * 背景：Vant 4 的 van-popup / van-action-sheet 默认自带 lock-scroll，
 * 本项目所有自研弹层（DeliveryPointSheet / CartPopup / MenuSkuPopup）基于 van-popup，
 * 弹层场景的底层滚动锁定已由 Vant 处理。
 * 本 hook 用于**非弹层场景**：结算页提交中锁定整页、菜单页左右滚动容器互斥等。
 *
 * 用法：
 *   const locked = ref(false)
 *   usePageScrollLock(locked)
 *   // 提交中：locked.value = true；结束：locked.value = false（卸载自动解锁）
 */
export function usePageScrollLock(locked: Ref<boolean>): void {
  const isLocked = useScrollLock(locked)

  onUnmounted(() => {
    isLocked.value = false
  })
}
