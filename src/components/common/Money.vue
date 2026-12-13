<template>
  <span class="money" :class="[`money--${size}`, `money--${color}`]">
    <template v-if="valid">
      <span v-if="negative" class="money__sign">-</span>
      <span v-if="showSymbol" class="money__symbol">¥</span>
      <span class="money__int">{{ integerPart }}</span>
      <span v-if="precision === 2" class="money__dec">.{{ decimalPart }}</span>
    </template>
    <template v-else>--</template>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  /** 金额（分）；null/undefined/NaN 显示 '--' */
  cents: number | null | undefined
  /** 字号档位：12/14/18/24px */
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** price = 价格强调色 */
  color?: 'default' | 'price'
  /** 是否渲染 ¥ 符号（小一号字号，美团风格） */
  showSymbol?: boolean
  /** 小数位：2 常规金额 / 0 标签场景（如"起送 ¥10"） */
  precision?: 2 | 0
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  color: 'default',
  showSymbol: true,
  precision: 2,
})

const valid = computed(() => typeof props.cents === 'number' && Number.isFinite(props.cents))

const negative = computed(() => valid.value && (props.cents as number) < 0)

/** 整数部分（千分位，不含符号） */
const integerPart = computed(() => {
  if (!valid.value) return ''
  const yuan = Math.trunc((props.cents as number) / 100)
  return Math.abs(yuan).toLocaleString('en-US')
})

/** 小数部分（两位，绝对值计算避免负数取余） */
const decimalPart = computed(() => {
  if (!valid.value) return ''
  return String(Math.abs(props.cents as number) % 100).padStart(2, '0')
})
</script>

<style scoped lang="scss">
.money {
  font-family: var(--app-font-price); // 价格数字：DIN 近似线
  font-weight: var(--app-font-weight-bold);
  line-height: 1;
  letter-spacing: 0.3px;

  &--sm {
    font-size: var(--app-font-sm);
  }

  &--md {
    font-size: var(--app-font-lg);
  }

  &--lg {
    font-size: var(--app-font-xl);
  }

  &--xl {
    font-size: var(--app-font-3xl);
  }

  &--default {
    color: inherit;
  }

  &--price {
    color: var(--app-color-price);
  }

  &__sign {
    margin-right: 0;
  }

  &__symbol {
    font-family: inherit;
    font-size: 0.7em;
    font-weight: var(--app-font-weight-medium);
    margin-right: 1px;
  }

  &__dec {
    font-size: 0.82em;
  }
}
</style>
