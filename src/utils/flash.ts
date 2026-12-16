/**
 * 秒杀库存纯函数（四期 C，可单测）。
 */
import type { FlashSaleItem } from '@/types/home'

/** 剩余库存（负数/脏数据钳位为 0） */
export function flashRemainingOf(item: FlashSaleItem): number {
  const total = Math.max(0, Math.floor(item.totalStock))
  const sold = Math.max(0, Math.floor(item.soldCount))
  return Math.max(0, total - sold)
}

/** 已抢进度 0~1（无库存/脏数据返回 1） */
export function flashProgressOf(item: FlashSaleItem): number {
  const total = Math.max(0, Math.floor(item.totalStock))
  if (total === 0) return 1
  return Math.min(1, Math.max(0, Math.floor(item.soldCount)) / total)
}

/** 是否售罄（防超卖判定：剩余为 0） */
export function isFlashSoldOut(item: FlashSaleItem): boolean {
  return flashRemainingOf(item) <= 0
}
