<template>
  <div class="menu-page" :class="{ 'menu-page--collapsed': collapsed }">
    <van-nav-bar :title="shopName" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 店头（二期 1-2：公告 + 评分 + 月售；无数据优雅占位） -->
    <div v-if="menu" class="menu-page__shop">
      <!-- v5：头图 16:9 + 主色渐变遮罩（遮罩压住图底，店名/评分卡上浮） -->
      <div class="menu-page__hero">
        <AppImage :src="heroImage" :alt="menu.shop.name">
          <template #fallback>
            <div class="menu-page__hero-fallback" />
          </template>
        </AppImage>
        <span class="menu-page__hero-mask" />
      </div>
      <div class="menu-page__shop-body">
      <div class="menu-page__shop-name-row">
        <span class="menu-page__shop-name app-ellipsis">{{ menu.shop.name }}</span>
        <span v-if="menu.shop.supports7DayReturn" class="menu-page__return-tag">7天无理由</span>
        <span v-if="shopPromotionText" class="menu-page__promotion">{{ shopPromotionText }}</span>
      </div>
      <div class="menu-page__shop-meta">
        <template v-if="menu.shop.rating !== null && menu.shop.rating !== undefined">
          <van-rate
            :model-value="menu.shop.rating"
            readonly
            allow-half
            :size="11"
            :gutter="2"
            color="var(--app-color-warning)"
          />
          <span class="menu-page__rating">{{ menu.shop.rating.toFixed(1) }}</span>
        </template>
        <span v-else class="menu-page__rating-placeholder">暂无评分</span>
        <span class="menu-page__meta-divider">·</span>
        <span v-if="menu.shop.monthlySales !== null && menu.shop.monthlySales !== undefined">
          月售 {{ menu.shop.monthlySales }} 单
        </span>
        <span v-else>月售 --</span>
        <span class="menu-page__meta-divider">·</span>
        <span class="menu-page__fees">
          <template v-if="menu.shop.minOrderCents > 0">
            <Money :cents="menu.shop.minOrderCents" size="sm" precision="0" />
            <span class="menu-page__fee-text">起送</span>
            <span class="menu-page__fee-sep">·</span>
          </template>
          <Money :cents="menu.shop.packingFeeCents" size="sm" precision="0" />
          <span class="menu-page__fee-text">打包</span>
          <span class="menu-page__fee-sep">·</span>
          <Money :cents="menu.shop.deliveryFeeCents" size="sm" precision="0" />
          <span class="menu-page__fee-text">配送</span>
        </span>
      </div>
      <!-- 公告（单行省略；无数据用前端默认文案） -->
      <van-notice-bar
        left-icon="volume-o"
        :scrollable="false"
        :wrapable="false"
        :text="menu.shop.announcement ?? '欢迎光临～出餐高峰期请耐心等候'"
        background="#ffe0c4"
        color="var(--app-color-primary-deep)"
        class="menu-page__notice"
      />
      </div>
    </div>

    <!-- 店内搜索（批次 1：GET /shops/{id}/products/search，结果点按直接加购） -->
    <div v-if="menu" class="menu-page__search">
      <ShopSearchBar :shop-id="shopId" @pick="onSearchPick" />
    </div>

    <!-- 三态 -->
    <LoadingSkeleton v-if="showSkeleton" type="detail" />
    <template v-else-if="showError">
      <AppState
        type="error"
        description="网络异常，请检查网络连接"
        action-text="重新加载"
        @retry="refresh"
      />
    </template>
    <EmptyState
      v-else-if="groups.length === 0"
      icon="default"
      description="菜单暂时为空，稍后再来看看"
    />

    <!-- 点餐 / 评价 Tab（批次 3-1；v9 R2：评价态加 --review 让内容区独立滚动） -->
    <van-tabs
      v-else
      v-model:active="activeTab"
      sticky
      offset-top="46"
      class="menu-page__tabs"
      :class="{ 'menu-page__tabs--review': activeTab === 1 }"
    >
      <van-tab title="点餐" />

      <van-tab title="评价">
        <ReviewPanel :shop-id="shopId" />
      </van-tab>
    </van-tabs>

    <!-- 主体：左分类锚点 + 右菜品列表联动（仅点餐 Tab） -->
    <div v-show="activeTab === 0" class="menu-page__body">
      <aside class="menu-page__aside">
        <button
          v-for="g in groups"
          :key="g.category"
          class="menu-page__aside-item"
          :class="{ 'menu-page__aside-item--active': activeCategory === g.category }"
          type="button"
          @click="scrollToGroup(g)"
        >
          {{ g.label }}
          <van-badge v-if="cartCountOfGroup(g) > 0" :content="cartCountOfGroup(g)" />
        </button>
      </aside>

      <main ref="listEl" class="menu-page__list" @scroll="onScroll">
        <section
          v-for="g in groups"
          :key="g.category"
          :ref="setGroupRef"
          :data-cat="g.category"
          class="menu-page__group"
        >
          <h3 class="menu-page__group-title">{{ g.label }}</h3>
          <DishItem
            v-for="entry in g.products"
            :key="entry.product.id"
            :dish="dishOf(entry)"
            :image="imageOf(entry)"
            :status="entry.skus.every((s) => s.status !== 'ON' || s.sellable === 0) ? 'SOLD_OUT' : 'ON'"
            :sellable="sellableOf(entry)"
            :quantity="cart.qtyOf(entry.skus[0]?.id ?? 0)"
            :has-specs="entry.skus.length > 1"
            @add="(e: MouseEvent) => onAddClick(entry, e)"
            @minus="onMinusClick(entry)"
            @select="openSkuPopup(entry)"
          />
        </section>
        <!-- v9：商家位置小地图卡移到列表底部（不再挡在菜品前、不抢滚动手势） -->
        <div v-if="menu" class="menu-page__map-wrap">
          <MapCard
            title="商家位置"
            :subtitle="`${menu.shop.kind ?? '档口'} · 出餐后骑手到店取餐`"
            :address="`校园内 · ${menu.shop.name}`"
            :height="160"
            mode="shop"
            :start-lng-lat="shopLngLat"
            :passive="true"
          />
        </div>
        <div class="menu-page__list-bottom">已经到底啦</div>
      </main>
    </div>

    <!-- 底部购物车条（仅点餐 Tab 显示） -->
    <CartBar
      v-if="activeTab === 0"
      :count="cart.count"
      :total-cents="cart.totalCents"
      :min-order-cents="menu?.shop.minOrderCents ?? 0"
      @cart-click="cartPopupShow = true"
      @checkout="goSettle"
    />

    <!-- 拼单入口（三期批次 C：购物车有货且无本店活动房间 → 发起；有房间 → 进入房间） -->
    <button
      v-if="activeTab === 0 && cart.count > 0 && !groupRoomHere"
      class="menu-page__group-entry"
      type="button"
      @click="onStartGroup"
    >
      <van-icon name="friends-o" size="16" />
      发起拼单
    </button>
    <button
      v-else-if="activeTab === 0 && groupRoomHere"
      class="menu-page__group-entry menu-page__group-entry--active"
      type="button"
      @click="goGroupRoom"
    >
      <van-icon name="friends" size="16" />
      拼单中 · 进入房间
    </button>

    <!-- 规格弹窗（二期 1-2：多组联动 + 加料价格追加） -->
    <MenuSkuPopup
      v-model:show="skuPopupShow"
      :product="skuTarget ? { id: skuTarget.entry.product.id, name: skuTarget.entry.product.name } : null"
      :groups="skuTarget?.groups ?? []"
      :toppings="skuTarget?.toppings ?? []"
      @confirm="onSkuConfirm"
    />

    <!-- 购物车弹层 -->
    <CartPopup
      v-model:show="cartPopupShow"
      :lines="cart.lines"
      @add="onCartPopupAdd"
      @minus="cart.minus"
      @clear="cart.clear"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useRequest } from '@/api/useRequest'
import { getShopMenu } from '@/api/browse'
import { getToken } from '@/utils/auth-token'
import { promotionTagOf } from '@/utils/coupon'
import { startingPriceCents } from '@/utils/price'
import { useCartStore, type CartLine } from '@/store/cart'
import { useGroupStore } from '@/store/group'
import { useHistoryStore } from '@/store/history'
import { productCategoryTextOf } from '@/constants/enums'
import {
  AppImage,
  AppState,
  CartBar,
  CartPopup,
  DishItem,
  EmptyState,
  LoadingSkeleton,
  MapCard,
  MenuSkuPopup,
  Money,
  ReviewPanel,
  ShopSearchBar,
} from '@/components'
import { resolveDishImage, resolveShopCoverOf } from '@/constants/dishImage'
import type { ShopProduct, ShopSku, SkuGroup, Topping } from '@/types/browse'
import type { ProductSearchItem } from '@/types/search'

const route = useRoute()
const router = useRouter()
const cart = useCartStore()
const historyStore = useHistoryStore()
const group = useGroupStore()

// ---------- 拼单（三期批次 C：本店活动房间存在时加购进房间而非个人购物车） ----------
const groupRoomHere = computed(
  () => group.room !== null && group.room.status === 'OPEN' && group.room.shopId === shopId.value,
)

function goGroupRoom(): void {
  if (!group.room) return
  void router.push(`/student/group/${group.room.roomId}`)
}

async function onStartGroup(): Promise<void> {
  if (cart.lines.length === 0) return
  try {
    await showConfirmDialog({
      title: '发起拼单',
      message: '将以当前购物车商品创建拼单房间（6 位房码，成员合购，仅发起人可结算）。确定发起吗？',
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return
  }
  const room = group.createRoom(
    shopId.value,
    menu.value?.shop.name ?? `档口 #${shopId.value}`,
    cart.lines.map((l) => ({
      skuId: l.skuId,
      skuName: l.skuName,
      priceCents: l.priceCents,
      qty: l.qty,
      imageUrl: l.imageUrl ?? null,
    })),
  )
  cart.clear() // 商品已转入房间，个人购物车清空防双份
  showToast(`房间 ${room.roomId} 已创建`)
  void router.push(`/student/group/${room.roomId}`)
}

const shopId = computed(() => Number(route.params.id))

/** 点餐/评价 Tab（批次 3-1） */
const activeTab = ref(0)

/** v9：店铺区折叠态（下拉列表后自动收起店头/公告/搜索，让商品占主体；不重置 scrollTop） */
const collapsed = ref(false)

// ---------- 菜单数据 ----------
const { data: menu, loading, error, refresh } = useRequest(getShopMenu, {
  defaultParams: () => [shopId.value],
  refreshDeps: [shopId],
})

const shopName = computed(() => menu.value?.shop.name ?? '档口')

/** v6：档口头图（既有店 image_url；新店走本地品类图） */
const heroImage = computed<string>(() => {
  const shop = menu.value?.shop
  if (!shop) return ''
  return resolveShopCoverOf(shop.kind, shop.id, shop.imageUrl ?? null)
})

/** v6：商家坐标（小地图数据源；坐标无效 → null 走无位置降级卡） */
const shopLngLat = computed(() => {
  const shop = menu.value?.shop
  if (!shop || shop.lng == null || shop.lat == null) return null
  if (!Number.isFinite(shop.lng) || !Number.isFinite(shop.lat)) return null
  return { lng: shop.lng, lat: shop.lat }
})

// ---------- 足迹埋点（三期批次 A：进店记录；store 内部 30s 去重 + 上限截断） ----------
watch(menu, (menuData) => {
  if (!menuData) return
  historyStore.recordShop({
    shopId: menuData.shop.id,
    shopName: menuData.shop.name,
    coverUrl: menuData.shop.imageUrl ?? null,
    rating: menuData.shop.rating ?? null,
    category: menuData.shop.category ?? null,
  })
})

/** 店头满减标签（演示规则 promotionTagOf，按起送额推导） */
const shopPromotionText = computed(() =>
  menu.value ? (promotionTagOf(menu.value.shop.minOrderCents)?.text ?? null) : null,
)

const showSkeleton = computed(() => loading.value && !menu.value)
const showError = computed(() => error.value !== null && !menu.value)

// ---------- 分组视图（商品按 category 分组挂 skus） ----------
interface GroupEntry {
  product: ShopProduct
  skus: ShopSku[]
}
interface Group {
  category: string
  label: string
  products: GroupEntry[]
}

const groups = computed<Group[]>(() => {
  const menuData = menu.value
  if (!menuData) return []
  // 批次 G2：优先按后端栏目 sections 分组（v5/D 元数据）；无栏目回退 category 分组
  const sections = menuData.sections ?? []
  if (sections.length > 0) {
    const entriesOf = (productId: number): GroupEntry | null => {
      const product = menuData.products.find((p) => p.id === productId)
      if (!product) return null
      const skus = menuData.skus.filter((s) => s.productId === productId)
      if (skus.length === 0) return null
      return { product, skus }
    }
    const attached = new Set<number>()
    const sectionGroups = sections
      .map((sec) => {
        const products = sec.productIds
          .map((pid) => {
            attached.add(pid)
            return entriesOf(pid)
          })
          .filter((e): e is GroupEntry => e !== null)
        return { category: `sec-${sec.id}`, label: sec.name, products }
      })
      .filter((g) => g.products.length > 0)
    // 未挂任何栏目的商品归入「其他」（保持全部商品可达）
    const others = menuData.products
      .filter((p) => !attached.has(p.id))
      .map((p) => entriesOf(p.id))
      .filter((e): e is GroupEntry => e !== null)
    if (others.length > 0) {
      sectionGroups.push({ category: 'sec-others', label: '其他', products: others })
    }
    return sectionGroups
  }
  // 回退：category 粗粒度分组（既有行为不变）
  const map = new Map<string, GroupEntry[]>()
  for (const product of menuData.products) {
    const skus = menuData.skus.filter((s) => s.productId === product.id)
    if (skus.length === 0) continue
    const list = map.get(product.category) ?? []
    list.push({ product, skus })
    map.set(product.category, list)
  }
  return Array.from(map.entries()).map(([category, products]) => ({
    category,
    label: productCategoryTextOf(category),
    products,
  }))
})

/** 菜品条目展示用的代表规格：多规格取**有效**起售价（v5 F4：0 元规格项不进菜品行） */
function dishOf(entry: GroupEntry): { id: number; name: string; priceCents: number } {
  const onSale = entry.skus.filter((s) => s.status === 'ON' && s.sellable > 0)
  const pool = onSale.length > 0 ? onSale : entry.skus
  const priceCents = startingPriceCents(pool)
  const cheapest = pool.find((s) => s.priceCents === priceCents) ?? pool[0]
  return { id: cheapest.id, name: entry.product.name, priceCents }
}

/** 展示用可售量：多规格取最大可售 */
function sellableOf(entry: GroupEntry): number {
  return Math.max(0, ...entry.skus.map((s) => (s.status === 'ON' ? s.sellable : 0)))
}

/** 菜品图（v6 D-03）：按菜名关键词解析本地品类图（gen-*），不再使用后端 image_url */
function imageOf(entry: GroupEntry): string | undefined {
  return resolveDishImage(entry.product.name, menu.value?.shop.kind ?? null)
}

// ---------- 加购（登录拦截 + 跨店冲突处理 + 飞入动画） ----------
function addToCart(line: Omit<CartLine, 'qty'>, qty: number, event?: MouseEvent): boolean {
  // 游客可浏览菜单，但加购必须登录（守卫白名单之外的交互级拦截）
  if (!getToken()) {
    showToast('请先登录')
    void router.push({ path: '/login', query: { redirect: route.fullPath } })
    return false
  }
  // 三期批次 C：本店活动拼单房间存在 → 加购直接进房间（跨店冲突由房间锁 shopId 兜底）
  if (groupRoomHere.value) {
    const addResult = group.addLine(
      { skuId: line.skuId, skuName: line.skuName, priceCents: line.priceCents, imageUrl: line.imageUrl },
      qty,
    )
    if (addResult === 'ok') {
      showToast('已加入拼单')
      if (event) flyToCart(event)
    } else {
      showToast(addResult === 'ROOM_CLOSED' ? '拼单已结束' : '拼单状态不可加购')
    }
    return true
  }
  const result = cart.add(line, qty)
  if (result === 'conflict') {
    void showConfirmDialog({
      title: '提示',
      message: '购物车里有其他档口的商品，加入本店商品前将清空原购物车，是否继续？',
      confirmButtonColor: 'var(--app-color-primary)',
    })
      .then(() => {
        cart.clear()
        cart.add(line, qty)
        if (event) flyToCart(event)
      })
      .catch(() => {
        // 取消：不处理
      })
    return false
  }
  if (event) flyToCart(event)
  return true
}

/** 单规格 + 按钮：直接加购 */
function onAddClick(entry: GroupEntry, event: MouseEvent): void {
  if (entry.skus.length > 1) {
    openSkuPopup(entry)
    return
  }
  const sku = entry.skus[0]
  if (!sku) return
  addToCart(
    {
      shopId: shopId.value,
      skuId: sku.id,
      skuName: sku.name,
      productId: entry.product.id,
      productName: entry.product.name,
      priceCents: sku.priceCents,
      sellable: sku.sellable,
      imageUrl: imageOf(entry) ?? null,
    },
    1,
    event,
  )
}

/** 店内搜索结果点选：直接加购（搜索结果是单个 SKU 维度，无多规格弹层） */
function onSearchPick(item: ProductSearchItem): void {
  addToCart(
    {
      shopId: item.shopId,
      skuId: item.skuId,
      skuName: item.skuName,
      productId: item.productId,
      productName: item.productName,
      priceCents: item.priceCents,
      sellable: item.sellable,
      imageUrl: item.imageUrl ?? null,
    },
    1,
  )
  showToast('已加入购物车')
  // 三期批次 A 足迹：店内搜索点选 = 商品浏览
  historyStore.recordProduct({
    productId: item.productId,
    skuId: item.skuId,
    name: item.productName,
    imageUrl: item.imageUrl ?? null,
    priceCents: item.priceCents,
    shopId: item.shopId,
    shopName: item.shopName,
  })
}

/** 减购：找该商品下购物车中已有数量的 sku 行 */
function onMinusClick(entry: GroupEntry): void {
  const inCart = entry.skus.find((s) => cart.qtyOf(s.id) > 0)
  if (inCart) cart.minus(inCart.id)
}

// ---------- 规格弹窗（二期 1-2：多分组 + 加料） ----------
interface SkuTarget {
  entry: GroupEntry
  groups: SkuGroup[]
  toppings: Topping[]
}

const skuPopupShow = ref(false)
const skuTarget = ref<SkuTarget | null>(null)

/** 购物车弹层开关（v6 R2：显式声明，修复模板写入非响应式导致弹层不打开） */
const cartPopupShow = ref(false)

/** 分组数据：优先取 menu.skuGroups（后端未来扩展）；缺失时降级单组「规格」 */
function groupsOf(entry: GroupEntry): SkuGroup[] {
  const fromMenu = (menu.value?.skuGroups ?? []).filter((g) =>
    g.skus.some((s) => entry.skus.some((e) => e.id === s.id)),
  )
  return fromMenu.length > 0 ? fromMenu : [{ name: '规格', skus: entry.skus }]
}

function openSkuPopup(entry: GroupEntry): void {
  skuTarget.value = {
    entry,
    groups: groupsOf(entry),
    toppings: menu.value?.toppings ?? [],
  }
  skuPopupShow.value = true
}

function onSkuConfirm(payload: {
  skuId: number
  qty: number
  toppings: Record<number, number>
  unitPriceCents: number
}): void {
  const target = skuTarget.value
  if (!target) return
  const entry = target.entry
  const sku = entry.skus.find((s) => s.id === payload.skuId)
  if (!sku) return
  addToCart(
    {
      shopId: shopId.value,
      skuId: sku.id,
      skuName: sku.name,
      productId: entry.product.id,
      productName: entry.product.name,
      priceCents: payload.unitPriceCents, // 含加料的组合单价（分）
      sellable: sku.sellable,
      imageUrl: imageOf(entry) ?? null,
      toppings: Object.keys(payload.toppings).length > 0 ? payload.toppings : undefined,
    },
    payload.qty,
  )
  // 三期批次 A 足迹：规格弹窗确认 = 商品浏览
  historyStore.recordProduct({
    productId: entry.product.id,
    skuId: sku.id,
    name: entry.product.name,
    imageUrl: imageOf(entry) ?? null,
    priceCents: payload.unitPriceCents,
    shopId: shopId.value,
    shopName: menu.value?.shop.name ?? `档口 #${shopId.value}`,
  })
}

// ---------- 购物车弹层：+ 按钮（沿用该行数据） ----------
function onCartPopupAdd(skuId: number): void {
  const line = cart.lines.find((l) => l.skuId === skuId)
  if (line) cart.add({ ...line }, 1) // 同店行不会冲突
}

// ---------- 加购抛物线飞入动画（二期 1-2：贝塞尔抛物线，小球飞向购物车图标） ----------
function flyToCart(event: MouseEvent): void {
  const target = document.querySelector('.cart-bar__icon-wrap')
  if (!target) return
  const end = target.getBoundingClientRect()
  const dx = end.left + end.width / 2 - event.clientX
  const dy = end.top + end.height / 2 - event.clientY

  const ball = document.createElement('div')
  ball.className = 'fly-ball'
  ball.style.left = `${event.clientX - 6}px`
  ball.style.top = `${event.clientY - 6}px`
  // 抛物线控制参数由 CSS 变量传入（keyframes 读取 --fly-dx/--fly-dy）
  ball.style.setProperty('--fly-dx', `${dx}px`)
  ball.style.setProperty('--fly-dy', `${dy}px`)
  document.body.appendChild(ball)
  setTimeout(() => ball.remove(), 500)
}

// ---------- 左分类锚点 + 右列表滚动联动 ----------
const listEl = ref<HTMLElement | null>(null)
const groupEls = ref<HTMLElement[]>([])
const activeCategory = ref('')

function setGroupRef(el: unknown): void {
  if (el instanceof HTMLElement && !groupEls.value.includes(el)) groupEls.value.push(el)
}

/** v6 R-03：点击滚动后短暂锁定 active（避免平滑滚动期间被滚动监听抢回） */
let scrollLock = false
let scrollLockTimer: ReturnType<typeof setTimeout> | null = null

/** 折叠阈值（滞回防抖：>28px 收起，<6px 展开，中间区间保持当前态不闪烁） */
const COLLAPSE_ON = 28
const EXPAND_OFF = 6

/** 按列表当前 scrollTop 同步店铺区折叠态（每次滚动 / 切回点餐 Tab 时调用） */
function syncCollapsed(): void {
  const el = listEl.value
  if (!el) return
  const top = el.scrollTop
  if (!collapsed.value && top > COLLAPSE_ON) {
    collapsed.value = true
  } else if (collapsed.value && top < EXPAND_OFF) {
    collapsed.value = false
  }
}

/** 切 Tab：评价页强制展开店铺信息；切回点餐按列表滚动位置重新判定 */
watch(activeTab, (tab) => {
  if (tab !== 0) {
    collapsed.value = false
    return
  }
  void nextTick(() => {
    const el = listEl.value
    if (!el) return
    collapsed.value = el.scrollTop > COLLAPSE_ON
  })
})

/** 切换档口（同路由换 id）：回到顶部并展开店铺区 */
watch(shopId, () => {
  collapsed.value = false
  const el = listEl.value
  if (el) el.scrollTop = 0
})

function onScroll(): void {
  const el = listEl.value
  if (!el) return
  syncCollapsed() // 折叠判定独立于分类高亮锁（平滑滚动期间也要跟随）
  if (scrollLock) return
  const containerTop = el.getBoundingClientRect().top
  let current = groups.value[0]?.category ?? ''
  for (const g of groups.value) {
    const section = groupEls.value.find((s) => s.dataset.cat === g.category)
    if (!section) continue
    // 相对滚动容器顶部计算（getBoundingClientRect，不再用 offsetTop）
    const offset = section.getBoundingClientRect().top - containerTop
    if (offset <= 120) current = g.category
  }
  activeCategory.value = current
}

function scrollToGroup(g: Group): void {
  const el = listEl.value
  const section = groupEls.value.find((s) => s.dataset.cat === g.category)
  if (!el || !section) return
  // 乐观置 active（≤200ms 反馈）
  activeCategory.value = g.category
  scrollLock = true
  if (scrollLockTimer) clearTimeout(scrollLockTimer)
  scrollLockTimer = setTimeout(() => {
    scrollLock = false
    scrollLockTimer = null
  }, 700)
  // 目标分组头相对滚动容器顶部的偏移 = rect 差值 + 当前滚动量（偏差 ≤8px）
  const delta =
    section.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop
  el.scrollTo({ top: Math.max(0, delta), behavior: 'smooth' })
}

/** 分类角标：该组商品在购物车中的总数量 */
function cartCountOfGroup(g: Group): number {
  return g.products.reduce(
    (sum, entry) => sum + entry.skus.reduce((s, sku) => s + cart.qtyOf(sku.id), 0),
    0,
  )
}

// ---------- 结算 ----------
function goSettle(): void {
  if (cart.isEmpty) return
  if (menu.value && cart.totalCents < menu.value.shop.minOrderCents) {
    showToast(`还差 ¥${((menu.value.shop.minOrderCents - cart.totalCents) / 100).toFixed(2)} 起送`)
    return
  }
  void router.push(`/student/settle/${shopId.value}`)
}

function goBack(): void {
  void router.back()
}

onBeforeUnmount(() => {
  // 清理未及时移除的飞行动画元素
  document.querySelectorAll('.fly-ball').forEach((el) => el.remove())
})
</script>

<style scoped lang="scss">
.menu-page {
  // v9：店头压缩（首屏商品优先）——84px 实拍条 + 紧凑信息卡；折叠时整体高度→0（过渡，不移除 DOM）
  &__hero {
    position: relative;
    height: 84px;
    margin: 0;
    border-radius: var(--app-radius-lg);
    overflow: hidden;
    background: var(--app-gradient-primary);
    transition:
      height 0.22s ease,
      opacity 0.18s ease;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__hero-fallback {
    width: 100%;
    height: 100%;
    background: var(--app-gradient-primary);
  }

  // 主色渐变遮罩（压暗图底 → 店名/评分卡可读）
  &__hero-mask {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgb(0 0 0 / 6%) 0%, rgb(0 0 0 / 34%) 100%);
    pointer-events: none;
  }

  &__shop-body {
    position: relative;
    max-height: 170px;
    margin-top: -10px;
    padding: 8px 6px 0;
    overflow: hidden;
    border-radius: var(--app-radius-lg) var(--app-radius-lg) 0 0;
    background: linear-gradient(180deg, #ffc08f 0%, #ffd4b0 55%, #ffead6 100%);
    transition:
      max-height 0.22s ease,
      margin-top 0.22s ease,
      padding-top 0.22s ease,
      opacity 0.18s ease;
  }

  display: flex;
  height: 100vh;
  overflow: hidden;
  flex-direction: column;
  background: var(--app-color-bg-page);

  // v9 R2：fixed 导航栏的 46px 占位不可被 flex 压缩（评价 Tab 内容超高时曾被压成 0 → 店铺头被 nav 盖住）
  > :deep(.van-nav-bar__placeholder) {
    flex-shrink: 0;
  }

  &__shop {
    flex-shrink: 0; // 评价 Tab 内容超高时不被 flex 压扁（店铺头保持可见）
    padding: 6px var(--app-space-3) 4px;
    overflow: hidden;
    background: var(--app-color-bg-card);
    border-bottom: 1px solid var(--app-color-border);
    transition:
      padding 0.22s ease,
      border-color 0.22s ease;
  }

  &__shop-name-row {
    display: flex;
    align-items: center;
    margin-bottom: 2px;
  }

  &__shop-name {
    flex: 1;
    min-width: 0;
    margin-right: var(--app-space-1);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__map-wrap {
    padding: var(--app-space-2) var(--app-space-2) var(--app-space-1);
  }

  &__return-tag {
    flex-shrink: 0;
    margin-right: var(--app-space-1);
    padding: 2px 8px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
  }

  &__promotion {
    flex-shrink: 0;
    padding: 2px 8px;
    border-radius: var(--app-radius-sm);
    color: #fff;
    font-size: var(--app-font-xs);
    background: linear-gradient(90deg, var(--app-color-price), var(--app-color-primary));
  }

  // v9：评分/月售/起送/打包/配送 必须单行（nowrap + 11px，360 宽也不换行不溢出）
  &__shop-meta {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    margin-bottom: 4px;
    overflow: hidden;
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    white-space: nowrap;

    > span {
      flex-shrink: 0;
      white-space: nowrap;
    }

    :deep(.van-rate) {
      flex-shrink: 0;
      margin-right: 2px;
    }

    :deep(.money) {
      flex-shrink: 0;
      font-size: var(--app-font-xs);
    }
  }

  &__rating {
    flex-shrink: 0;
    margin-right: 2px;
    color: var(--app-color-warning);
    font-weight: var(--app-font-weight-bold);
  }

  &__rating-placeholder {
    color: var(--app-color-text-3);
  }

  &__meta-divider {
    flex-shrink: 0;
    margin: 0 4px;
    color: var(--app-color-text-4);
  }

  &__fees {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    white-space: nowrap;
  }

  &__fee-text {
    color: var(--app-color-text-3);
  }

  &__fee-sep {
    margin: 0 3px;
    color: var(--app-color-text-4);
  }

  // v9：公告单行省略（28px 高，保留 icon 与暖色底）
  &__notice {
    --van-notice-bar-height: 28px;
    --van-notice-bar-padding: 0 8px;
    --van-notice-bar-font-size: var(--app-font-xs);
    --van-notice-bar-line-height: 18px;
    --van-notice-bar-icon-size: 14px;
    --van-notice-bar-icon-min-width: 20px;

    border-radius: var(--app-radius-md);
    overflow: hidden;
  }

  // v9：搜索区外层折叠容器（grid 0fr/1fr 过渡，结果面板展开时仍按内容自适应高度）
  &__search {
    display: grid;
    flex-shrink: 0;
    grid-template-rows: 1fr;
    transition:
      grid-template-rows 0.22s ease,
      opacity 0.18s ease;

    > :deep(.shop-search) {
      min-height: 0;
      overflow: hidden;
    }
  }

  // v9 R2：tabs 收紧到 38px（点餐/评价）；点餐态只占 header 高度（body 占满剩余）
  &__tabs {
    --van-tabs-line-height: 38px;

    flex-shrink: 0;
  }

  // v9 R2：评价态——tabs 占满剩余视口高度，内容区独立滚动（header 固定，滚轮/触摸可滚到底）
  &__tabs--review {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;

    :deep(.van-tabs__wrap) {
      flex-shrink: 0;
    }

    :deep(.van-tabs__content) {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
    }
  }

  &__body {
    display: flex;
    flex: 1;
    min-height: 0; // flex 容器内滚动关键
  }

  &__aside {
    flex-shrink: 0;
    width: 84px;
    overflow-y: auto;
    background: var(--app-grad-page);
    padding-bottom: 140px; // 预留底栏空间
  }

  &__aside-item {
    position: relative;
    display: block;
    width: 100%;
    padding: var(--app-space-4) var(--app-space-2);
    border: none;
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    background: transparent;
    cursor: pointer;

    &--active {
      color: var(--app-color-primary);
      font-weight: var(--app-font-weight-bold);
      background: var(--app-color-bg-card);
      border-left: 3px solid var(--app-color-primary);
    }

    :deep(.van-badge) {
      margin-left: 4px;
    }
  }

  &__list {
    position: relative;
    flex: 1;
    overflow-y: auto;

    // 滚动定位留白：scrollIntoView 时把菜品行抬离底部固定条（购物车条/拼单入口）
    scroll-padding-bottom: 220px;
    scroll-padding-top: 48px;

    // v9 R3（D-02）：180 → 220px——末分组「其他」在 390×844 展开/收起态都能贴顶（原滚到底仍差 ~25px）
    padding-bottom: 220px; // 预留购物车条 + 悬浮拼单入口高度（D-05）
    background: linear-gradient(180deg, #ffc08f 0%, #ffdcbd 300px, #fff3e6 100%);
    box-sizing: border-box;
  }

  &__group-title {
    // 二期 1-2：分类标题吸顶（右侧滚动容器内 sticky）
    position: sticky;
    top: 0;
    z-index: 2;
    margin: 0;
    padding: 10px var(--app-space-4) 6px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
    background: var(--app-grad-card);
  }

  &__list-bottom {
    padding: var(--app-space-4) 0;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-align: center;
  }

  // 拼单入口（三期批次 C：悬浮于购物车条上方，避免被 CartBar 遮挡）
  &__group-entry {
    position: fixed;

    // v5 R2 D-05：悬浮入口移到右侧并收窄，避免压住左侧分组标题与菜品行
    right: var(--app-space-3);
    bottom: calc(80px + env(safe-area-inset-bottom));
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 7px 12px;
    border: none;
    border-radius: var(--app-radius-xl);
    color: #fff;
    font-size: var(--app-font-sm);
    background: linear-gradient(90deg, var(--app-color-primary), var(--app-color-warning));
    box-shadow: 0 4px 12px rgba(255, 107, 53, 0.35);
    cursor: pointer;

    &:active {
      transform: scale(0.96);
    }

    &--active {
      background: linear-gradient(90deg, var(--app-color-success), #2fca8a);
      box-shadow: 0 4px 12px rgba(7, 193, 96, 0.35);
    }
  }

  // v9：下拉收起态——隐藏 hero / 店铺信息 / 店内搜索（仅留 nav + tabs），商品区占屏 ≥80%
  // 仅用 class + 高度/透明度过渡控制，DOM 保留（hero 实拍图仍可被断言）
  &--collapsed {
    .menu-page__shop {
      padding-top: 0;
      padding-bottom: 0;
      border-bottom-color: transparent;
    }

    .menu-page__hero {
      height: 0;
      opacity: 0;
    }

    .menu-page__shop-body {
      max-height: 0;
      margin-top: 0;
      padding-top: 0;
      padding-bottom: 0;
      opacity: 0;
    }

    .menu-page__search {
      grid-template-rows: 0fr;
      opacity: 0;
      pointer-events: none;

      > :deep(.shop-search) {
        padding-top: 0;
        padding-bottom: 0;
      }
    }
  }
}
</style>
