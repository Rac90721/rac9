<template>
  <span class="highlight-text">
    <template v-for="(part, index) in parts" :key="index">
      <span v-if="part.highlight" class="highlight-text__hit">{{ part.text }}</span>
      <template v-else>{{ part.text }}</template>
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { splitKeyword } from '@/utils/search'

interface Props {
  text: string
  /** 搜索关键词（命中片段以主色高亮；空词不生效） */
  keyword?: string
}

const props = withDefaults(defineProps<Props>(), { keyword: '' })

// 模板渲染而非 v-html：关键词来自用户输入，避免 XSS
const parts = computed(() => splitKeyword(props.text, props.keyword))
</script>

<style scoped lang="scss">
.highlight-text {
  &__hit {
    color: var(--app-color-price);
    font-weight: var(--app-font-weight-bold);
  }
}
</style>
