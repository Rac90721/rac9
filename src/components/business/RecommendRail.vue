<template>
  <div class="recommend-rail">
    <div class="recommend-rail__head">
      <span class="recommend-rail__title">为你推荐</span>
      <span class="recommend-rail__sub">根据你的口味与下单记录</span>
    </div>
    <div class="recommend-rail__list">
      <div
        v-for="item in items"
        :key="item.sku.id"
        class="recommend-rail__card"
        role="button"
        @click="goShop(item.shop.id)"
      >
        <AppImage :src="imageOf(item)" :alt="item.product.name" class="recommend-rail__img" />
        <div class="recommend-rail__body">
          <div class="recommend-rail__name app-ellipsis">{{ item.product.name }}</div>
          <div class="recommend-rail__reason">{{ item.reasonText }}</div>
          <Money :cents="item.sku.priceCents" size="md" color="price" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import AppImage from '@/components/common/AppImage.vue'
import Money from '@/components/common/Money.vue'
import { resolveImageUrl } from '@/utils/image'
import type { RecommendItem } from '@/types/recommend'

interface Props {
  items: RecommendItem[]
}

defineProps<Props>()

const router = useRouter()

function goShop(shopId: number): void {
  void router.push(`/student/shop/${shopId}`)
}

/** 图片解析辅助（模板内联使用） */
function imageOf(item: RecommendItem): string | undefined {
  return resolveImageUrl(item.sku.imageUrl) ?? resolveImageUrl(item.shop.imageUrl)
}
</script>

<style scoped lang="scss">
.recommend-rail {
  margin: var(--app-space-4) var(--app-space-3) 0;

  &__head {
    display: flex;
    align-items: baseline;
    gap: var(--app-space-2);
    margin-bottom: var(--app-space-3);
  }

  &__title {
    color: var(--app-color-text-title);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__sub {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__list {
    display: flex;
    gap: var(--app-space-2);
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__card {
    flex-shrink: 0;
    width: 140px;
    overflow: hidden;
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
    cursor: pointer;

    &:active {
      opacity: 0.9;
    }
  }

  // v9 R3：height:auto 覆盖 AppImage 默认 height:100%（否则图片撑满卡片高度、body 被 overflow:hidden 裁掉），按 5:4 宽高比显示
  &__img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 5 / 4;
  }

  &__body {
    padding: var(--app-space-2) var(--app-space-3) var(--app-space-3);
  }

  &__name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__reason {
    display: inline-block;
    margin: 4px 0;
    padding: 1px 8px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
  }
}
</style>
