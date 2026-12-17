<template>
  <div class="orders-page">
    <van-nav-bar title="我的订单" left-arrow fixed placeholder @click-left="goBack" />

    <!-- tab：全部/待支付/待取餐/已完成/已取消 -->
    <van-tabs v-model:active="activeTabIndex" sticky offset-top="46" @change="onTabChange">
      <van-tab v-for="tab in TABS" :key="tab.key" :title="tab.text" />
    </van-tabs>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <!-- 首拉骨架 -->
      <LoadingSkeleton v-if="showSkeleton" type="card" />

      <!-- 首拉失败重试 -->
      <AppState
        v-else-if="showError"
        type="error"
        description="网络异常，请检查网络连接"
        action-text="重新加载"
        @retry="loadFirst"
      />

      <!-- 空态（v5：统一 AppState 插画，替代裸 van-empty） -->
      <AppState
        v-else-if="visibleItems.length === 0"
        type="empty"
        illustration="order"
        title="还没有订单"
        :description="TABS[activeTabIndex]?.text === '全部' ? '还没有订单，去逛逛档口吧' : '暂无相关订单'"
      >
        <van-button block round type="primary" @click="goHome">去点单</van-button>
      </AppState>

      <!-- 列表 -->
      <template v-else>
        <div class="orders-page__list">
          <OrderCard
            v-for="order in visibleItems"
            :key="order.id"
            :order="order"
            :shop-name="shopStore.nameOf(order.shopId) ?? null"
            class="orders-page__card"
            @click="goDetail"
            @action="onAction"
          />
        </div>
        <van-list
          v-model:loading="listLoading"
          :finished="finished"
          :immediate-check="false"
          finished-text="没有更多了"
          @load="loadMore"
        />
      </template>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { cancelOrder, getOrderList } from '@/api/order'
import { usePolling } from '@/hooks/usePolling'
import { useReorder } from '@/hooks/useReorder'
import { useShopStore } from '@/store/shop'
import { isOrderActive, orderStatusTextOf, type OrderActionKey } from '@/constants/enums'
import { useMessageStore } from '@/store/message'
import { AppState, LoadingSkeleton, OrderCard } from '@/components'
import type { OrderListItem } from '@/types/order'

const router = useRouter()
const messageStore = useMessageStore()
const shopStore = useShopStore()

// ---------- tab ----------
interface TabDef {
  key: string
  text: string
  /** 后端单值状态筛选；undefined = 拉全量 */
  status?: string
}

const TABS: TabDef[] = [
  { key: 'ALL', text: '全部' },
  { key: 'PENDING_PAYMENT', text: '待支付', status: 'PENDING_PAYMENT' },
  // 「待取餐(配送中)」= 进行中多态聚合：后端不支持多状态筛选 → 拉全量后本地过滤
  { key: 'ACTIVE', text: '待取餐' },
  { key: 'DELIVERED', text: '已完成', status: 'DELIVERED' },
  { key: 'CANCELLED', text: '已取消', status: 'CANCELLED' },
]

const activeTabIndex = ref(0)
const currentTab = computed(() => TABS[activeTabIndex.value] ?? TABS[0])

// ---------- 列表数据（两种模式） ----------
const PAGE_SIZE = 20
const serverItems = ref<OrderListItem[]>([]) // 后端过滤 tab：游标累积
const cursor = ref<string | undefined>(undefined)
const activeAll = ref<OrderListItem[]>([]) // ACTIVE tab：全量本地过滤结果
const activeVisible = ref(PAGE_SIZE) // ACTIVE tab：本地分页游标
const finished = ref(false)
const listLoading = ref(false)
const firstLoading = ref(false)
const firstError = ref(false)

const visibleItems = computed<OrderListItem[]>(() =>
  currentTab.value.key === 'ACTIVE'
    ? activeAll.value.slice(0, activeVisible.value)
    : serverItems.value,
)

const showSkeleton = computed(() => firstLoading.value)
const showError = computed(() => firstError.value && visibleItems.value.length === 0)

/** 拉全量（ACTIVE tab：循环游标翻完，limit 50/页） */
async function fetchAll(): Promise<OrderListItem[]> {
  const all: OrderListItem[] = []
  let cur: string | undefined
  do {
    const res = await getOrderList({ cursor: cur, limit: 50 }, { silent: true })
    all.push(...res.items)
    cur = res.nextCursor ?? undefined
    if (!res.nextCursor) break
  } while (cur)
  return all
}

async function loadFirst(): Promise<void> {
  firstLoading.value = true
  firstError.value = false
  serverItems.value = []
  cursor.value = undefined
  activeAll.value = []
  activeVisible.value = PAGE_SIZE
  finished.value = false
  try {
    await loadMore(true)
  } catch {
    firstError.value = true
  } finally {
    firstLoading.value = false
  }
}

/**
 * 加载更多。`initial = true` 表示首屏加载：**失败必须置 firstError**。
 * v5 R2 D-02：旧实现在此 catch 里静默吞异常，导致断网时 firstError 恒 false →
 * 页面只显示「还没有订单」空态、没有错误态与重试（K13 要求 abort `/api/v1/**` 后
 * 出现 `.app-state--error` + 「重新加载」并可恢复）。
 */
async function loadMore(initial = false): Promise<void> {
  if (listLoading.value || finished.value) return
  listLoading.value = true
  try {
    const tab = currentTab.value
    if (tab.key === 'ACTIVE') {
      const all = await fetchAll()
      activeAll.value = all.filter((o) => isOrderActive(o.status))
      activeVisible.value = Math.min(activeVisible.value + PAGE_SIZE, activeAll.value.length)
      finished.value = activeVisible.value >= activeAll.value.length
    } else {
      const res = await getOrderList(
        { status: tab.status, cursor: cursor.value, limit: PAGE_SIZE },
        { silent: true },
      )
      serverItems.value.push(...res.items)
      cursor.value = res.nextCursor ?? undefined
      finished.value = !res.nextCursor
    }
  } catch {
    // 首屏失败 → 交给错误态；翻页失败 → 静默保留 finished=false 可再次触发
    if (initial) firstError.value = true
  } finally {
    listLoading.value = false
  }
  detectOrderChanges()
}

// ---------- 四期 B：订单状态变化 → 消息中心通知（轮询感知 + 去重；接口欠债 #16） ----------
const prevStatusMap = ref<Record<number, string>>({})

function detectOrderChanges(): void {
  const all = [...serverItems.value, ...activeAll.value]
  const next: Record<number, string> = { ...prevStatusMap.value }
  let changed = false
  for (const order of all) {
    const prev = prevStatusMap.value[order.id]
    if (prev !== undefined && prev !== order.status) {
      messageStore.push({
        type: 'order',
        title: '订单状态更新',
        body: `订单 ${order.orderNo} 已更新为「${orderStatusTextOf(order.status)}」`,
        link: `/student/order-detail/${order.id}`,
        dedupeKey: `order-${order.id}-${order.status}`,
      })
      changed = true
    }
    next[order.id] = order.status
  }
  if (changed) prevStatusMap.value = next
}

function onTabChange(): void {
  void loadFirst()
}

// ---------- 下拉刷新 ----------
const refreshing = ref(false)
async function onRefresh(): Promise<void> {
  await loadFirst()
  refreshing.value = false
}

// ---------- 轮询（要求 2：节流 + 页面隐藏暂停，见 usePolling） ----------
// 待支付相关 tab 每 10s 静默刷新（超时关单/支付状态变化）
const pollEnabled = computed(() =>
  ['ALL', 'PENDING_PAYMENT', 'ACTIVE'].includes(currentTab.value.key),
)
usePolling(() => loadFirst(), { intervalMs: 10_000, enabled: pollEnabled })

// ---------- 操作 ----------
const { reordering, reorder } = useReorder()

function goDetail(order: OrderListItem): void {
  void router.push(`/student/order-detail/${order.id}`)
}

function goHome(): void {
  void router.replace('/student/home')
}

async function onAction(payload: { key: OrderActionKey; order: OrderListItem }): Promise<void> {
  const { key, order } = payload
  switch (key) {
    case 'pay':
      void router.push(`/student/pay/${order.id}`)
      break
    case 'cancel':
      await onCancel(order)
      break
    case 'reorder':
      if (reordering.value) return
      if (await reorder(order.id)) {
        void router.push(`/student/shop/${order.shopId}`)
      }
      break
    case 'track':
      void router.push(`/student/delivery-track/${order.id}`)
      break
    case 'review':
      void router.push(`/student/review/${order.id}`)
      break
  }
}

async function onCancel(order: OrderListItem): Promise<void> {
  try {
    await showConfirmDialog({
      title: '取消订单',
      message: '确定取消该订单吗？',
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return // 用户取消
  }
  try {
    await cancelOrder(order.id, {})
    showToast('订单已取消')
    void loadFirst()
  } catch {
    // 失败 Toast 已由请求层统一弹（错误码映射见 utils/error.ts）
  }
}

onMounted(() => {
  void shopStore.ensureLoaded()
  void loadFirst()
})
</script>

<style scoped lang="scss">
.orders-page {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  &__list {
    padding: var(--app-space-2) var(--app-space-3) 0;
  }

  &__card {
    margin-bottom: var(--app-space-2);
  }
}
</style>
