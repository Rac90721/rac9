<template>
  <div class="home-banner">
    <van-swipe
      :autoplay="3500"
      :loop="banners.length > 1"
      lazy-render
      class="home-banner__swipe"
      @change="activeIndex = $event"
    >
      <van-swipe-item v-for="banner in banners" :key="banner.id">
        <div
          class="home-banner__item"
          :style="{ background: `linear-gradient(120deg, ${banner.gradient[0]}, ${banner.gradient[1]})` }"
          role="button"
          @click="onClick(banner)"
        >
          <div class="home-banner__text">
            <div class="home-banner__title">{{ banner.title }}</div>
            <div class="home-banner__subtitle">{{ banner.subtitle }}</div>
            <span class="home-banner__cta">立即抢购</span>
          </div>
          <!-- 网络高清图（AppImage 立即加载 + 破图渐变插画兜底） -->
          <div class="home-banner__img-wrap">
            <AppImage :src="banner.imageUrl ?? undefined" :alt="banner.title">
              <template #fallback>
                <div class="home-banner__fallback">
                  <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round">
                    <path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
                    <path d="M4 15l4.5-4.5 3.5 3.5 2-2L19 17" />
                  </svg>
                </div>
              </template>
            </AppImage>
          </div>
        </div>
      </van-swipe-item>

      <!-- 自定义指示器（小圆点，激活态变宽） -->
      <template #indicator>
        <div class="home-banner__dots">
          <span
            v-for="(banner, index) in banners"
            :key="banner.id"
            class="home-banner__dot"
            :class="{ 'home-banner__dot--active': index === activeIndex }"
          />
        </div>
      </template>
    </van-swipe>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { showToast } from 'vant'
import { useRouter } from 'vue-router'
import AppImage from '@/components/common/AppImage.vue'
import type { HomeBannerItem } from '@/types/home'

interface Props {
  banners: HomeBannerItem[]
}

defineProps<Props>()

const router = useRouter()
const activeIndex = ref(0)

function onClick(banner: HomeBannerItem): void {
  if (banner.available) {
    void router.push(banner.link)
    return
  }
  showToast('活动即将上线，敬请期待')
}
</script>

<style scoped lang="scss">
.home-banner {
  margin-top: var(--app-space-3);
  padding: 0 var(--app-space-4);

  &__swipe {
    border-radius: var(--app-radius-xl);
    overflow: hidden;
  }

  &__item {
    position: relative;
    display: flex;
    align-items: center;
    height: 150px;
    padding: 0 44% 0 var(--app-space-4);
    overflow: hidden;
    cursor: pointer;

    // 主色渐变遮罩：压住右侧菜品图，保证左侧白字对比 ≥4.5
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(90deg, rgb(0 0 0 / 26%) 0%, rgb(0 0 0 / 4%) 62%, transparent 100%);
      pointer-events: none;
    }

    &:active {
      opacity: 0.92;
    }
  }

  &__text {
    position: relative;
    z-index: 1;
    min-width: 0;
  }

  &__title {
    margin-bottom: var(--app-space-1);
    color: #fff;
    font-size: 26px; // K9：海报化 Banner 标题 ≥26px / 800；配合 ≤7 字标题不换行
    font-weight: var(--app-font-weight-price);
    line-height: 1.15;
    letter-spacing: 0;
    text-shadow: 0 1px 4px rgb(0 0 0 / 22%);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__subtitle {
    color: rgb(255 255 255 / 88%);
    font-size: 13px;
  }

  &__cta {
    position: relative;
    display: inline-block;
    margin-top: var(--app-space-2);
    padding: 4px 12px;
    border-radius: var(--app-radius-pill);
    color: #fff;
    font-size: var(--app-font-xs);
    font-weight: var(--app-font-weight-bold);
    background: rgb(255 255 255 / 22%);
    backdrop-filter: blur(2px);

    // D-15：胶囊视觉 68×23，热区外扩到 ≥44 高
    &::after {
      content: '';
      position: absolute;
      inset: -11px -8px;
    }
  }

  // 右侧菜品图：满幅出血（贴右/上/下边）
  &__img-wrap {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: 46%;
    height: 100%;
    overflow: hidden;
  }

  &__fallback {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    background: rgba(255, 255, 255, 0.25);

    svg {
      width: 36px;
      height: 36px;
      opacity: 0.8;
    }
  }

  &__dots {
    position: absolute;
    right: var(--app-space-3);
    bottom: var(--app-space-2);
    display: flex;
    gap: 4px;
  }

  &__dot {
    width: 5px;
    height: 5px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.5);
    transition: all 0.25s ease;

    &--active {
      width: 14px;
      background: #fff;
    }
  }
}
</style>
