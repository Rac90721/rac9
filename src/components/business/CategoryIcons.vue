<template>
  <div class="category-icons">
    <button
      v-for="category in categories"
      :key="category.key"
      class="category-icons__item"
      type="button"
      @click="onClick(category)"
    >
      <span
        class="category-icons__icon"
        :style="{ background: `linear-gradient(135deg, ${category.gradient[0]}, ${category.gradient[1]})` }"
      >
        <!-- v5：优先实拍（assets/images/cats/cat-*.jpg）；未命中回退内置 SVG（永不空块） -->
        <AppImage v-if="catImageOf(category)" :src="catImageOf(category)" :alt="category.text">
          <template #fallback>
            <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <!-- 快餐：碗 + 筷子 -->
              <g v-if="category.icon === 'food'">
                <path d="M4 11h16a8 8 0 0 1-16 0z" />
                <path d="M8 11V7m8 4V7" />
              </g>
              <!-- 面食：碗 + 面条波浪 -->
              <g v-else-if="category.icon === 'noodle'">
                <path d="M4 10h16a8 8 0 0 1-16 0z" />
                <path d="M8 6c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0" />
                <path d="M8 9c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0" opacity=".6" />
              </g>
              <!-- 奶茶：杯 + 吸管 -->
              <g v-else-if="category.icon === 'milkTea'">
                <path d="M6 8h12l-1 11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 8z" />
                <path d="M10 3v5m4-3v3" />
                <circle cx="17" cy="5" r="1.5" opacity=".7" />
              </g>
              <!-- 炸鸡：鸡腿 -->
              <g v-else-if="category.icon === 'fried'">
                <path d="M12 3c3 2.5 5 5.5 5 8.5a5 5 0 0 1-10 0c0-3 2-6 5-8.5z" />
                <path d="M9 12c-.5 2.5.5 5 2.5 6" opacity=".6" />
              </g>
              <!-- 水果：苹果 -->
              <g v-else-if="category.icon === 'fruit'">
                <path d="M12 7c-2.5-1.5-4 1-4 3.5 0 4.5 2 6 4 8 2-2 4-3.5 4-8 0-2.5-1.5-5-4-3.5z" />
                <path d="M12 7c0-2 .8-3.5 2-4.5" />
              </g>
              <!-- 零食：袋子 -->
              <g v-else-if="category.icon === 'snack'">
                <path d="M5 10h14l-1.5 9a2 2 0 0 1-2 1.7h-7A2 2 0 0 1 6.5 19L5 10z" />
                <path d="M9 10l1.5-4m4.5 4L13.5 6" opacity=".7" />
              </g>
              <!-- 饮品：瓶子 -->
              <g v-else-if="category.icon === 'drink'">
                <path d="M10 3h4M9.5 3v5.5L6 17.5A2.5 2.5 0 0 0 8.4 21h7.2a2.5 2.5 0 0 0 2.4-3.5L14.5 8.5V3" />
                <path d="M8 14h8" opacity=".6" />
              </g>
              <!-- 全部：四格 -->
              <g v-else>
                <rect x="4" y="4" width="7" height="7" rx="2" />
                <rect x="13" y="4" width="7" height="7" rx="2" />
                <rect x="4" y="13" width="7" height="7" rx="2" />
                <rect x="13" y="13" width="7" height="7" rx="2" />
              </g>
            </svg>
          </template>
        </AppImage>
      </span>
      <span class="category-icons__text">{{ category.text }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import AppImage from '@/components/common/AppImage.vue'
import { withLocalFallback } from '@/utils/image'
import type { HomeCategory } from '@/types/home'

interface Props {
  categories: HomeCategory[]
}

defineProps<Props>()

const router = useRouter()

/** 类目实拍：cats/cat-{icon}（未命中 → ''，模板回退内置 SVG） */
function catImageOf(category: HomeCategory): string {
  return withLocalFallback('', [`cats/cat-${category.icon}`])
}

function onClick(category: HomeCategory): void {
  // v6（K2）：金刚区 8 项逐个可点 → 搜索页带 keyword + kind；
  // 「全部」不带 keyword（D-14）：scope=all 让搜索页直接展示全部店铺（56 家）
  if (category.key === 'all') {
    void router.push({ path: '/student/search', query: { scope: 'all' } })
    return
  }
  const keyword = category.keyword || category.text
  void router.push({ path: '/student/search', query: { keyword, kind: category.text } })
}
</script>

<style scoped lang="scss">
.category-icons {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--app-space-3) var(--app-space-2);
  padding: var(--app-space-4);
  background: var(--app-grad-card);
  border-radius: var(--app-radius-xl);

  &__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    border: none;
    background: transparent;
    cursor: pointer;

    &:active {
      transform: scale(0.93);
      transition: transform var(--app-dur-press) var(--app-ease-spring);
    }
  }

  // 52px / 圆角 30% + 类目柔色晕
  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 52px;
    height: 52px;
    margin-bottom: var(--app-space-1);
    border-radius: 30%;
    box-shadow: 0 4px 12px rgb(255 107 53 / 14%);
    overflow: hidden;

    svg {
      width: 26px;
      height: 26px;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__text {
    color: var(--app-color-text-1);
    font-size: 12px;
  }
}
</style>
