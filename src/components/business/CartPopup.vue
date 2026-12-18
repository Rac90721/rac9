<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ maxHeight: '60vh' }"
    @update:show="emit('update:show', $event)"
  >
    <div class="cart-popup">
      <div class="cart-popup__head">
        <span class="cart-popup__title">已选商品</span>
        <button class="cart-popup__clear" type="button" @click="onClear">
          <van-icon name="delete-o" />
          清空
        </button>
      </div>

      <div v-if="lines.length === 0" class="cart-popup__empty">
        <EmptyState icon="cart" description="购物车还是空的" />
      </div>

      <div v-else class="cart-popup__list">
        <div v-for="line in lines" :key="line.skuId" class="cart-popup__line">
          <!-- v6 R2 K3-f：购物车行商品图（第 4 处同源 resolveDishImage） -->
          <AppImage
            :src="resolveDishImage(line.productName ?? line.skuName)"
            :alt="line.skuName"
            class="cart-popup__img"
          />
          <div class="cart-popup__info">
            <div class="cart-popup__name app-ellipsis">{{ line.skuName }}</div>
            <div class="cart-popup__price">
              <Money :cents="line.priceCents" size="sm" color="price" />
            </div>
          </div>
          <div class="cart-popup__stepper">
            <button
              class="cart-popup__btn"
              type="button"
              :disabled="line.qty <= 1"
              @click="emit('minus', line.skuId)"
            >
              −
            </button>
            <span class="cart-popup__qty">{{ line.qty }}</span>
            <button
              class="cart-popup__btn cart-popup__btn--plus"
              type="button"
              :disabled="line.qty >= Math.min(99, line.sellable)"
              @click="emit('add', line.skuId)"
            >
              +
            </button>
          </div>
        </div>
      </div>
      <div class="cart-popup__safe" />
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import { showConfirmDialog } from 'vant'
import AppImage from '@/components/common/AppImage.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { resolveDishImage } from '@/constants/dishImage'
import Money from '@/components/common/Money.vue'
import type { CartLine } from '@/store/cart'

interface Props {
  show: boolean
  lines: CartLine[]
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'add', skuId: number): void
  (e: 'minus', skuId: number): void
  (e: 'clear'): void
}>()

function onClear(): void {
  void showConfirmDialog({
    title: '清空购物车',
    message: '确定清空已选商品吗？',
    confirmButtonColor: 'var(--app-color-primary)',
  })
    .then(() => emit('clear'))
    .catch(() => {
      // 取消：不处理
    })
}
</script>

<style scoped lang="scss">
.cart-popup {
  padding: var(--app-space-4) var(--app-space-4) 0;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__clear {
    display: flex;
    align-items: center;
    border: none;
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
    background: transparent;
    cursor: pointer;
  }

  &__list {
    max-height: 42vh;
    overflow-y: auto;
  }

  &__line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-3) 0;
    border-bottom: 1px solid var(--app-color-border);

    &:last-child {
      border-bottom: none;
    }
  }

  // v9 R3：复合选择器提特异性（0,3,0），固定 44×44 与 AppImage 默认 100% 解耦（任何 CSS 顺序生效）
  &__img:is(.van-image, .app-image__fallback) {
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    margin-right: var(--app-space-2);
    border-radius: var(--app-radius-md);
    overflow: hidden;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
    margin-right: var(--app-space-3);
  }

  &__name {
    margin-bottom: var(--app-space-1);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
  }

  &__stepper {
    display: flex;
    flex-shrink: 0;
    align-items: center;
  }

  &__btn {
    width: 26px;
    height: 26px;
    border: none;
    border-radius: 50%;
    color: var(--app-color-primary);
    font-size: var(--app-font-lg);
    background: var(--app-color-primary-soft);
    cursor: pointer;

    &:disabled {
      color: var(--app-color-text-4);
      background: var(--app-color-bg-page);
    }

    &--plus {
      color: #fff;
      background: var(--app-color-primary);
    }
  }

  &__qty {
    min-width: 34px;
    text-align: center;
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__safe {
    height: var(--app-safe-bottom);
  }
}
</style>
