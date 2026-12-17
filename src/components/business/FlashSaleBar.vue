<template>
  <div class="flash-sale">
    <!-- 头部：标题 + 动态倒计时 -->
    <div class="flash-sale__head">
      <div class="flash-sale__title">
        <van-icon name="fire-o" color="var(--app-color-price)" />
        <span>限时秒杀</span>
      </div>
      <div class="flash-sale__countdown">
        <span class="flash-sale__countdown-label">距结束</span>
        <span class="flash-sale__countdown-time">{{ countdownText }}</span>
      </div>
    </div>

    <!-- 横向滑动特价商品 -->
    <div class="flash-sale__list">
      <div
        v-for="item in items"
        :key="item.id"
        class="flash-sale__item"
        :class="{ 'flash-sale__item--soldout': isFlashSoldOut(item) }"
        role="button"
        @click="onPick(item)"
      >
        <div class="flash-sale__img">
          <AppImage :src="item.imageUrl" :alt="item.name" />
          <span v-if="isFlashSoldOut(item)" class="flash-sale__discount flash-sale__discount--soldout">已抢光</span>
          <span v-else class="flash-sale__discount">秒杀</span>
        </div>
        <div class="flash-sale__name app-ellipsis">{{ item.name }}</div>
        <div class="flash-sale__price-row">
          <Money class="flash-sale__price" :cents="item.flashPriceCents" size="md" color="price" />
          <span class="flash-sale__original">{{ formatCents(item.originalPriceCents, { showSymbol: false }) }}</span>
        </div>
        <!-- 四期 C：库存进度条 + 剩余提示（防超卖） -->
        <div class="flash-sale__stock">
          <div class="flash-sale__stock-bar">
            <div class="flash-sale__stock-fill" :style="{ width: `${Math.round(flashProgressOf(item) * 100)}%` }" />
          </div>
          <span v-if="isFlashSoldOut(item)" class="flash-sale__stock-text flash-sale__stock-text--soldout">已售罄</span>
          <span v-else class="flash-sale__stock-text">仅剩 {{ flashRemainingOf(item) }} 件</span>
        </div>
        <span v-if="isFlashSoldOut(item)" class="flash-sale__cta flash-sale__cta--soldout">已抢光</span>
        <span v-else class="flash-sale__cta">立即抢</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { showToast } from 'vant'
import { useCountdown } from '@/hooks/useCountdown'
import { formatCents } from '@/utils/format'
import { flashProgressOf, flashRemainingOf, isFlashSoldOut } from '@/utils/flash'
import AppImage from '@/components/common/AppImage.vue'
import Money from '@/components/common/Money.vue'
import type { FlashSaleItem } from '@/types/home'

interface Props {
  items: FlashSaleItem[]
}

defineProps<Props>()

const router = useRouter()

// 倒计时目标：今日 24:00（每天零点自动切换新一天）
const deadline = computed(() => dayjs().endOf('day').format('YYYY-MM-DDTHH:mm:ss'))
const { text: countdownText } = useCountdown(deadline)

/** 四期 C：售罄拦截（防超卖提示），未售罄进店 */
function onPick(item: FlashSaleItem): void {
  if (isFlashSoldOut(item)) {
    showToast('手慢了，该商品已抢光')
    return
  }
  void router.push(`/student/shop/${item.shopId}`)
}
</script>

<style scoped lang="scss">
.flash-sale {
  margin: var(--app-space-3) var(--app-space-3) 0;
  padding: var(--app-space-3) var(--app-space-2);
  background: linear-gradient(180deg, var(--app-color-primary-soft-2), var(--app-color-bg-card) 70%);
  border-radius: var(--app-radius-xl);
  box-shadow: var(--app-shadow-card);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
    padding: 0 var(--app-space-2);
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--app-color-text-title);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__countdown {
    display: flex;
    align-items: baseline;
    gap: 4px;
  }

  &__countdown-label {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__countdown-time {
    color: var(--app-color-price);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
    font-family: var(--app-font-price);
    font-variant-numeric: tabular-nums;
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

  &__item {
    flex-shrink: 0;
    width: 128px;
    padding: 0 0 var(--app-space-2);
    border-radius: var(--app-radius-xl);
    background: var(--app-color-bg-card);
    box-shadow: var(--app-shadow-card-2);
    cursor: pointer;
    overflow: hidden;

    &--soldout {
      filter: grayscale(0.85);
      opacity: 0.8;
    }
  }

  &__img {
    position: relative;
    width: 128px;
    height: 96px;
    border-radius: var(--app-radius-xl) var(--app-radius-xl) 0 0;
    overflow: hidden;
  }

  &__discount {
    position: absolute;
    top: 0;
    left: 0;
    padding: 2px 6px;
    border-radius: 0 0 var(--app-radius-sm) 0;
    color: #fff;
    font-size: var(--app-font-xs);
    background: var(--app-color-price);

    &--soldout {
      background: var(--app-color-text-4);
    }
  }

  // 四期 C：库存进度条
  &__stock {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 4px var(--app-space-2) 0;
  }

  &__stock-bar {
    flex: 1;
    height: 6px;
    border-radius: 3px;
    background: var(--app-color-border);
    overflow: hidden;
  }

  &__stock-fill {
    height: 100%;
    border-radius: 3px;
    background: var(--app-color-amber);
  }

  &__stock-text {
    flex-shrink: 0;
    color: var(--app-color-price);
    font-size: var(--app-font-xs);

    &--soldout {
      color: var(--app-color-text-4);
    }
  }

  &__name {
    margin: var(--app-space-1) var(--app-space-2) 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-xs);
  }

  &__price-row {
    display: flex;
    align-items: baseline;
    gap: 4px;
    margin: 2px var(--app-space-2) 0;
    min-width: 0;
  }

  // 海报化：秒杀价 ≥30px / 800（覆盖 Money 的 md 档）
  &__price {
    font-size: var(--app-font-price-3xl);
    font-weight: var(--app-font-weight-price);
    font-variant-numeric: tabular-nums;
  }

  &__price-row :deep(.money) {
    font-size: var(--app-font-price-3xl);
    font-weight: var(--app-font-weight-price);
    font-variant-numeric: tabular-nums;
  }

  &__original {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-decoration: line-through;
  }

  &__cta {
    display: block;
    margin: var(--app-space-1) var(--app-space-2) 0;
    height: 22px;
    border-radius: var(--app-radius-pill);
    color: #fff;
    font-size: var(--app-font-xs);
    line-height: 22px;
    text-align: center;
    background: var(--app-gradient-primary);
    box-shadow: var(--app-shadow-primary);

    &--soldout {
      background: var(--app-color-text-4);
      box-shadow: none;
    }
  }
}
</style>
