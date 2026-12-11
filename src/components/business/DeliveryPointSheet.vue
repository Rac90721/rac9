<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ maxHeight: '70vh' }"
    @update:show="emit('update:show', $event)"
  >
    <div class="point-sheet">
      <div class="point-sheet__title">选择交付点</div>
      <div v-if="points.length === 0" class="point-sheet__empty">
        <EmptyState icon="default" description="暂无可用的交付点" />
      </div>
      <div
        v-for="point in points"
        :key="point.id"
        class="point-sheet__item"
        role="button"
        @click="onSelect(point.id)"
      >
        <div class="point-sheet__info">
          <div class="point-sheet__name">{{ point.name }}</div>
          <div v-if="point.note" class="point-sheet__note app-ellipsis">{{ point.note }}</div>
        </div>
        <van-icon
          v-if="point.id === activeId"
          name="success"
          size="18"
          color="var(--app-color-primary)"
        />
      </div>
      <div class="point-sheet__safe" />
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import EmptyState from '@/components/common/EmptyState.vue'
import type { DeliveryPoint } from '@/types/browse'

interface Props {
  show: boolean
  points: DeliveryPoint[]
  activeId: number | null
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'select', id: number): void
}>()

function onSelect(id: number): void {
  emit('select', id)
  emit('update:show', false)
}
</script>

<style scoped lang="scss">
.point-sheet {
  padding: var(--app-space-4) var(--app-space-4) 0;

  &__title {
    margin-bottom: var(--app-space-3);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
    text-align: center;
  }

  &__item {
    display: flex;
    align-items: center;
    padding: var(--app-space-3) 0;
    border-bottom: 1px solid var(--app-color-border);
    cursor: pointer;

    &:last-of-type {
      border-bottom: none;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
    margin-right: var(--app-space-3);
  }

  &__name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__note {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__safe {
    height: var(--app-safe-bottom);
  }
}
</style>
