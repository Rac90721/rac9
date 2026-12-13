import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getMembership, purchaseMembership } from '@/api/membership'
import type { Membership } from '@/types/membership'

/**
 * 会员状态（批次 B-4，演示级）。
 * 状态由 api/membership（localStorage）持久化；购买后刷新；到期自动降级 EXPIRED。
 */
export const useMembershipStore = defineStore('membership', () => {
  const membership = ref<Membership>({ status: 'NONE' })
  const loaded = ref(false)
  const purchasing = ref(false)

  const isActive = computed(
    () => membership.value.status === 'ACTIVE' && (membership.value.expireAt ?? '') !== '',
  )

  /** 到期时间（展示用） */
  const expireText = computed(() => membership.value.expireAt ?? '')

  async function load(): Promise<void> {
    membership.value = await getMembership()
    // 到期自动降级（mock 层不自动处理，store 兜底）
    if (membership.value.status === 'ACTIVE' && membership.value.expireAt) {
      const expire = new Date(membership.value.expireAt)
      if (expire.getTime() < Date.now()) {
        membership.value = { status: 'EXPIRED', expireAt: membership.value.expireAt }
      }
    }
    loaded.value = true
  }

  async function purchase(planId: number): Promise<boolean> {
    if (purchasing.value) return false
    purchasing.value = true
    try {
      const result = await purchaseMembership(planId)
      membership.value = { status: result.status, expireAt: result.expireAt, planId }
      return true
    } finally {
      purchasing.value = false
    }
  }

  return { membership, loaded, purchasing, isActive, expireText, load, purchase }
})
