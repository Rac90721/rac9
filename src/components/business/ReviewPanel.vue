<template>
  <div class="review-panel">
    <!-- 三态 -->
    <LoadingSkeleton v-if="loading" type="list" :rows="4" />
    <template v-else-if="error">
      <van-empty image="network" description="网络异常，请检查网络连接">
        <van-button size="small" type="primary" round @click="loadFirst">重新加载</van-button>
      </van-empty>
    </template>
    <EmptyState
      v-else-if="reviews.length === 0"
      icon="order"
      description="还没有评价，快来抢沙发～"
    />

    <template v-else-if="result">
      <!-- 综合评分卡（无评价店 avgRating 为 undefined → 显示「--」） -->
      <div class="review-panel__summary">
        <div class="review-panel__score">
          <span class="review-panel__score-num">{{ formatAvgRating(result.summary.avgRating) }}</span>
          <span class="review-panel__score-unit">分</span>
        </div>
        <div class="review-panel__score-side">
          <van-rate :model-value="result.summary.avgRating ?? 0" readonly allow-half :size="14" color="var(--app-color-warning)" />
          <!-- v7 R2 F-04：总数与可见条数说明自洽（后端 total 为该店历史评价总数，当前返回最新 3 条） -->
          <span class="review-panel__total">
            共 {{ result.summary.total }} 条评价（仅展示最新 {{ reviews.length }} 条）
          </span>
        </div>
      </div>

      <!-- 评价标签云（v6 K9：button 可点筛选，再点取消，「全部」复位） -->
      <div v-if="result.summary.tags.length > 0" class="review-panel__tags">
        <button
          class="review-panel__tag"
          :class="{ 'review-panel__tag--active': activeTag === '' }"
          type="button"
          @click="onTagClick('')"
        >
          全部 {{ reviews.length }}
        </button>
        <button
          v-for="tag in result.summary.tags"
          :key="tag.text"
          class="review-panel__tag"
          :class="{ 'review-panel__tag--active': activeTag === tag.text }"
          type="button"
          @click="onTagClick(tag.text)"
        >
          {{ tag.text }} {{ tag.count }}
        </button>
      </div>

      <!-- 筛选空态（该标签暂无命中） -->
      <div v-if="filteredReviews.length === 0" class="review-panel__empty">
        <span class="review-panel__empty-text">该标签暂无评价</span>
        <button class="review-panel__empty-btn" type="button" @click="onTagClick('')">看全部</button>
      </div>

      <!-- 评价列表 -->
      <div v-for="review in filteredReviews" :key="review.id" class="review-panel__item">
        <div class="review-panel__head">
          <div class="review-panel__avatar">{{ review.userName.slice(0, 1) }}</div>
          <div class="review-panel__user">
            <span class="review-panel__name">{{ review.userName }}</span>
            <span class="review-panel__time">{{ relativeTime(review.createdAt) }}</span>
          </div>
          <van-rate :model-value="review.rating" readonly :size="12" color="var(--app-color-warning)" />
        </div>
        <p class="review-panel__content">{{ review.content }}</p>
        <!-- 商家回复（批次 2：后端 review_reply 表，有回复才渲染） -->
        <div v-if="review.reply" class="review-panel__reply">
          <span class="review-panel__reply-label">商家回复</span>
          <span class="review-panel__reply-content">{{ review.reply.content }}</span>
        </div>
        <!-- 图片（最多 3 张，圆角，点击大图预览） -->
        <div v-if="review.images.length > 0" class="review-panel__images">
          <AppImage
            v-for="image in review.images"
            :key="image.id"
            :src="image.url"
            alt="评价图片"
            class="review-panel__image"
            @click="previewImages(review.images, image.id)"
          />
        </div>
        <!-- 点赞（本地状态） -->
        <div class="review-panel__foot">
          <button
            class="review-panel__like"
            :class="{ 'review-panel__like--active': review.liked }"
            type="button"
            @click="toggleLike(review)"
          >
            <van-icon :name="review.liked ? 'good-job' : 'good-job-o'" size="14" />
            {{ review.likes + (review.liked ? 1 : 0) }}
          </button>
        </div>
      </div>

      <!-- 加载更多（后端 cursor 分页） -->
      <div v-if="nextCursor" class="review-panel__more">
        <van-button
          size="small"
          round
          plain
          type="primary"
          :loading="loadingMore"
          loading-text="加载中"
          @click="loadMore"
        >
          加载更多评价
        </van-button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { showImagePreview } from 'vant'
import { useRequest } from '@/api/useRequest'
import { getShopReviews } from '@/api/review'
import { formatAvgRating } from '@/utils/review'
import { relativeTime } from '@/utils/format'
import AppImage from '@/components/common/AppImage.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'
import type { ReviewImage, ShopReview } from '@/types/review'

interface Props {
  shopId: number
}

const props = defineProps<Props>()

const { data: result, loading, error, run } = useRequest(getShopReviews, { manual: true })

/** 累计列表（批次 2：后端 cursor 分页，逐页追加） */
const reviews = ref<ShopReview[]>([])
const nextCursor = ref<string | null>(null)
const loadingMore = ref(false)

// ---------- v6 K9：标签筛选（点选命中 tags 或正文包含；再点取消；「全部」复位） ----------
const activeTag = ref('')

function onTagClick(tag: string): void {
  activeTag.value = activeTag.value === tag ? '' : tag
}

const filteredReviews = computed<ShopReview[]>(() => {
  const tag = activeTag.value
  if (!tag) return reviews.value
  return reviews.value.filter(
    (r) => (r.tags ?? []).includes(tag) || r.content.includes(tag),
  )
})

async function loadFirst(): Promise<void> {
  const data = await run(props.shopId, { limit: 20 }, { silent: true })
  reviews.value = data?.reviews ?? []
  nextCursor.value = data?.nextCursor ?? null
}

async function loadMore(): Promise<void> {
  if (!nextCursor.value || loadingMore.value) return
  loadingMore.value = true
  const data = await run(
    props.shopId,
    { cursor: nextCursor.value, limit: 20 },
    { silent: true },
  )
  if (data) {
    reviews.value = [...reviews.value, ...data.reviews]
    nextCursor.value = data.nextCursor ?? null
  }
  loadingMore.value = false
}

watch(
  () => props.shopId,
  () => void loadFirst(),
)

onMounted(() => {
  void loadFirst()
})

function previewImages(images: ReviewImage[], startId: number): void {
  void showImagePreview({
    images: images.map((i) => i.url),
    startPosition: Math.max(0, images.findIndex((i) => i.id === startId)),
  })
}

/** 演示级点赞：仅本地状态翻转（不入库，后端评价接口落地后接入） */
function toggleLike(review: ShopReview): void {
  review.liked = !review.liked
}
</script>

<style scoped lang="scss">
.review-panel {
  padding: var(--app-space-2) var(--app-space-3);

  &__summary {
    display: flex;
    align-items: center;
    padding: var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
  }

  &__score {
    display: flex;
    align-items: baseline;
    margin-right: var(--app-space-4);
  }

  &__score-num {
    color: var(--app-color-warning);
    font-size: 34px;
    font-weight: var(--app-font-weight-bold);
    line-height: 1;
  }

  &__score-unit {
    margin-left: 2px;
    color: var(--app-color-warning);
    font-size: var(--app-font-sm);
  }

  &__score-side {
    display: flex;
    flex-direction: column;
  }

  &__total {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-2);
    padding: var(--app-space-3) var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
  }

  &__tag {
    padding: 4px 12px;
    border: 1px solid transparent;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    background: var(--app-color-bg-page);
    cursor: pointer;

    &--active {
      color: var(--app-color-primary-deep);
      border-color: var(--app-color-primary);
      background: var(--app-color-primary-soft);
      font-weight: var(--app-font-weight-bold);
    }
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--app-space-2);
    padding: var(--app-space-6) 0;
  }

  &__empty-text {
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__empty-btn {
    padding: 4px 16px;
    border: 1px solid var(--app-color-primary);
    border-radius: var(--app-radius-xl);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: transparent;
    cursor: pointer;
  }

  &__item {
    padding: var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
  }

  &__head {
    display: flex;
    align-items: center;
    margin-bottom: var(--app-space-2);
  }

  &__avatar {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    margin-right: var(--app-space-2);
    border-radius: 50%;
    color: #fff;
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-bold);
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-warning));
  }

  &__user {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    margin-right: var(--app-space-2);
  }

  &__name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-medium);
  }

  &__time {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__content {
    margin: 0 0 var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    line-height: 1.6;
  }

  &__images {
    display: flex;
    gap: var(--app-space-2);
    margin-bottom: var(--app-space-2);
  }

  &__reply {
    display: flex;
    gap: var(--app-space-2);
    padding: var(--app-space-2) var(--app-space-3);
    margin-bottom: var(--app-space-2);
    border-radius: var(--app-radius-md);
    background: var(--app-color-primary-soft);
  }

  &__reply-label {
    flex-shrink: 0;
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-xs);
    font-weight: var(--app-font-weight-bold);
  }

  &__reply-content {
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    line-height: 1.5;
  }

  &__more {
    display: flex;
    justify-content: center;
    padding: var(--app-space-3) 0;
  }

  &__image {
    width: 84px;
    height: 84px;
    border-radius: var(--app-radius-md);
    overflow: hidden;
    cursor: pointer;
  }

  &__foot {
    display: flex;
    justify-content: flex-end;
  }

  &__like {
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 3px 10px;
    border: none;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
    background: var(--app-color-bg-page);
    cursor: pointer;

    &--active {
      color: var(--app-color-primary);
      background: var(--app-color-primary-soft);
    }
  }
}
</style>
