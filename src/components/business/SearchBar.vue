<template>
  <div class="search-bar">
    <van-search
      v-model="inputValue"
      :placeholder="placeholder"
      :readonly="readonly"
      shape="round"
      background="transparent"
      @update:model-value="onInput"
      @search="emit('search', inputValue)"
      @click="readonly && emit('click')"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useDebounceFn } from '@vueuse/core'

interface Props {
  modelValue?: string
  placeholder?: string
  /** 只读模式：仅作入口展示（点击跳转搜索页，不触发输入搜索） */
  readonly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '搜索档口 / 菜品',
  readonly: false,
})

const emit = defineEmits<{
  /** 防抖后（300ms）的输入值；页面据此触发查询 */
  (e: 'update:modelValue', value: string): void
  /** 回车/点搜索按钮：立即触发 */
  (e: 'search', value: string): void
  /** 只读模式点击（跳转搜索页入口） */
  (e: 'click'): void
}>()

// 内部即时值保证输入不卡顿；对外只发防抖后的值
const inputValue = ref(props.modelValue)

watch(
  () => props.modelValue,
  (v) => {
    if (v !== inputValue.value) inputValue.value = v
  },
)

const debouncedEmit = useDebounceFn((v: string) => emit('update:modelValue', v), 300)

function onInput(v: string): void {
  inputValue.value = v
  debouncedEmit(v)
}
</script>

<style scoped lang="scss">
.search-bar {
  padding: var(--app-space-2) var(--app-space-4);
  background: var(--app-color-bg-card);

  :deep(.van-search) {
    padding: 0;
  }

  :deep(.van-search__content) {
    background: var(--app-color-bg-page);
  }
}
</style>
