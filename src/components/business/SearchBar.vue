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

  // v5 R2 D-06：搜索框可发现性（原 placeholder #c8c9cc on #f7f8fa ≈ 1.3:1，几乎隐形）
  // 白底胶囊 + 主色描边 + 深一档占位符 → 白底对比 ≥4:1，放大镜主色
  // D-15：视觉 40h，热区用伪元素外扩到 ≥44×44
  :deep(.van-search__content) {
    position: relative;
    min-height: 40px;
    padding-left: var(--app-space-2);
    border: 1px solid var(--app-color-primary-soft);
    border-radius: var(--app-radius-pill);
    background: var(--app-color-bg-card);
    box-shadow: var(--app-shadow-card-2);
    align-items: center;

    &::after {
      content: '';
      position: absolute;
      inset: -2px;
    }
  }

  :deep(.van-search__content .van-field__left-icon) {
    color: var(--app-color-primary);
    font-size: 16px;
  }

  :deep(.van-field__control) {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
  }

  :deep(.van-field__control)::placeholder {
    color: var(--app-color-text-placeholder);
    font-size: var(--app-font-md);
  }
}
</style>
