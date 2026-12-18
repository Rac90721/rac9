<template>
  <div class="guess-like">
    <div class="guess-like__head">
      <div class="guess-like__head-left">
        <span class="guess-like__title">猜你喜欢</span>
        <span class="guess-like__sub">{{ subText }}</span>
      </div>
      <button
        class="guess-like__refresh"
        type="button"
        :disabled="refreshing"
        @click="emit('refresh')"
      >
        <van-icon name="replay" :class="{ 'guess-like__refresh-icon--spin': refreshing }" />
        换一批
      </button>
    </div>

    <!-- 三态：骨架 / 错误重试 / 空态 / 内容 -->
    <LoadingSkeleton v-if="loading" type="card" :rows="4" />

    <div v-else-if="error" class="guess-like__status">
      <span class="guess-like__status-text">推荐加载失败</span>
      <van-button size="mini" type="primary" round @click="emit('retry')">重试</van-button>
    </div>

    <div v-else-if="items.length === 0" class="guess-like__status">
      <span class="guess-like__status-text">暂无推荐，去首页逛逛吧</span>
    </div>

    <template v-else>
      <!-- 双列瀑布流（图片高度错落形成错位感，批次 B：月售/划线价/来源店/售罄置灰） -->
      <div class="guess-like__grid">
        <div
          v-for="item in items"
          :key="item.id"
          ref="cardEls"
          :class="{ 'guess-like__card--soldout': item.soldOut }"
          class="guess-like__card"
          role="button"
          @click="onCardClick(item)"
        >
          <AppImage :src="item.imageUrl" :alt="item.name" class="guess-like__img" />
          <span v-if="item.soldOut" class="guess-like__soldout-badge">已售罄</span>
          <div class="guess-like__body">
            <div class="guess-like__name app-ellipsis-2">{{ item.name }}</div>
            <div class="guess-like__reason">{{ item.reason }}</div>
            <div class="guess-like__price-row">
              <Money :cents="item.priceCents" size="md" color="price" />
              <span v-if="item.originalPriceCents" class="guess-like__original">
                {{ formatCents(item.originalPriceCents, { showSymbol: false }) }}
              </span>
              <!-- v6 R2 D-01：猜你喜欢卡内直接加购（不跳店） -->
              <button
                class="guess-like__add"
                type="button"
                :disabled="item.soldOut"
                aria-label="加入购物车"
                @click.stop="onAddClick(item, $event)"
              >
                +
              </button>
            </div>
            <div class="guess-like__meta">
              <span v-if="item.monthlySales !== null && item.monthlySales !== undefined" class="guess-like__sales">
                月售 {{ item.monthlySales }}
              </span>
              <span v-if="item.shopName" class="guess-like__shop app-ellipsis">{{ item.shopName }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 加载更多（哨兵触发；无更多时显示到底提示） -->
      <div ref="sentinelEl" class="guess-like__sentinel">
        <van-loading v-if="moreLoading" size="18" color="var(--app-color-primary)">加载中…</van-loading>
        <span v-else-if="!hasMore && items.length > 0" class="guess-like__end">已经到底啦</span>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import AppImage from '@/components/common/AppImage.vue'
import { useCartStore } from '@/store/cart'
import { getToken } from '@/utils/auth-token'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'
import Money from '@/components/common/Money.vue'
import { formatCents } from '@/utils/format'
import type { GuessLikeItem } from '@/types/home'

interface Props {
  items: GuessLikeItem[]
  /** 骨架屏（宿主加载态） */
  loading?: boolean
  /** 加载失败（显示重试） */
  error?: boolean
  /** 换一批进行中（按钮 loading 态） */
  refreshing?: boolean
  /** 加载更多进行中 */
  moreLoading?: boolean
  /** 是否还有更多（false 显示到底提示） */
  hasMore?: boolean
  /** 副标题文案 */
  subText?: string
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  error: false,
  refreshing: false,
  moreLoading: false,
  hasMore: true,
  subText: '根据你的口味推荐',
})

const emit = defineEmits<{
  /** 换一批 */
  refresh: []
  /** 底部哨兵进入视口 → 加载更多 */
  loadMore: []
  /** 卡片曝光（曝光去重：宿主记录 seenIds） */
  expose: [item: GuessLikeItem]
  /** 错误重试 */
  retry: []
}>()

const router = useRouter()
const route = useRoute()
const cart = useCartStore()

// ---------- 曝光上报（IntersectionObserver，每项只报一次） ----------
const cardEls = ref<HTMLElement[]>([])
const exposed = new Set<number>()
let observer: IntersectionObserver | null = null

function ensureObserver(): void {
  if (observer || typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const el = entry.target as HTMLElement & { __guessId?: number }
        const id = el.__guessId
        if (id === undefined || exposed.has(id)) continue
        exposed.add(id)
        const item = props.items.find((i) => i.id === id)
        if (item) emit('expose', item)
      }
    },
    { threshold: 0.5 },
  )
}

function bindCards(): void {
  ensureObserver()
  if (!observer) return
  for (const el of cardEls.value) {
    const item = props.items[cardEls.value.indexOf(el)]
    if (!item) continue
    ;(el as HTMLElement & { __guessId?: number }).__guessId = item.id
    observer.observe(el)
  }
}

watch(
  () => props.items,
  () => {
    // 等 DOM 更新后重新绑定新增卡片
    setTimeout(bindCards, 0)
  },
)

// ---------- 加载更多哨兵 ----------
const sentinelEl = ref<HTMLElement | null>(null)
let sentinelObserver: IntersectionObserver | null = null

function ensureSentinelObserver(): void {
  if (sentinelObserver || typeof IntersectionObserver === 'undefined') return
  sentinelObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) emit('loadMore')
      }
    },
    { threshold: 0.1 },
  )
}

function bindSentinel(): void {
  ensureSentinelObserver()
  if (sentinelObserver && sentinelEl.value) sentinelObserver.observe(sentinelEl.value)
}

onMounted(() => {
  bindCards()
  bindSentinel()
})

onUnmounted(() => {
  observer?.disconnect()
  observer = null
  sentinelObserver?.disconnect()
  sentinelObserver = null
})

function onCardClick(item: GuessLikeItem): void {
  if (item.soldOut) return // 售罄不可点
  void router.push(`/student/shop/${item.shopId}`)
}

/** v6 R2 D-01：卡内加购（单规格取该品默认 SKU；多规格由引擎给出的最低价可售 SKU 代表） */
function onAddClick(item: GuessLikeItem, event: MouseEvent): void {
  event.stopPropagation()
  if (item.soldOut) return
  // v7 R2 F-01：与档口页同口径——游客加购必须先登录（登录后回跳当前页，不静默写购物车）
  if (!getToken()) {
    showToast('请先登录')
    // v7 R3：标记「回跳后自动展开猜你喜欢」，避免登录回来又得重新展开再点 +
    try {
      sessionStorage.setItem('rac9:expandGuess', '1')
    } catch {
      // 隐私模式禁用 sessionStorage：忽略标记，回跳保持默认折叠
    }
    void router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  const skuId = item.skuId ?? item.id
  const result = cart.add(
    {
      shopId: item.shopId,
      skuId,
      skuName: item.name,
      productId: skuId,
      productName: item.name,
      priceCents: item.priceCents,
      sellable: item.sellable ?? 99,
      imageUrl: item.imageUrl,
    },
    1,
  )
  if (result === 'conflict') {
    showToast('购物车已有其他档口商品，请先结算或清空')
    return
  }
  showToast('已加入购物车')
}
</script>

<style scoped lang="scss">
.guess-like {
  margin: var(--app-space-4) var(--app-space-3) 0;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
  }

  &__head-left {
    display: flex;
    align-items: baseline;
    gap: var(--app-space-2);
  }

  &__title {
    color: var(--app-color-text-title);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__sub {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__refresh {
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 4px 12px;
    border: 1px solid var(--app-color-primary);
    border-radius: var(--app-radius-xl);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: transparent;
    cursor: pointer;

    &:active {
      opacity: 0.8;
    }

    &:disabled {
      opacity: 0.6;
    }
  }

  &__refresh-icon--spin {
    animation: guess-spin 0.8s linear infinite;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--app-space-3);
  }

  &__card {
    position: relative;
    background: var(--app-grad-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
    overflow: hidden;
    cursor: pointer;

    &:active {
      opacity: 0.9;
    }

    &--soldout {
      filter: grayscale(0.9);
      opacity: 0.75;
      cursor: default;
    }
  }

  // v9 R3：height:auto 覆盖 AppImage 默认 height:100%（否则图片撑满卡片高度、body 被 overflow:hidden 裁掉），按 5:4 宽高比显示
  &__img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 5 / 4;
  }

  &__soldout-badge {
    position: absolute;
    top: 8px;
    right: 8px;
    padding: 2px 8px;
    border-radius: var(--app-radius-sm);
    color: #fff;
    font-size: var(--app-font-xs);
    background: rgba(0, 0, 0, 0.55);
  }

  &__body {
    padding: var(--app-space-2) var(--app-space-3) var(--app-space-3);
  }

  &__name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__reason {
    display: inline-block;
    margin: 4px 0;
    padding: 1px 8px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
  }

  &__price-row {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  &__add {
    width: 26px;
    height: 26px;
    margin-left: auto;
    padding: 0;
    border: none;
    border-radius: 50%;
    color: #fff;
    font-size: 18px;
    font-weight: var(--app-font-weight-bold);
    line-height: 1;
    background: var(--app-gradient-primary);
    box-shadow: 0 2px 6px rgb(255 107 53 / 30%);
    cursor: pointer;

    &:disabled {
      background: var(--app-color-text-4);
      cursor: not-allowed;
    }

    &:active {
      transform: scale(0.92);
    }
  }

  &__original {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-decoration: line-through;
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--app-space-2);
    margin-top: 2px;
  }

  &__sales {
    flex-shrink: 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__shop {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__sentinel {
    display: flex;
    justify-content: center;
    padding: var(--app-space-4) 0 var(--app-space-2);
  }

  &__status {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--app-space-2);
    padding: var(--app-space-6) 0;
  }

  &__status-text {
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__end {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }
}

@keyframes guess-spin {
  from {
    transform: rotate(0deg);
  }

  to {
    transform: rotate(360deg);
  }
}
</style>
