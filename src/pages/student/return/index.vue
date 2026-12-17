<template>
  <div class="return-page">
    <van-nav-bar title="申请无理由退货" left-arrow fixed placeholder @click-left="goBack" />

    <LoadingSkeleton v-if="showSkeleton" type="detail" />

    <template v-else-if="detail">
      <!-- 不符合准入：说明原因（食品类给替代文案 + 售后入口） -->
      <div v-if="!eligibility.ok" class="return-page__blocked">
        <AppState
          type="empty"
          illustration="order"
          :title="blockedTitle"
          :description="blockedDesc"
          :action-text="eligibility.reason === 'FOOD' ? '去申请售后' : undefined"
          @retry="goAfterSales"
        />
        <div class="return-page__blocked-actions">
          <van-button v-if="eligibility.reason === 'FOOD'" type="primary" round block @click="goAfterSales">
            去申请售后
          </van-button>
          <van-button plain round block @click="goOrderDetail">返回订单</van-button>
        </div>
      </div>

      <template v-else>
        <!-- 订单与资格 -->
        <div class="return-page__card">
          <div class="return-page__card-title">订单 #{{ detail.order.orderNo }}</div>
          <div class="return-page__card-desc">
            {{ detail.shop?.name ?? '校园便利店' }} · 已签收 {{ eligibility.daysSince ?? 0 }} 天，剩余
            {{ eligibility.daysLeft ?? 0 }} 天可申请
          </div>
        </div>

        <!-- 选商品 / 数量 -->
        <van-cell-group inset title="选择退货商品与数量">
          <div
            v-for="item in detail.items"
            :key="item.id"
            class="return-page__item"
            :class="{ 'return-page__item--active': isPicked(item.id) }"
          >
            <button class="return-page__check" type="button" @click="toggleItem(item.id)">
              <van-icon
                :name="isPicked(item.id) ? 'checked' : 'circle'"
                :color="isPicked(item.id) ? 'var(--app-color-primary)' : 'var(--app-color-text-4)'"
                size="18"
              />
            </button>
            <div class="return-page__item-info">
              <div class="return-page__item-name app-ellipsis">{{ item.skuName }}</div>
              <div class="return-page__item-price">¥{{ (item.unitPriceCents / 100).toFixed(2) }} × {{ item.qty }}</div>
            </div>
            <div class="return-page__stepper">
              <button
                class="return-page__step-btn"
                type="button"
                :disabled="!isPicked(item.id) || qtyOf(item.id) <= 1"
                @click="stepQty(item.id, -1)"
              >
                −
              </button>
              <span class="return-page__qty">{{ qtyOf(item.id) }}</span>
              <button
                class="return-page__step-btn"
                type="button"
                :disabled="!isPicked(item.id) || qtyOf(item.id) >= item.qty"
                @click="stepQty(item.id, 1)"
              >
                +
              </button>
            </div>
          </div>
        </van-cell-group>

        <!-- 原因（5 选 1） -->
        <van-cell-group inset title="退货原因（5 选 1）">
          <van-cell
            v-for="reason in RETURN_REASONS"
            :key="reason"
            clickable
            :title="reason"
            @click="form.reason = reason"
          >
            <template #right-icon>
              <van-icon
                :name="form.reason === reason ? 'checked' : 'circle'"
                :color="form.reason === reason ? 'var(--app-color-primary)' : 'var(--app-color-text-4)'"
              />
            </template>
          </van-cell>
        </van-cell-group>

        <!-- 说明 -->
        <van-cell-group inset title="补充说明（选填）">
          <van-field
            v-model="form.note"
            type="textarea"
            rows="2"
            maxlength="120"
            show-word-limit
            placeholder="如：包装未拆封，想换货"
          />
        </van-cell-group>

        <!-- 取件方式 -->
        <van-cell-group inset title="取件方式">
          <van-cell
            v-for="pickup in PICKUP_OPTIONS"
            :key="pickup.value"
            clickable
            :title="pickup.label"
            :label="pickup.desc"
            @click="form.pickup = pickup.value"
          >
            <template #right-icon>
              <van-icon
                :name="form.pickup === pickup.value ? 'checked' : 'circle'"
                :color="form.pickup === pickup.value ? 'var(--app-color-primary)' : 'var(--app-color-text-4)'"
              />
            </template>
          </van-cell>
        </van-cell-group>

        <!-- 退货地址卡 -->
        <div class="return-page__warehouse">
          <div class="return-page__warehouse-title">退货寄回地址</div>
          <div class="return-page__warehouse-row">
            <span class="return-page__warehouse-label">收件</span>
            <span>{{ RETURN_WAREHOUSE.name }}</span>
          </div>
          <div class="return-page__warehouse-row">
            <span class="return-page__warehouse-label">收件人</span>
            <span>{{ RETURN_WAREHOUSE.receiver }}</span>
          </div>
          <div class="return-page__warehouse-row">
            <span class="return-page__warehouse-label">电话</span>
            <span>{{ RETURN_WAREHOUSE.phone }}</span>
          </div>
        </div>

        <div class="return-page__footer">
          <van-button type="primary" round block :loading="submitting" @click="onSubmit">
            提交退货申请
          </van-button>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useRequest } from '@/api/useRequest'
import { getOrderDetail } from '@/api/order'
import { useReturnStore } from '@/store/return'
import {
  RETURN_REASONS,
  RETURN_WAREHOUSE,
  canApplyReturn,
  type ReturnPickup,
} from '@/utils/return'
import { AppState, LoadingSkeleton } from '@/components'

const route = useRoute()
const router = useRouter()
const returnStore = useReturnStore()

const orderId = computed(() => Number(route.params.orderId))

const { data: detail, loading } = useRequest(getOrderDetail, {
  defaultParams: () => [orderId.value],
  refreshDeps: [orderId],
})
const showSkeleton = computed(() => loading.value && !detail.value)

/** 签收时间（时间轴 DELIVERED 事件） */
const deliveredAt = computed<number | null>(() => {
  const event = detail.value?.timeline?.find((e) => e.action === 'DELIVERED')
  if (!event) return null
  const ms = new Date(event.createdAt).getTime()
  return Number.isFinite(ms) ? ms : null
})

const eligibility = computed(() =>
  canApplyReturn(
    detail.value
      ? {
          id: detail.value.order.id,
          status: detail.value.order.status,
          shop: detail.value.shop ?? null,
          deliveredAt: deliveredAt.value,
        }
      : null,
    Date.now(),
  ),
)

const blockedTitle = computed(() => {
  switch (eligibility.value.reason) {
    case 'FOOD':
      return '食品类不支持无理由退货'
    case 'WINDOW':
      return '已超过 7 天无理由期限'
    case 'STATUS':
      return '订单签收后才可申请'
    default:
      return '暂不可申请退货'
  }
})

const blockedDesc = computed(() => {
  switch (eligibility.value.reason) {
    case 'FOOD':
      return '食品类不支持无理由退货，可申请售后（洒漏 / 少送 / 质量问题）'
    case 'WINDOW':
      return '已签收超过 7 天，无法无理由退货；如有质量问题可申请售后'
    case 'STATUS':
      return '订单完成签收后 7 天内可申请无理由退货'
    default:
      return '缺少签收时间信息，可联系客服转人工处理'
  }
})

// ---------- 选择商品与数量 ----------
const picked = reactive<Record<number, number>>({})
const pickedList = ref<number[]>([])

watch(
  detail,
  (value) => {
    if (!value) return
    pickedList.value = []
    for (const key of Object.keys(picked)) delete picked[Number(key)]
    for (const item of value.items) {
      picked[item.id] = 1
      pickedList.value.push(item.id)
    }
    if (value.items[0]) picked[value.items[0].id] = 1
  },
  { immediate: true },
)

function isPicked(itemId: number): boolean {
  return pickedList.value.includes(itemId)
}

function toggleItem(itemId: number): void {
  if (isPicked(itemId)) {
    pickedList.value = pickedList.value.filter((id) => id !== itemId)
  } else {
    pickedList.value = [...pickedList.value, itemId]
    if (!picked[itemId]) picked[itemId] = 1
  }
}

function qtyOf(itemId: number): number {
  return picked[itemId] ?? 1
}

function stepQty(itemId: number, delta: number): void {
  const next = qtyOf(itemId) + delta
  picked[itemId] = Math.max(1, next)
}

// ---------- 表单 ----------
const form = reactive<{ reason: string; note: string; pickup: ReturnPickup }>({
  reason: RETURN_REASONS[0],
  note: '',
  pickup: 'PICKUP',
})

const PICKUP_OPTIONS: Array<{ value: ReturnPickup; label: string; desc: string }> = [
  { value: 'PICKUP', label: '上门取件', desc: '快递员上门取件（演示：无需真实寄回）' },
  { value: 'SELF_SEND', label: '自寄', desc: `自行寄回至 ${RETURN_WAREHOUSE.name}` },
]

const submitting = ref(false)

function onSubmit(): void {
  if (!detail.value || submitting.value) return
  const items = detail.value.items
    .filter((item) => isPicked(item.id))
    .map((item) => ({
      skuId: item.skuId,
      skuName: item.skuName,
      qty: Math.min(item.qty, qtyOf(item.id)),
      priceCents: item.unitPriceCents,
    }))
  if (items.length === 0) {
    showToast('请至少选择一件退货商品')
    return
  }
  submitting.value = true
  const record = returnStore.create({
    orderId: orderId.value,
    items,
    reason: form.reason,
    note: form.note,
    pickup: form.pickup,
  })
  showToast('退货申请已提交')
  submitting.value = false
  void router.replace(`/student/return-detail/${record.id}`)
}

function goAfterSales(): void {
  void router.push(`/student/after-sales/${orderId.value}`)
}

function goOrderDetail(): void {
  void router.push(`/student/order-detail/${orderId.value}`)
}

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.return-page {
  min-height: 100vh;
  padding-bottom: calc(96px + var(--app-safe-bottom));
  background: var(--app-grad-page);

  &__blocked {
    padding: var(--app-space-4) var(--app-space-3);
  }

  &__blocked-actions {
    display: flex;
    flex-direction: column;
    gap: var(--app-space-2);
    margin-top: var(--app-space-3);
  }

  &__card {
    margin: var(--app-space-3);
    padding: var(--app-space-4);
    border-radius: var(--app-radius-xl);
    background: var(--app-grad-card);
    box-shadow: var(--app-shadow-card-2);
  }

  &__card-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__card-desc {
    margin-top: 4px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__item {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    padding: var(--app-space-3) var(--app-space-4);
    border-bottom: 1px solid var(--app-color-border);

    &:last-child {
      border-bottom: none;
    }
  }

  &__check {
    border: none;
    padding: 0;
    background: transparent;
    cursor: pointer;
  }

  &__item-info {
    flex: 1;
    min-width: 0;
  }

  &__item-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
  }

  &__item-price {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__stepper {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--app-space-2);
  }

  &__step-btn {
    width: 26px;
    height: 26px;
    border: 1px solid var(--app-color-border);
    border-radius: 50%;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    background: var(--app-color-bg-page);
    cursor: pointer;

    &:disabled {
      opacity: 0.4;
    }
  }

  &__qty {
    min-width: 16px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    text-align: center;
  }

  &__warehouse {
    margin: var(--app-space-3);
    padding: var(--app-space-4);
    border-radius: var(--app-radius-xl);
    background: var(--app-grad-card);
    box-shadow: var(--app-shadow-card-2);
  }

  &__warehouse-title {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__warehouse-row {
    display: flex;
    gap: var(--app-space-2);
    margin-bottom: 4px;
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__warehouse-label {
    flex-shrink: 0;
    width: 44px;
    color: var(--app-color-text-3);
  }

  &__footer {
    padding: var(--app-space-3) var(--app-space-4) 0;
  }
}
</style>
