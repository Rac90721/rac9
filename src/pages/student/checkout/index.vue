<template>
  <div class="checkout-page">
    <van-nav-bar title="收银台" left-arrow fixed placeholder @click-left="goBack" />

    <LoadingSkeleton v-if="showSkeleton" type="detail" />
    <AppState
      v-else-if="showError"
      type="error"
      description="网络异常，请检查网络连接"
      action-text="重新加载"
      @retry="refresh"
    />

    <template v-else-if="detail">
      <!-- 顶部：倒计时（复用 useCountdown；绝对时间差值计算，页面隐藏恢复自动校正） -->
      <div class="checkout-page__head">
        <span class="checkout-page__head-label">支付剩余时间</span>
        <span
          class="checkout-page__countdown"
          :class="{ 'checkout-page__countdown--urgent': remaining < 60 && !expired }"
        >
          {{ countdownText }}
        </span>
        <span v-if="expired" class="checkout-page__expired-badge">已超时</span>
      </div>

      <!-- 中部：金额 + 订单号 -->
      <div class="checkout-page__amount-card">
        <div class="checkout-page__amount-label">支付金额</div>
        <div class="checkout-page__amount">{{ formatCents(detail.order.totalCents, { showSymbol: false }) }}</div>
        <div class="checkout-page__order-no">订单号 {{ detail.order.orderNo }}</div>
      </div>

      <!-- 支付方式列表（均为 Mock 演示状态） -->
      <van-cell-group inset title="支付方式">
        <van-cell
          v-for="method in payMethods"
          :key="method.key"
          clickable
          :title="method.text"
          @click="selectedChannel = method.key"
        >
          <template #icon>
            <van-icon :name="method.icon" class="checkout-page__pay-icon" :color="method.color" />
          </template>
          <template #label>
            <span class="checkout-page__mock-tag">Mock 演示</span>
          </template>
          <template #right-icon>
            <van-icon
              :name="selectedChannel === method.key ? 'checked' : 'circle'"
              :color="selectedChannel === method.key ? 'var(--app-color-primary)' : 'var(--app-color-text-4)'"
            />
          </template>
        </van-cell>
      </van-cell-group>

      <!-- 超时提示区 -->
      <div v-if="expired" class="checkout-page__expired-tip">
        <van-notice-bar
          left-icon="warning-o"
          text="订单已超时，后端将自动关闭；可手动取消释放占用后重新下单"
          color="var(--app-color-danger)"
          background="var(--app-color-danger-soft)"
        />
      </div>

      <!-- 底部操作 -->
      <BottomBar>
        <div class="checkout-page__bar-left">
          <button class="checkout-page__cancel-link" type="button" @click="onCancel">
            取消订单
          </button>
        </div>
        <template #right>
          <template v-if="expired">
            <van-button plain round @click="goHome">返回首页</van-button>
            <van-button type="primary" round class="checkout-page__bar-btn" @click="goReorder">
              重新下单
            </van-button>
          </template>
          <van-button
            v-else
            type="primary"
            round
            block
            :loading="paying"
            :disabled="paying"
            @click="onPay"
          >
            {{ paying ? '支付中…' : '确认支付' }}
          </van-button>
        </template>
      </BottomBar>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useRequest } from '@/api/useRequest'
import { getOrderDetail, cancelOrder } from '@/api/order'
import { useCountdown } from '@/hooks/useCountdown'
import { usePay } from '@/hooks/usePay'
import { useCartStore } from '@/store/cart'
import { useLevelStore } from '@/store/level'
import { canPayOrder } from '@/constants/enums'
import { formatCents } from '@/utils/format'
import { errorMessage } from '@/utils/error'
import { AppState, BottomBar, LoadingSkeleton } from '@/components'
import type { PayChannelChoice } from '@/types/payment'

const route = useRoute()
const router = useRouter()
const cart = useCartStore()
const levelStore = useLevelStore()

const orderId = computed(() => Number(route.params.orderId))

// ---------- 订单信息 ----------
const { data: detail, loading, error, refresh } = useRequest(getOrderDetail, {
  defaultParams: () => [orderId.value],
  refreshDeps: [orderId],
})

const showSkeleton = computed(() => loading.value && !detail.value)
const showError = computed(() => error.value !== null && !detail.value)

// 非待支付状态进入：提示并跳详情（已支付/已关闭等）
// 守卫：仅在收银台路由上生效（防止支付成功后路由已切换、params 变化导致的 NaN 跳转）
watch(
  () => detail.value?.order.status,
  (status) => {
    if (status !== undefined && !canPayOrder(status)) {
      if (!route.path.startsWith('/student/pay/')) return
      showToast('订单状态已变化')
      void router.replace(`/student/order-detail/${orderId.value}`)
    }
  },
)

// ---------- 倒计时（复用 useCountdown；要求 4：隐藏不暂停、恢复自动校正） ----------
const payDeadline = computed(() => {
  if (!detail.value || !canPayOrder(detail.value.order.status)) return undefined
  return detail.value.order.payDeadline
})
const { text: countdownText, remainingMs, expired } = useCountdown(payDeadline)
const remaining = computed(() => Math.floor(remainingMs.value / 1000))

// ---------- 支付方式 ----------
const payMethods: Array<{ key: PayChannelChoice; text: string; icon: string; color: string }> = [
  { key: 'WECHAT', text: '微信支付', icon: 'wechat', color: '#07c160' },
  { key: 'ALIPAY', text: '支付宝', icon: 'alipay', color: '#1677ff' },
]
const selectedChannel = ref<PayChannelChoice>('WECHAT')

// ---------- 支付流程（V3：mock-success 真实入账，订单 → PENDING_ACCEPT） ----------
const { paying, payError, pay } = usePay({
  onSuccess: (payment, mockResult) => {
    // 入账成功：清购物车（结算建单时已清，防御性幂等）+ 经验奖励提示 + 跳订单详情
    cart.clear()
    const award = levelStore.award({ orderId: orderId.value, payCents: payment.amountCents })
    const expNow = award.progress.exp
    const expMax = award.progress.nextThreshold ?? expNow
    const base = `本单实付 ¥${(payment.amountCents / 100).toFixed(2)}，+${award.gained} 经验 · 当前 LV${award.level}（${expNow}/${expMax}）`
    const message = award.upgraded ? `${base} · 恭喜升级 LV${award.level} ${award.levelName}` : base
    showToast({ message, duration: 4500, className: 'pay-exp-toast' })
    console.log('[pay] 入账结果:', mockResult.orderStatus)
    void router.replace(`/student/order-detail/${orderId.value}`)
  },
})

async function onPay(): Promise<void> {
  if (expired.value) {
    showToast('订单已超时，无法支付')
    return
  }
  const result = await pay(orderId.value, selectedChannel.value)
  if (!result && payError.value) {
    // 支付失败：保留本页提示重试（取消订单入口常驻底部）
    showToast(errorMessage(payError.value))
  }
}

// ---------- 取消订单 ----------
async function onCancel(): Promise<void> {
  if (!detail.value) return
  try {
    await showConfirmDialog({
      title: '取消订单',
      message: '确定取消该订单吗？',
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return
  }
  try {
    await cancelOrder(detail.value.order.id, { expectedVersion: detail.value.order.version })
    showToast('订单已取消')
    void router.replace(`/student/order-detail/${orderId.value}`)
  } catch {
    // Toast 已由请求层弹
  }
}

// ---------- 导航 ----------
function goBack(): void {
  void router.back()
}

function goHome(): void {
  void router.replace('/student/home')
}

/** 超时后重新下单：先取消（释放同店待付款占用），再回档口页 */
async function goReorder(): Promise<void> {
  if (detail.value && canPayOrder(detail.value.order.status)) {
    try {
      await cancelOrder(detail.value.order.id, { expectedVersion: detail.value.order.version }, { silent: true })
    } catch {
      // 取消失败（可能已被后端自动关单）：继续回档口
    }
  }
  showToast('请重新选购下单')
  void router.replace('/student/home')
}
</script>

<style scoped lang="scss">
.checkout-page {
  min-height: 100vh;
  padding-bottom: 90px;
  background: var(--app-color-bg-page);

  &__head {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--app-space-5) var(--app-space-4);
    background: var(--app-color-bg-card);
    border-bottom: 1px solid var(--app-color-border);
  }

  &__head-label {
    color: var(--app-color-text-2);
    font-size: var(--app-font-md);
  }

  &__countdown {
    margin: 0 var(--app-space-2);
    color: var(--app-color-primary);
    font-size: var(--app-font-2xl);
    font-weight: var(--app-font-weight-bold);
    font-variant-numeric: tabular-nums;

    &--urgent {
      color: var(--app-color-danger);
    }
  }

  &__expired-badge {
    padding: 2px 8px;
    border-radius: var(--app-radius-sm);
    color: #fff;
    font-size: var(--app-font-xs);
    background: var(--app-color-text-3);
  }

  &__amount-card {
    padding: var(--app-space-6) var(--app-space-4);
    background: var(--app-color-bg-card);
    text-align: center;
  }

  &__amount-label {
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__amount {
    margin: var(--app-space-2) 0;
    color: var(--app-color-text-1);
    font-size: 36px;
    font-weight: var(--app-font-weight-bold);
    line-height: 1;

    &::before {
      content: '¥';
      margin-right: 2px;
      font-size: 0.6em;
    }
  }

  &__order-no {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__pay-icon {
    margin-right: var(--app-space-3);
    font-size: 22px;
  }

  &__mock-tag {
    padding: 1px 6px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-warning);
    font-size: var(--app-font-xs);
    background: var(--app-color-warning-soft);
  }

  &__expired-tip {
    margin: var(--app-space-3) var(--app-space-4) 0;
    border-radius: var(--app-radius-md);
    overflow: hidden;
  }

  &__bar-left {
    display: flex;
    align-items: center;
  }

  &__cancel-link {
    border: none;
    color: var(--app-color-text-2);
    font-size: var(--app-font-md);
    background: transparent;
    cursor: pointer;
    text-decoration: underline;
  }

  &__bar-btn {
    margin-left: var(--app-space-2);
  }
}
</style>
