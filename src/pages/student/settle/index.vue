<template>
  <div class="settle-page">
    <van-nav-bar title="确认订单" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 取餐方式（自取后端未实现，切换器内禁用） -->
    <div class="settle-page__section">
      <FulfillSwitch v-model="homeStore.fulfillType" />
    </div>

    <!-- 配送地址（交付点） -->
    <van-cell-group inset title="配送地址">
      <van-cell
        is-link
        :title="pointLabel"
        :label="activePointNote"
        title-class="settle-page__cell-title"
        @click="pointSheetShow = true"
      >
        <template #icon>
          <van-icon name="location-o" color="var(--app-color-primary)" />
        </template>
      </van-cell>
    </van-cell-group>

    <!-- 配送时段（批次 B-4：TimeSlotPicker 跨天 + 15 分钟颗粒） -->
    <van-cell-group inset title="预定时间">
      <van-cell
        is-link
        :title="selectedSlot ? `${selectedSlot.bizDate} ${selectedSlot.timeWindow}` : '请选择预定时间'"
        :label="selectedSlot ? `剩 ${slotRemainText} 份` : '先选择地址，再选择时间'"
        @click="slotSheetShow = true"
      />
    </van-cell-group>

    <!-- 凑单神器（批次 B-4：差 X 满减时横滑推荐，加购后自动消失） -->
    <AddonShelf
      v-if="addonDiffCents > 0 && addonSkus.length > 0"
      :skus="addonSkus"
      :diff-cents="addonDiffCents"
      :quantity-of="(skuId: number) => cart.qtyOf(skuId)"
      @add="onAddonAdd"
    />

    <!-- 商品清单 -->
    <van-cell-group inset title="商品清单">
      <van-cell v-for="line in cart.lines" :key="line.skuId" :title="line.skuName" :label="line.productName">
        <template #value>
          <div class="settle-page__line-value">
            <span class="settle-page__line-qty">×{{ line.qty }}</span>
            <Money :cents="line.priceCents * line.qty" size="md" color="price" />
          </div>
        </template>
      </van-cell>
      <van-cell v-if="cart.isEmpty" title="购物车为空">
        <template #value><span class="settle-page__hint">请返回档口选购</span></template>
      </van-cell>
    </van-cell-group>

    <!-- 备注 / 餐具 -->
    <van-cell-group inset title="订单备注">
      <!-- v4.1 P2：口味偏好快捷 chips（一键追加/移除，不覆盖手输内容） -->
      <div v-if="preferenceTags.length > 0" class="settle-page__remark-tags">
        <span class="settle-page__remark-tags-label">我的口味</span>
        <span
          v-for="tag in preferenceTags"
          :key="tag"
          class="settle-page__remark-tag"
          :class="{ 'settle-page__remark-tag--added': remark.includes(tag) }"
          role="button"
          @click="toggleRemarkTag(tag)"
        >
          {{ tag }}
        </span>
      </div>
      <!-- v4.1 P3：自定义快捷短语 chips（与口味 chips 并列，同一追加/移除语义） -->
      <div v-if="phraseStore.phrases.length > 0" class="settle-page__remark-tags">
        <span class="settle-page__remark-tags-label">我的短语</span>
        <span
          v-for="phrase in phraseStore.phrases"
          :key="phrase.id"
          class="settle-page__remark-tag"
          :class="{ 'settle-page__remark-tag--added': remark.includes(phrase.text) }"
          role="button"
          @click="toggleRemarkTag(phrase.text)"
        >
          {{ phrase.text }}
        </span>
      </div>
      <van-field
        v-model="remark"
        type="textarea"
        rows="1"
        autosize
        maxlength="200"
        show-word-limit
        placeholder="口味、忌口等要求（随订单提交给档口）"
      />
    </van-cell-group>
    <van-cell-group inset title="餐具份数">
      <van-cell title="需要餐具" label="随订单提交给档口（0-5 份）">
        <template #value>
          <div class="settle-page__cutlery">
            <button class="settle-page__cutlery-btn" type="button" :disabled="cutlery <= 0" @click="cutlery -= 1">−</button>
            <span class="settle-page__cutlery-num">{{ cutlery }}</span>
            <button class="settle-page__cutlery-btn settle-page__cutlery-btn--plus" type="button" :disabled="cutlery >= 5" @click="cutlery += 1">+</button>
          </div>
        </template>
      </van-cell>
    </van-cell-group>

    <!-- 优惠券（批次 4-1：选择行 + 半屏选券，演示级） -->
    <van-cell-group inset title="优惠券">
      <van-cell
        is-link
        :title="selectedCoupon ? selectedCoupon.name : '选择优惠券'"
        :label="selectedCoupon ? '已减 ' + formatCents(couponDiscountCents) : couponRowLabel"
        @click="couponSheetShow = true"
      >
        <template #value>
          <span v-if="selectedCoupon" class="settle-page__discount">-{{ formatCents(couponDiscountCents) }}</span>
          <span v-else class="settle-page__hint">{{ couponRowValue }}</span>
        </template>
      </van-cell>
    </van-cell-group>

    <!-- v5 N5 + 签名件：超时必赔规则摘要 + 到楼时刻 -->
    <div class="settle-page__promise-row">
      <PromiseCard variant="rule" :compensate-cents="300" />
      <EtaClock
        class="settle-page__eta"
        compact
        :eta-minutes="settleEtaMinutes"
        :delivery-point-name="activePoint?.name ?? null"
      />
    </div>

    <!-- 费用明细 -->
    <van-cell-group inset title="费用明细">      <van-cell title="商品小计">
        <template #value><Money :cents="quote?.itemAmountCents ?? cart.totalCents" size="md" /></template>
      </van-cell>
      <van-cell title="打包费">
        <template #value>
          <Money v-if="quote" :cents="quote.packingFeeCents" size="md" />
          <span v-else class="settle-page__hint">选择地址后计算</span>
        </template>
      </van-cell>
      <van-cell title="配送费">
        <template #value>
          <template v-if="quote">
            <span v-if="membership.isActive" class="settle-page__discount">
              会员免 {{ formatCents(quote.deliveryFeeCents) }}
            </span>
            <Money v-else :cents="quote.deliveryFeeCents" size="md" />
          </template>
          <span v-else class="settle-page__hint">选择地址后计算</span>
        </template>
        <template v-if="quote && !membership.isActive" #label>
          <span class="settle-page__member-link" @click="goMembership">开通会员免配送费 ›</span>
        </template>
      </van-cell>
      <van-cell v-if="couponDiscountCents > 0" title="优惠券抵扣">
        <template #value>
          <span class="settle-page__discount">-{{ formatCents(couponDiscountCents) }}</span>
        </template>
      </van-cell>
    </van-cell-group>

    <!-- 报价错误提示（含无可用时段） -->
    <div v-if="quoteError" class="settle-page__quote-error">
      {{ errorMessage(quoteError) }}
      <van-button size="mini" plain type="primary" :loading="quoting" @click="onRequote">重新计价</van-button>
    </div>

    <!-- 底部提交栏 -->
    <BottomBar>
      <div class="settle-page__total">
        <span>合计 </span>
        <Money :cents="payableTotalCents" size="lg" color="price" />
        <span v-if="couponDiscountCents > 0" class="settle-page__discount-inline">
          已减 {{ formatCents(couponDiscountCents) }}
        </span>
        <span v-else-if="!quote" class="settle-page__hint">（未含打包/配送费）</span>
      </div>
      <template #right>
        <van-button
          type="primary"
          round
          block
          :loading="submitting"
          :disabled="!canSubmit"
          @click="onSubmit"
        >
          提交订单
        </van-button>
      </template>
    </BottomBar>

    <!-- 交付点选择 -->
    <DeliveryPointSheet
      v-model:show="pointSheetShow"
      :points="points ?? []"
      :active-id="homeStore.selectedPointId"
      @select="onSelectPoint"
    />

    <!-- 预定时间选择器（批次 B-4：跨天 + 15 分钟颗粒） -->
    <TimeSlotPicker
      v-model:show="slotSheetShow"
      :slots="slots ?? []"
      :active="selectedSlot ? { bizDate: selectedSlot.bizDate, timeWindow: selectedSlot.timeWindow } : null"
      @select="onSelectSlot"
    />

    <!-- 优惠券选择（半屏：可用高亮 / 不可用置灰 + 差额提示） -->
    <CouponSelectSheet
      v-model:show="couponSheetShow"
      :coupons="ownedCoupons"
      :item-amount-cents="quote?.itemAmountCents ?? cart.totalCents"
      :selected-id="selectedCoupon?.id ?? null"
      @select="onSelectCoupon"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useRequest } from '@/api/useRequest'
import { getDeliveryPoints, getDeliverySlots, getShopMenu } from '@/api/browse'
import { getCoupons } from '@/api/coupon'
import { useOrderSubmit } from '@/hooks/useOrderSubmit'
import { usePageScrollLock } from '@/hooks/usePageScrollLock'
import { useCartStore } from '@/store/cart'
import { useGroupStore } from '@/store/group'
import { useHistoryStore } from '@/store/history'
import { useHomeStore } from '@/store/home'
import { useMembershipStore } from '@/store/membership'
import { errorMessage } from '@/utils/error'
import { etaMinutesFromWindow } from '@/utils/eta'
import { calcTotalWithMemberFee, recommendAddOns } from '@/utils/pricing'
import { bestCouponFor, ownedCouponsOf, usableCouponsOf } from '@/utils/coupon'
import { remarkTagsOf } from '@/utils/preference'
import { usePreferenceStore } from '@/store/preference'
import { useBadgeStore } from '@/store/badge'
import { usePhraseStore } from '@/store/phrase'
import { formatCents } from '@/utils/format'
import {
  AddonShelf,
  BottomBar,
  CouponSelectSheet,
  DeliveryPointSheet,
  EtaClock,
  FulfillSwitch,
  Money,
  PromiseCard,
  TimeSlotPicker,
} from '@/components'
import type { DeliverySlot, ShopSku } from '@/types/browse'
import type { Coupon } from '@/types/coupon'
import type { QuoteRequest } from '@/types/order'

const router = useRouter()
const cart = useCartStore()
const historyStore = useHistoryStore()
const preferenceStore = usePreferenceStore()
const badgeStore = useBadgeStore()
const phraseStore = usePhraseStore()
const groupStore = useGroupStore()

// ---------- 拼单结算（三期批次 C：?groupRoom= 参数 → 合并房间行带入结算） ----------
const groupRoomId = computed(
  () => (typeof router.currentRoute.value.query.groupRoom === 'string' ? router.currentRoute.value.query.groupRoom : ''),
)
/** 本次拼单结算是否已成功建单（离开页面时据此决定是否回退 SETTLING） */
let groupSettled = false

/** 合并房间商品为结算购物车（leader 发起结算时执行一次；行级金额直接复用，全分精度） */
function applyGroupRoom(): void {
  const room = groupStore.room
  if (!groupRoomId.value || !room || room.roomId !== groupRoomId.value) return
  if (room.status !== 'SETTLING' && room.status !== 'OPEN') return
  cart.replaceWith(
    room.lines.map((line) => ({
      shopId: room.shopId,
      skuId: line.skuId,
      skuName: line.skuName,
      productName: line.skuName,
      priceCents: line.priceCents,
      qty: line.qty,
      sellable: 99,
      imageUrl: line.imageUrl,
    })),
  )
  const memberText = room.members.map((m) => m.nickname).join('、')
  if (!remark.value) {
    remark.value = `拼单 ${room.roomId}（成员：${memberText}）`
  }
}

/** 拼单结算失败/离开 → 房间回退 OPEN，成员可继续操作 */
function revertGroupSettling(): void {
  if (!groupRoomId.value || groupSettled) return
  const room = groupStore.room
  if (room && room.roomId === groupRoomId.value && room.status === 'SETTLING') {
    groupStore.revertSettling()
  }
}

watch(groupRoomId, () => applyGroupRoom())

onMounted(() => {
  applyGroupRoom()
})

onBeforeUnmount(() => {
  revertGroupSettling()
})
const homeStore = useHomeStore()

const shopId = computed(() => Number(router.currentRoute.value.params.shopId))

// ---------- 交付点（地址） ----------
const { data: points } = useRequest(getDeliveryPoints)
const pointSheetShow = ref(false)

const activePoint = computed(
  () => points.value?.find((p) => p.id === homeStore.selectedPointId) ?? null,
)
const pointLabel = computed(() => activePoint.value?.name ?? '请选择交付点')
const activePointNote = computed(() => activePoint.value?.note ?? undefined)

function onSelectPoint(id: number): void {
  homeStore.selectPoint(id) // 时段加载与报价由 watch(selectedPointId) 统一驱动
}

// ---------- 配送时段（V3 delivery-slots：交付点变化 → 拉时段 → 自动选第一个可用） ----------
const { data: slots, run: loadSlots } = useRequest(getDeliverySlots, { manual: true })
const selectedSlot = ref<DeliverySlot | null>(null)
const slotSheetShow = ref(false)

/** 可用 = 校区/门店均开放且两侧名额有余 */
function firstAvailable(list: DeliverySlot[]): DeliverySlot | null {
  return (
    list.find(
      (s) =>
        s.campusStatus === 'OPEN' &&
        s.shopSlotId !== undefined &&
        s.shopStatus === 'OPEN' &&
        s.campusQuota - s.campusReserved > 0 &&
        (s.shopQuota ?? 0) - (s.shopReserved ?? 0) > 0,
    ) ?? null
  )
}

const slotRemainText = computed(() => {
  const slot = selectedSlot.value
  if (!slot) return ''
  const campusRemain = Math.max(0, slot.campusQuota - slot.campusReserved)
  const shopRemain = Math.max(0, (slot.shopQuota ?? 0) - (slot.shopReserved ?? 0))
  return String(Math.min(campusRemain, shopRemain))
})

function onRequote(): void {
  const params = buildQuoteParams()
  if (params) void doQuote(params)
}

function onSelectSlot(slot: DeliverySlot): void {
  selectedSlot.value = slot
  onRequote() // 时段绑定报价，变化后重新报价
}

// 交付点变化（含首次进入已有交付点）：拉时段 → 自动选第一个可用 → 报价
watch(
  () => homeStore.selectedPointId,
  async (pid) => {
    selectedSlot.value = null
    if (pid === null) return
    const list = await loadSlots(shopId.value, { deliveryPointId: pid }, { silent: true })
    selectedSlot.value = firstAvailable(list ?? [])
    if (selectedSlot.value) onRequote()
  },
  { immediate: true },
)

// ---------- 本地字段（后端暂无对应字段，仅本地保存，不随单提交） ----------
const remark = ref('')

// ---------- v4.1 P2：口味偏好快捷 chips（一键追加/移除，仍可手填） ----------
const preferenceTags = computed(() => remarkTagsOf(preferenceStore.preferences))

function toggleRemarkTag(tag: string): void {
  const current = remark.value
  if (current.includes(tag)) {
    remark.value = current
      .replace(new RegExp(`[,，]?\\s*${tag}`, 'g'), '')
      .trim()
  } else {
    remark.value = current.trim() ? `${current.trim()}，${tag}` : tag
  }
}
const cutlery = ref(1)

// ---------- 报价 + 提交 ----------
// 响应数据 quote（QuoteResult）与报价方法 quote(params) 同名：解构时重命名方法为 doQuote
const {
  submitting,
  submitError,
  quote,
  quoting,
  quoteError,
  quoteExpired,
  doQuote,
  submit,
} = useOrderSubmit({
  onSuccess: (order) => {
    // v4.1 P3：成就计数（订单数 +1；选券时用券数 +1）
    badgeStore.recordOrder(selectedCoupon.value !== null)
    // 三期批次 C：拼单结算成功 → 房间完成（成员端提示「拼单已完成」+ 历史记录）
    if (groupRoomId.value) {
      const room = groupStore.room
      if (room && room.roomId === groupRoomId.value) {
        groupSettled = true
        groupStore.finishRoom(order.orderId)
      }
    }
    // 三期批次 A：下单商品足迹（购物车行 → 记录；30s 去重 + 上限截断）
    historyStore.recordOrder(
      order.orderId,
      cart.lines.map((l) => ({
        skuId: l.skuId,
        skuName: l.skuName,
        priceCents: l.priceCents,
        qty: l.qty,
        shopId: l.shopId,
        shopName: menuData.value?.shop.name ?? `档口 #${l.shopId}`,
        imageUrl: menuData.value?.skus.find((s) => s.id === l.skuId)?.imageUrl ?? null,
      })),
    )
    // 建单成功：清空本店购物车（本地购物车是唯一数据源且提交全量 items；
    // 后端建单成功会自行扣减其 cart 表，两端独立）
    cart.clear()
    void router.replace(`/student/pay/${order.orderId}`)
  },
})

function buildQuoteParams(): QuoteRequest | null {
  const pointId = homeStore.selectedPointId
  if (pointId === null || selectedSlot.value === null) return null
  return {
    shopId: shopId.value,
    deliveryPointId: pointId,
    date: selectedSlot.value.bizDate,
    timeWindow: selectedSlot.value.timeWindow,
    items: cart.lines.map((l) => ({ skuId: l.skuId, qty: l.qty })),
  }
}

// 提交中锁定页面滚动（防误触；弹层场景已由 Vant lock-scroll 内置处理）
usePageScrollLock(submitting)

// ---------- 优惠券（批次 4-1，演示级：前端计算抵扣，真实抵扣待后端优惠接口） ----------
const couponSheetShow = ref(false)
const selectedCoupon = ref<Coupon | null>(null)
const { data: couponsData, run: loadCoupons } = useRequest(getCoupons, { manual: true })

/** 已领取未使用券（含不可用，弹层置灰展示；批次 2：后端四态语义，仅 OWNED 可抵扣） */
const ownedCoupons = computed<Coupon[]>(() => ownedCouponsOf(couponsData.value?.coupons ?? []))

// ---------- v5 R2 D-11：券行文案自洽（无可用券时不能同时写「N 张可用」） ----------
/** 当前商品小计（报价优先，报价未到时用购物车合计） */
const couponItemAmountCents = computed(() => quote.value?.itemAmountCents ?? cart.totalCents)
/** 可用券（已领 + 满足门槛） */
const usableCoupons = computed<Coupon[]>(() => usableCouponsOf(ownedCoupons.value, couponItemAmountCents.value))
const couponRowLabel = computed(() =>
  usableCoupons.value.length > 0 ? `有 ${usableCoupons.value.length} 张可用，点此选择` : '暂无可用优惠券',
)
const couponRowValue = computed(() => {
  if (usableCoupons.value.length > 0) return `${usableCoupons.value.length} 张可用`
  return ownedCoupons.value.length > 0 ? '未达门槛' : '去领券'
})

// ---------- 会员（批次 B-4：免配送费，演示级） ----------
const membership = useMembershipStore()

/** 组合计价（券 + 会员免配送费，纯函数全分整数） */
const pricing = computed(() =>
  calcTotalWithMemberFee({
    itemAmountCents: quote.value?.itemAmountCents ?? cart.totalCents,
    packingFeeCents: quote.value?.packingFeeCents ?? 0,
    deliveryFeeCents: quote.value?.deliveryFeeCents ?? 0,
    coupon: selectedCoupon.value,
    membershipActive: membership.isActive,
  }),
)

const couponDiscountCents = computed(() => pricing.value.couponDiscountCents)

/** 展示合计（券 + 会员实时计算；无优惠时与服务端报价一致） */
const payableTotalCents = computed(() => {
  const base = quote.value?.totalCents ?? cart.totalCents
  const discount = pricing.value.couponDiscountCents + pricing.value.deliveryDiscountCents
  return discount > 0 ? base - discount : base
})

/** v5 签名件：结算页到楼时刻（按所选时段末端推演；无时段用默认 25 分钟） */
const settleEtaMinutes = computed(() => {
  const now = Date.now()
  const remain = etaMinutesFromWindow(selectedSlot.value?.timeWindow ?? null, now)
  if (remain !== null) return Math.max(1, remain)
  // v6 R2 D-17：未选交付点时按动态首档配送窗预估（now+20min 取整 10 分钟 → +30 分钟），
  // 与 /delivery-slots 与下单后的 promiseWindow 同源，避免结算页与详情页两套时刻。
  const step = 10 * 60_000
  const start = Math.ceil((now + 20 * 60_000) / step) * step
  const end = start + 30 * 60_000
  return Math.max(1, Math.round((end - now) / 60_000))
})

/** 用户是否已手动选择/取消过券（手动后不再自动改选） */
const manualCouponPicked = ref(false)

function onSelectCoupon(coupon: Coupon | null): void {
  manualCouponPicked.value = true
  selectedCoupon.value = coupon
}

// ---------- 四期 C：最优券自动推荐（报价与券就绪后自动选一次，可手动切换/取消） ----------
function autoPickBestCoupon(): void {
  if (manualCouponPicked.value || selectedCoupon.value !== null) return
  const amount = quote.value?.itemAmountCents ?? cart.totalCents
  selectedCoupon.value = bestCouponFor(ownedCoupons.value, amount)
}

watch(
  () => [quote.value?.itemAmountCents, ownedCoupons.value.length] as const,
  () => autoPickBestCoupon(),
)

function goMembership(): void {
  void router.push('/student/user/membership')
}

// ---------- 凑单神器（批次 B-4：差 X 满减 → 横滑推荐加购） ----------
const { data: menuData, run: loadMenuForAddon } = useRequest(getShopMenu, { manual: true })

/** 距所选券门槛的差额（>0 才触发凑单） */
const addonDiffCents = computed(() => {
  const coupon = selectedCoupon.value
  if (!coupon || coupon.minOrderCents <= 0) return 0
  const itemAmount = quote.value?.itemAmountCents ?? cart.totalCents
  return Math.max(0, coupon.minOrderCents - itemAmount)
})

/** 凑单推荐（实时：加购后差额缩小，推荐自动重排；达成后 diff=0 → 空数组 → 条自动消失） */
const addonSkus = computed<ShopSku[]>(() => {
  if (addonDiffCents.value <= 0) return []
  const skus = menuData.value?.skus ?? []
  const exclude = new Set(cart.lines.map((l) => l.skuId))
  return recommendAddOns(skus, addonDiffCents.value, { limit: 10, excludeSkuIds: exclude })
})

function onAddonAdd(sku: ShopSku): void {
  cart.add(
    {
      shopId: shopId.value,
      skuId: sku.id,
      skuName: sku.name,
      productId: sku.productId,
      productName: menuData.value?.products.find((p) => p.id === sku.productId)?.name ?? sku.name,
      priceCents: sku.priceCents,
      sellable: sku.sellable,
    },
    1,
  )
  onRequote() // 报价随购物车刷新（金额实时变动）
}

// 进入结算页：拉优惠券 + 会员状态 + 菜单（凑单数据源）；菜单在选中券后再拉可优化，
// 此处统一静默预拉（试点规模菜单很小）
void loadCoupons(undefined, { silent: true })
void membership.load()
void loadMenuForAddon(shopId.value, { silent: true })

// ---------- 校验与提交 ----------
const canSubmit = computed(
  () =>
    !cart.isEmpty &&
    homeStore.selectedPointId !== null &&
    selectedSlot.value !== null &&
    !submitting.value,
)

async function onSubmit(): Promise<void> {
  // 表单校验（规则见计划表）
  if (cart.isEmpty) {
    showToast('购物车为空，请先选购商品')
    return
  }
  if (homeStore.selectedPointId === null) {
    showToast('请选择交付点')
    return
  }
  if (selectedSlot.value === null) {
    showToast('请选择配送时段')
    return
  }
  if (quoteExpired.value) {
    // 报价过期：提交流程内会自动重新报价（hook 兜底），此处仅提示
    showToast('报价已过期，正在重新计价')
  }

  const params = buildQuoteParams()
  if (!params) return
  // V3：备注/餐具随单提交（remark 空串不传；餐具默认 1 份）；批次 4-1：优惠券 id 随单（演示级）
  const order = await submit(params, {
    remark: remark.value.trim() || undefined,
    utensils: cutlery.value,
    couponId: selectedCoupon.value?.id,
    takeType: homeStore.fulfillType,
  })
  if (!order && submitError.value) {
    showToast(errorMessage(submitError.value))
  }
}

</script>

<style scoped lang="scss">
.settle-page {
  min-height: 100vh;
  padding-bottom: 90px; // 预留底部提交栏
  background: var(--app-color-bg-page);

  &__section {
    padding: var(--app-space-3) var(--app-space-4) 0;
  }

  // v5：卡片统一 16 圆角 + 阴影（不改结构与文案）
  :deep(.van-cell-group--inset) {
    border-radius: var(--app-radius-xl);
    box-shadow: var(--app-shadow-card-2);
    overflow: hidden;
  }

  // v5：准时宝规则行 + 到楼时刻
  &__promise-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--app-space-2);
    padding: 0 var(--app-space-4);
    margin-top: var(--app-space-3);
  }

  &__eta {
    margin-left: auto;
  }

  &__cell-title {
    font-weight: var(--app-font-weight-medium);
  }

  // v4.1 P2：口味偏好快捷 chips
  &__remark-tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--app-space-2);
    padding: var(--app-space-2) var(--app-space-4);
  }

  &__remark-tags-label {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__remark-tag {
    padding: 3px 12px;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    background: var(--app-color-bg-page);
    cursor: pointer;

    &--added {
      color: #fff;
      background: linear-gradient(90deg, var(--app-color-primary), var(--app-color-warning));
    }
  }

  &__line-value {
    display: flex;
    align-items: center;
  }

  &__line-qty {
    margin-right: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__hint {
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__cutlery {
    display: flex;
    align-items: center;
  }

  &__cutlery-btn {
    width: 24px;
    height: 24px;
    border: none;
    border-radius: 50%;
    color: var(--app-color-primary);
    font-size: var(--app-font-lg);
    background: var(--app-color-primary-soft);
    cursor: pointer;

    &:disabled {
      color: var(--app-color-text-4);
      background: var(--app-color-bg-page);
    }

    &--plus {
      color: #fff;
      background: var(--app-color-primary);
    }
  }

  &__cutlery-num {
    min-width: 30px;
    text-align: center;
    font-size: var(--app-font-md);
  }

  &__quote-error {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: var(--app-space-3) var(--app-space-4) 0;
    padding: var(--app-space-3);
    border-radius: var(--app-radius-md);
    color: var(--app-color-danger);
    font-size: var(--app-font-sm);
    background: var(--app-color-danger-soft);
  }

  &__total {
    display: flex;
    align-items: baseline;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
  }

  &__discount {
    color: var(--app-color-price);
    font-weight: var(--app-font-weight-bold);
  }

  &__discount-inline {
    margin-left: var(--app-space-2);
    color: var(--app-color-price);
    font-size: var(--app-font-xs);
  }
}
</style>
