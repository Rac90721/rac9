<template>
  <div class="shop-search">
    <van-search
      v-model="keyword"
      shape="round"
      placeholder="搜索店内商品"
      background="transparent"
      @search="onSubmit"
      @update:model-value="onInput"
    />

    <!-- 结果面板（有词时展开；loading / error / empty 三态） -->
    <div v-if="keyword.trim() !== ''" class="shop-search__panel">
      <LoadingSkeleton v-if="loading" type="list" :rows="3" />

      <div v-else-if="error !== null" class="shop-search__status">
        <span class="shop-search__status-text">搜索失败，请稍后重试</span>
        <van-button size="mini" type="primary" round @click="search">重试</van-button>
      </div>

      <EmptyState
        v-else-if="results.length === 0"
        icon="search"
        description="本店没有找到相关菜品"
      />

      <template v-else>
        <div
          v-for="item in results"
          :key="item.skuId"
          class="shop-search__item"
          role="button"
          @click="onPick(item)"
        >
          <AppImage
            :src="item.imageUrl ?? undefined"
            :alt="item.productName"
            class="shop-search__img"
          />
          <div class="shop-search__info">
            <div class="shop-search__name app-ellipsis">
              <HighlightText :text="item.productName" :keyword="keyword" />
            </div>
            <div class="shop-search__sku app-ellipsis">{{ item.skuName }}</div>
            <Money :cents="item.priceCents" size="md" color="price" />
          </div>
          <van-icon name="add" size="18" color="var(--app-color-primary)" />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { useRequest } from '@/api/useRequest'
import { inShopSearch } from '@/api/search'
import { resolveImageUrl } from '@/utils/image'
import AppImage from '@/components/common/AppImage.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import HighlightText from '@/components/common/HighlightText.vue'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'
import Money from '@/components/common/Money.vue'
import type { RequestOptions } from '@/types/api'
import type { ProductSearchItem } from '@/types/search'

interface Props {
  /** 当前档口 id（店内搜索范围） */
  shopId: number
}

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 点选结果（父级执行加购） */
  pick: [item: ProductSearchItem]
}>()

const keyword = ref('')

// 三态：loading / error / data
const { data, loading, error, run } = useRequest(
  (word: string, options?: RequestOptions) => inShopSearch(props.shopId, word, options),
  { manual: true },
)

/** 结果项（图片 URL 归一：/uploads 种子图 / 外链 / 空 → 占位） */
const results = computed<ProductSearchItem[]>(() => {
  const items = data.value?.items ?? []
  return items.map((item) => ({ ...item, imageUrl: resolveImageUrl(item.imageUrl) }))
})

async function search(): Promise<void> {
  const word = keyword.value.trim()
  if (!word) return
  await run(word, { silent: true })
}

const debouncedSearch = useDebounceFn(() => void search(), 300)

function onInput(): void {
  const word = keyword.value.trim()
  if (!word) return
  debouncedSearch() // ≥1 字防抖 300ms（对齐 V6 设计）
}

function onSubmit(): void {
  void search()
}

function onPick(item: ProductSearchItem): void {
  emit('pick', item)
  keyword.value = '' // 点选后收起结果面板
}
</script>

<style scoped lang="scss">
.shop-search {
  // v9：整体压到 ≤40px（首屏商品优先；结果面板仍按内容展开）
  padding: 4px var(--app-space-3) 2px;
  background: var(--app-color-bg-card);
  transition: padding 0.22s ease;

  :deep(.van-search) {
    padding: 0;
    background: transparent;
  }

  &__panel {
    padding-bottom: var(--app-space-2);
  }

  &__status {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--app-space-2);
    padding: var(--app-space-3) 0;
  }

  &__status-text {
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__item {
    display: flex;
    align-items: center;
    padding: var(--app-space-2) var(--app-space-1);
    cursor: pointer;

    &:active {
      opacity: 0.85;
    }
  }

  // v9 R3：复合选择器提特异性（0,3,0），固定 48×48 与 AppImage 默认 100% 解耦（任何 CSS 顺序生效）
  &__img:is(.van-image, .app-image__fallback) {
    flex-shrink: 0;
    width: 48px;
    height: 48px;
    margin-right: var(--app-space-2);
    border-radius: var(--app-radius-md);
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__sku {
    margin-bottom: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }
}
</style>
