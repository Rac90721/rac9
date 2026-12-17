<template>
  <!-- 规则态（结算页）：一行摘要 + 可点看规则 -->
  <div v-if="variant === 'rule'" class="promise-card promise-card--rule" role="button" @click="openRule">
    <van-icon name="shield-o" class="promise-card__icon" />
    <span class="promise-card__text">
      准时宝：超时 {{ LATE_THRESHOLD_MINUTES }} 分钟赔 {{ compensateText }}，自动到账
    </span>
    <span class="promise-card__more">规则</span>
  </div>

  <!-- 凭证态（订单详情）：保障中 / 已赔付 -->
  <div
    v-else
    class="promise-card promise-card--proof"
    :class="late ? 'promise-card--late' : 'promise-card--protecting'"
  >
    <van-icon name="shield-o" class="promise-card__icon" />
    <span class="promise-card__text">{{ proofText }}</span>
  </div>

  <van-popup v-model:show="ruleShow" round position="bottom" class="promise-card__popup">
    <div class="promise-card__rule">
      <h4 class="promise-card__rule-title">准时宝规则</h4>
      <p class="promise-card__rule-line">1. 订单实际送达时刻超过承诺时间 {{ LATE_THRESHOLD_MINUTES }} 分钟，即触发赔付。</p>
      <p class="promise-card__rule-line">2. 赔付金额 {{ compensateText }}，自动到账，无需申请。</p>
      <p class="promise-card__rule-line">3. 因不可抗力（极端天气 / 校园临时管控）导致超时，按订单公告口径处理。</p>
      <van-button block round type="primary" class="promise-card__rule-btn" @click="ruleShow = false">
        我知道了
      </van-button>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatCents } from '@/utils/format'

/**
 * 超时必赔（v5 · N5）：结算页「规则一行」+ 订单详情「两态凭证」。
 * 不新增接口：`late` 由页面按承诺时间与当前时刻推导（沿用既有准时宝判定口径）。
 */
interface Props {
  /** rule = 结算页规则摘要；proof = 订单详情凭证 */
  variant: 'rule' | 'proof'
  /** 是否已超时（proof 态：true → 已赔付，false → 保障中） */
  late?: boolean
  /** 赔付金额（分，默认 300 = ¥3） */
  compensateCents?: number
}

const props = withDefaults(defineProps<Props>(), {
  late: false,
  compensateCents: 300,
})

/** 超时阈值（分钟）：超过 10 分钟触发赔付 */
const LATE_THRESHOLD_MINUTES = 10

const ruleShow = ref(false)

const compensateText = computed(() => formatCents(props.compensateCents))

const proofText = computed(() =>
  props.late
    ? `已赔付 ${compensateText.value} · 已到账`
    : '准时宝保障中 · 超时将自动赔付',
)

function openRule(): void {
  ruleShow.value = true
}
</script>

<style scoped lang="scss">
.promise-card {
  display: flex;
  align-items: center;
  padding: var(--app-space-2) var(--app-space-3);
  border-radius: var(--app-radius-pill);
  font-size: var(--app-font-xs);
  line-height: 1.4;

  &--rule {
    color: var(--app-color-primary-deep);
    background: var(--app-color-primary-soft-2);
    cursor: pointer;

    &:active {
      background: var(--app-color-primary-soft);
    }
  }

  &--proof {
    border-radius: var(--app-radius-md);
  }

  &--protecting {
    color: var(--app-color-info);
    background: var(--app-color-info-soft);
  }

  &--late {
    color: var(--app-color-price);
    background: var(--app-color-primary-soft-2);
  }

  &__icon {
    flex-shrink: 0;
    margin-right: 4px;
    font-size: 14px;
  }

  &__text {
    flex: 1;
    min-width: 0;
  }

  &__more {
    flex-shrink: 0;
    margin-left: var(--app-space-2);
    font-weight: var(--app-font-weight-bold);
  }

  &__rule {
    padding: var(--app-space-5) var(--app-space-4) var(--app-space-4);
  }

  &__rule-title {
    margin: 0 0 var(--app-space-3);
    color: var(--app-color-text-title);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
    text-align: center;
  }

  &__rule-line {
    margin: 0 0 var(--app-space-2);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    line-height: 1.6;
  }

  &__rule-btn {
    margin-top: var(--app-space-4);
    font-weight: var(--app-font-weight-bold);
    background: var(--app-gradient-primary);
    border: none;
  }
}
</style>
