<template>
  <div class="addon-shelf">
    <div class="addon-shelf__head">
      <van-icon name="fire-o" color="var(--app-color-price)" />
      <span class="addon-shelf__title">凑单神器</span>
      <span class="addon-shelf__hint">再买 {{ formatCents(diffCents) }} 享满减</span>
    </div>

    <div class="addon-shelf__list">
      <div
        v-for="sku in skus"
        :key="sku.id"
        class="addon-shelf__item"
        :class="{ 'addon-shelf__item--in-cart': quantityOf(sku.id) > 0 }"
      >
        <div class="addon-shelf__info">
          <span class="addon-shelf__name app-ellipsis">{{ sku.name }}</span>
          <Money :cents="sku.priceCents" size="sm" color="price" />
        </div>
        <button
          class="addon-shelf__add"
          type="button"
          :disabled="quantityOf(sku.id) >= Math.min(99, sku.sellable)"
          @click="emit('add', sku)"
        >
          {{ quantityOf(sku.id) > 0 ? `+${quantityOf(sku.id)}` : '+' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Money from '@/components/common/Money.vue'
import { formatCents } from '@/utils/format'
import type { ShopSku } from '@/types/browse'

interface Props {
  /** 推荐 SKU（recommendAddOns 结果） */
  skus: ShopSku[]
  /** 距满减门槛差额（分） */
  diffCents: number
  /** 当前购物车数量查询 */
  quantityOf: (skuId: number) => number
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'add', sku: ShopSku): void
}>()
</script>

<style scoped lang="scss">
.addon-shelf {
  margin: var(--app-space-2) var(--app-space-4) 0;
  padding: var(--app-space-3);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-lg);

  &__head {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-bottom: var(--app-space-2);
  }

  &__title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__hint {
    color: var(--app-color-price);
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

  &__item {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--app-space-2);
    padding: 6px 10px;
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-md);
    background: var(--app-color-bg-page);

    &--in-cart {
      border-color: var(--app-color-primary);
    }
  }

  &__info {
    display: flex;
    flex-direction: column;
    max-width: 96px;
  }

  &__name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-xs);
  }

  &__add {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 50%;
    color: #fff;
    font-size: var(--app-font-md);
    background: var(--app-color-primary);
    cursor: pointer;

    &:disabled {
      background: var(--app-color-text-4);
      cursor: not-allowed;
    }
  }
}
</style>
