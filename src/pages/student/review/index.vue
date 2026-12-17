<template>
  <div class="review-page">
    <van-nav-bar title="发表评价" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 档口信息 -->
    <div v-if="detail" class="review-page__shop">
      <div class="review-page__shop-name">{{ shopNameOf(detail.order.shopId) }}</div>
      <div class="review-page__shop-hint">订单已送达，你的评价对其他同学很有帮助</div>
    </div>

    <!-- 星级打分 -->
    <div class="review-page__rating-card">
      <div class="review-page__rating-label">总体评分</div>
      <van-rate v-model="rating" :size="26" :color="'var(--app-color-warning)'" />
      <span class="review-page__rating-text">{{ RATING_TEXT[rating] ?? '' }}</span>
    </div>

    <!-- 文字评价 -->
    <van-cell-group inset class="review-page__content-group">
      <van-field
        v-model="content"
        type="textarea"
        rows="4"
        autosize
        maxlength="200"
        show-word-limit
        placeholder="说说口味、分量、配送体验…（选填）"
      />
    </van-cell-group>

    <!-- 图片（最多 3 张，本地预览） -->
    <van-cell-group inset title="添加图片（选填，最多 3 张）">
      <div class="review-page__upload">
        <van-uploader
          v-model="fileList"
          :max-count="3"
          :max-size="5 * 1024 * 1024"
          @oversize="showToast('图片不能超过 5MB')"
        />
      </div>
    </van-cell-group>

    <!-- 提交 -->
    <div class="review-page__footer">
      <van-button type="primary" round block :loading="submitting" :disabled="submitting" @click="onSubmit">
        提交评价
      </van-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useRequest } from '@/api/useRequest'
import { getOrderDetail } from '@/api/order'
import { createReview } from '@/api/review'
import { useBadgeStore } from '@/store/badge'
import { uploadImage } from '@/api/upload'
import { useShopStore } from '@/store/shop'
import { validateReviewInput } from '@/utils/review'
import type { UploaderFileListItem } from 'vant'

const route = useRoute()
const router = useRouter()
const shopStore = useShopStore()
const badgeStore = useBadgeStore()

const orderId = computed(() => Number(route.params.orderId))

const { data: detail } = useRequest(getOrderDetail, {
  defaultParams: () => [orderId.value],
  refreshDeps: [orderId],
})

function shopNameOf(shopId: number): string {
  return shopStore.nameOf(shopId) ?? `档口 #${shopId}`
}

const RATING_TEXT: Record<number, string> = {
  1: '非常差',
  2: '较差',
  3: '一般',
  4: '满意',
  5: '超赞',
}

// ---------- 表单 ----------
const rating = ref(5)
const content = ref('')
const fileList = ref<UploaderFileListItem[]>([])
const submitting = ref(false)

/** 单图提交策略（批次 G2）：File 走真实 POST /uploads 拿 URL；失败降级本地 base64，不阻断提交 */
async function uploadFileOrFallback(f: UploaderFileListItem): Promise<string> {
  if (f.file) {
    try {
      const result = await uploadImage(f.file, { silent: true })
      if (result && result.url) return result.url
    } catch {
      // 上传失败：降级本地内容
    }
  }
  return f.content ? String(f.content) : f.url ?? ''
}

async function onSubmit(): Promise<void> {
  if (submitting.value) return
  const preliminary = fileList.value
    .map((f) => (f.content ? String(f.content) : f.url ?? ''))
    .filter((url) => url !== '')
  const validation = validateReviewInput({ rating: rating.value, content: content.value, images: preliminary })
  if (!validation.valid) {
    showToast(validation.message ?? '评价内容不合法')
    return
  }
  if (!detail.value) {
    showToast('订单信息加载中，请稍候')
    return
  }

  submitting.value = true
  try {
    // 逐张上传（≤5MB 已由 van-uploader max-size + oversize 拦截）
    const images = (await Promise.all(fileList.value.map(uploadFileOrFallback))).filter(
      (url) => url !== '',
    )
    await createReview({
      orderId: orderId.value,
      shopId: detail.value.order.shopId,
      rating: rating.value,
      content: content.value.trim(),
      images,
    })
    showToast('评价成功')
    badgeStore.recordReview() // v4.1 P3：好评达人徽章计数
    void router.back()
  } catch {
    // 错误已由 request 层 Toast（如「该订单已评价过」「仅已送达订单可评价」）
  } finally {
    submitting.value = false
  }
}

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.review-page {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  &__shop {
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-bottom: 1px solid var(--app-color-border);
  }

  &__shop-name {
    margin-bottom: 2px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__shop-hint {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__rating-card {
    display: flex;
    align-items: center;
    padding: var(--app-space-4);
    margin-top: var(--app-space-3);
    background: var(--app-color-bg-card);
  }

  &__rating-label {
    margin-right: var(--app-space-4);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__rating-text {
    margin-left: var(--app-space-3);
    color: var(--app-color-warning);
    font-size: var(--app-font-sm);
  }

  &__content-group {
    margin-top: var(--app-space-3);
  }

  &__upload {
    padding: var(--app-space-3) var(--app-space-4);
  }

  &__footer {
    margin-top: var(--app-space-6);
    padding: 0 var(--app-space-4);
  }
}
</style>
