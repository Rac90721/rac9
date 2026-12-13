<template>
  <div class="guess-like">
    <div class="guess-like__head">
      <span class="guess-like__title">猜你喜欢</span>
      <span class="guess-like__sub">根据你的口味推荐</span>
    </div>

    <!-- 双列瀑布流（图片高度错落形成错位感） -->
    <div class="guess-like__grid">
      <div
        v-for="item in items"
        :key="item.id"
        class="guess-like__card"
        role="button"
        @click="goShop(item.shopId)"
      >
        <AppImage :src="item.imageUrl" :alt="item.name" class="guess-like__img" />
        <div class="guess-like__body">
          <div class="guess-like__name app-ellipsis-2">{{ item.name }}</div>
          <div class="guess-like__reason">{{ item.reason }}</div>
          <Money :cents="item.priceCents" size="md" color="price" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import AppImage from '@/components/common/AppImage.vue'
import Money from '@/components/common/Money.vue'
import type { GuessLikeItem } from '@/types/home'

interface Props {
  items: GuessLikeItem[]
}

defineProps<Props>()

const router = useRouter()

function goShop(shopId: number): void {
  void router.push(`/student/shop/${shopId}`)
}
</script>

<style scoped lang="scss">
.guess-like {
  margin: var(--app-space-4) var(--app-space-3);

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

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--app-space-3);
  }

  &__card {
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
    overflow: hidden;
    cursor: pointer;

    &:active {
      opacity: 0.9;
    }
  }

  &__img {
    display: block;
    width: 100%;

    // 高度由图片固有比例呈现（配置已按 320/480 错落），配合 object-fit cover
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
