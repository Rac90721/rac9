<template>
  <div
    class="eta-clock"
    :class="{ 'eta-clock--compact': compact, 'eta-clock--open': expanded }"
    role="button"
    tabindex="0"
    :aria-label="`到楼时刻 ${text.text}`"
    @click="toggleBreakdown"
    @keydown.enter.prevent="toggleBreakdown"
  >
    <van-icon name="clock-o" class="eta-clock__icon" />
    <span class="eta-clock__time">{{ text.time }}</span>
    <span class="eta-clock__label">{{ label }}</span>
    <span v-if="expanded && etaMinutes !== null" class="eta-clock__breakdown">
      出餐 {{ prepMinutes }} 分钟 + 配送 {{ rideMinutes }} 分钟
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { etaTextOf } from '@/utils/eta'

/**
 * 「到楼时刻」签名件（v5 · S1）：不说「约 35 分钟」，说「11:52 送到 · 3 号楼」。
 * 主数字 tabular-nums / 800；点击展开「出餐 x 分钟 + 配送 y 分钟」拆解。
 * 任何入参缺失都仍然渲染 `.eta-clock`（`--:--`），绝不整块消失（K14 需要 4 页命中）。
 */
interface Props {
  /** 距送达分钟数（相对 now） */
  etaMinutes?: number | null
  /** 交付点名称（如「3 号楼」/「东区 3 栋南门」） */
  deliveryPointName?: string | null
  /** 兜底时刻（`HH:mm`，如订单时段末 / 承诺时间） */
  fallbackTime?: string | null
  /** 基准时刻（毫秒）；默认 Date.now()（测试可注入） */
  now?: number
  /** 紧凑态：一行不换行（卡片内用） */
  compact?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  etaMinutes: null,
  deliveryPointName: null,
  fallbackTime: null,
  now: undefined,
  compact: false,
})

const expanded = ref(false)

const text = computed(() =>
  etaTextOf({
    nowMs: props.now,
    etaMinutes: props.etaMinutes,
    point: props.deliveryPointName,
    fallbackTime: props.fallbackTime,
  }),
)

/** 楼栋文案：有交付点写「送到 · 3 号楼」，否则只写「送到」 */
const label = computed(() => {
  const point = (props.deliveryPointName ?? '').trim()
  return point ? `送到 · ${point}` : '送到'
})

/** 拆解：默认 7 分钟出餐，其余算配送（无 eta 时给默认 12 分钟） */
const prepMinutes = 7
const rideMinutes = computed(() => {
  const total = props.etaMinutes
  if (typeof total !== 'number' || !Number.isFinite(total) || total <= 0) return 12
  return Math.max(0, Math.round(total) - prepMinutes)
})

function toggleBreakdown(): void {
  expanded.value = !expanded.value
}
</script>

<style scoped lang="scss">
.eta-clock {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  max-width: 100%;
  gap: 4px;
  padding: 4px 10px;
  border-radius: var(--app-radius-pill);
  color: var(--app-color-text-2);
  font-size: var(--app-font-sm);
  background: var(--app-color-primary-soft-2);
  cursor: pointer;
  transition: background var(--app-dur-press) ease;

  &:active {
    background: var(--app-color-primary-soft);
  }

  &--compact {
    padding: 2px 8px;
    font-size: var(--app-font-xs);
  }

  &__icon {
    align-self: center;
    color: var(--app-color-primary);
    font-size: 12px;
  }

  &__time {
    color: var(--app-color-price);
    font-family: var(--app-font-price);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-price);
    font-variant-numeric: tabular-nums;
    line-height: 1;

    .eta-clock--compact & {
      font-size: var(--app-font-md);
    }
  }

  &__label {
    color: var(--app-color-text-2);
    white-space: nowrap;
  }

  &__breakdown {
    flex-basis: 100%;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }
}
</style>
