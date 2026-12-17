<template>
  <div class="dish-item" :class="{ 'dish-item--sold-out': soldOut }">
    <!-- 主体：hasSpecs 时点击弹规格选择 -->
    <div class="dish-item__main" @click="hasSpecs && emit('select')">
      <div class="dish-item__img">
        <AppImage :src="image" :alt="dish.name">
          <template #fallback>
            <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
              <rect width="80" height="80" rx="8" fill="var(--app-color-bg-page)" />
              <circle cx="40" cy="40" r="16" fill="var(--app-color-border)" />
              <circle cx="40" cy="40" r="6" fill="var(--app-color-bg-card)" />
            </svg>
          </template>
        </AppImage>
        <span v-if="soldOut" class="dish-item__sold-out">已售罄</span>
      </div>

      <div class="dish-item__info">
        <div class="dish-item__name app-ellipsis">{{ dish.name }}</div>
        <div v-if="description" class="dish-item__desc app-ellipsis">{{ description }}</div>
        <div class="dish-item__bottom">
          <Money :cents="dish.priceCents" size="md" color="price" />
          <!-- 多规格：起售价（有效 SKU 最低价，0 元规格项不进菜品行，见 utils/price startingPriceCents） -->
          <span v-if="hasSpecs" class="dish-item__unit">起</span>
          <span v-if="sellable > 0" class="dish-item__stock">剩 {{ sellable }} 件</span>
        </div>
      </div>
    </div>

    <!-- 数量操作（受控）：quantity 由父级 cart store 驱动 -->
    <div class="dish-item__stepper">
      <template v-if="soldOut" />
      <template v-else-if="quantity === 0">
        <button class="dish-item__btn dish-item__btn--add" type="button" @click="emit('add')">+</button>
      </template>
      <template v-else>
        <button
          class="dish-item__btn dish-item__btn--minus"
          type="button"
          @click="emit('minus')"
        >
          −
        </button>
        <span class="dish-item__qty">{{ quantity }}</span>
        <button
          class="dish-item__btn dish-item__btn--add"
          :class="{ 'dish-item__btn--disabled': addDisabled }"
          type="button"
          :disabled="addDisabled"
          @click="emit('add')"
        >
          +
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import AppImage from '@/components/common/AppImage.vue'
import Money from '@/components/common/Money.vue'

interface Props {
  /** 最小展示契约：不绑死 SKU 全量类型 */
  dish: { id: number; name: string; priceCents: number }
  /** 描述文案，2 行省略 */
  description?: string
  /** 菜品图；失败 → 盘子占位 */
  image?: string
  status?: 'ON' | 'SOLD_OUT' | 'OFF'
  /** 实时可售量；0 视为售罄 */
  sellable?: number
  /** 受控数量（父级 cart store 驱动） */
  quantity: number
  /** 多规格：点击条目主体弹规格选择（emit select），右侧仅保留 + 按钮 */
  hasSpecs?: boolean
  /** 数量上限，默认 99（后端单规格上限） */
  maxQuantity?: number
}

const props = withDefaults(defineProps<Props>(), {
  description: undefined,
  image: undefined,
  status: 'ON',
  sellable: 0,
  hasSpecs: false,
  maxQuantity: 99,
})

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'minus'): void
  (e: 'select'): void
}>()

const soldOut = computed(() => props.status !== 'ON' || props.sellable === 0)

/** 加购上限 = min(通用上限, 实时可售)；仅 UI 禁用，真实校验在后端报价/建单 */
const max = computed(() => Math.min(props.maxQuantity, props.sellable))

const addDisabled = computed(() => soldOut.value || props.quantity >= max.value)
</script>

<style scoped lang="scss">
.dish-item {
  display: flex;
  align-items: flex-start;
  padding: var(--app-space-3) var(--app-space-4);
  background: var(--app-grad-card); // v6 R2 D-03：菜品卡柔和渐变底


  &--sold-out {
    .dish-item__img img {
      filter: grayscale(1);
    }
  }

  &__main {
    display: flex;
    flex: 1;
    min-width: 0;
  }

  &__img {
    position: relative;
    flex-shrink: 0;
    width: 88px;
    height: 88px;
    margin-right: var(--app-space-3);

    img,
    svg {
      width: 100%;
      height: 100%;
      border-radius: var(--app-radius-img);
    }

    img {
      object-fit: cover;
    }
  }

  &__sold-out {
    position: absolute;
    top: 50%;
    left: 50%;
    padding: 2px 8px;
    border-radius: var(--app-radius-sm);
    color: #fff;
    font-size: var(--app-font-sm);
    background: var(--app-color-mask);
    transform: translate(-50%, -50%);
    white-space: nowrap;
  }

  &__info {
    flex: 1;
    min-width: 0;
    padding-top: 2px;
  }

  &__name {
    color: var(--app-color-text-1);
    font-size: 15px;
    font-weight: var(--app-font-weight-bold);
  }

  &__desc {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__bottom {
    display: flex;
    align-items: baseline;
    margin-top: var(--app-space-2);

    // 价格 18/800 红
    :deep(.money) {
      font-size: var(--app-font-xl);
      font-weight: var(--app-font-weight-price);
      font-variant-numeric: tabular-nums;
    }
  }

  &__unit {
    margin-left: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__stock {
    margin-left: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__stepper {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    align-self: flex-end;
    margin-left: var(--app-space-2);
  }

  &__btn {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: none;
    border-radius: 50%;
    font-size: var(--app-font-lg);
    line-height: 1;
    cursor: pointer;

    // 命中区扩到 ≥44×44（视觉 26px，拇指可点）
    &::after {
      content: '';
      position: absolute;
      inset: -9px;
    }

    &:active {
      opacity: 0.8;
      transform: scale(0.9);
      transition: transform var(--app-dur-press) var(--app-ease-spring);
    }

    &--add {
      color: #fff;
      background: var(--app-color-primary);
    }

    &--minus {
      color: var(--app-color-primary);
      background: var(--app-color-primary-soft);
    }

    &--disabled {
      color: var(--app-color-text-4);
      background: var(--app-color-bg-page);
      cursor: not-allowed;
    }
  }

  &__qty {
    min-width: 28px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
    text-align: center;
  }
}
</style>
