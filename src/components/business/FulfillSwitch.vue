<template>
  <div class="fulfill-switch">
    <div
      class="fulfill-switch__track"
      :style="{ transform: `translateX(${modelValue === FulfillType.SELF_PICKUP ? 100 : 0}%)` }"
    />
    <button
      class="fulfill-switch__item"
      :class="{ 'fulfill-switch__item--active': modelValue === FulfillType.DELIVERY }"
      type="button"
      @click="onPick(FulfillType.DELIVERY)"
    >
      配送
    </button>
    <button
      class="fulfill-switch__item"
      :class="{ 'fulfill-switch__item--active': modelValue === FulfillType.SELF_PICKUP }"
      type="button"
      @click="onPick(FulfillType.SELF_PICKUP)"
    >
      自取
      <span class="fulfill-switch__soon">敬请期待</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { showToast } from 'vant'
import { FulfillType } from '@/constants/enums'

interface Props {
  modelValue: FulfillType
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: FulfillType): void
}>()

function onPick(type: FulfillType): void {
  // 后端仅实现配送（数据字典 §7 问题）；自取切换禁用，仅提示
  if (type === FulfillType.SELF_PICKUP) {
    showToast('自取暂未开放，敬请期待')
    return
  }
  emit('update:modelValue', type)
}
</script>

<style scoped lang="scss">
.fulfill-switch {
  position: relative;
  display: flex;
  padding: 2px;
  border-radius: var(--app-radius-xl);
  background: var(--app-color-bg-page);

  &__track {
    position: absolute;
    top: 2px;
    bottom: 2px;
    left: 2px;
    width: calc(50% - 2px);
    border-radius: var(--app-radius-xl);
    background: var(--app-color-bg-card);
    box-shadow: var(--app-shadow-card);
    transition: transform 0.2s ease;
  }

  &__item {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 50%;
    padding: 5px 0;
    border: none;
    color: var(--app-color-text-3);
    font-size: var(--app-font-md);
    background: transparent;
    cursor: pointer;

    &--active {
      color: var(--app-color-text-1);
      font-weight: var(--app-font-weight-medium);
    }
  }

  &__soon {
    margin-left: 4px;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }
}
</style>
