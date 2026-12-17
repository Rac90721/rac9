<template>
  <div class="search-page">
    <van-nav-bar fixed placeholder>
      <template #left>
        <van-icon name="arrow-left" size="18" @click="goBack" />
      </template>
      <template #title>
        <van-search
          v-model="keyword"
          placeholder="搜索档口 / 菜品"
          shape="round"
          autofocus
          background="transparent"
          @search="onSearchSubmit"
          @focus="onSearchFocus"
        />
      </template>
    </van-nav-bar>

    <!-- v5 N6：输入联想（≤5 条，本地热词 + 名称包含匹配；点击直达结果） -->
    <div v-if="suggestVisible" class="search-page__suggest">
      <button
        v-for="word in suggestions"
        :key="word"
        class="search-page__suggest-item"
        type="button"
        @click="onPickWord(word)"
      >
        <van-icon name="search" size="14" color="var(--app-color-text-3)" />
        <span class="search-page__suggest-text">{{ word }}</span>
      </button>
    </div>

    <!-- 初始态：搜索历史 + 热门搜索（scope=all 时展示全部店铺，不显示初始态） -->
    <template v-if="keyword.trim() === '' && !scopeAll">
      <div v-if="history.length > 0" class="search-page__block">
        <div class="search-page__block-head">
          <span class="search-page__block-title">搜索历史</span>
          <van-icon name="delete-o" size="16" color="var(--app-color-text-3)" @click="onClearHistory" />
        </div>
        <div class="search-page__tags">
          <span
            v-for="word in history"
            :key="word"
            class="search-page__tag search-page__tag--history"
            role="button"
            @click="onPickWord(word)"
          >
            {{ word }}
          </span>
        </div>
      </div>

      <div class="search-page__block">
        <div class="search-page__block-head">
          <span class="search-page__block-title">热门搜索</span>
        </div>
        <div class="search-page__tags">
          <span
            v-for="(hot, index) in hotWords"
            :key="hot.keyword"
            class="search-page__tag"
            :class="{ 'search-page__tag--hot': index < 3 }"
            role="button"
            @click="onPickWord(hot.keyword)"
          >
            {{ hot.keyword }}
          </span>
        </div>
      </div>
    </template>

    <!-- 结果态：商家 / 商品 双 Tab -->
    <template v-else>
      <van-tabs v-model:active="activeTab" class="search-page__tabs" shrink>
        <van-tab :title="`商家 ${shopResults.length}`" />
        <van-tab :title="`商品 ${productResults.length}`" />
      </van-tabs>

      <!-- 商家 Tab：后端 keyword 模糊搜索 -->
      <template v-if="activeTab === 0">
        <LoadingSkeleton v-if="shopLoading" type="card" />
        <AppState
          v-else-if="shopError !== null"
          type="error"
          description="网络异常，请检查网络连接"
          action-text="重新加载"
          @retry="retrySearch"
        />
        <div v-else-if="shopResults.length === 0" class="search-empty">
          <AppState
            type="empty"
            illustration="search"
            title="没找到这个档口"
            :description="`没有找到与「${keyword.trim()}」相关的档口，换个关键词或点下面的热搜试试`"
          />
          <div class="search-empty__hot">
            <div class="search-empty__hot-title">试试这些热搜</div>
            <div class="search-empty__chips">
              <span
                v-for="word in emptyHotWords"
                :key="word"
                class="search-empty__chip"
                role="button"
                @click="onPickWord(word)"
              >
                {{ word }}
                <em v-if="hotTagOf(word)" class="search-empty__badge">{{ hotTagOf(word) }}</em>
              </span>
            </div>
          </div>
          <div class="search-empty__guess">
            <div class="search-empty__guess-title">猜你想吃</div>
            <div class="search-empty__guess-list">
              <div
                v-for="item in guessCards"
                :key="item.id"
                class="search-empty__guess-item"
                role="button"
                @click="goShop(item.shopId)"
              >
                <span class="search-empty__guess-img">
                  <AppImage :src="resolveDishImage(item.name)" :alt="item.name" />
                </span>
                <span class="search-empty__guess-name app-ellipsis">{{ item.name }}</span>
                <Money :cents="item.priceCents" size="sm" color="price" />
              </div>
            </div>
          </div>
        </div>
        <div v-else class="search-page__list">
          <ShopCard
            v-for="shop in shopResults"
            :key="shop.id"
            :shop="shop"
            :image="resolveShopCoverOf(shop.kind, shop.id, shop.imageUrl ?? null)"
            :status="shop.status"
            :packing-fee-cents="shop.packingFeeCents"
            :delivery-fee-cents="shop.deliveryFeeCents"
            :min-order-cents="shop.minOrderCents"
            :deliverable="shop.deliverable ?? true"
            :reason="shop.reason ?? null"
            :rating="shop.rating ?? null"
            :monthly-sales="shop.monthlySales ?? null"
            :supports7-day-return="shop.supports7DayReturn ?? false"
            class="search-page__shop"
            @click="goShop(shop.id)"
          />
        </div>
      </template>

      <!-- 商品 Tab：后端 /search/products（批次 1：替代本地全量菜单索引） -->
      <template v-else>
        <LoadingSkeleton v-if="productLoading" type="list" :rows="5" />
        <AppState
          v-else-if="productError !== null"
          type="error"
          description="网络异常，请检查网络连接"
          action-text="重新加载"
          @retry="retrySearch"
        />
        <div v-else-if="productResults.length === 0" class="search-empty">
          <AppState
            type="empty"
            illustration="search"
            title="没找到这道菜"
            :description="`没有找到与「${keyword.trim()}」相关的商品，换个关键词或点下面的热搜试试`"
          />
          <div class="search-empty__hot">
            <div class="search-empty__hot-title">试试这些热搜</div>
            <div class="search-empty__chips">
              <span
                v-for="word in emptyHotWords"
                :key="word"
                class="search-empty__chip"
                role="button"
                @click="onPickWord(word)"
              >
                {{ word }}
                <em v-if="hotTagOf(word)" class="search-empty__badge">{{ hotTagOf(word) }}</em>
              </span>
            </div>
          </div>
          <div class="search-empty__guess">
            <div class="search-empty__guess-title">猜你想吃</div>
            <div class="search-empty__guess-list">
              <div
                v-for="item in guessCards"
                :key="item.id"
                class="search-empty__guess-item"
                role="button"
                @click="goShop(item.shopId)"
              >
                <span class="search-empty__guess-img">
                  <AppImage :src="resolveDishImage(item.name)" :alt="item.name" />
                </span>
                <span class="search-empty__guess-name app-ellipsis">{{ item.name }}</span>
                <Money :cents="item.priceCents" size="sm" color="price" />
              </div>
            </div>
          </div>
        </div>
        <div v-else class="search-page__list">
          <div
            v-for="item in productResults"
            :key="item.skuId"
            class="search-page__product"
            role="button"
            @click="onPickProduct(item)"
          >
            <div class="search-page__product-img">
              <AppImage :src="resolveDishImage(item.productName)" :alt="item.productName">
                <template #fallback>
                  <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
                    <rect width="80" height="80" rx="8" fill="var(--app-color-primary-soft)" />
                    <circle cx="40" cy="40" r="16" fill="var(--app-color-primary)" opacity="0.18" />
                    <circle cx="40" cy="40" r="6" fill="var(--app-color-primary)" opacity="0.45" />
                  </svg>
                </template>
              </AppImage>
            </div>
            <div class="search-page__product-info">
              <div class="search-page__product-name app-ellipsis">
                <HighlightText :text="item.productName" :keyword="keyword" />
              </div>
              <div class="search-page__product-shop app-ellipsis">
                {{ item.shopName }}
              </div>
              <Money :cents="item.priceCents" size="md" color="price" />
            </div>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDebounceFn } from '@vueuse/core'
import { showConfirmDialog, showToast } from 'vant'
import { useRequest } from '@/api/useRequest'
import { getShopList } from '@/api/browse'
import { getHotWords, searchProducts } from '@/api/search'
import { useHistoryStore } from '@/store/history'
import { HOT_KEYWORDS, hotTagOf } from '@/constants/search-config'
import { GUESS_LIKE_ITEMS } from '@/constants/home-config'
import {
  addSearchHistory,
  clearSearchHistory,
  guessFoodOf,
  hotWordsOf,
  readSearchHistory,
  suggestOf,
  writeSearchHistory,
} from '@/utils/search'
import { resolveImageUrl } from '@/utils/image'
import { resolveDishImage, resolveShopCoverOf } from '@/constants/dishImage'
import {
  AppImage,
  AppState,
  HighlightText,
  LoadingSkeleton,
  Money,
  ShopCard,
} from '@/components'
import type { RequestOptions } from '@/types/api'
import type { ProductSearchItem } from '@/types/search'
import type { Shop } from '@/types/browse'

const route = useRoute()
const router = useRouter()
const historyStore = useHistoryStore()

// ---------- 关键词与历史 ----------
const keyword = ref('')
/** v6：金刚区带入的 8 类目精确过滤（kind） */
const kindFilter = computed(() => (typeof route.query.kind === 'string' ? route.query.kind.trim() : ''))
/** v6 R2 D-14：金刚区「全部」→ scope=all（不带 keyword，直接展示全量店铺） */
const scopeAll = computed(() => route.query.scope === 'all')
const history = ref<string[]>(readSearchHistory())
const submittedWord = ref('') // 已入历史的词（防抖搜索触发时落历史）

function onPickWord(word: string): void {
  keyword.value = word
  void commitSearch(word)
}

async function onSearchSubmit(): Promise<void> {
  const word = keyword.value.trim()
  if (!word) return
  await commitSearch(word)
}

/** 记录历史 + 触发结果查询（商家 + 商品双端） */
async function commitSearch(word: string): Promise<void> {
  submittedWord.value = word
  suggestOpen.value = false
  history.value = addSearchHistory(history.value, word)
  writeSearchHistory(history.value)
  historyStore.recordSearch(word) // 三期批次 A：统一历史管理镜像（原搜索页历史不动）
  await Promise.all([
    shopSearchRun({ keyword: word, kind: kindFilter.value || undefined }),
    runProductSearch(word),
  ])
}

function onClearHistory(): void {
  void showConfirmDialog({
    title: '清空搜索历史',
    message: '确定清空全部搜索历史吗？',
    confirmButtonColor: 'var(--app-color-primary)',
  })
    .then(() => {
      clearSearchHistory()
      history.value = []
      showToast('已清空')
    })
    .catch(() => {
      // 取消
    })
}

// ---------- 热词（批次 1：GET /search/hot；失败/空回退本地常量） ----------
const { data: hotData } = useRequest(
  (options?: RequestOptions) => getHotWords(options),
  { defaultParams: [{ silent: true }] },
)

const hotWords = computed(() => hotWordsOf(hotData.value, HOT_KEYWORDS))

// ---------- v5 N6：空结果兜底（热词 chips ≥3 + 猜你想吃 3 卡） ----------
/** 空态热词（取热词池前 4 个，保证 chips ≥3） */
const emptyHotWords = computed<string[]>(() => {
  const fromHot = hotWords.value.map((h) => h.keyword)
  return Array.from(new Set([...fromHot, '奶茶', '炸鸡', '麻辣烫'])).slice(0, 4)
})

/** 猜你想吃（3 张商品卡，点击进店） */
const guessCards = computed(() => guessFoodOf(GUESS_LIKE_ITEMS, 3))

// ---------- v5 N6：输入联想（≤5 条，250ms 防抖 + 本地热词/名称包含匹配） ----------
const suggestWord = ref('')
/** 联想面板开关：输入即开、提交/点选即关（避免与自动搜索的 300ms 防抖互相打架） */
const suggestOpen = ref(false)
const syncSuggestWord = useDebounceFn((word: string) => {
  suggestWord.value = word
}, 250)

watch(keyword, (value) => {
  const word = value.trim()
  // v5 R2 D-07：只有「正在输入（与已提交词不同）」才弹联想；带词直达结果时面板不滞留同屏
  suggestOpen.value = word !== '' && word !== submittedWord.value
  void syncSuggestWord(word)
})

/** 重新聚焦输入框时才再次弹出联想（带词直达结果后的默认态保持收起） */
function onSearchFocus(): void {
  const word = keyword.value.trim()
  if (word !== '' && word !== submittedWord.value) suggestOpen.value = true
}

const suggestions = computed<string[]>(() => {
  const pool = [
    ...shopResults.value.map((s) => s.name),
    ...productResults.value.map((p) => p.productName),
  ]
  return suggestOf(suggestWord.value, pool, 5)
})

const suggestVisible = computed(() => suggestOpen.value && suggestions.value.length > 0)

// ---------- 商家搜索（后端 keyword；防抖 500ms） ----------
const activeTab = ref(0)

const {
  data: shopResultsData,
  loading: shopLoading,
  error: shopError,
  run: shopSearchRun,
} = useRequest(getShopList, { manual: true })

const shopResults = computed<Shop[]>(() => shopResultsData.value ?? [])

// ---------- 商品搜索（批次 1：GET /search/products，替代本地全量菜单索引） ----------
const {
  data: productData,
  loading: productLoading,
  error: productError,
  run: productSearchRun,
} = useRequest(searchProducts, { manual: true })

/** 结果对应的关键词（响应与当前提交词一致才展示，避免旧响应串台） */
const productResultWord = ref('')
let productSearchSeq = 0

async function runProductSearch(word: string): Promise<void> {
  const seq = ++productSearchSeq
  productResultWord.value = ''
  const data = await productSearchRun(word, { silent: true })
  if (seq === productSearchSeq && data) productResultWord.value = word
}

const productResults = computed<ProductSearchItem[]>(() => {
  const word = submittedWord.value.trim()
  if (!word || productResultWord.value !== word) return []
  return (productData.value?.items ?? []).map((item) => ({
    ...item,
    imageUrl: resolveImageUrl(item.imageUrl),
  }))
})

/** 失败重试：按当前已提交词重新查询双端 */
function retrySearch(): void {
  const word = submittedWord.value.trim() || keyword.value.trim()
  if (word) void commitSearch(word)
}

// 输入防抖：300ms 后自动搜索（避免逐字请求；v5 从 500ms 收紧到 300ms）
const debouncedSearch = useDebounceFn(async (word: string) => {
  submittedWord.value = word
  await Promise.all([
    shopSearchRun({ keyword: word, kind: kindFilter.value || undefined }, { silent: true }),
    runProductSearch(word),
  ])
}, 300)

watch(keyword, (value) => {
  const word = value.trim()
  if (!word) return
  void debouncedSearch(word)
})

// ---------- 导航 ----------
function goShop(shopId: number): void {
  void router.push(`/student/shop/${shopId}`)
}

/** 商品 Tab 点选：记录商品足迹后进店 */
function onPickProduct(item: ProductSearchItem): void {
  historyStore.recordProduct({
    productId: item.productId,
    skuId: item.skuId,
    name: item.productName,
    imageUrl: item.imageUrl ?? null,
    priceCents: item.priceCents,
    shopId: item.shopId,
    shopName: item.shopName,
  })
  goShop(item.shopId)
}

function goBack(): void {
  void router.back()
}

// 路由复用（同页换关键词，如首页金刚区再次跳搜索）：按 query 重新搜索
let lastKind = ''
watch(
  () => [route.query.keyword, route.query.kind],
  ([value, kind]) => {
    if (typeof value !== 'string') return
    const word = value.trim()
    const nextKind = typeof kind === 'string' ? kind.trim() : ''
    if (!word) return
    if (word === submittedWord.value && nextKind === lastKind) return
    lastKind = nextKind
    keyword.value = word
    activeTab.value = 0
    void commitSearch(word)
  },
)

onMounted(() => {
  // 外部入口带词（金刚区/搜索框跳转）：直接搜索
  const initial = typeof route.query.keyword === 'string' ? route.query.keyword : ''
  if (initial) {
    keyword.value = initial
    void commitSearch(initial)
    return
  }
  // v6 R2 D-14：金刚区「全部」→ 展示全部店铺（无 keyword，不带过滤）
  if (route.query.scope === 'all') {
    submittedWord.value = 'all'
    void shopSearchRun({}, { silent: true })
  }
})
</script>

<style scoped lang="scss">
.search-page {
  min-height: 100vh;
  background: var(--app-grad-page);

  &__block {
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    margin-bottom: var(--app-space-3);
  }

  &__block-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
  }

  &__block-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-2);
  }

  &__tag {
    padding: 6px 14px;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    background: var(--app-color-bg-page);
    cursor: pointer;

    &--history {
      background: var(--app-color-bg-page);
    }

    &--hot {
      color: var(--app-color-primary);
      background: var(--app-color-primary-soft);
    }
  }

  &__tabs {
    background: var(--app-color-bg-card);
  }

  &__list {
    padding: var(--app-space-2) var(--app-space-3) 0;
  }

  &__shop {
    margin-bottom: var(--app-space-2);
  }

  &__product {
    display: flex;
    align-items: center;
    padding: var(--app-space-3) var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    cursor: pointer;

    &:active {
      opacity: 0.85;
    }
  }

  &__product-img {
    flex-shrink: 0;
    width: 56px;
    height: 56px;
    margin-right: var(--app-space-3);

    svg {
      width: 100%;
      height: 100%;
    }
  }

  &__product-info {
    flex: 1;
    min-width: 0;
  }

  &__product-name {
    margin-bottom: 2px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__product-shop {
    margin-bottom: 4px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  // v5 N6：输入联想下拉（≤5 条）
  &__suggest {
    margin: 0 var(--app-space-3) var(--app-space-2);
    padding: var(--app-space-1) 0;
    border-radius: var(--app-radius-lg);
    background: var(--app-color-bg-card);
    box-shadow: var(--app-shadow-card-2);
  }

  &__suggest-item {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    width: 100%;
    padding: 8px var(--app-space-3);
    border: none;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    text-align: left;
    background: transparent;
    cursor: pointer;

    &:active {
      background: var(--app-color-primary-soft-2);
    }
  }

  &__suggest-text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

// v5 N6：空结果兜底（插画 + 主动作文案 + 热词 chips + 猜你想吃）
.search-empty {
  padding-bottom: var(--app-space-6);

  &__hot,
  &__guess {
    margin: 0 var(--app-space-4) var(--app-space-3);
    padding: var(--app-space-3);
    border-radius: var(--app-radius-xl);
    background: var(--app-color-bg-card);
    box-shadow: var(--app-shadow-card-2);
  }

  &__hot-title,
  &__guess-title {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-2);
  }

  &__chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 6px 12px;
    border-radius: var(--app-radius-pill);
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-sm);
    background: var(--app-color-primary-soft-2);
    cursor: pointer;
  }

  &__badge {
    padding: 0 5px;
    border-radius: var(--app-radius-sm);
    color: #fff;
    font-size: 10px;
    font-style: normal;
    line-height: 15px;
    background: var(--app-color-price);
  }

  &__guess-list {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--app-space-2);
  }

  &__guess-item {
    min-width: 0;
    cursor: pointer;
  }

  &__guess-img {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    margin-bottom: 4px;
    border-radius: var(--app-radius-img);
    overflow: hidden;
  }

  &__guess-name {
    display: block;
    color: var(--app-color-text-1);
    font-size: var(--app-font-xs);
  }
}
</style>
