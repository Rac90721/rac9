<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ maxHeight: '70vh' }"
    @update:show="emit('update:show', $event)"
  >
    <div class="slot-picker">
      <div class="slot-picker__title">选择预定时间</div>

      <!-- 日期横滑：今天/明天/后天（跨天标签） -->
      <div class="slot-picker__days">
        <button
          v-for="day in days"
          :key="day.key"
          class="slot-picker__day"
          :class="{ 'slot-picker__day--active': activeDay === day.key }"
          type="button"
          @click="activeDay = day.key"
        >
          <span class="slot-picker__day-label">{{ day.label }}</span>
          <span class="slot-picker__day-date">{{ day.date }}</span>
        </button>
      </div>

      <!-- 15 分钟颗粒时间网格 -->
      <div v-if="dayOptions.length === 0" class="slot-picker__empty">
        <EmptyState icon="order" description="该天暂无可用时段" />
      </div>
      <div v-else class="slot-picker__grid">
        <button
          v-for="option in dayOptions"
          :key="option.key"
          class="slot-picker__chip"
          :class="{
            'slot-picker__chip--active': isActive(option),
            'slot-picker__chip--disabled': !option.available,
          }"
          type="button"
          :disabled="!option.available"
          @click="onPick(option)"
        >
          {{ option.time }}
        </button>
      </div>

      <div class="slot-picker__safe" />
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { buildTimeGrid, dayLabelOf, snapToSlotWindow } from '@/utils/timeslot'
import type { DeliverySlot } from '@/types/browse'

interface Props {
  show: boolean
  slots: DeliverySlot[]
  /** 当前选中（bizDate + timeWindow 定位） */
  active: { bizDate: string; timeWindow: string } | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'select', slot: DeliverySlot): void
}>()

const grid = computed(() => buildTimeGrid(props.slots))
const activeDay = ref('')

/** 跨天日期分组（今天/明天/后天…） */
const days = computed(() => {
  const seen = new Map<string, { key: string; label: string; date: string }>()
  for (const option of grid.value) {
    if (!seen.has(option.bizDate)) {
      seen.set(option.bizDate, {
        key: option.bizDate,
        label: dayLabelOf(option.bizDate),
        date: option.bizDate.slice(5), // MM-DD
      })
    }
  }
  return Array.from(seen.values())
})

watch(
  () => props.show,
  (visible) => {
    if (!visible) return
    // 默认选中「当前选中项所在日期」或第一个可选日期
    const activeBizDate = props.active?.bizDate
    if (activeBizDate && days.value.some((d) => d.key === activeBizDate)) {
      activeDay.value = activeBizDate
    } else {
      activeDay.value = days.value[0]?.key ?? ''
    }
  },
)

const dayOptions = computed(() => grid.value.filter((o) => o.bizDate === activeDay.value))

function isActive(option: (typeof grid.value)[number]): boolean {
  return props.active?.bizDate === option.bizDate && props.active.timeWindow === option.window
}

function onPick(option: (typeof grid.value)[number]): void {
  const slot = snapToSlotWindow({ bizDate: option.bizDate, time: option.time }, props.slots)
  if (!slot) return
  emit('select', slot)
  emit('update:show', false)
}
</script>

<style scoped lang="scss">
.slot-picker {
  padding: var(--app-space-4) var(--app-space-4) 0;

  &__title {
    margin-bottom: var(--app-space-3);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
    text-align: center;
  }

  &__days {
    display: flex;
    gap: var(--app-space-2);
    margin-bottom: var(--app-space-3);
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__day {
    display: flex;
    flex-shrink: 0;
    flex-direction: column;
    align-items: center;
    padding: 6px 14px;
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-md);
    background: var(--app-color-bg-card);
    cursor: pointer;

    &--active {
      color: var(--app-color-primary);
      border-color: var(--app-color-primary);
      background: var(--app-color-primary-soft);
    }
  }

  &__day-label {
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-medium);
  }

  &__day-date {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--app-space-2);
    max-height: 40vh;
    overflow-y: auto;
  }

  &__chip {
    padding: 8px 0;
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-md);
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    background: var(--app-color-bg-card);
    cursor: pointer;

    &--active {
      color: var(--app-color-primary);
      border-color: var(--app-color-primary);
      background: var(--app-color-primary-soft);
    }

    &--disabled {
      color: var(--app-color-text-4);
      background: var(--app-color-bg-page);
      text-decoration: line-through;
      cursor: not-allowed;
    }
  }

  &__safe {
    height: var(--app-safe-bottom);
  }
}
</style>
