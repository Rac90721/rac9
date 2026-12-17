<template>
  <div class="return-detail">
    <van-nav-bar title="退货进度" left-arrow fixed placeholder @click-left="goBack" />

    <AppState
      v-if="!record"
      type="empty"
      illustration="order"
      title="未找到退货单"
      description="退货单可能已被撤销或记录已重置"
      action-text="去看看订单"
      @retry="goOrderDetail"
    />

    <template v-else>
      <!-- 状态头 -->
      <div class="return-detail__head">
        <div class="return-detail__head-top">
          <span class="return-detail__status">{{ statusText }}</span>
          <span class="return-detail__no">退货单号 {{ record.id }}</span>
        </div>
        <div class="return-detail__head-meta">
          关联订单 #{{ record.orderId }} · {{ pickupText }} · 申请时间 {{ formatTime(record.appliedAt) }}
        </div>
      </div>

      <!-- 退货地址卡 -->
      <div class="return-detail__warehouse">
        <div class="return-detail__warehouse-title">
          <van-icon name="location-o" size="14" color="var(--app-color-primary)" />
          退货地址
        </div>
        <div class="return-detail__warehouse-name">{{ RETURN_WAREHOUSE.name }}</div>
        <div class="return-detail__warehouse-row">
          <span class="return-detail__warehouse-label">收件人</span>
          <span>{{ RETURN_WAREHOUSE.receiver }}</span>
        </div>
        <div class="return-detail__warehouse-row">
          <span class="return-detail__warehouse-label">电话</span>
          <span>{{ RETURN_WAREHOUSE.phone }}</span>
        </div>
        <div class="return-detail__warehouse-tip">请保持商品与包装完好，寄回时注明退货单号</div>
      </div>

      <!-- 进度时间轴（5 节点） -->
      <div class="return-detail__timeline">
        <div class="return-detail__section-title">退货进度</div>
        <div
          v-for="(node, index) in timeline"
          :key="node.key"
          class="return-status-node"
          :class="{
            'return-status-node--done': node.done,
            'return-status-node--active': node.active,
            'return-status-node--last': index === timeline.length - 1,
          }"
        >
          <div class="return-status-node__dot" />
          <div class="return-status-node__body">
            <div class="return-status-node__head">
              <span class="return-status-node__label">{{ node.label }}</span>
              <span class="return-status-node__time">{{ node.at ? formatTime(node.at) : '待处理' }}</span>
            </div>
            <div class="return-status-node__note">{{ node.note }}</div>
          </div>
        </div>
      </div>

      <!-- 退回商品 -->
      <van-cell-group inset title="退回商品">
        <van-cell
          v-for="item in record.items"
          :key="item.skuId"
          :title="item.skuName"
          :label="`×${item.qty}`"
        >
          <template #value>
            <span class="return-detail__item-price">¥{{ (item.priceCents / 100).toFixed(2) }}</span>
          </template>
        </van-cell>
        <van-cell title="退货原因" :value="record.reason" />
        <van-cell v-if="record.note" title="补充说明" :value="record.note" />
      </van-cell-group>

      <!-- 操作 -->
      <div class="return-detail__actions">
        <van-button
          v-if="canAdvance"
          type="primary"
          round
          block
          class="return-detail__btn"
          @click="onAdvance"
        >
          模拟推进（{{ nextStatusText }}）
        </van-button>
        <van-button
          v-if="!isFinal"
          plain
          round
          block
          class="return-detail__btn"
          :disabled="urgeRemainMs > 0"
          @click="onUrge"
        >
          {{ urgeRemainMs > 0 ? `催办冷却中（${urgeRemainText}）` : '催办' }}
        </van-button>
        <van-button
          v-if="record.status === 'APPLIED'"
          plain
          round
          block
          type="danger"
          class="return-detail__btn"
          @click="onCancel"
        >
          撤销申请
        </van-button>
      </div>

      <p class="return-detail__hint">演示级：退货状态保存在本机 localStorage（rac9-returns-v1），退款为模拟流水</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useReturnStore } from '@/store/return'
import { formatTime } from '@/utils/format'
import {
  RETURN_PICKUP_TEXT,
  RETURN_STATUS_TEXT,
  RETURN_WAREHOUSE,
  nextReturnStatus,
  returnTimelineOf,
  urgeRemainMsOf,
} from '@/utils/return'
import { AppState } from '@/components'

const route = useRoute()
const router = useRouter()
const returnStore = useReturnStore()

const recordId = computed(() => String(route.params.id ?? ''))
const record = computed(() => returnStore.byId(recordId.value))

const statusText = computed(() =>
  record.value ? RETURN_STATUS_TEXT[record.value.status] : '',
)
const pickupText = computed(() =>
  record.value ? RETURN_PICKUP_TEXT[record.value.pickup] : '',
)
const timeline = computed(() =>
  record.value ? returnTimelineOf(record.value) : [],
)
const nextStatus = computed(() =>
  record.value ? nextReturnStatus(record.value.status) : undefined,
)
const canAdvance = computed(() => nextStatus.value !== undefined)
const nextStatusText = computed(() =>
  nextStatus.value ? RETURN_STATUS_TEXT[nextStatus.value] : '',
)
const isFinal = computed(() =>
  record.value ? ['REFUNDED', 'CANCELLED', 'REJECTED'].includes(record.value.status) : true,
)

const urgeRemainMs = computed(() =>
  record.value ? urgeRemainMsOf(record.value, Date.now()) : 0,
)
const urgeRemainText = computed(() => {
  const minutes = Math.ceil(urgeRemainMs.value / 60_000)
  return `${minutes} 分钟`
})

function onAdvance(): void {
  if (!record.value) return
  const next = returnStore.advance(record.value.id)
  if (next) showToast(`已推进：${RETURN_STATUS_TEXT[next.status]}`)
}

function onUrge(): void {
  if (!record.value) return
  const result = returnStore.urge(record.value.id)
  if (result.ok) {
    showToast('已催办，商家将优先处理')
  } else {
    showToast(`已催办过，${Math.ceil(result.remainMs / 60_000)} 分钟后可再次催办`)
  }
}

async function onCancel(): Promise<void> {
  if (!record.value) return
  try {
    await showConfirmDialog({
      title: '撤销退货申请',
      message: '确定撤销本次退货申请吗？',
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return
  }
  returnStore.cancel(record.value.id)
  showToast('已撤销申请')
}

function goOrderDetail(): void {
  if (record.value) void router.push(`/student/order-detail/${record.value.orderId}`)
  else void router.push('/student/orders')
}

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.return-detail {
  min-height: 100vh;
  padding-bottom: var(--app-space-8);
  background: var(--app-grad-page);

  &__head {
    padding: var(--app-space-4);
    background: var(--app-grad-hero);
  }

  &__head-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }

  &__status {
    color: #fff;
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__no {
    color: rgb(255 255 255 / 85%);
    font-size: var(--app-font-xs);
  }

  &__head-meta {
    margin-top: 4px;
    color: rgb(255 255 255 / 85%);
    font-size: var(--app-font-xs);
  }

  &__warehouse {
    margin: var(--app-space-3);
    padding: var(--app-space-4);
    border-radius: var(--app-radius-xl);
    background: var(--app-grad-card);
    box-shadow: var(--app-shadow-card-2);
  }

  &__warehouse-title {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__warehouse-name {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-medium);
  }

  &__warehouse-row {
    display: flex;
    gap: var(--app-space-2);
    margin-bottom: 2px;
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__warehouse-label {
    flex-shrink: 0;
    width: 44px;
    color: var(--app-color-text-3);
  }

  &__warehouse-tip {
    margin-top: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__timeline {
    margin: var(--app-space-3);
    padding: var(--app-space-4);
    border-radius: var(--app-radius-xl);
    background: var(--app-grad-card);
    box-shadow: var(--app-shadow-card-2);
  }

  &__section-title {
    margin-bottom: var(--app-space-3);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__item-price {
    color: var(--app-color-text-1);
    font-weight: var(--app-font-weight-medium);
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: var(--app-space-2);
    padding: var(--app-space-4) var(--app-space-4) 0;
  }

  &__btn {
    margin: 0;
  }

  &__hint {
    padding: var(--app-space-4) var(--app-space-4) 0;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-align: center;
  }
}

.return-status-node {
  display: flex;
  gap: var(--app-space-2);
  padding-bottom: var(--app-space-3);

  &--last {
    padding-bottom: 0;
  }

  &__dot {
    flex-shrink: 0;
    width: 10px;
    height: 10px;
    margin-top: 4px;
    border-radius: 50%;
    background: var(--app-color-border);
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--app-space-2);
  }

  &__label {
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__time {
    flex-shrink: 0;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__note {
    margin-top: 2px;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &--done &__dot {
    background: var(--app-color-primary);
  }

  &--done &__label {
    color: var(--app-color-text-1);
  }

  &--active &__dot {
    box-shadow: 0 0 0 4px var(--app-color-primary-soft);
  }

  &--active &__label {
    color: var(--app-color-primary-deep);
    font-weight: var(--app-font-weight-bold);
  }
}
</style>
