<template>
  <div class="home">
    <!-- 顶部：交付点定位 + 自取/配送切换 -->
    <div class="home__top">
      <div class="home__locate" role="button" @click="pointSheetShow = true">
        <van-icon name="location-o" color="var(--app-color-primary)" />
        <span class="home__locate-text app-ellipsis">{{ pointLabel }}</span>
        <van-icon name="arrow-down" size="12" color="var(--app-color-text-3)" />
      </div>
      <div class="home__switch">
        <FulfillSwitch v-model="homeStore.fulfillType" />
      </div>
      <div class="home__mine" role="button" @click="goUser">
        <van-icon name="user-o" size="18" color="var(--app-color-text-2)" />
      </div>
    </div>

    <!-- 搜索入口（批次 2-1：只读模式，点击跳独立搜索页） -->
    <div class="home__search">
      <SearchBar readonly @click="goSearch" />
    </div>

    <!-- v5 签名件：到楼时刻（默认按最近档口 ETA 推演，交付点变化即刷新） -->
    <div class="home__eta-row">
      <EtaClock compact :eta-minutes="defaultEtaMinutes" :delivery-point-name="etaPointName" />
      <span class="home__eta-hint">按当前交付点估算</span>
    </div>

    <!-- 金刚区 + 限时秒杀 + Banner（批次 4：Banner 接真实 GET /cms/home，失败回退静态；金刚区保留本地 SVG 图标集） -->
    <CategoryIcons :categories="HOME_CATEGORIES" />
    <FlashSaleBar :items="FLASH_SALE_ITEMS" />
    <HomeBanner :banners="banners" />

    <!-- 分类 tab + 排序 -->
    <div class="home__filters">
      <div class="home__categories">
        <CategoryTabs :items="categories" :active="activeCategory" @change="onCategoryChange" />
      </div>
      <button class="home__sort" type="button" @click="sortSheetShow = true">
        {{ currentSortText }}
        <van-icon name="arrow-down" size="10" color="var(--app-color-text-3)" />
      </button>
    </div>

    <!-- 列表区（下拉刷新 + 上拉加载） -->
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <LoadingSkeleton v-if="showSkeleton" type="card" />

      <template v-else-if="showError">
        <AppState
          type="error"
          description="网络异常，请检查网络连接"
          action-text="重新加载"
          @retry="query"
        />
      </template>

      <AppState
        v-else-if="visibleShops.length === 0"
        type="empty"
        :illustration="keyword ? 'search' : 'order'"
        :title="keyword ? '没有找到相关档口' : '暂无可展示的档口'"
        :description="keyword ? '换个关键词，或去搜索页看看热搜' : '稍后再来看看，新档口正在入驻'"
      />

      <template v-else>
        <div class="home__list">
          <ShopCard
            v-for="shop in visibleShops"
            :key="shop.id"
            :shop="shop"
            :image="shopImageOf(shop)"
            :status="shop.status"
            :packing-fee-cents="shop.packingFeeCents"
            :delivery-fee-cents="shop.deliveryFeeCents"
            :min-order-cents="shop.minOrderCents"
            :deliverable="shop.deliverable ?? true"
            :reason="shop.reason ?? null"
            :rating="shop.rating ?? null"
            :monthly-sales="shop.monthlySales ?? null"
            :distance-text="distanceTextOf(shop)"
            :eta-minutes="etaMinutesOf(shop)"
            :delivery-point-name="etaPointName"
            :promotions="buildShopPromotions(shop)"
            :supports7-day-return="shop.supports7DayReturn ?? false"
            class="home__shop"
            @click="goShop(shop.id)"
          />
        </div>
        <van-list
          v-model:loading="listLoading"
          :finished="listFinished"
          :immediate-check="false"
          finished-text="没有更多了"
          @load="onLoadMore"
        />
      </template>

      <!-- 猜你喜欢（v6 K6：常显标题 + 一句介绍；折叠态仍保留介绍 + 展开按钮） -->
      <div class="home__guess">
        <div class="home__guess-head">
          <span class="home__guess-title">猜你喜欢</span>
          <p class="home__guess-intro">根据你的口味和近期订单推荐，换一批看看别的</p>
        </div>
        <button class="home__guess-toggle" type="button" @click="guessExpanded = !guessExpanded">
          {{ guessExpanded ? '收起猜你喜欢' : '展开看更多 · 猜你喜欢' }}
        </button>
        <div v-show="guessExpanded" class="home__guess-body">
          <GuessLikeGrid
            :items="guessVisible"
            :loading="guessLoading"
            :error="guessError"
            :refreshing="guessRefreshing"
            :more-loading="guessMoreLoading"
            :has-more="guessHasMore"
            @refresh="onGuessRefresh"
            @load-more="onGuessLoadMore"
            @expose="onGuessExpose"
            @retry="loadGuess"
          />
        </div>
      </div>
    </van-pull-refresh>

    <!-- 交付点选择 -->
    <DeliveryPointSheet
      v-model:show="pointSheetShow"
      :points="points ?? []"
      :active-id="homeStore.selectedPointId"
      @select="onSelectPoint"
    />

    <!-- 排序面板 -->
    <van-action-sheet
      v-model:show="sortSheetShow"
      :actions="sortOptions"
      cancel-text="取消"
      @select="onSortSelect"
    />

    <!-- v7 R2 F-11：悬浮购物车入口（仅购物车有商品时出现；点进结算页查看/结算） -->
    <button
      v-if="cart.count > 0"
      class="home__cart-fab"
      type="button"
      :aria-label="`查看购物车，共 ${cart.count} 件`"
      @click="goCart"
    >
      <van-icon name="shopping-cart-o" size="22" color="#fff" />
      <span class="home__cart-fab-count">{{ cart.count > 99 ? '99+' : cart.count }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useRequest } from '@/api/useRequest'
import { getDeliveryPoints, getShopList, getShopMenu } from '@/api/browse'
import { getCmsHome } from '@/api/cms'
import { useHomeStore } from '@/store/home'
import { productCategoryTextOf } from '@/constants/enums'
import { distanceMeters, formatDistance } from '@/utils/geo'
import { estimateEtaMinutes } from '@/utils/eta'
import {
  AppState,
  CategoryIcons,
  CategoryTabs,
  DeliveryPointSheet,
  EtaClock,
  FlashSaleBar,
  FulfillSwitch,
  GuessLikeGrid,
  HomeBanner,
  LoadingSkeleton,
  SearchBar,
  ShopCard,
} from '@/components'
import { FLASH_SALE_ITEMS, HOME_BANNERS, HOME_CATEGORIES } from '@/constants/home-config'
import { RECOMMEND_CANDIDATES } from '@/constants/recommend-config'
import { buildShopPromotions } from '@/utils/promotion'
import { resolveDishImage, resolveShopCoverOf } from '@/constants/dishImage'
import { homeBannersOf } from '@/utils/cms'
import { categoryWeightsOf, recommend, timeSlotOf } from '@/utils/recommend'
import { getRecommendations } from '@/api/recommend'
import { useHistoryStore } from '@/store/history'
import { usePreferenceStore } from '@/store/preference'
import { useUserStore } from '@/store/user'
import { useCartStore } from '@/store/cart'
import type { GuessLikeItem } from '@/types/home'
import type { RecommendContext, RecommendedItem } from '@/types/recommend'
import type { CategoryTabItem } from '@/components/business/CategoryTabs.vue'
import type { Shop } from '@/types/browse'

const router = useRouter()
const homeStore = useHomeStore()
const userStore = useUserStore()
const historyStore = useHistoryStore()
const preferenceStore = usePreferenceStore()
const cart = useCartStore()

/** v7 R2 F-11：首页购物车入口 → 购物车归属店可定则进结算页（购物车/结算同页），否则回首页 */
function goCart(): void {
  const shopId = cart.currentShopId
  if (shopId !== null) void router.push(`/student/settle/${shopId}`)
  else void router.push('/student/home')
}

// ---------- 交付点 ----------
const { data: points } = useRequest(getDeliveryPoints)

// ---------- Banner（批次 4：GET /cms/home 匿名可访问；失败/空回退静态配置） ----------
const { data: cmsData } = useRequest(getCmsHome, { defaultParams: [{ silent: true }] })
const banners = computed(() => homeBannersOf(cmsData.value, HOME_BANNERS))
const pointSheetShow = ref(false)

const pointLabel = computed(() => {
  const point = points.value?.find((p) => p.id === homeStore.selectedPointId)
  return point?.name ?? '选择交付点'
})

function onSelectPoint(id: number): void {
  homeStore.selectPoint(id)
  void query() // 交付点变化：重查（后端按点计算 deliverable）
}

/** v5 签名件：交付点名称（到楼时刻文案里带楼栋） */
const selectedPointName = computed(() => {
  const point = points.value?.find((p) => p.id === homeStore.selectedPointId)
  return point?.name ?? null
})

/** v5 R2 D-09：到楼时刻里的楼栋名——未选交付点时用交付点列表首个兜底（不再只显示「14:58 送到」） */
const etaPointName = computed(() => selectedPointName.value ?? points.value?.[0]?.name ?? '3 号楼')

/** v5 签名件：首页默认到楼时刻（最近档口直线距离 → 备餐 7 分钟 + 骑行） */
const defaultEtaMinutes = computed(() => {
  const point = points.value?.find((p) => p.id === homeStore.selectedPointId)
  const shop = (shops.value ?? []).find((s) => s.lng != null && s.lat != null)
  if (!point || !shop || shop.lng == null || shop.lat == null) return 22
  const meters = distanceMeters({ lng: shop.lng, lat: shop.lat }, { lng: point.lng, lat: point.lat })
  return estimateEtaMinutes({ prepMinutes: 7, distanceM: meters })
})

/** 猜你喜欢是否展开（v5 一屏一主：默认折叠，DOM 保留） */
const guessExpanded = ref(false)

// ---------- 搜索 / 分类 / 排序 ----------
const keyword = ref('')

// 分类数据源（v6 D-04）：以 8 类目 kind 派生分类 tab（旧数据无 kind 回落 category 文案）
const categories = computed<CategoryTabItem[]>(() => {
  const list = shops.value ?? []
  const seen = new Map<string, string>()
  for (const shop of list) {
    const key = shop.kind ?? shop.category
    if (key && !seen.has(key)) {
      seen.set(key, shop.kind ?? productCategoryTextOf(key))
    }
  }
  return [
    { key: 'ALL', text: '全部' },
    ...Array.from(seen.entries()).map(([key, text]) => ({ key, text })),
  ]
})
const activeCategory = ref('ALL')

function onCategoryChange(key: string): void {
  activeCategory.value = key
  resetPage() // 本地过滤分类：重置本地分页即可，无需重新请求
}

type SortKey = 'default' | 'minOrder' | 'deliveryFee'
const sortBy = ref<SortKey>('default')
const sortOptions = [
  { name: '综合排序', value: 'default' as SortKey },
  { name: '起送价最低', value: 'minOrder' as SortKey },
  { name: '配送费最低', value: 'deliveryFee' as SortKey },
]
const sortSheetShow = ref(false)

const currentSortText = computed(
  () => sortOptions.find((o) => o.value === sortBy.value)?.name ?? '综合排序',
)

function onSortSelect(action: { value: SortKey }): void {
  sortBy.value = action.value
  sortSheetShow.value = false
  resetPage()
}

// ---------- 档口查询 ----------
const { data: shops, loading, error, run } = useRequest(getShopList, { manual: true })

async function query(): Promise<void> {
  resetPage()
  await run({
    keyword: keyword.value.trim() || undefined,
    deliveryPointId: homeStore.selectedPointId ?? undefined,
  })
}

// ---------- 本地分页（后端无分页参数；每批 10 条增量渲染） ----------
const PAGE_SIZE = 10 // v6 R3 N-05：恢复 PRD K18 pageSize=10（56 家 6 页）
const visibleCount = ref(PAGE_SIZE)
const listLoading = ref(false)

function resetPage(): void {
  visibleCount.value = PAGE_SIZE
}

/** 本地排序（评分/销量无数据源，仅起送价/配送费可用）+ 分类过滤 */
const sortedShops = computed(() => {
  let list = shops.value ?? []
  // 分类过滤（本地：shops 已含全量/搜索结果）
  if (activeCategory.value !== 'ALL') {
    list = list.filter((s) => (s.kind ?? s.category) === activeCategory.value)
  }
  if (sortBy.value === 'minOrder') {
    return [...list].sort((a, b) => a.minOrderCents - b.minOrderCents)
  }
  if (sortBy.value === 'deliveryFee') {
    return [...list].sort((a, b) => a.deliveryFeeCents - b.deliveryFeeCents)
  }
  return list
})

const visibleShops = computed(() => sortedShops.value.slice(0, visibleCount.value))
const listFinished = computed(() => visibleCount.value >= sortedShops.value.length)

function onLoadMore(): void {
  const total = sortedShops.value.length
  const remain = total - visibleCount.value
  // v6 R3 N-05：页大小 10；末段不足一页时分两步收敛（如 50→53→56），逐页加载可观测 ≥6 档
  const step = remain > PAGE_SIZE ? PAGE_SIZE : remain >= 4 ? Math.ceil(remain / 2) : Math.max(1, remain)
  visibleCount.value = Math.min(visibleCount.value + step, total)
  listLoading.value = false
}

// ---------- 三态推导 ----------
const showSkeleton = computed(() => loading.value && !shops.value)
const showError = computed(() => error.value !== null && !shops.value)

// ---------- 下拉刷新 ----------
const refreshing = ref(false)
async function onRefresh(): Promise<void> {
  await query()
  refreshing.value = false
}

// ---------- 距离（V3 门店已补 lng/lat：复用 utils/geo 球面距离；同 GCJ-02 坐标系直算无需转换） ----------
function distanceTextOf(shop: Shop): string | undefined {
  // 未选交付点：无距离基准，隐藏
  const point = points.value?.find((p) => p.id === homeStore.selectedPointId)
  if (!point) return undefined
  // 门店坐标缺失（后端返回 NULL）：降级显示「距离未知」（V3 契约要求）
  if (shop.lng === null || shop.lng === undefined || shop.lat === null || shop.lat === undefined) {
    return '距离未知'
  }
  const meters = distanceMeters(
    { lng: shop.lng, lat: shop.lat },
    { lng: point.lng, lat: point.lat },
  )
  // 坐标非法（geo.ts 校验拦截）同样降级
  return formatDistance(meters) ?? '距离未知'
}

/** v6：门店封面（既有店 imageUrl；新店走本地品类图） */
function shopImageOf(shop: Shop): string {
  return resolveShopCoverOf(shop.kind, shop.id, shop.imageUrl ?? null)
}

// ---------- 跳转档口详情 ----------
function goShop(id: number): void {
  void router.push(`/student/shop/${id}`)
}

/** v5：门店卡「到楼时刻」分钟数（同距离口径：备餐 7 分钟 + 骑行） */
function etaMinutesOf(shop: Shop): number {
  const point = points.value?.find((p) => p.id === homeStore.selectedPointId)
  if (!point || shop.lng == null || shop.lat == null) return 22
  const meters = distanceMeters({ lng: shop.lng, lat: shop.lat }, { lng: point.lng, lat: point.lat })
  return estimateEtaMinutes({ prepMinutes: 7, distanceM: meters })
}

// ---------- 个人中心入口（未登录由守卫拦截跳登录） ----------
function goUser(): void {
  void router.push('/student/user')
}

// ---------- 猜你喜欢（批次 B：三层数据源 真实接口 → 本地引擎 → 静态兜底） ----------
const GUESS_PAGE_SIZE = 6
const guessLoading = ref(true)
const guessError = ref(false)
const guessRefreshing = ref(false)
const guessMoreLoading = ref(false)
const guessAll = ref<GuessLikeItem[]>([])
const guessVisibleCount = ref(GUESS_PAGE_SIZE)
const feedSeed = ref(1)
const exposedIds = ref<Set<number>>(new Set())

const guessVisible = computed(() => guessAll.value.slice(0, guessVisibleCount.value))
const guessHasMore = computed(() => guessVisibleCount.value < guessAll.value.length)

/** 引擎上下文：足迹店铺品类 → 权重；下单商品 → 「最近买过」；当前时段；口味偏好（v4.1 P2） */
function buildEngineContext(): RecommendContext {
  const counts: Record<string, number> = {}
  for (const visit of historyStore.shops) {
    const category = visit.category
    if (!category) continue
    counts[category] = (counts[category] ?? 0) + Math.max(1, visit.visitCount)
  }
  return {
    timeSlot: timeSlotOf(new Date().getHours()),
    categoryWeights: categoryWeightsOf(counts),
    orderedSkuIds: historyStore.orderedProducts.map((o) => o.skuId),
    preferences: {
      favoriteCategories: preferenceStore.preferences.favoriteCategories,
      avoid: preferenceStore.preferences.avoid,
    },
  }
}

/** 引擎输出 → 瀑布流卡片 */
function mapEngineItems(items: RecommendedItem[]): GuessLikeItem[] {
  const isNewUser =
    historyStore.shops.length === 0 && historyStore.orderedProducts.length === 0
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    imageUrl: resolveDishImage(item.name),
    priceCents: item.priceCents,
    reason:
      isNewUser && item.reasonLabel === '人气推荐' ? '新客推荐 · 热销' : item.reasonLabel,
    skuId: item.skuId,
    sellable: item.sellable,
    shopId: item.shopId,
    shopName: item.shopName,
    originalPriceCents: item.originalPriceCents ?? null,
    monthlySales: item.monthlySales,
    soldOut: item.status !== 'ON' || item.sellable <= 0,
  }))
}

/**
 * v6 R3 N-02：不足 6 品时用「真实在售商品」补齐（带理由标签，保证展开 ≥6 卡）。
 * 从店铺列表前 8 家各拉菜单，取首个在售正价 SKU —— skuId/shopId/价格/月售/图 全部真实可结算，
 * 不再合成 90000+ 假 SKU（旧补位卡在结算时会按默认/200 分错价）。
 */
async function withGuessPadding(items: GuessLikeItem[]): Promise<GuessLikeItem[]> {
  if (items.length >= 6) return items
  const seenNames = new Set(items.map((i) => i.name))
  const pool = (sortedShops.value.length > 0 ? sortedShops.value : shops.value ?? []).slice(0, 8)
  const menus = await Promise.all(
    pool.map((s) => getShopMenu(s.id, { silent: true }).catch(() => undefined)),
  )
  const extra: GuessLikeItem[] = []
  for (let idx = 0; idx < pool.length && items.length + extra.length < 8; idx++) {
    const shop = pool[idx]!
    const menu = menus[idx]
    if (!menu) continue
    let taken = 0
    for (const product of menu.products) {
      if (taken >= 2) break
      const sku = menu.skus.find(
        (k) => k.productId === product.id && k.status === 'ON' && k.priceCents > 0 && k.sellable > 0,
      )
      if (!sku || seenNames.has(product.name)) continue
      seenNames.add(product.name)
      taken += 1
      extra.push({
        // 卡片 key 用独立前缀避免与引擎 id 冲突；可交易 SKU 用真实 skuId
        id: 800000 + sku.id,
        name: product.name,
        imageUrl: resolveDishImage(product.name, shop.kind),
        priceCents: sku.priceCents,
        reason: '新客推荐 · 热销',
        shopId: shop.id,
        shopName: shop.name,
        originalPriceCents: null,
        monthlySales: shop.monthlySales ?? null,
        soldOut: false,
        skuId: sku.id,
        sellable: sku.sellable,
      })
    }
  }
  return [...items, ...extra]
}

/** 后端推荐（order_page 场景）→ 瀑布流卡片 */
function mapBackendItems(items: Awaited<ReturnType<typeof getRecommendations>>): GuessLikeItem[] {
  return items.map((item) => ({
    id: item.sku.id,
    name: item.product.name,
    imageUrl: resolveDishImage(item.product.name),
    priceCents: item.sku.priceCents,
    reason: item.reasonText,
    shopId: item.shop.id,
    shopName: item.shop.name,
    skuId: item.sku.id,
    sellable: item.sku.sellable,
    originalPriceCents: null,
    monthlySales: item.shop.monthlySales,
    soldOut: item.sku.status !== 'ON' || item.sku.sellable <= 0,
  }))
}

async function loadGuess(): Promise<void> {
  guessLoading.value = true
  guessError.value = false
  try {
    // 第一层：真实接口（登录态尝试；后端 home 场景未开放 → 失败/空走引擎）
    if (userStore.isLoggedIn) {
      const real = await getRecommendations({ silent: true })
      if (real && real.length > 0) {
        guessAll.value = await withGuessPadding(mapBackendItems(real))
        guessVisibleCount.value = GUESS_PAGE_SIZE
        return
      }
    }
    // 第二层：本地引擎（足迹/时段/热度打分 + 曝光去重 + 多样性）
    const engineCtx = buildEngineContext()
    let result = recommend(RECOMMEND_CANDIDATES, engineCtx, {
      seed: feedSeed.value,
      limit: 20,
      seenIds: exposedIds.value,
    })
    // 曝光去重耗尽（可售项 < 3）→ 重置曝光集合再算，保证永不空白
    if (result.filter((i) => i.score >= 0).length < 3) {
      exposedIds.value = new Set()
      result = recommend(RECOMMEND_CANDIDATES, engineCtx, { seed: feedSeed.value, limit: 20 })
    }
    guessAll.value = await withGuessPadding(mapEngineItems(result))
    guessVisibleCount.value = GUESS_PAGE_SIZE
  } catch {
    // 第三层：真实热销补齐兜底（任何异常不白屏，仍走真实 SKU）
    const padded = await withGuessPadding([]).catch(() => [])
    guessError.value = padded.length === 0
    guessAll.value = padded
    guessVisibleCount.value = GUESS_PAGE_SIZE
  } finally {
    guessLoading.value = false
    guessRefreshing.value = false
  }
}

/** 换一批：换随机种子重算（曝光去重生效） */
async function onGuessRefresh(): Promise<void> {
  if (guessRefreshing.value) return
  guessRefreshing.value = true
  feedSeed.value += 1
  await loadGuess()
}

function onGuessLoadMore(): void {
  if (guessMoreLoading.value || !guessHasMore.value) return
  guessMoreLoading.value = true
  guessVisibleCount.value += GUESS_PAGE_SIZE
  // 本地数据瞬时可用：短暂 loading 保持分页交互感
  setTimeout(() => {
    guessMoreLoading.value = false
  }, 300)
}

function onGuessExpose(item: GuessLikeItem): void {
  const next = new Set(exposedIds.value)
  next.add(item.id)
  exposedIds.value = next
}

// 足迹/历史清空、偏好变化后自动重算（批次 A revision + v4.1 P2 偏好 revision 联动）
watch(
  [() => historyStore.revision, () => preferenceStore.revision],
  () => {
    if (guessLoading.value) return
    feedSeed.value += 1
    void loadGuess()
  },
)

// ---------- 搜索页入口（批次 2-1） ----------
function goSearch(): void {
  void router.push('/student/search')
}

// ---------- 搜索防抖已在 SearchBar 内部（300ms），此处 watch 触发查询 ----------
watch(keyword, () => {
  void query()
})

onMounted(() => {
  // v7 R3：游客从猜你喜欢被拦登录回跳 → 自动展开猜你喜欢（正常访问仍默认折叠）
  try {
    if (sessionStorage.getItem('rac9:expandGuess') === '1') {
      sessionStorage.removeItem('rac9:expandGuess')
      guessExpanded.value = true
    }
  } catch {
    // 隐私模式禁用 sessionStorage：忽略，保持默认折叠
  }
  void query()
  void loadGuess()
})
</script>

<style scoped lang="scss">
.home {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-grad-page);

  // v5 R2（K8）：顶部暖色营销底——定位/到楼/搜索三段同底色，白卡搜索框浮在暖底上
  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-2) var(--app-space-4);
    background: linear-gradient(135deg, #fff3ec, #ffe4d2);
  }

  &__search {
    background: linear-gradient(180deg, #ffe4d2, #ffece0);

    // 暖底穿透：搜索组件自身白底让位，只留白卡搜索框
    :deep(.search-bar) {
      background: transparent;
    }
  }

  &__locate {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: center;
    margin-right: var(--app-space-3);
    cursor: pointer;
  }

  &__locate-text {
    max-width: 140px;
    margin: 0 var(--app-space-1);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__switch {
    width: 176px;
    flex-shrink: 0;
  }

  &__mine {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    margin-left: var(--app-space-2);
    border-radius: 50%;
    background: var(--app-color-bg-page);
    cursor: pointer;
  }

  &__filters {
    display: flex;
    align-items: center;
    background: transparent;
    padding: 0 var(--app-space-3);
  }

  // v5：到楼时刻行（附在顶部条下方，语气轻）
  &__eta-row {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    padding: 0 var(--app-space-4) var(--app-space-3);
    background: #ffece0;
  }

  &__eta-hint {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  // v6：猜你喜欢常显区头（标题 + 一句介绍）+ 折叠条
  &__guess {
    padding: var(--app-space-3) var(--app-space-3) 0;
  }

  &__guess-head {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-bottom: var(--app-space-2);
  }

  &__guess-title {
    color: var(--app-color-text-title);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__guess-intro {
    margin: 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__guess-toggle {
    width: 100%;
    height: 40px;
    margin-bottom: var(--app-space-2);
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-pill);
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-bold);
    background: var(--app-color-bg-card);
    cursor: pointer;
  }

  &__categories {
    flex: 1;
    min-width: 0;
  }

  &__sort {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    margin-right: var(--app-space-4);
    padding: var(--app-space-1) 0;
    border: none;
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    background: transparent;
    cursor: pointer;
  }

  &__list {
    padding: var(--app-space-2) var(--app-space-3) 0;
  }

  &__shop {
    margin-bottom: var(--app-space-2);
  }

  // v7 R2 F-11：悬浮购物车（右下，避开底栏 TabBar；柔和主色 + 件数角标）
  &__cart-fab {
    position: fixed;
    right: var(--app-space-3);
    bottom: calc(66px + var(--app-safe-bottom));
    z-index: 90;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 46px;
    height: 46px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: var(--app-gradient-primary);
    box-shadow: 0 4px 14px rgb(255 107 53 / 32%);
    cursor: pointer;

    &:active {
      transform: scale(0.94);
    }
  }

  &__cart-fab-count {
    position: absolute;
    top: -4px;
    right: -4px;
    min-width: 18px;
    height: 18px;
    padding: 0 4px;
    border-radius: 9px;
    color: #fff;
    font-size: 11px;
    font-weight: var(--app-font-weight-bold);
    line-height: 18px;
    text-align: center;
    background: var(--app-color-price);
    box-shadow: 0 1px 4px rgb(0 0 0 / 18%);
  }
}
</style>
