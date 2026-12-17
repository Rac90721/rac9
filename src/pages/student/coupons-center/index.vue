<template>
  <div class="coupons-center">
    <!-- 顶部：签到领红包（渐变头 + 金币掉落动画） -->
    <div class="coupons-center__hero">
      <div class="coupons-center__hero-left">
        <div class="coupons-center__coin">
          <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round">
            <circle cx="12" cy="12" r="9" fill="rgba(255,255,255,0.25)" />
            <text x="12" y="16" text-anchor="middle" font-size="11" fill="#fff" stroke="none">¥</text>
          </svg>
        </div>
        <div class="coupons-center__hero-text">
          <div class="coupons-center__hero-title">{{ signed ? `已连续签到 ${signState.streak} 天` : '签到领红包' }}</div>
          <div class="coupons-center__hero-sub">每日签到 · 红包雨等你来</div>
        </div>
      </div>
      <button
        class="coupons-center__sign"
        :class="{ 'coupons-center__sign--signed': signed }"
        type="button"
        :disabled="signed"
        @click="onSign"
      >
        {{ signed ? '今日已签到' : '立即签到' }}
      </button>
      <!-- 金币掉落粒子 -->
      <span
        v-for="coin in fallingCoins"
        :key="coin.id"
        class="coupons-center__falling-coin"
        :style="{ left: `${coin.x}%`, animationDelay: `${coin.delay}ms` }"
      >
        ¥
      </span>
    </div>

    <!-- 签到日历（四期 C：月历视图 + 连续天数 + 漏签提示） -->
    <SigninCalendar :state="signState" />

    <!-- 疯狂抢券区 -->
    <div class="coupons-center__section">
      <div class="coupons-center__section-head">
        <span class="coupons-center__section-title">🔥 疯狂抢券</span>
        <span class="coupons-center__section-hint">数量有限，先到先得</span>
      </div>

      <van-loading v-if="loading" class="coupons-center__loading" color="var(--app-color-primary)">
        券加载中…
      </van-loading>
      <AppState
        v-else-if="availableCoupons.length === 0"
        type="empty"
        illustration="cart"
        title="今日券已抢光"
        description="明天早点来，神券每天 10:00 补货"
      />
      <div v-else class="coupons-center__list">
        <div
          v-for="coupon in availableCoupons"
          :key="coupon.id"
          class="coupons-center__coupon"
          :class="{ 'coupons-center__coupon--claimed': claimingId === coupon.id }"
        >
          <div class="coupons-center__coupon-left">
            <Money :cents="coupon.amountCents" size="lg" precision="0" color="price" />
            <span class="coupons-center__coupon-threshold">
              {{ coupon.minOrderCents > 0 ? `满 ${coupon.minOrderCents / 100} 元可用` : '无门槛' }}
            </span>
          </div>
          <div class="coupons-center__coupon-mid">
            <div class="coupons-center__coupon-name">{{ coupon.name }}</div>
            <div class="coupons-center__coupon-expire">有效期至 {{ coupon.expireDate }}</div>
          </div>
          <button
            class="coupons-center__claim"
            type="button"
            :loading="claimingId === coupon.id"
            @click="onClaim(coupon)"
          >
            {{ claimingId === coupon.id ? '领取中' : '立即抢' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import dayjs from 'dayjs'
import { showToast } from 'vant'
import { claimCoupon, getCoupons } from '@/api/coupon'
import { useUserStore } from '@/store/user'
import { canSignToday, readSignState, signinKeyOf, signToday } from '@/utils/signin'
import { AppState, Money, SigninCalendar } from '@/components'
import type { Coupon } from '@/types/coupon'

// ---------- 签到（四期 C：按 userId 隔离 + 签到日历） ----------
const userStore = useUserStore()
const signinKey = computed(() => signinKeyOf(userStore.userInfo?.userId ?? null))
const signState = ref(readSignState(signinKey.value))
const signed = computed(() => !canSignToday(signState.value))

interface FallingCoin {
  id: number
  x: number
  delay: number
}
const fallingCoins = ref<FallingCoin[]>([])
let coinSeq = 0

function onSign(): void {
  signState.value = signToday(signState.value, dayjs().format('YYYY-MM-DD'), signinKey.value)
  showToast(`签到成功！已连续 ${signState.value.streak} 天`)
  // 金币掉落粒子（12 枚，随机横位与延时，CSS 动画结束后清理）
  const coins: FallingCoin[] = Array.from({ length: 12 }, () => ({
    id: ++coinSeq,
    x: 5 + Math.random() * 90,
    delay: Math.random() * 600,
  }))
  fallingCoins.value = coins
  setTimeout(() => {
    fallingCoins.value = []
  }, 2200)
}

// ---------- 抢券 ----------
const coupons = ref<Coupon[]>([])
const loading = ref(true)
const claimingId = ref<number | null>(null)

const availableCoupons = computed(() => coupons.value.filter((c) => c.status === 'AVAILABLE'))

async function loadCoupons(): Promise<void> {
  loading.value = true
  const result = await getCoupons()
  coupons.value = result.coupons
  loading.value = false
}

async function onClaim(coupon: Coupon): Promise<void> {
  if (claimingId.value !== null) return
  claimingId.value = coupon.id
  try {
    await claimCoupon(coupon.id)
    showToast('领取成功，已放入「我的优惠券」')
    await loadCoupons()
  } catch {
    // 错误已由 request 层 Toast（如「券已抢光」）
  } finally {
    claimingId.value = null
  }
}

onMounted(() => {
  void loadCoupons()
})
</script>

<style scoped lang="scss">
.coupons-center {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  &__hero {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-5) var(--app-space-4);
    background: linear-gradient(120deg, #ff6b35, #ff9f43);
    overflow: hidden;
  }

  &__hero-left {
    display: flex;
    align-items: center;
  }

  &__coin {
    width: 46px;
    height: 46px;
    margin-right: var(--app-space-3);

    svg {
      width: 100%;
      height: 100%;
    }
  }

  &__hero-title {
    color: #fff;
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__hero-sub {
    margin-top: 2px;
    color: rgba(255, 255, 255, 0.8);
    font-size: var(--app-font-xs);
  }

  &__sign {
    padding: 9px 20px;
    border: none;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-primary);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-bold);
    background: #fff;
    cursor: pointer;
    transition: transform 0.15s ease;

    &:active {
      transform: scale(0.92);
    }

    &--signed {
      color: rgba(255, 255, 255, 0.9);
      background: rgba(255, 255, 255, 0.25);
      cursor: default;
    }
  }

  // 金币掉落粒子（签到动画）
  &__falling-coin {
    position: absolute;
    top: -20px;
    color: #ffd796;
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
    animation: coin-fall 1.6s ease-in forwards;
    pointer-events: none;
  }

  &__section {
    padding: var(--app-space-4);
  }

  &__section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
  }

  &__section-title {
    color: var(--app-color-text-title);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__section-hint {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: var(--app-space-6) 0;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: var(--app-space-3);
  }

  &__coupon {
    display: flex;
    align-items: center;
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
    transition: opacity 0.3s ease;

    &--claimed {
      opacity: 0.55;
    }
  }

  &__coupon-left {
    display: flex;
    width: 86px;
    flex-shrink: 0;
    flex-direction: column;
    align-items: center;
    padding-right: var(--app-space-3);
    border-right: 1px dashed var(--app-color-border);
  }

  &__coupon-threshold {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__coupon-mid {
    flex: 1;
    min-width: 0;
    margin-left: var(--app-space-3);
  }

  &__coupon-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__coupon-expire {
    margin-top: 2px;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__claim {
    flex-shrink: 0;
    padding: 7px 16px;
    border: none;
    border-radius: var(--app-radius-xl);
    color: #fff;
    font-size: var(--app-font-sm);
    background: var(--app-color-primary);
    cursor: pointer;
    transition: transform 0.15s ease;

    &:active {
      transform: scale(0.9);
    }
  }
}

@keyframes coin-fall {
  0% {
    transform: translateY(0) rotate(0deg);
    opacity: 1;
  }

  100% {
    transform: translateY(200px) rotate(360deg);
    opacity: 0;
  }
}
</style>
