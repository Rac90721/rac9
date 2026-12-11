<template>
  <div class="agreement-page">
    <van-nav-bar :title="title" left-arrow fixed placeholder @click-left="goBack" />
    <div class="agreement-page__body">
      <h1 class="agreement-page__title">{{ title }}</h1>
      <p class="agreement-page__date">更新日期：2026-12-09</p>

      <!-- 占位文本（正式内容待产品/法务提供后替换） -->
      <div class="agreement-page__content">
        <p>欢迎使用校园外卖。本{{ title }}为占位文本，正式条款内容待产品与法务确认后接入。</p>
        <p>1. 服务说明：本平台为校内食堂档口外卖服务，支持配送到宿舍/教学楼交付点。</p>
        <p>2. 用户权益：我们承诺保护你的个人信息，仅用于订单履约与售后处理。</p>
        <p>3. 订单规则：下单支付后请留意配送时段；取消与售后规则以订单页面展示为准。</p>
        <p>4. 联系方式：如有疑问，请通过订单售后入口联系平台客服。</p>
        <p>（以上为占位内容，正式版本以实际发布为准）</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

/** type=user（用户协议）/ privacy（隐私政策），缺省按用户协议 */
const title = computed(() =>
  route.query.type === 'privacy' ? '隐私政策' : '用户协议',
)

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.agreement-page {
  min-height: 100vh;
  background: var(--app-color-bg-card);

  &__body {
    padding: var(--app-space-4) var(--app-space-5);
  }

  &__title {
    margin: 0 0 var(--app-space-1);
    color: var(--app-color-text-1);
    font-size: var(--app-font-2xl);
    font-weight: var(--app-font-weight-bold);
    text-align: center;
  }

  &__date {
    margin: 0 0 var(--app-space-5);
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-align: center;
  }

  &__content {
    color: var(--app-color-text-2);
    font-size: var(--app-font-md);
    line-height: 1.8;

    p {
      margin: 0 0 var(--app-space-3);
    }
  }
}
</style>
