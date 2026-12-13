import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useRequest } from '@/api/useRequest'
import { getMerchantOrders } from '@/api/merchant'
import { usePolling } from '@/hooks/usePolling'
import { playAlertSound } from '@/hooks/useAlertSound'
import type { MerchantOrder } from '@/types/merchant'

const VOICE_KEY = 'campus_delivery_merchant_voice'

/**
 * 商家端状态（批次 B-1）。
 * - 订单列表按状态分组缓存；动作（接单/拒单/出餐）由页面调接口后触发 reload
 * - 5s 轮询（复用 usePolling：节流 + 页面隐藏暂停）；检测到新订单 id 时触发提示音
 * - 静音开关 localStorage 持久化
 */
export const useMerchantStore = defineStore('merchant', () => {
  const orders = ref<MerchantOrder[]>([])
  const activeStatus = ref('PENDING_ACCEPT')
  const loading = ref(false)
  const voiceEnabled = ref(localStorage.getItem(VOICE_KEY) !== 'off')
  /** 已见过的订单 id 集合（用于新单检测） */
  const seenOrderIds = ref<Set<number>>(new Set())
  /** 是否已初始化过（首轮加载不响铃） */
  const initialized = ref(false)

  const processingCount = computed(() => orders.value.length)

  function toggleVoice(): void {
    voiceEnabled.value = !voiceEnabled.value
    localStorage.setItem(VOICE_KEY, voiceEnabled.value ? 'on' : 'off')
  }

  const { run: runLoad, loading: requestLoading } = useRequest(getMerchantOrders, { manual: true })

  /** 加载当前状态订单列表；检测新单（数量/新 id）并触发提示音 */
  async function reload(): Promise<void> {
    loading.value = true
    const list = await runLoad({ status: activeStatus.value }, { silent: true })
    loading.value = false
    if (!list) return

    const before = seenOrderIds.value
    const next = new Set<number>()
    let hasNew = false
    for (const order of list) {
      next.add(order.id)
      if (initialized.value && !before.has(order.id)) hasNew = true
    }
    seenOrderIds.value = next
    orders.value = list
    initialized.value = true

    if (hasNew && voiceEnabled.value) {
      playAlertSound()
    }
  }

  function setStatus(status: string): void {
    activeStatus.value = status
    seenOrderIds.value = new Set(orders.value.map((o) => o.id))
    void reload()
  }

  // 5s 轮询（页面隐藏自动暂停）
  usePolling(() => void reload(), { intervalMs: 5_000 })

  return {
    orders,
    activeStatus,
    loading,
    requestLoading,
    voiceEnabled,
    processingCount,
    toggleVoice,
    reload,
    setStatus,
  }
})
