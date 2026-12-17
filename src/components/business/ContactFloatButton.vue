<template>
  <button class="contact-float" type="button" aria-label="联系商家" @click="onClick">
    <van-icon name="service-o" size="20" />
    <span class="contact-float__text">客服</span>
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
  right: var(--app-space-3);
  bottom: 136px;
  z-index: 90;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 46px;
  height: 46px;
  border: none;
  border-radius: 50%;
  color: #fff;
  font-size: 10px;
  line-height: 1;
  background: var(--app-gradient-primary);
  box-shadow: var(--app-shadow-primary);
  cursor: pointer;

  &:active {
    transform: scale(0.95);
  }

  &__text {
    white-space: nowrap;
  }
}
</style>
