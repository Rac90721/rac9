<template>
  <div class="admin-orders">
    <div class="admin-orders__head">
      <h2 class="admin-orders__title">订单工作台</h2>
      <span class="admin-orders__hint">每 5 秒自动刷新 · 新订单会有提示音</span>
    </div>

    <!-- 状态 Tab：待接单 / 备餐中 / 待取件（当前 Tab 标题带数量角标） -->
    <van-tabs v-model:active="tabIndex" class="admin-orders__tabs" @change="onTabChange">
      <van-tab v-for="tab in TABS" :key="tab.status">
        <template #title>
          <span>{{ tab.text }}</span>
          <van-badge
            v-if="tab.status === merchant.activeStatus && merchant.processingCount > 0"
            :content="merchant.processingCount"
          />
        </template>
      </van-tab>
    </van-tabs>

    <!-- 三态 -->
    <van-loading v-if="merchant.loading && merchant.orders.length === 0" class="admin-orders__loading" color="var(--app-color-primary)">
      订单加载中…
    </van-loading>
    <van-empty
      v-else-if="merchant.orders.length === 0"
      description="当前没有订单，休息一下吧～"
    />

    <!-- 订单卡片网格（桌面双列） -->
    <div v-else class="admin-orders__grid">
      <AdminOrderCard
        v-for="order in merchant.orders"
        :key="order.id"
        :order="order"
        :actioning="actioning === order.id ? actioningKey : null"
        @action="(action, order) => void onAction(action, order)"
        @detail="openDetail"
      />
    </div>

    <!-- 订单详情弹层（商品清单 + 取餐码） -->
    <van-popup
      v-model:show="detailShow"
      position="right"
      :style="{ width: '420px', height: '100%', maxWidth: '92vw' }"
    >
      <div v-if="detail" class="admin-orders__detail">
        <div class="admin-orders__detail-head">
          <span class="admin-orders__detail-title">订单详情</span>
          <van-icon name="cross" size="18" @click="detailShow = false" />
        </div>
        <van-cell-group inset>
          <van-cell title="订单号" :value="detail.orderNo" />
          <van-cell title="交付点" :value="detail.deliveryPointName" />
          <van-cell title="时段" :value="`${detail.bizDate} ${detail.timeWindow}`" />
          <van-cell title="合计">
            <template #value><Money :cents="detail.totalCents" size="md" color="price" /></template>
          </van-cell>
        </van-cell-group>
        <van-cell-group inset title="商品清单">
          <van-cell
            v-for="item in detail.items"
            :key="item.skuId"
            :title="item.skuName"
            :label="`${formatCents(item.unitPriceCents)} × ${item.qty}`"
          />
        </van-cell-group>
        <!-- 取餐码（备好后出示给骑手） -->
        <van-cell-group v-if="detail.status === 'READY_FOR_PICKUP'" inset title="取餐码">
          <van-cell>
            <template #value>
              <span class="admin-orders__pickup-code">{{ pickupCode }}</span>
            </template>
          </van-cell>
        </van-cell-group>
        <p v-if="detail.status === 'READY_FOR_PICKUP' && !pickupCode" class="admin-orders__pickup-hint">
          取餐码加载失败，请刷新重试
        </p>
      </div>
      <van-loading v-else class="admin-orders__loading" color="var(--app-color-primary)">加载中…</van-loading>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { showConfirmDialog, showToast } from 'vant'
import { useMerchantStore } from '@/store/merchant'
import {
  getMerchantOrderDetail,
  getMerchantPickupCode,
  merchantOrderAction,
} from '@/api/merchant'
import { formatCents } from '@/utils/format'
import AdminOrderCard from '@/components/business/AdminOrderCard.vue'
import Money from '@/components/common/Money.vue'
import type { MerchantActionMeta } from '@/constants/enums'
import type { MerchantOrder, MerchantOrderDetail } from '@/types/merchant'

const merchant = useMerchantStore()

const TABS = [
  { status: 'PENDING_ACCEPT', text: '待接单' },
  { status: 'PREPARING', text: '备餐中' },
  { status: 'READY_FOR_PICKUP', text: '待取件' },
]
const tabIndex = ref(0)
const actioning = ref<number | null>(null)
const actioningKey = ref<string | null>(null)

function onTabChange(index: number): void {
  const tab = TABS[index]
  if (!tab) return
  merchant.setStatus(tab.status)
}

// ---------- 动作（乐观锁 expectedVersion） ----------
async function onAction(actionMeta: MerchantActionMeta, order: MerchantOrder): Promise<void> {
  if (actioning.value !== null) return

  let reason: string | undefined
  if (actionMeta.needReason) {
    try {
      await showConfirmDialog({
        title: '拒单原因',
        message: '请填写拒单原因（将全额退款给同学）',
        confirmButtonColor: 'var(--app-color-danger)',
      })
    } catch {
      return
    }
    reason = '商家拒单（演示）'
  }

  actioning.value = order.id
  actioningKey.value = actionMeta.key
  try {
    await merchantOrderAction(order.id, {
      action: actionMeta.key.toUpperCase() as 'ACCEPT' | 'REJECT' | 'READY',
      expectedVersion: order.version,
      reason,
    })
    showToast(
      actionMeta.key === 'accept' ? '已接单，开始备餐' : actionMeta.key === 'ready' ? '已出餐' : '已拒单',
    )
    void merchant.reload()
  } catch {
    // 409 版本冲突：请求层已弹 Toast（订单状态已变化），刷新列表对齐
    void merchant.reload()
  } finally {
    actioning.value = null
    actioningKey.value = null
  }
}

// ---------- 详情弹层 ----------
const detailShow = ref(false)
const detail = ref<MerchantOrderDetail | null>(null)
const pickupCode = ref('')

async function openDetail(order: MerchantOrder): Promise<void> {
  detailShow.value = true
  detail.value = null
  pickupCode.value = ''
  try {
    detail.value = await getMerchantOrderDetail(order.id, { silent: true })
    if (detail.value?.status === 'READY_FOR_PICKUP') {
      const code = await getMerchantPickupCode(order.id, { silent: true })
      pickupCode.value = code.pickupCode
    }
  } catch {
    showToast('订单详情加载失败')
    detailShow.value = false
  }
}

onMounted(() => {
  void merchant.reload()
})
</script>

<style scoped lang="scss">
.admin-orders {
  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: var(--app-space-4);
  }

  &__title {
    margin: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-2xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__hint {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__tabs {
    margin-bottom: var(--app-space-4);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    gap: var(--app-space-3);
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: var(--app-space-8) 0;
  }

  &__detail {
    display: flex;
    height: 100%;
    flex-direction: column;
    padding-top: var(--app-space-4);
    overflow-y: auto;
    box-sizing: border-box;
  }

  &__detail-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 var(--app-space-4) var(--app-space-3);
  }

  &__detail-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__pickup-code {
    color: var(--app-color-primary);
    font-size: var(--app-font-2xl);
    font-weight: var(--app-font-weight-bold);
    letter-spacing: 4px;
  }

  &__pickup-hint {
    padding: 0 var(--app-space-4);
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }
}
</style>
