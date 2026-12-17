<template>
  <div class="coupons-page">
    <van-nav-bar title="我的优惠券" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 三 Tab：可领取 / 已领取未使用 / 已使用已过期 -->
    <van-tabs v-model:active="activeTab" sticky offset-top="46">
      <van-tab title="可领取" />
      <van-tab title="未使用" />
      <van-tab title="已使用/已过期" />
    </van-tabs>

    <LoadingSkeleton v-if="loading" type="list" :rows="4" />
    <AppState
      v-else-if="visibleCoupons.length === 0"
      type="empty"
      illustration="cart"
      title="暂无优惠券"
      description="去神券中心领几张，下单更划算"
    />

    <!-- 券卡片：左金额/折扣 + 右条件/有效期/按钮 -->
    <div v-else class="coupons-page__list">
      <div
        v-for="coupon in visibleCoupons"
        :key="coupon.id"
        class="coupon-card"
        :class="{ 'coupon-card--disabled': !isActive(coupon) }"
      >
        <div class="coupon-card__left">
          <div class="coupon-card__amount">
            <Money :cents="coupon.amountCents" size="lg" precision="0" color="price" />
          </div>
          <div class="coupon-card__threshold">
            {{ coupon.minOrderCents > 0 ? `满${coupon.minOrderCents / 100}元可用` : '无门槛' }}
          </div>
        </div>
        <div class="coupon-card__right">
          <div class="coupon-card__name">{{ coupon.name }}</div>
          <div class="coupon-card__meta">
            <span>有效期至 {{ coupon.expireDate }}</span>
            <span v-if="coupon.shopId === null">全场通用</span>
          </div>
        </div>
        <div class="coupon-card__action">
          <van-button
            v-if="coupon.status === 'AVAILABLE'"
            size="small"
            type="primary"
            round
            :loading="claimingId === coupon.id"
            @click="onClaim(coupon)"
          >
            立即领取
          </van-button>
          <van-button v-else-if="coupon.status === 'OWNED'" size="small" plain type="primary" round @click="goHome">
            去使用
          </van-button>
          <span v-else class="coupon-card__used">已使用</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { showToast } from 'vant'
import { claimCoupon, getCoupons } from '@/api/coupon'
import { useMessageStore } from '@/store/message'
import { AppState, LoadingSkeleton, Money } from '@/components'
import type { Coupon } from '@/types/coupon'

const messageStore = useMessageStore()

const router = useRouter()

const activeTab = ref(0)
const coupons = ref<Coupon[]>([])
const loading = ref(true)
const claimingId = ref<number | null>(null)

async function loadCoupons(): Promise<void> {
  loading.value = true
  try {
    const result = await getCoupons()
    coupons.value = result.coupons
    detectExpiringCoupons(result.coupons)
  } finally {
    loading.value = false
  }
}

// ---------- 四期 B：券到期提醒 → 消息中心（≤3 天到期，按券 id 去重） ----------
function detectExpiringCoupons(list: Coupon[]): void {
  const now = dayjs().startOf('day')
  for (const coupon of list) {
    if (coupon.status !== 'OWNED') continue
    const expire = dayjs(coupon.expireDate)
    const daysLeft = expire.diff(now, 'day')
    if (daysLeft < 0 || daysLeft > 3) continue
    messageStore.push({
      type: 'coupon',
      title: '优惠券即将到期',
      body: `「${coupon.name}」${daysLeft === 0 ? '今天' : `${daysLeft} 天后`}到期，记得使用`,
      link: '/student/user/coupons',
      dedupeKey: `coupon-expire-${coupon.id}-${coupon.expireDate}`,
    })
  }
}

const visibleCoupons = computed<Coupon[]>(() => {
  switch (activeTab.value) {
    case 0:
      return coupons.value.filter((c) => c.status === 'AVAILABLE')
    case 1:
      return coupons.value.filter((c) => c.status === 'OWNED')
    default:
      return coupons.value.filter((c) => c.status === 'USED' || c.status === 'EXPIRED')
  }
})

function isActive(coupon: Coupon): boolean {
  return coupon.status === 'AVAILABLE' || coupon.status === 'OWNED'
}

async function onClaim(coupon: Coupon): Promise<void> {
  if (claimingId.value !== null) return
  claimingId.value = coupon.id
  try {
    await claimCoupon(coupon.id)
    showToast('领取成功')
    void loadCoupons()
  } catch {
    // 错误已由 request 层 Toast（如「券已抢光」）
  } finally {
    claimingId.value = null
  }
}

function goHome(): void {
  void router.replace('/student/home')
}

function goBack(): void {
  void router.back()
}

onMounted(() => {
  void loadCoupons()
})
</script>

<style scoped lang="scss">
.coupons-page {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  &__list {
    padding: var(--app-space-2) var(--app-space-3) 0;
  }
}

.coupon-card {
  display: flex;
  align-items: center;
  padding: var(--app-space-3) var(--app-space-4);
  margin-bottom: var(--app-space-2);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-lg);

  &--disabled {
    filter: grayscale(0.9);
    opacity: 0.65;
  }

  &__left {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 84px;
    flex-shrink: 0;
    padding-right: var(--app-space-3);
    border-right: 1px dashed var(--app-color-border);
  }

  &__amount {
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__threshold {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__right {
    flex: 1;
    min-width: 0;
    margin-left: var(--app-space-3);
  }

  &__name {
    margin-bottom: 2px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__meta {
    display: flex;
    flex-direction: column;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__action {
    flex-shrink: 0;
    margin-left: var(--app-space-2);
  }

  &__used {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }
}
</style>
