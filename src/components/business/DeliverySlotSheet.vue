<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ maxHeight: '70vh' }"
    @update:show="emit('update:show', $event)"
  >
    <div class="slot-sheet">
      <div class="slot-sheet__title">选择配送时段</div>

      <div v-if="loading" class="slot-sheet__loading">
        <van-loading size="20" color="var(--app-color-primary)">时段加载中…</van-loading>
      </div>
      <EmptyState
        v-else-if="slots.length === 0"
        icon="order"
        description="暂无可用的配送时段"
      />
      <div v-else class="slot-sheet__list">
        <div
          v-for="slot in slots"
          :key="`${slot.bizDate}-${slot.timeWindow}`"
          class="slot-sheet__item"
          :class="{ 'slot-sheet__item--disabled': !availableOf(slot) }"
          role="button"
          @click="onSelect(slot)"
        >
          <div class="slot-sheet__main">
            <div class="slot-sheet__window">
              {{ slot.bizDate }} <span class="slot-sheet__time">{{ slot.timeWindow }}</span>
            </div>
            <div class="slot-sheet__sub">
              <template v-if="availableOf(slot)">
                剩 {{ remainOf(slot) }} 份
              </template>
              <template v-else-if="slot.campusStatus !== 'OPEN'">
                校区时段已关闭
              </template>
              <template v-else-if="slot.shopSlotId === undefined || slot.shopStatus !== 'OPEN'">
                该档口此时段未开放
              </template>
              <template v-else>名额已满</template>
            </div>
          </div>
          <van-icon
            v-if="isActive(slot) && availableOf(slot)"
            name="success"
            size="18"
            color="var(--app-color-primary)"
          />
        </div>
      </div>
      <div class="slot-sheet__safe" />
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import EmptyState from '@/components/common/EmptyState.vue'
import type { DeliverySlot } from '@/types/browse'

interface Props {
  show: boolean
  slots: DeliverySlot[]
  /** 当前选中（bizDate + timeWindow 定位） */
  active: { bizDate: string; timeWindow: string } | null
  loading?: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'select', slot: DeliverySlot): void
}>()

/** 门店侧剩余（shopSlotId 缺失 = 该档口未配置此时段 → 0） */
function shopRemain(slot: DeliverySlot): number {
  if (slot.shopSlotId === undefined) return 0
  return Math.max(0, (slot.shopQuota ?? 0) - (slot.shopReserved ?? 0))
}

function campusRemain(slot: DeliverySlot): number {
  return Math.max(0, slot.campusQuota - slot.campusReserved)
}

/** 可用 = 校区开放且门店开放，两侧名额均有余 */
function availableOf(slot: DeliverySlot): boolean {
  if (slot.campusStatus !== 'OPEN') return false
  if (slot.shopSlotId === undefined || slot.shopStatus !== 'OPEN') return false
  return campusRemain(slot) > 0 && shopRemain(slot) > 0
}

/** 展示名额取两侧较小值（下单需同时占用校区与门店名额） */
function remainOf(slot: DeliverySlot): number {
  return Math.min(campusRemain(slot), shopRemain(slot))
}

function isActive(slot: DeliverySlot): boolean {
  return (
    props.active !== null &&
    props.active.bizDate === slot.bizDate &&
    props.active.timeWindow === slot.timeWindow
  )
}

function onSelect(slot: DeliverySlot): void {
  if (!availableOf(slot)) return
  emit('select', slot)
  emit('update:show', false)
}
</script>

<style scoped lang="scss">
.slot-sheet {
  padding: var(--app-space-4) var(--app-space-4) 0;

  &__title {
    margin-bottom: var(--app-space-3);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
    text-align: center;
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: var(--app-space-6) 0;
  }

  &__list {
    max-height: 50vh;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    align-items: center;
    padding: var(--app-space-3) 0;
    border-bottom: 1px solid var(--app-color-border);
    cursor: pointer;

    &:last-child {
      border-bottom: none;
    }

    &--disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-right: var(--app-space-3);
  }

  &__window {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__time {
    margin-left: 4px;
    color: var(--app-color-primary);
  }

  &__sub {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__safe {
    height: var(--app-safe-bottom);
  }
}
</style>
