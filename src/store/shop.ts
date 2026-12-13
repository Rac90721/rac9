import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getShopList } from '@/api/browse'

/**
 * 门店名称缓存（订单列表/详情只有 shopId，无 shop_name——数据字典 §5.4 适配方案）。
 * 首次使用时拉一次 GET /shops（匿名接口）建 Map；失败可重试。
 */
export const useShopStore = defineStore('shop', () => {
  const map = ref<
    Record<number, { name: string; phone?: string | null; lng?: number | null; lat?: number | null }>
  >({})
  const loaded = ref(false)

  async function ensureLoaded(): Promise<void> {
    if (loaded.value) return
    try {
      const list = await getShopList(undefined, { silent: true })
      const next: Record<number, { name: string; phone?: string | null; lng?: number | null; lat?: number | null }> = {}
      for (const shop of list) {
        next[shop.id] = { name: shop.name, phone: shop.phone ?? null, lng: shop.lng ?? null, lat: shop.lat ?? null }
      }
      map.value = next
      loaded.value = true
    } catch {
      // 静默失败：下次调用重试
    }
  }

  /** 档口名；未加载/未知 id 返回 undefined（调用方降级展示） */
  function nameOf(shopId: number): string | undefined {
    return map.value[shopId]?.name
  }

  /** 档口电话（V3 shop.phone）；未加载/未知/为空返回 null（调用方降级处理） */
  function phoneOf(shopId: number): string | null {
    return map.value[shopId]?.phone ?? null
  }

  /** 档口坐标（V3 shop.lng/lat，批次 B-3 地图起点）；未知/为空返回 null */
  function lngLatOf(shopId: number): { lng: number; lat: number } | null {
    const shop = map.value[shopId]
    if (!shop || shop.lng === null || shop.lng === undefined || shop.lat === null || shop.lat === undefined) {
      return null
    }
    return { lng: shop.lng, lat: shop.lat }
  }

  return { map, loaded, ensureLoaded, nameOf, phoneOf, lngLatOf }
})
