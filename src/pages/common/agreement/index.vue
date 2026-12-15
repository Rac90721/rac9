<template>
  <div class="agreement-page">
    <van-nav-bar :title="title" left-arrow fixed placeholder @click-left="goBack" />
    <div class="agreement-page__body">
      <h1 class="agreement-page__title">{{ title }}</h1>
      <p class="agreement-page__date">更新日期：{{ updatedAt }}</p>

      <!-- 正文（批次 G2：GET /agreements 真实文本；接口失败回退本地占位文案） -->
      <div v-if="loading && !data" class="agreement-page__loading">
        <van-loading color="var(--app-color-primary)">协议加载中…</van-loading>
      </div>
      <div v-else class="agreement-page__content">{{ content }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRequest } from '@/api/useRequest'
import { getAgreement } from '@/api/support'

const route = useRoute()
const router = useRouter()

/** type=user（用户协议）/ privacy（隐私政策），缺省按用户协议 */
const agreementType = computed<'user' | 'privacy'>(() =>
  route.query.type === 'privacy' ? 'privacy' : 'user',
)

/** 本地兜底文案（接口失败/后端不可达时回退，保证页面永不空白） */
const FALLBACK: Record<'user' | 'privacy', { title: string; content: string }> = {
  user: {
    title: '用户协议',
    content:
      '欢迎使用校园外卖。本用户协议为占位文本，正式条款内容待产品与法务确认后接入。\n\n1. 服务说明：本平台为校内食堂档口外卖服务，支持配送到宿舍/教学楼交付点。\n2. 用户权益：我们承诺保护你的个人信息，仅用于订单履约与售后处理。\n3. 订单规则：下单支付后请留意配送时段；取消与售后规则以订单页面展示为准。\n4. 联系方式：如有疑问，请通过订单售后入口联系平台客服。',
  },
  privacy: {
    title: '隐私政策',
    content:
      '欢迎使用校园外卖。本隐私政策为占位文本，正式条款内容待产品与法务确认后接入。\n\n1. 信息收集：我们仅收集完成订单履约所必需的信息（手机号、交付点、支付凭证）。\n2. 信息使用：你的信息仅用于订单履约、售后处理与平台安全风控。\n3. 信息共享：未经你授权，我们不会向第三方提供你的个人信息。\n4. 联系方式：如有隐私相关问题，请通过订单售后入口联系平台客服。',
  },
}

const { data, loading, run } = useRequest(getAgreement, { manual: true })

const title = computed(() => data.value?.title ?? FALLBACK[agreementType.value].title)
const content = computed(() => data.value?.content ?? FALLBACK[agreementType.value].content)
const updatedAt = computed(() => data.value?.updatedAt ?? '2026-12-09')

watch(
  agreementType,
  (type) => {
    void run(type, { silent: true }) // 失败静默：回退本地文案（页面不空白）
  },
  { immediate: true },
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

  &__loading {
    display: flex;
    justify-content: center;
    padding: var(--app-space-6) 0;
  }

  &__content {
    color: var(--app-color-text-2);
    font-size: var(--app-font-md);
    line-height: 1.8;
    white-space: pre-line; // 后端正文段落按换行渲染
  }
}
</style>
