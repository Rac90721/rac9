<template>
  <div class="order-detail">
    <van-nav-bar title="订单详情" left-arrow fixed placeholder @click-left="goBack" />

    <LoadingSkeleton v-if="showSkeleton" type="detail" />
    <template v-else-if="showError">
      <AppState
        type="error"
        description="网络异常，请检查网络连接"
        action-text="重新加载"
        @retry="refresh"
      />
    </template>

    <template v-else-if="detail">
      <!-- 状态头 + 待支付倒计时 -->
      <div class="order-detail__status">
        <OrderStatusTag :status="detail.order.status" size="lg" />
        <div v-if="canPay" class="order-detail__countdown">
          支付剩余
          <span class="order-detail__countdown-num" :class="{ 'order-detail__countdown-num--urgent': remaining < 60 }">
            {{ countdownText }}
          </span>
        </div>
        <!-- v5 签名件：到楼时刻（以业务日期承诺窗末端为准，与「配送时段」自洽） -->
        <EtaClock
          v-else
          compact
          :now="etaBaseMs"
          :eta-minutes="0"
          :delivery-point-name="detail.order.deliveryPointName ?? null"
        />
      </div>

      <!-- v5 签名件 2：出餐站牌（5 站 + 每站 HH:MM + 当前站一句话） -->
      <div class="order-detail__block">
        <StationBoard
          :status="detail.order.status"
          :task-status="detail.deliveryTask?.status ?? null"
          :now-ms="stationBaseMs"
        />
      </div>

      <!-- v5 N2：实付明细卡（价格构成 / 券为什么能用 / 对比行） -->
      <div class="order-detail__block">
        <PayBreakdownCard
          :item-amount-cents="detail.order.itemAmountCents"
          :packing-fee-cents="detail.order.packingFeeCents"
          :delivery-fee-cents="detail.order.deliveryFeeCents"
          :total-cents="detail.order.totalCents"
        />
      </div>

      <!-- v5 N5：准时宝两态凭证（保障中 / 已赔付 · 已到账） -->
      <div class="order-detail__block">
        <PromiseCard variant="proof" :late="isPromiseLate" :compensate-cents="300" />
      </div>

      <!-- v6 K7：订单详情常显地图卡（商家 → 交付点；有骑手任务时显示骑手 marker） -->
      <div class="order-detail__block">
        <MapCard
          title="配送地图"
          :subtitle="mapSubtitle"
          :address="detail.order.deliveryPointName"
          :height="264"
          mode="order"
          :start-lng-lat="mapStart"
          :end-lng-lat="mapEnd"
          :rider-lng-lat="mapRider"
          :sharing="hasRider"
          :show-rider="hasRider"
        />
      </div>

      <!-- v6 K14：本单获得经验（每 1 元 = 10 经验） -->
      <div class="order-detail__exp">
        <van-icon name="medal-o" size="14" color="var(--app-color-primary)" />
        <span>本单 +{{ expGained }} 经验（实付 ¥{{ (detail.order.totalCents / 100).toFixed(2) }}）· 当前 LV{{ levelProgress.level }} {{ levelProgress.name }}（{{ levelProgress.exp }} 经验）</span>
      </div>

      <!-- v6 K15：7 天无理由退货入口（仅 RETAIL 已签收 ≤7 天；食品类给替代文案） -->
      <div v-if="existingReturn || returnEligibility.ok || showFoodReturnHint" class="order-detail__block">
        <button v-if="existingReturn" class="return-entry" type="button" @click="goReturnDetail">
          查看退货进度 · {{ existingReturnStatus }}
        </button>
        <button v-else-if="returnEligibility.ok" class="return-entry" type="button" @click="goReturnApply">
          7天无理由退货（剩余 {{ returnEligibility.daysLeft ?? 0 }} 天）
        </button>
        <button v-else class="return-hint" type="button" @click="goAfterSales">
          食品类不支持无理由退货，可申请售后 ›
        </button>
      </div>

      <!-- v5 N3：服务工单入口（带编号的进度时间轴） -->
      <van-cell-group inset title="服务工单">
        <van-cell
          is-link
          title="客服工单"
          label="带编号的进度时间轴 · 30 分钟承诺时效"
          @click="goSupportTicket"
        >
          <template #icon>
            <van-icon name="service-o" color="var(--app-color-primary)" />
          </template>
        </van-cell>
      </van-cell-group>

      <!-- 配送信息 + 收货码 -->
      <van-cell-group inset title="配送信息">
        <van-cell title="交付点" :value="detail.order.deliveryPointName" />
        <van-cell title="配送时段" :value="`${detail.order.bizDate} ${detail.order.timeWindow}`" />
        <van-cell v-if="detail.order.promiseWindow" title="承诺送达" :value="detail.order.promiseWindow" />
        <van-cell
          v-if="showRecvCode"
          title="收货码（向骑手出示）"
        >
          <template #value>
            <span class="order-detail__recv-code">{{ detail.deliveryTask?.recvCode }}</span>
          </template>
        </van-cell>
      </van-cell-group>

      <!-- 商品明细 -->
      <van-cell-group inset title="商品明细">
        <van-cell
          v-for="item in detail.items"
          :key="item.id"
          :title="item.skuName"
          :label="item.refundedCents > 0 ? `已退 ${formatCents(item.refundedCents)}` : ''"
        >
          <template #value>
            <div class="order-detail__item-value">
              <span class="order-detail__item-price">{{ formatCents(item.unitPriceCents, { showSymbol: false }) }}</span>
              <span class="order-detail__item-qty">×{{ item.qty }}</span>
              <Money :cents="item.lineAmountCents" size="md" />
            </div>
          </template>
        </van-cell>
      </van-cell-group>

      <!-- 费用明细 -->
      <van-cell-group inset title="费用明细">
        <van-cell title="商品小计">
          <template #value><Money :cents="detail.order.itemAmountCents" size="md" /></template>
        </van-cell>
        <van-cell title="打包费">
          <template #value><Money :cents="detail.order.packingFeeCents" size="md" /></template>
        </van-cell>
        <van-cell title="配送费">
          <template #value><Money :cents="detail.order.deliveryFeeCents" size="md" /></template>
        </van-cell>
        <van-cell title="合计">
          <template #value><Money :cents="detail.order.totalCents" size="lg" color="price" /></template>
        </van-cell>
      </van-cell-group>

      <!-- 售后进度（V3 afterSales；四期 B：工单进度时间轴） -->
      <van-cell-group v-if="(detail.afterSales ?? []).length > 0" inset title="售后进度">
        <div
          v-for="sale in detail.afterSales ?? []"
          :key="sale.id"
          class="order-detail__sale"
        >
          <div class="order-detail__sale-head">
            <span class="order-detail__sale-type">{{ afterSaleTypeTextOf(sale.type) }}</span>
            <span class="order-detail__sale-status">{{ afterSaleStatusText(sale.status) }}</span>
          </div>
          <div class="order-detail__sale-steps">
            <div
              v-for="(step, index) in afterSaleStepsOf(sale.status)"
              :key="step.key"
              class="order-detail__sale-step"
              :class="{ 'order-detail__sale-step--done': step.done, 'order-detail__sale-step--last': index === afterSaleStepsOf(sale.status).length - 1 }"
            >
              <div class="order-detail__sale-dot" />
              <div class="order-detail__sale-step-text">{{ step.text }}</div>
            </div>
          </div>
          <div class="order-detail__sale-meta">
            {{ sale.reason ?? '' }} · 提交于 {{ formatTime(sale.createdAt) }}
            <Money
              v-if="sale.proposedAmountCents !== null && sale.proposedAmountCents !== undefined"
              :cents="sale.proposedAmountCents"
              size="md"
              color="price"
            />
          </div>
        </div>
      </van-cell-group>

      <!-- 退款信息（如有） -->
      <van-cell-group v-if="detail.refunds.length > 0" inset title="退款信息">
        <van-cell
          v-for="refund in detail.refunds"
          :key="refund.refundNo"
          :title="refundText(refund.status)"
          :label="formatTime(refund.createdAt)"
        >
          <template #value><Money :cents="refund.amountCents" size="md" color="price" /></template>
        </van-cell>
      </van-cell-group>

      <!-- 订单时间轴 -->
      <van-cell-group inset title="订单动态">
        <div class="order-detail__timeline">
          <div
            v-for="(event, index) in detail.timeline"
            :key="event.eventNo"
            class="order-detail__timeline-item"
            :class="{ 'order-detail__timeline-item--last': index === detail.timeline.length - 1 }"
          >
            <div class="order-detail__timeline-dot" :class="{ 'order-detail__timeline-dot--active': index === detail.timeline.length - 1 }" />
            <div class="order-detail__timeline-body">
              <div class="order-detail__timeline-text">{{ timelineActorTextOf(event.actor) }} · {{ timelineActionTextOf(event.action) }}</div>
              <div v-if="eventDetailText(event)" class="order-detail__timeline-detail">{{ eventDetailText(event) }}</div>
              <div class="order-detail__timeline-time">{{ formatTime(event.createdAt) }}</div>
            </div>
          </div>
        </div>
      </van-cell-group>

      <!-- 取消原因 -->
      <van-cell-group v-if="detail.order.cancelReason" inset title="取消原因">
        <van-cell :value="detail.order.cancelReason" />
      </van-cell-group>

      <!-- 为你推荐（批次 4：GET /users/me/recommendations?scene=order_page；空/失败整块隐藏） -->
      <RecommendRail v-if="recommendItems.length > 0" :items="recommendItems" />

      <!-- 联系商家悬浮入口（IM 客服，扩展模块） -->
      <ContactFloatButton v-if="detail" :order-id="detail.order.id" />

      <!-- 底部操作 -->
      <BottomBar>
        <div class="order-detail__meta">
          <span>下单时间 {{ formatTime(detail.order.createdAt) }}</span>
          <span class="order-detail__order-no">单号 {{ detail.order.orderNo }}</span>
        </div>
        <template #right>
          <van-button
            v-if="canCancel"
            plain
            round
            class="order-detail__btn"
            @click="onCancel"
          >
            取消订单
          </van-button>
          <van-button
            v-if="canPay"
            type="primary"
            round
            class="order-detail__btn"
            @click="goPay"
          >
            去支付
          </van-button>
          <van-button
            v-if="isDelivering"
            type="primary"
            round
            class="order-detail__btn"
            @click="goTrack"
          >
            查看配送
          </van-button>
          <van-button
            v-if="isDelivered"
            type="primary"
            round
            class="order-detail__btn"
            @click="goReview"
          >
            去评价
          </van-button>
          <van-button
            v-if="canUrge"
            plain
            round
            class="order-detail__btn"
            @click="onUrge"
          >
            催单
          </van-button>
          <van-button
            v-if="isFinished"
            :plain="isDelivered"
            :type="isDelivered ? 'default' : 'primary'"
            round
            class="order-detail__btn"
            :loading="reordering"
            @click="onReorder"
          >
            再来一单
          </van-button>
        </template>
      </BottomBar>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useRequest } from '@/api/useRequest'
import { cancelOrder, getOrderDetail, urgeOrder } from '@/api/order'
import { useCountdown } from '@/hooks/useCountdown'
import { usePolling } from '@/hooks/usePolling'
import { useReorder } from '@/hooks/useReorder'
import {
  AFTER_SALE_TYPE_TEXT,
  canCancelOrder,
  canPayOrder,
  isOrderFinished,
  timelineActionTextOf,
  timelineActorTextOf,
} from '@/constants/enums'
import { formatCents, formatTime } from '@/utils/format'
import { deliveredAtOfTimeline, promiseStateOf, promiseWindowRange } from '@/utils/promise'
import { expForAmountCents } from '@/utils/level'
import { RETURN_STATUS_TEXT, canApplyReturn } from '@/utils/return'
import { useLevelStore } from '@/store/level'
import { useReturnStore } from '@/store/return'
import { getRecommendations } from '@/api/recommend'
import {
  AppState,
  BottomBar,
  ContactFloatButton,
  EtaClock,
  LoadingSkeleton,
  MapCard,
  Money,
  OrderStatusTag,
  PayBreakdownCard,
  PromiseCard,
  RecommendRail,
  StationBoard,
} from '@/components'
import type { TimelineEvent } from '@/types/order'

const route = useRoute()
const router = useRouter()

const orderId = computed(() => Number(route.params.id))

const { data: detail, loading, error, refresh } = useRequest(getOrderDetail, {
  defaultParams: () => [orderId.value],
  refreshDeps: [orderId],
})

// ---------- v6：地图 / 经验 / 退货准入 ----------
const levelStore = useLevelStore()
const returnStore = useReturnStore()
const levelProgress = computed(() => levelStore.progress)

/** 订单详情内店铺快照坐标 */
const mapStart = computed(() => {
  const shop = detail.value?.shop
  if (!shop || shop.lng == null || shop.lat == null) return null
  if (!Number.isFinite(shop.lng) || !Number.isFinite(shop.lat)) return null
  return { lng: shop.lng, lat: shop.lat }
})

/** 交付点坐标（"lng,lat" 字符串解析） */
const mapEnd = computed(() => {
  const raw = detail.value?.order.deliveryPointGeo
  if (!raw) return null
  const parts = raw.split(',').map((x) => Number(x.trim()))
  if (parts.length < 2) return null
  const [lng, lat] = parts
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
  return { lng: lng as number, lat: lat as number }
})

const hasRider = computed(() => !!detail.value?.deliveryTask)
const mapRider = computed(() => (hasRider.value ? (mapStart.value ?? mapEnd.value) : null))
const mapSubtitle = computed(() =>
  hasRider.value ? '商家 → 交付点 · 骑手位置示意' : '商家 → 交付点',
)

const expGained = computed(() =>
  detail.value ? expForAmountCents(detail.value.order.totalCents) : 0,
)

const deliveredAtMs = computed<number | null>(() => {
  const event = detail.value?.timeline?.find((e) => e.action === 'DELIVERED')
  if (!event) return null
  const ms = new Date(event.createdAt).getTime()
  return Number.isFinite(ms) ? ms : null
})

const returnEligibility = computed(() =>
  canApplyReturn(
    detail.value
      ? {
          id: detail.value.order.id,
          status: detail.value.order.status,
          shop: detail.value.shop ?? null,
          deliveredAt: deliveredAtMs.value,
        }
      : null,
    Date.now(),
  ),
)

const existingReturn = computed(() => (detail.value ? returnStore.latestOfOrder(detail.value.order.id) : null))
const existingReturnStatus = computed(() => {
  const rec = existingReturn.value
  return rec ? RETURN_STATUS_TEXT[rec.status] : ''
})

const showFoodReturnHint = computed(
  () =>
    returnEligibility.value.reason === 'FOOD' &&
    !!detail.value &&
    ['DELIVERED', 'COMPLETED'].includes(detail.value.order.status),
)

function goReturnApply(): void {
  if (detail.value) void router.push(`/student/return-apply/${detail.value.order.id}`)
}

function goReturnDetail(): void {
  const rec = existingReturn.value
  if (rec) void router.push(`/student/return-detail/${rec.id}`)
}

function goAfterSales(): void {
  if (detail.value) void router.push(`/student/after-sales/${detail.value.order.id}`)
}

const showSkeleton = computed(() => loading.value && !detail.value)
const showError = computed(() => error.value !== null && !detail.value)

const canPay = computed(() => detail.value !== undefined && canPayOrder(detail.value.order.status))
const canCancel = computed(() => detail.value !== undefined && canCancelOrder(detail.value.order.status))
const isFinished = computed(() => detail.value !== undefined && isOrderFinished(detail.value.order.status))
const isDelivering = computed(() => detail.value?.order.status === 'DELIVERING')
const isDelivered = computed(() => detail.value?.order.status === 'DELIVERED')

// ---------- 四期 B：催单（防重复 5 分钟节流）+ 准时宝超时赔付 ----------
const URGABLE_STATUSES = ['PENDING_ACCEPT', 'PREPARING', 'READY_FOR_PICKUP', 'DELIVERING']
const canUrge = computed(() => detail.value !== undefined && URGABLE_STATUSES.includes(detail.value.order.status))

function urgeThrottleKey(orderId: number): string {
  return `campus_delivery_urge_${orderId}`
}

async function onUrge(): Promise<void> {
  const order = detail.value?.order
  if (!order) return
  const key = urgeThrottleKey(order.id)
  const last = Number(localStorage.getItem(key) ?? 0)
  if (Date.now() - last < 5 * 60 * 1000) {
    showToast('已催过单啦，请耐心等待（5 分钟内不可重复催单）')
    return
  }
  try {
    await urgeOrder(order.id, { silent: true })
    localStorage.setItem(key, String(Date.now()))
    showToast('已催单，商家会尽快处理')
  } catch {
    // 错误已由请求层 Toast
  }
}

/**
 * 超时赔付判定（v5 R2 D-01 修复）：
 * 以订单 `bizDate` 为基准 + 只有**已送达**才可能判超时 → 下午/晚间打开不会误报「已赔付」。
 * 判定本身在 utils/promise.ts（纯函数、可单测）。
 */
const promiseState = computed(() =>
  promiseStateOf({
    bizDate: detail.value?.order.bizDate ?? null,
    promiseWindow: detail.value?.order.promiseWindow ?? null,
    timeWindow: detail.value?.order.timeWindow ?? null,
    status: detail.value?.order.status ?? '',
    deliveredAt: deliveredAtOfTimeline(detail.value?.timeline ?? null),
  }),
)
const isPromiseLate = computed(() => promiseState.value === 'late')

// ---------- 为你推荐（批次 4：V5 个性化推荐；空/失败整块隐藏，静默不打扰） ----------
const { data: recommendData, run: recommendRun } = useRequest(getRecommendations, { manual: true })
const recommendItems = computed(() => recommendData.value ?? [])

onMounted(() => {
  void recommendRun(undefined, { silent: true })
})

/** 收货码：任务存在且未终态时展示（数据字典：核销即置 null，终态键消失） */
const showRecvCode = computed(() => {
  const task = detail.value?.deliveryTask
  return task !== undefined && task !== null && !!task.recvCode
})

// ---------- 待支付倒计时（要求：统一时间工具 parseTime 兼容 ISO/毫秒） ----------
const payDeadline = computed(() => (canPay.value ? detail.value?.order.payDeadline : undefined))
const { text: countdownText, remainingMs } = useCountdown(payDeadline)
const remaining = computed(() => Math.floor(remainingMs.value / 1000))

// ---------- 状态轮询（要求 2：节流 + 页面隐藏暂停，见 usePolling） ----------
// 进行中订单每 3s 静默刷新；终态自动停（enabled 计算）
const pollEnabled = computed(() => detail.value !== undefined && !isFinished.value)
usePolling(() => void refresh(), { intervalMs: 3000, enabled: pollEnabled })

// ---------- 时间轴 detail_json 展示（结构无文档，安全 parse + 金额展示） ----------
function eventDetailText(event: TimelineEvent): string {
  if (!event.detailJson) return ''
  try {
    const parsed = JSON.parse(event.detailJson) as Record<string, unknown>
    const parts: string[] = []
    if (typeof parsed.amountCents === 'number') parts.push(`金额 ${formatCents(parsed.amountCents)}`)
    if (typeof parsed.refundNo === 'string') parts.push(`退款号 ${parsed.refundNo}`)
    if (typeof parsed.reason === 'string' && parsed.reason) parts.push(String(parsed.reason))
    if (typeof parsed.note === 'string' && parsed.note) parts.push(String(parsed.note))
    return parts.join(' · ')
  } catch {
    return ''
  }
}

// ---------- 退款状态文案 ----------
const REFUND_STATUS_TEXT: Record<string, string> = {
  RESERVED: '退款受理中',
  SUBMITTED: '退款处理中',
  SUCCESS: '退款到账',
  FAILED: '退款失败',
}
function refundText(status: string): string {
  return REFUND_STATUS_TEXT[status] ?? status
}

// ---------- 售后文案（V3 afterSales；未知值原样兜底） ----------
function afterSaleTypeTextOf(type: string): string {
  return AFTER_SALE_TYPE_TEXT[type as keyof typeof AFTER_SALE_TYPE_TEXT] ?? type
}
const AFTER_SALE_STATUS_TEXT: Record<string, string> = {
  OPEN: '待处理',
  PROPOSED: '客服处理中',
  RESOLVED_REFUND: '已退款',
  RESOLVED_TERMINATE: '已终止履约',
  REJECTED: '已驳回',
}
function afterSaleStatusText(status: string): string {
  return AFTER_SALE_STATUS_TEXT[status] ?? status
}

/** 四期 B：售后工单进度时间轴（状态 → 步骤点亮） */
function afterSaleStepsOf(status: string): Array<{ key: string; text: string; done: boolean }> {
  const step = ['OPEN', 'PROPOSED', 'RESOLVED_REFUND', 'RESOLVED_TERMINATE', 'REJECTED'].indexOf(status)
  const done = Math.max(step, 0)
  const steps = [
    { key: 'submit', text: '提交申请' },
    { key: 'process', text: '客服处理' },
    { key: 'done', text: '处理完成' },
  ]
  return steps.map((s, index) => ({ ...s, done: status === 'REJECTED' ? index === 0 : index <= done }))
}

// ---------- 操作 ----------
const { reordering, reorder } = useReorder()

/** v5 R2 D-13：详情页时间统一以订单 `bizDate` 的承诺窗为基准（不再拿「今天此刻」硬比） */
const promiseRange = computed(() =>
  promiseWindowRange({
    bizDate: detail.value?.order.bizDate ?? null,
    promiseWindow: detail.value?.order.promiseWindow ?? null,
    timeWindow: detail.value?.order.timeWindow ?? null,
  }),
)
/** 到楼时刻基准 = 承诺窗末端（业务日期） */
const etaBaseMs = computed(() => promiseRange.value.endMs ?? Date.now())
/** 站牌推演基准 = 配送时段起点（业务日期） */
const stationBaseMs = computed(() => promiseRange.value.startMs ?? undefined)

/** v5 N3：服务工单入口（工单页按订单聚合，无工单时当场新建） */
function goSupportTicket(): void {
  if (!detail.value) return
  void router.push({ path: '/student/support-ticket', query: { orderId: String(detail.value.order.id) } })
}

function goPay(): void {
  if (detail.value) void router.push(`/student/pay/${detail.value.order.id}`)
}

function goTrack(): void {
  if (detail.value) void router.push(`/student/delivery-track/${detail.value.order.id}`)
}

function goReview(): void {
  if (detail.value) void router.push(`/student/review/${detail.value.order.id}`)
}

async function onCancel(): Promise<void> {
  if (!detail.value) return
  try {
    await showConfirmDialog({
      title: '取消订单',
      message: '确定取消该订单吗？',
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return
  }
  try {
    await cancelOrder(detail.value.order.id, { expectedVersion: detail.value.order.version })
    showToast('订单已取消')
    void refresh()
  } catch {
    // Toast 已由请求层弹；409 版本冲突提示用户刷新
  }
}

async function onReorder(): Promise<void> {
  if (!detail.value) return
  if (await reorder(detail.value.order.id)) {
    void router.push(`/student/shop/${detail.value.order.shopId}`)
  }
}

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.order-detail {
  min-height: 100vh;
  padding-bottom: 132px; // 底栏 + 悬浮客服钮避让（D-05）
  background: var(--app-color-bg-page);

  &__status {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-bottom: 1px solid var(--app-color-border);
  }

  // v5：站牌 / 明细卡 / 准时宝凭证统一左右留白
  &__block {
    padding: var(--app-space-3) var(--app-space-3) 0;
  }

  &__exp {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: var(--app-space-3) var(--app-space-3) 0;
    padding: var(--app-space-2) var(--app-space-3);
    border-radius: var(--app-radius-lg);
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
  }

  &__countdown {
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__countdown-num {
    margin-left: 4px;
    color: var(--app-color-primary);
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
    font-variant-numeric: tabular-nums;

    &--urgent {
      color: var(--app-color-danger);
    }
  }

  &__recv-code {
    color: var(--app-color-primary);
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
    letter-spacing: 2px;
  }

  &__item-value {
    display: flex;
    align-items: center;
  }

  &__item-price {
    margin-right: var(--app-space-1);
    color: var(--app-color-text-2);
  }

  &__item-qty {
    margin-right: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__timeline {
    padding: var(--app-space-3) var(--app-space-4);
  }

  &__timeline-item {
    position: relative;
    display: flex;
    padding-bottom: var(--app-space-4);

    &--last {
      padding-bottom: 0;
    }
  }

  &__timeline-dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    margin: 6px var(--app-space-3) 0 0;
    border-radius: 50%;
    background: var(--app-color-text-4);

    &--active {
      background: var(--app-color-primary);
      box-shadow: 0 0 0 3px var(--app-color-primary-soft);
    }
  }

  &__timeline-body {
    flex: 1;
    min-width: 0;
  }

  &__timeline-text {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
  }

  &__timeline-detail {
    margin-top: 2px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__timeline-time {
    margin-top: 2px;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__meta {
    display: flex;
    flex-direction: column;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__btn {
    margin-left: var(--app-space-2);
  }

  // 四期 B：售后工单时间轴
  &__sale {
    padding: var(--app-space-3) var(--app-space-4);
    border-bottom: 1px dashed var(--app-color-border);

    &:last-child {
      border-bottom: none;
    }
  }

  &__sale-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__sale-type {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__sale-status {
    padding: 1px 10px;
    border-radius: var(--app-radius-xl);
    color: #fff;
    font-size: var(--app-font-xs);
    background: var(--app-color-primary);
  }

  &__sale-steps {
    display: flex;
    margin-bottom: var(--app-space-2);
  }

  &__sale-step {
    display: flex;
    flex: 1;
    align-items: center;
    position: relative;
  }

  &__sale-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--app-color-border);
  }

  &__sale-step--done &__sale-dot {
    background: var(--app-color-primary);
  }

  &__sale-step-text {
    margin-left: 4px;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    white-space: nowrap;
  }

  &__sale-step--done &__sale-step-text {
    color: var(--app-color-primary);
  }

  &__sale-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }
}

.return-entry,
.return-hint {
  display: block;
  width: 100%;
  padding: var(--app-space-3) var(--app-space-4);
  border: none;
  border-radius: var(--app-radius-xl);
  font-size: var(--app-font-md);
  font-weight: var(--app-font-weight-bold);
  text-align: left;
  cursor: pointer;
}

.return-entry {
  color: #fff;
  background: var(--app-gradient-primary);
  box-shadow: var(--app-shadow-primary);
  margin-bottom: var(--app-space-2);
}

.return-hint {
  color: var(--app-color-text-2);
  font-size: var(--app-font-sm);
  background: var(--app-color-bg-card);
  box-shadow: var(--app-shadow-card-2);
}
</style>
