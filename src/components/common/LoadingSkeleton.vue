<template>
  <!-- 列表模板：头像 + 标题 + 多行 -->
  <template v-if="loading && type === 'list'">
    <van-skeleton v-for="i in rowCount" :key="i" title avatar :row="2" class="skeleton-row" />
  </template>

  <!-- 卡片模板：图片块 + 文字行 -->
  <template v-else-if="loading && type === 'card'">
    <div class="skeleton-card">
      <van-skeleton class="skeleton-card__img" :row="0" />
      <div class="skeleton-card__body">
        <van-skeleton title :row="2" />
      </div>
    </div>
  </template>

  <!-- 详情模板：大图 + 多行 -->
  <template v-else-if="loading && type === 'detail'">
    <van-skeleton class="skeleton-detail__img" :row="0" />
    <van-skeleton title :row="6" class="skeleton-detail__rows" />
  </template>

  <!-- 真实内容 -->
  <slot v-else />
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  loading: boolean
  /** 预设模板：列表行 / 门店卡 / 详情页 */
  type?: 'list' | 'detail' | 'card'
  /** 仅 type='list' 生效：行数（1~10，默认 5） */
  rows?: number
}

const props = withDefaults(defineProps<Props>(), { type: 'list', rows: 5 })

const rowCount = computed(() => Math.min(Math.max(props.rows, 1), 10))
</script>

<style scoped lang="scss">
.skeleton-row {
  padding: var(--app-space-3) var(--app-space-4);
  background: var(--app-color-bg-card);
  border-bottom: 1px solid var(--app-color-border);
}

.skeleton-card {
  display: flex;
  padding: var(--app-space-3) var(--app-space-4);
  background: var(--app-color-bg-card);

  &__img {
    flex-shrink: 0;
    width: 72px;
    height: 72px;
    margin-right: var(--app-space-3);
    border-radius: var(--app-radius-md);
  }

  &__body {
    flex: 1;
  }
}

.skeleton-detail {
  &__img {
    width: 100%;
    height: 160px;
  }

  &__rows {
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
  }
}
</style>
