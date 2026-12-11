<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ maxHeight: '80vh' }"
    @update:show="emit('update:show', $event)"
  >
    <div v-if="product" class="sku-popup">
      <!-- 商品头 + 实时计价 -->
      <div class="sku-popup__head">
        <div class="sku-popup__title app-ellipsis">{{ product.name }}</div>
        <div class="sku-popup__price">
          <Money :cents="dishTotal" size="xl" color="price" />
          <span class="sku-popup__unit">/份</span>
        </div>
      </div>

      <!-- 规格组（多组联动：每组独立单选） -->
      <div v-for="(group, gi) in groups" :key="`${group.name}-${gi}`" class="sku-popup__group">
        <div class="sku-popup__group-name">{{ group.name }}</div>
        <div class="sku-popup__options">
          <button
            v-for="sku in group.skus"
            :key="sku.id"
            class="sku-popup__option"
            :class="{
              'sku-popup__option--active': selected[gi] === sku.id,
              'sku-popup__option--disabled': sku.status === 'SOLD_OUT' || sku.sellable === 0,
            }"
            type="button"
            :disabled="sku.status === 'SOLD_OUT' || sku.sellable === 0"
            @click="selected[gi] = sku.id"
          >
            <span>{{ sku.name }}</span>
            <Money
              v-if="sku.priceCents > 0"
              :cents="sku.priceCents"
              size="sm"
              color="price"
            />
          </button>
        </div>
      </div>

      <!-- 加料区（带价格追加；无数据不渲染） -->
      <div v-if="toppings.length > 0" class="sku-popup__group">
        <div class="sku-popup__group-name">加料</div>
        <div v-for="t in toppings" :key="t.id" class="sku-popup__topping">
          <div class="sku-popup__topping-info">
            <span>{{ t.name }}</span>
            <Money :cents="t.priceCents" size="sm" />
          </div>
          <div class="sku-popup__topping-stepper">
            <button
              class="sku-popup__small-btn"
              type="button"
              :disabled="(toppingQty[t.id] ?? 0) === 0"
              @click="onToppingMinus(t.id)"
            >
              −
            </button>
            <span class="sku-popup__topping-qty">{{ toppingQty[t.id] ?? 0 }}</span>
            <button class="sku-popup__small-btn" type="button" @click="onToppingAdd(t.id)">+</button>
          </div>
        </div>
      </div>

      <!-- 底部：数量 + 确认（合计 =（规格组 + 加料）× 数量） -->
      <div class="sku-popup__footer">
        <div class="sku-popup__qty">
          <button
            class="sku-popup__qty-btn"
            type="button"
            :disabled="qty <= 1"
            @click="qty -= 1"
          >
            −
          </button>
          <span class="sku-popup__qty-num">{{ qty }}</span>
          <button
            class="sku-popup__qty-btn sku-popup__qty-btn--plus"
            type="button"
            :disabled="qty >= maxQty"
            @click="qty += 1"
          >
            +
          </button>
        </div>
        <van-button type="primary" round class="sku-popup__confirm" @click="onConfirm">
          加入购物车
          <template v-if="dishTotal > 0">
            · <Money :cents="dishTotal * qty" size="sm" />
          </template>
        </van-button>
      </div>
      <div class="sku-popup__safe" />
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Money from '@/components/common/Money.vue'
import { calcDishTotal, type SkuChoice, type ToppingChoice } from '@/utils/price'
import type { ShopProduct, SkuGroup, Topping } from '@/types/browse'

interface Props {
  show: boolean
  /** 商品（所属分类/名称） */
  product: Pick<ShopProduct, 'id' | 'name'> | null
  /** 规格组（多组联动：杯型/辣度/冰量等，每组单选；空数组 = 无规格） */
  groups: SkuGroup[]
  /** 加料项（带价格追加；无数据传空数组，加料区不渲染） */
  toppings?: Topping[]
  /** 已选数量（编辑购物车行时回填） */
  defaultQty?: number
}

const props = withDefaults(defineProps<Props>(), {
  toppings: () => [],
  defaultQty: 1,
})

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  /**
   * 确认加购。
   * unitPriceCents 为含加料的单价（分）——购物车行按此计价，
   * 保证「规格组 + 加料」组合价格一致。
   */
  (
    e: 'confirm',
    payload: { skuId: number; qty: number; toppings: Record<number, number>; unitPriceCents: number },
  ): void
}>()

// ---------- 选择状态（组 index → skuId） ----------
const selected = reactive<Record<number, number>>({})
const qty = ref(1)
const toppingQty = reactive<Record<number, number>>({})

watch(
  () => props.show,
  (visible) => {
    if (!visible) return
    // 打开时重置：每组默认选第一个可售规格；数量与加料清零
    qty.value = Math.max(1, props.defaultQty)
    for (const key of Object.keys(selected)) delete selected[Number(key)]
    for (const key of Object.keys(toppingQty)) delete toppingQty[Number(key)]
    props.groups.forEach((group, gi) => {
      const firstSellable = group.skus.find((s) => s.status === 'ON' && s.sellable > 0)
      if (firstSellable) selected[gi] = firstSellable.id
    })
  },
)

const maxQty = computed(() => {
  // 数量上限取第一组选中规格的可售量（其余组仅作规格属性）；无规格组时不限量
  if (props.groups.length === 0) return 99
  const first = props.groups[0]?.skus.find((s) => s.id === selected[0])
  return Math.min(99, first?.sellable ?? 1)
})

// ---------- 计价（纯函数，全分）：规格组合计 + 加料合计 ----------
const skuChoices = computed<SkuChoice[]>(() => {
  const out: SkuChoice[] = []
  props.groups.forEach((group, gi) => {
    const picked = group.skus.find((s) => s.id === selected[gi])
    if (picked) out.push({ groupIndex: gi, skuId: picked.id, priceCents: picked.priceCents })
  })
  return out
})

const toppingChoices = computed<ToppingChoice[]>(() =>
  props.toppings
    .filter((t) => (toppingQty[t.id] ?? 0) > 0)
    .map((t) => ({ toppingId: t.id, qty: toppingQty[t.id] ?? 0, priceCents: t.priceCents })),
)

const dishTotal = computed(() => calcDishTotal(skuChoices.value, toppingChoices.value))

// ---------- 加料数量 ----------
function onToppingAdd(id: number): void {
  toppingQty[id] = Math.min((toppingQty[id] ?? 0) + 1, 9)
}
function onToppingMinus(id: number): void {
  toppingQty[id] = Math.max((toppingQty[id] ?? 0) - 1, 0)
}

// ---------- 确认 ----------
function onConfirm(): void {
  // 主规格取第一组选中（后端订单行只认一个 skuId）
  const primarySkuId = selected[0]
  if (primarySkuId === undefined && props.groups.length > 0) return
  const skuId = primarySkuId ?? props.product?.id ?? 0
  emit('confirm', {
    skuId,
    qty: qty.value,
    toppings: { ...toppingQty },
    unitPriceCents: dishTotal.value,
  })
  emit('update:show', false)
}
</script>

<style scoped lang="scss">
.sku-popup {
  padding: var(--app-space-4) var(--app-space-4) 0;

  &__head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
  }

  &__title {
    flex: 1;
    min-width: 0;
    margin-right: var(--app-space-3);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__price {
    flex-shrink: 0;
  }

  &__unit {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__group {
    margin-bottom: var(--app-space-3);
  }

  &__group-name {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-2);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__options {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-2);
  }

  &__option {
    display: flex;
    align-items: center;
    gap: var(--app-space-1);
    padding: 6px 12px;
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-md);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    background: var(--app-color-bg-card);
    cursor: pointer;

    &--active {
      color: var(--app-color-primary);
      border-color: var(--app-color-primary);
      background: var(--app-color-primary-soft);
    }

    &--disabled {
      color: var(--app-color-text-4);
      cursor: not-allowed;
      text-decoration: line-through;
    }
  }

  &__topping {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-2) 0;
    border-bottom: 1px solid var(--app-color-border);

    &:last-child {
      border-bottom: none;
    }
  }

  &__topping-info {
    display: flex;
    align-items: center;
    gap: var(--app-space-1);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
  }

  &__topping-stepper {
    display: flex;
    align-items: center;
  }

  &__small-btn {
    width: 22px;
    height: 22px;
    border: none;
    border-radius: 50%;
    color: var(--app-color-primary);
    font-size: var(--app-font-md);
    background: var(--app-color-primary-soft);
    cursor: pointer;

    &:disabled {
      color: var(--app-color-text-4);
      background: var(--app-color-bg-page);
    }
  }

  &__topping-qty {
    min-width: 28px;
    text-align: center;
    font-size: var(--app-font-md);
  }

  &__footer {
    display: flex;
    align-items: center;
    padding: var(--app-space-3) 0;
    border-top: 1px solid var(--app-color-border);
  }

  &__qty {
    display: flex;
    align-items: center;
    margin-right: var(--app-space-3);
  }

  &__qty-btn {
    width: 28px;
    height: 28px;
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

  &__qty-num {
    min-width: 36px;
    text-align: center;
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-medium);
  }

  &__confirm {
    flex: 1;
  }

  &__safe {
    height: var(--app-safe-bottom);
  }
}
</style>
