<template>
  <div class="category-tabs">
    <button
      v-for="item in items"
      :key="item.key"
      class="category-tabs__item"
      :class="{ 'category-tabs__item--active': item.key === active }"
      type="button"
      @click="emit('change', item.key)"
    >
      {{ item.text }}
    </button>
  </div>
</template>

<script setup lang="ts">
export interface CategoryTabItem {
  key: string
  text: string
}

interface Props {
  items: CategoryTabItem[]
  active: string
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'change', key: string): void
}>()
</script>

<style scoped lang="scss">
.category-tabs {
  display: flex;
  overflow-x: auto;
  padding: var(--app-space-2) var(--app-space-4);
  background: var(--app-color-bg-card);
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  &__item {
    flex-shrink: 0;
    margin-right: var(--app-space-3);
    padding: 6px 14px;
    border: none;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-2);
    font-size: var(--app-font-md);
    background: var(--app-color-bg-page);
    cursor: pointer;
    white-space: nowrap;

    &--active {
      color: #fff;
      font-weight: var(--app-font-weight-medium);
      background: var(--app-color-primary);
    }
  }
}
</style>
