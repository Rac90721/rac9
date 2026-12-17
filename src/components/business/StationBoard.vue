<template>
  <div class="station-board" :class="{ 'station-board--cancelled': view.cancelled }">
    <!-- 当前站一句话人话（替代原来的单行「商家处理中」） -->
    <div class="station-board__bubble">{{ bubble }}</div>

    <ol class="station-board__line">
      <li
        v-for="station in view.stations"
        :key="station.key"
        class="station-node"
        :class="[`station-node--${station.state}`, stateFlagOf(station.state)]"
      >
        <span class="station-node__dot" />
        <span class="station-node__label">{{ station.label }}</span>
        <span class="station-node__time">{{ station.time }}</span>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { stationBoardOf, stationHintOf, type StationTimes } from '@/utils/station'

/**
 * 「出餐站牌」签名件（v5 · S2）：把订单进度做成校园食堂叫号线路牌。
 * 固定 5 站（档口备餐 / 已出餐 / 骑手取餐 / 在路上 / 到楼），每站带 `HH:mm`；
 * 当前站 `.is-active`（1 个），已完成站 `.is-done`，未到站 `todo`。
 * 状态映射与时间戳推演全在 utils/station.ts（纯函数、可单测）；本组件只渲染。
 */
interface Props {
  /** 订单状态（PENDING_PAYMENT/PREPARING/READY_FOR_PICKUP/DELIVERING/DELIVERED/CANCELLED…） */
  status: string
  /** 配送任务状态（DELIVERING 时区分 骑手取餐 / 在路上） */
  taskStatus?: string | null
  /** 订单节点实际时刻（有则优先用） */
  times?: StationTimes
  /** 备餐分钟（默认 7） */
  pickupMinutes?: number
  /** 全程配送分钟（默认 12） */
  rideMinutes?: number
  /** 基准时刻（毫秒）；默认 Date.now() */
  nowMs?: number
}

const props = withDefaults(defineProps<Props>(), {
  taskStatus: null,
  times: () => ({}),
  pickupMinutes: 7,
  rideMinutes: 12,
  nowMs: undefined,
})

const view = computed(() =>
  stationBoardOf({
    status: props.status,
    taskStatus: props.taskStatus,
    times: props.times,
    pickupMinutes: props.pickupMinutes,
    rideMinutes: props.rideMinutes,
    nowMs: props.nowMs,
  }),
)

const bubble = computed(() => stationHintOf(view.value))

/** 状态标记类（`.is-done` / `.is-active` / `.is-todo`）：QA 与样式共用同一套语义 */
function stateFlagOf(state: string): string {
  if (state === 'done') return 'is-done'
  if (state === 'active') return 'is-active'
  return 'is-todo'
}
</script>

<style scoped lang="scss">
.station-board {
  padding: var(--app-space-3) var(--app-space-3) var(--app-space-2);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-xl);
  box-shadow: var(--app-shadow-card-2);

  &--cancelled {
    opacity: 0.65;
  }

  &__bubble {
    margin-bottom: var(--app-space-3);
    padding: 6px 10px;
    border-radius: var(--app-radius-pill);
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-sm);
    background: var(--app-color-primary-soft-2);
  }

  &__line {
    display: flex;
    justify-content: space-between;
    margin: 0;
    padding: 0;
    list-style: none;
  }
}

.station-node {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;

  // 节点间连线（2px）：除第一站外，向左延伸一格的虚线/实线
  &::before {
    content: '';
    position: absolute;
    top: 6px;
    right: 50%;
    left: -50%;
    height: 2px;
    background: var(--app-color-border);
  }

  &:first-child::before {
    display: none;
  }

  &__dot {
    position: relative;
    z-index: 1;
    width: 12px;
    height: 12px;
    border: 2px solid var(--app-color-border);
    border-radius: 50%;
    background: var(--app-color-bg-card);
  }

  &__label {
    max-width: 100%;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
    text-align: center;
    white-space: nowrap;
  }

  &__time {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    font-family: var(--app-font-price);
    font-variant-numeric: tabular-nums;
  }

  &--done {
    &::before {
      background: var(--app-color-primary);
    }

    .station-node__dot {
      border-color: var(--app-color-primary);
      background: var(--app-color-primary);
    }

    .station-node__label {
      color: var(--app-color-text-2);
    }

    .station-node__time {
      color: var(--app-color-text-3);
    }
  }

  &--active {
    &::before {
      background: var(--app-color-primary);
    }

    .station-node__dot {
      border-color: var(--app-color-primary);
      background: var(--app-color-bg-card);
      box-shadow: 0 0 0 3px var(--app-color-primary-soft);
      animation: station-breathe 1.6s ease-in-out infinite;
    }

    .station-node__label {
      color: var(--app-color-primary-deep);
      font-weight: var(--app-font-weight-bold);
    }

    .station-node__time {
      color: var(--app-color-price);
      font-weight: var(--app-font-weight-bold);
    }
  }

  &--todo .station-node__dot {
    border-style: dashed;
  }
}

@keyframes station-breathe {
  0%,
  100% {
    box-shadow: 0 0 0 2px var(--app-color-primary-soft);
  }

  50% {
    box-shadow: 0 0 0 5px var(--app-color-primary-soft);
  }
}

@media (prefers-reduced-motion: reduce) {
  .station-node--active .station-node__dot {
    animation: none;
  }
}
</style>
