<template>
  <div class="app-state" :class="`app-state--${type}`">
    <!-- 内联 SVG 插画（不落图片文件、不占素材额度；4 张暖色扁平图） -->
    <svg class="app-state__art" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="56" class="app-state__bg" />
      <use :href="`#${symbolId}`" />
    </svg>

    <h3 v-if="resolvedTitle" class="app-state__title">{{ resolvedTitle }}</h3>
    <p v-if="description" class="app-state__desc">{{ description }}</p>

    <div v-if="resolvedAction" class="app-state__action">
      <button class="app-state__btn" type="button" @click="onAction">{{ resolvedAction }}</button>
    </div>

    <div v-if="$slots.default" class="app-state__extra">
      <slot />
    </div>

    <!-- 插画定义（symbol 复用，全局唯一 id） -->
    <svg xmlns="http://www.w3.org/2000/svg" class="app-state__defs" aria-hidden="true">
      <!-- 空购物车 -->
      <symbol id="app-state-cart" viewBox="0 0 120 120">
        <g fill="none" stroke="var(--app-color-primary)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M34 46h52l-5 40a6 6 0 0 1-6 5H45a6 6 0 0 1-6-5l-5-40z" />
          <path d="M44 46l8-18m24 18l-8-18" />
          <circle cx="50" cy="82" r="4" />
          <circle cx="70" cy="82" r="4" />
        </g>
      </symbol>
      <!-- 无订单 -->
      <symbol id="app-state-order" viewBox="0 0 120 120">
        <g fill="none" stroke="var(--app-color-primary)" stroke-width="4" stroke-linecap="round">
          <rect x="36" y="28" width="48" height="64" rx="8" />
          <path d="M46 48h28M46 60h28M46 72h18" />
        </g>
      </symbol>
      <!-- 无结果 -->
      <symbol id="app-state-search" viewBox="0 0 120 120">
        <g fill="none" stroke="var(--app-color-primary)" stroke-width="4" stroke-linecap="round">
          <circle cx="54" cy="54" r="20" />
          <path d="M68 68l18 18" />
          <path d="M46 54h16" />
        </g>
      </symbol>
      <!-- 离线 -->
      <symbol id="app-state-offline" viewBox="0 0 120 120">
        <g fill="none" stroke="var(--app-color-primary)" stroke-width="4" stroke-linecap="round">
          <path d="M40 80a18 18 0 0 1 2-36 24 24 0 0 1 45 6 15 15 0 0 1-1 30z" />
          <path d="M42 92l36-56" />
        </g>
      </symbol>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/**
 * 统一空态 / 错误态 / 离线态组件（v5 · G2）。
 * 替代裸 `van-empty`（默认图无品牌感）：一张暖色扁平插画 + 一句主动作 + 可选「重试」。
 * 覆盖 ≥6 个列表页：订单 / 券 / 消息 / 足迹 / 搜索 / 售后 / 首页档口。
 */
interface Props {
  /** 三态：空 / 错 / 离线 */
  type?: 'empty' | 'error' | 'offline'
  /** 插画选择（缺省按 type 推：empty→cart、error→order、offline→offline） */
  illustration?: 'cart' | 'order' | 'search' | 'offline'
  /** 标题（缺省按 type 推） */
  title?: string
  /** 说明文案 */
  description?: string
  /** 动作按钮文案（error 缺省「重试」；空态需显式传才显示） */
  actionText?: string
}

const props = withDefaults(defineProps<Props>(), {
  type: 'empty',
  illustration: undefined,
  title: undefined,
  description: undefined,
  actionText: undefined,
})

const emit = defineEmits<{
  /** 点动作按钮（重试 / 去逛逛） */
  (e: 'retry'): void
  (e: 'action'): void
}>()

const symbolId = computed<string>(() => {
  if (props.illustration) return `app-state-${props.illustration}`
  if (props.type === 'offline') return 'app-state-offline'
  if (props.type === 'error') return 'app-state-order'
  return 'app-state-cart'
})

const resolvedTitle = computed<string>(() => {
  if (props.title) return props.title
  if (props.type === 'offline') return '网络好像断了'
  if (props.type === 'error') return '加载失败了'
  return '这里还空着'
})

const resolvedAction = computed<string>(() => {
  if (props.actionText) return props.actionText
  if (props.type === 'error') return '重试'
  return ''
})

function onAction(): void {
  // error / offline 默认语义就是「重试」，同时抛 action 兼容「去逛逛」这类自定义动作
  emit('retry')
  emit('action')
}
</script>

<style scoped lang="scss">
.app-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--app-space-8) var(--app-space-4);

  &__art {
    width: 112px;
    height: 112px;
    margin-bottom: var(--app-space-3);
  }

  &__bg {
    fill: var(--app-color-primary-soft);
  }

  &__title {
    margin: 0 0 var(--app-space-1);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__desc {
    max-width: 82%;
    margin: 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
    line-height: 1.6;
    text-align: center;
  }

  &__action {
    margin-top: var(--app-space-4);
  }

  &__btn {
    height: 40px;
    padding: 0 var(--app-space-6);
    border: none;
    border-radius: var(--app-radius-pill);
    color: #fff;
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
    background: var(--app-gradient-primary);
    box-shadow: var(--app-shadow-primary);
    cursor: pointer;

    &:active {
      transform: scale(0.96);
      transition: transform var(--app-dur-press) ease;
    }
  }

  &__extra {
    margin-top: var(--app-space-4);
    width: 100%;
  }

  &__defs {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
  }
}
</style>
