<template>
  <div class="history-page">
    <van-nav-bar title="我的足迹" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 顶部汇总 + 清空 -->
    <div class="history-page__summary">
      <div class="history-page__summary-items">
        <span class="history-page__summary-item">店铺 {{ counts.shop }}</span>
        <span class="history-page__summary-item">商品 {{ counts.product }}</span>
        <span class="history-page__summary-item">搜索 {{ counts.search }}</span>
        <span class="history-page__summary-item">下单 {{ counts.order }}</span>
      </div>
      <van-button
        v-if="hasAny"
        size="mini"
        round
        plain
        type="danger"
        icon="delete-o"
        @click="onClearAll"
      >
        清空全部
      </van-button>
    </div>

    <!-- 分类 Tab -->
    <van-tabs v-model:active="activeTab" class="history-page__tabs" shrink>
      <van-tab title="店铺" />
      <van-tab title="商品" />
      <van-tab title="搜索" />
      <van-tab title="下单" />
    </van-tabs>

    <!-- 三态 -->
    <LoadingSkeleton v-if="loading" type="list" :rows="4" />
    <AppState v-else-if="currentGroups.length === 0" type="empty" illustration="order" title="还没有足迹" :description="emptyTextOf(activeTab)" />

    <!-- 时间分组列表 -->
    <div v-else class="history-page__groups">
      <div v-for="group in currentGroups" :key="group.label" class="history-page__day-group">
        <div class="history-page__day-label">{{ group.label }}</div>

        <!-- 店铺足迹卡片 -->
        <template v-if="activeTab === 0">
          <div
            v-for="item in group.items as ShopVisitEntry[]"
            :key="item.shopId"
            class="history-page__shop-card"
            role="button"
            @click="goShop(item.shopId)"
          >
            <AppImage :src="item.coverUrl ?? undefined" :alt="item.shopName" class="history-page__shop-img">
              <template #fallback>
                <div class="history-page__shop-placeholder">{{ item.shopName.trim().charAt(0) || '店' }}</div>
              </template>
            </AppImage>
            <div class="history-page__shop-info">
              <div class="history-page__shop-name app-ellipsis">{{ item.shopName }}</div>
              <div class="history-page__shop-meta">
                <span v-if="item.rating !== null" class="history-page__shop-rating">★ {{ item.rating.toFixed(1) }}</span>
                <span v-if="item.tagText" class="history-page__shop-tag">{{ item.tagText }}</span>
                <span class="history-page__shop-visits">浏览 {{ item.visitCount }} 次</span>
              </div>
            </div>
            <van-button size="mini" round plain type="primary" @click.stop="goShop(item.shopId)">
              再逛逛
            </van-button>
            <van-icon name="cross" class="history-page__item-remove" @click.stop="removeShop(item.shopId)" />
          </div>
        </template>

        <!-- 商品足迹 -->
        <template v-else-if="activeTab === 1">
          <div
            v-for="item in group.items as ProductVisitEntry[]"
            :key="item.skuId"
            class="history-page__product-card"
            role="button"
            @click="goShop(item.shopId)"
          >
            <AppImage :src="item.imageUrl ?? undefined" :alt="item.name" class="history-page__product-img" />
            <div class="history-page__product-info">
              <div class="history-page__product-name app-ellipsis">{{ item.name }}</div>
              <div class="history-page__product-meta app-ellipsis">
                {{ item.shopName }} · 浏览 {{ item.visitCount }} 次
              </div>
              <Money :cents="item.priceCents" size="md" color="price" />
            </div>
            <van-icon name="cross" class="history-page__item-remove" @click.stop="removeProduct(item.skuId)" />
          </div>
        </template>

        <!-- 搜索词 -->
        <template v-else-if="activeTab === 2">
          <div class="history-page__search-tags">
            <span
              v-for="item in group.items as SearchHistoryEntry[]"
              :key="item.word"
              class="history-page__search-tag"
              role="button"
              @click="goSearch(item.word)"
            >
              {{ item.word }}
              <van-icon name="cross" class="history-page__search-remove" @click.stop="removeSearch(item.word)" />
            </span>
          </div>
        </template>

        <!-- 下单商品 -->
        <template v-else>
          <div
            v-for="item in group.items as OrderedProductEntry[]"
            :key="item.skuId"
            class="history-page__product-card"
            role="button"
            @click="goShop(item.shopId)"
          >
            <AppImage :src="item.imageUrl ?? undefined" :alt="item.name" class="history-page__product-img" />
            <div class="history-page__product-info">
              <div class="history-page__product-name app-ellipsis">{{ item.name }}</div>
              <div class="history-page__product-meta app-ellipsis">
                {{ item.shopName }} · 已购 {{ item.qty }} 件
              </div>
              <Money :cents="item.priceCents" size="md" color="price" />
            </div>
            <van-icon name="cross" class="history-page__item-remove" @click.stop="removeOrdered(item.skuId)" />
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useHistoryStore } from '@/store/history'
import { groupByDay, type DayGroup } from '@/utils/history'
import AppImage from '@/components/common/AppImage.vue'
import AppState from '@/components/common/AppState.vue'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'
import Money from '@/components/common/Money.vue'
import type {
  OrderedProductEntry,
  ProductVisitEntry,
  SearchHistoryEntry,
  ShopVisitEntry,
} from '@/types/history'

const router = useRouter()
const history = useHistoryStore()

const activeTab = ref(0)
/** 骨架屏仅首帧展示（本地数据瞬时读取，展示一闪即可） */
const loading = ref(true)

const counts = computed(() => history.counts)
const hasAny = computed(() => Object.values(counts.value).some((n) => n > 0))

/** 当前 Tab 的时间分组列表 */
const currentGroups = computed<DayGroup<unknown>[]>(() => {
  if (activeTab.value === 0) {
    return groupByDay(history.shops, (e) => e.lastVisitAt) as DayGroup<unknown>[]
  }
  if (activeTab.value === 1) {
    return groupByDay(history.products, (e) => e.lastVisitAt) as DayGroup<unknown>[]
  }
  if (activeTab.value === 2) {
    return groupByDay(history.searches, (e) => e.lastAt) as DayGroup<unknown>[]
  }
  return groupByDay(history.orderedProducts, (e) => e.orderedAt) as DayGroup<unknown>[]
})

function emptyTextOf(tab: number): string {
  const map = ['还没有浏览过店铺，去首页逛逛吧', '还没有浏览过商品', '还没有搜索记录', '还没有下单商品']
  return map[tab] ?? '暂无记录'
}

function goShop(shopId: number): void {
  void router.push(`/student/shop/${shopId}`)
}

function goSearch(word: string): void {
  void router.push(`/student/search?keyword=${encodeURIComponent(word)}`)
}

function removeShop(shopId: number): void {
  history.removeShop(shopId)
}

function removeProduct(skuId: number): void {
  history.removeProduct(skuId)
}

function removeSearch(word: string): void {
  history.removeSearch(word)
}

function removeOrdered(skuId: number): void {
  history.removeOrdered(skuId)
}

async function onClearAll(): Promise<void> {
  try {
    await showConfirmDialog({
      title: '清空全部历史',
      message: '将清空店铺/商品/搜索/下单全部记录，确定继续吗？',
      confirmButtonColor: 'var(--app-color-danger)',
    })
  } catch {
    return
  }
  history.clearAll()
  showToast('已清空')
}

function goBack(): void {
  void router.back()
}

onMounted(() => {
  // 本地数据瞬时可用：骨架屏仅演示一帧后展示内容
  setTimeout(() => {
    loading.value = false
  }, 300)
})
</script>

<style scoped lang="scss">
.history-page {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);

  &__summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-3) var(--app-space-4);
    background: var(--app-color-bg-card);
  }

  &__summary-items {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-3);
  }

  &__summary-item {
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__tabs {
    background: var(--app-color-bg-card);
  }

  &__groups {
    padding: var(--app-space-3) var(--app-space-3) 0;
  }

  &__day-group {
    margin-bottom: var(--app-space-3);
  }

  &__day-label {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-medium);
  }

  &__shop-card {
    position: relative;
    display: flex;
    align-items: center;
    padding: var(--app-space-3) var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
    cursor: pointer;

    &:active {
      opacity: 0.9;
    }
  }

  // v9 R3：复合选择器提特异性（0,3,0），固定 52×52 与 AppImage 默认 100% 解耦（任何 CSS 顺序生效）
  &__shop-img:is(.van-image, .app-image__fallback) {
    flex-shrink: 0;
    width: 52px;
    height: 52px;
    margin-right: var(--app-space-3);
    border-radius: var(--app-radius-md);
  }

  &__shop-placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    border-radius: var(--app-radius-md);
    color: #fff;
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-warning));
  }

  &__shop-info {
    flex: 1;
    min-width: 0;
    margin-right: var(--app-space-2);
  }

  &__shop-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__shop-meta {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    margin-top: 2px;
  }

  &__shop-rating {
    color: var(--app-color-warning);
    font-size: var(--app-font-xs);
  }

  &__shop-tag {
    padding: 1px 6px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
  }

  &__shop-visits {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__product-card {
    position: relative;
    display: flex;
    align-items: center;
    padding: var(--app-space-3) var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
    cursor: pointer;

    &:active {
      opacity: 0.9;
    }
  }

  // v9 R3：复合选择器提特异性（0,3,0），固定 52×52 与 AppImage 默认 100% 解耦（任何 CSS 顺序生效）
  &__product-img:is(.van-image, .app-image__fallback) {
    flex-shrink: 0;
    width: 52px;
    height: 52px;
    margin-right: var(--app-space-3);
    border-radius: var(--app-radius-md);
  }

  &__product-info {
    flex: 1;
    min-width: 0;
  }

  &__product-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__product-meta {
    margin: 2px 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__item-remove {
    flex-shrink: 0;
    margin-left: var(--app-space-2);
    color: var(--app-color-text-4);
    cursor: pointer;
  }

  &__search-tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-2);
  }

  &__search-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 6px 14px;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    background: var(--app-color-bg-card);
    box-shadow: var(--app-shadow-card);
    cursor: pointer;
  }

  &__search-remove {
    color: var(--app-color-text-4);
  }
}
</style>
