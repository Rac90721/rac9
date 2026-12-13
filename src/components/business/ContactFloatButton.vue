<template>
  <button class="contact-float" type="button" @click="onClick">
    <van-icon name="service-o" size="22" />
    <span class="contact-float__text">联系商家</span>
  </button>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

/**
 * 悬浮「联系商家」按钮（IM 客服入口，封装可复用——未来商家端/其他页面直接挂载）。
 */
interface Props {
  orderId: number
}

const props = defineProps<Props>()

const router = useRouter()

function onClick(): void {
  void router.push(`/student/chat/${props.orderId}`)
}
</script>

<style scoped lang="scss">
.contact-float {
  position: fixed;
  right: var(--app-space-4);
  bottom: 110px;
  z-index: 90;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 10px 16px;
  border: none;
  border-radius: var(--app-radius-xl);
  color: #fff;
  font-size: var(--app-font-sm);
  background: var(--app-color-primary);
  box-shadow: 0 6px 16px rgba(255, 107, 53, 0.4);
  cursor: pointer;

  &:active {
    transform: scale(0.95);
  }

  &__text {
    white-space: nowrap;
  }
}
</style>
