<template>
  <div class="review-square">
    <van-nav-bar title="晒单广场" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 筛选：全部 / 好评(≥4星) / 有图 -->
    <van-tabs v-model:active="filterIndex" class="review-square__tabs" shrink @change="onFilterChange">
      <van-tab title="全部" />
      <van-tab title="好评" />
      <van-tab title="有图" />
    </van-tabs>

    <!-- 三态 -->
    <LoadingSkeleton v-if="loading" type="card" :rows="4" />
    <EmptyState v-else-if="posts.length === 0" icon="photo-o" description="还没有晒单，快去发表第一篇评价吧" />

    <div v-else class="review-square__list">
      <div v-for="post in posts" :key="post.id" class="review-square__card">
        <div class="review-square__head">
          <span class="review-square__avatar">
            <UserAvatar :avatar="null" :nickname="post.userName" :size="32" />
          </span>
          <div class="review-square__user">
            <span class="review-square__name">{{ post.userName }}</span>
            <span class="review-square__shop">{{ post.shopName }} · {{ relativeTime(post.createdAt) }}</span>
          </div>
          <van-rate :model-value="post.rating" readonly :size="12" color="var(--app-color-warning)" />
        </div>
        <p class="review-square__content">{{ post.content }}</p>
        <div v-if="post.images.length > 0" class="review-square__images">
          <AppImage
            v-for="(image, index) in post.images"
            :key="index"
            :src="image"
            alt="晒单图片"
            class="review-square__image"
            @click="preview(post.images, index)"
          />
        </div>
        <div class="review-square__foot">
          <button
            class="review-square__like"
            :class="{ 'review-square__like--active': post.liked }"
            type="button"
            @click="onLike(post)"
          >
            <van-icon :name="post.liked ? 'good-job' : 'good-job-o'" size="14" />
            {{ post.likes }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showImagePreview } from 'vant'
import { getSquarePosts, likeSquarePost, type SquareFilter, type SquarePost } from '@/api/review-square'
import { relativeTime } from '@/utils/format'
import AppImage from '@/components/common/AppImage.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'
import UserAvatar from '@/components/common/UserAvatar.vue'

const router = useRouter()

const FILTERS: SquareFilter[] = ['all', 'good', 'photo']
const filterIndex = ref(0)
const posts = ref<SquarePost[]>([])
const loading = ref(true)

async function load(): Promise<void> {
  loading.value = true
  posts.value = await getSquarePosts(FILTERS[filterIndex.value] ?? 'all')
  loading.value = false
}

function onFilterChange(): void {
  void load()
}

function onLike(post: SquarePost): void {
  void likeSquarePost(post.id).then((result) => {
    post.liked = result.liked
    post.likes = result.likes
  })
}

function preview(images: string[], start: number): void {
  void showImagePreview({ images, startPosition: start })
}

function goBack(): void {
  void router.back()
}

onMounted(() => {
  void load()
})
</script>

<style scoped lang="scss">
.review-square {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);

  &__tabs {
    background: var(--app-color-bg-card);
  }

  &__list {
    padding: var(--app-space-3) var(--app-space-3) 0;
  }

  &__card {
    padding: var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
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

  &__shop {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__content {
    margin: 0 0 var(--app-space-2);
    color: var(--app-color-text-2);
    font-size: var(--app-font-md);
    line-height: 1.6;
  }

  &__images {
    display: flex;
    gap: var(--app-space-2);
    margin-bottom: var(--app-space-2);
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
