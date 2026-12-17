<template>
  <div class="aftersale-page">
    <van-nav-bar title="申请售后" left-arrow fixed placeholder @click-left="goBack" />

    <!-- v6 K15：7 天无理由退货入口（仅便利店零售；食品类给替代文案） -->
    <div v-if="orderLoaded" class="aftersale-page__return">
      <button
        v-if="returnCheck.ok"
        class="aftersale-page__return-entry"
        type="button"
        @click="goReturnApply"
      >
        7 天无理由退货（仅便利店零售）· 剩余 {{ returnCheck.daysLeft ?? 0 }} 天
      </button>
      <p v-else class="aftersale-page__return-hint">
        {{ returnCheck.reason === 'FOOD' ? '食品类不支持无理由退货，可申请售后' : '当前订单不在 7 天无理由退货范围，可申请售后' }}
      </p>
    </div>

    <!-- 售后类型（单选） -->
    <van-cell-group inset title="售后类型">
      <van-cell
        v-for="item in typeOptions"
        :key="item.value"
        clickable
        :title="item.text"
        @click="form.type = item.value"
      >
        <template #right-icon>
          <van-icon
            :name="form.type === item.value ? 'checked' : 'circle'"
            :color="form.type === item.value ? 'var(--app-color-primary)' : 'var(--app-color-text-4)'"
          />
        </template>
      </van-cell>
    </van-cell-group>

    <!-- 原因输入 -->
    <van-cell-group inset title="问题描述">
      <van-field
        v-model="form.reason"
        type="textarea"
        rows="3"
        autosize
        maxlength="200"
        show-word-limit
        placeholder="请描述遇到的问题（如：漏送一份套餐）"
      />
    </van-cell-group>

    <!-- 图片上传占位（后端未支持） -->
    <van-cell-group inset title="补充凭证（选填）">
      <div class="aftersale-page__upload">
        <van-uploader
          v-model="fileList"
          :max-count="3"
          :after-read="onUploadPlaceholder"
        />
        <p class="aftersale-page__upload-hint">图片上传后端暂未支持，仅作界面占位</p>
      </div>
    </van-cell-group>

    <!-- 提交（静态 UI：接口已存在，后端联调时启用） -->
    <div class="aftersale-page__footer">
      <van-button type="primary" round block @click="onSubmitPlaceholder">提交申请</van-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { AFTER_SALE_TYPE_TEXT, AfterSaleType } from '@/constants/enums'
import { useTicketStore } from '@/store/ticket'
import { useRequest } from '@/api/useRequest'
import { getOrderDetail } from '@/api/order'
import { canApplyReturn } from '@/utils/return'

const router = useRouter()
const route = useRoute()
const ticketStore = useTicketStore()

/** 订单 id（路由参数：/student/after-sales/:orderId） */
const orderId = Number(route.params.orderId ?? 0) || 0

const form = ref<{ type: AfterSaleType; reason: string }>({
  type: AfterSaleType.OUT_OF_STOCK,
  reason: '',
})

const typeOptions = (Object.values(AfterSaleType) as AfterSaleType[]).map((value) => ({
  value,
  text: AFTER_SALE_TYPE_TEXT[value],
}))

// ---------- v6：7 天无理由退货准入（仅 RETAIL 已签收 ≤7 天） ----------
const { data: orderDetail, run: loadOrderDetail } = useRequest(getOrderDetail, { manual: true })
watch(
  () => route.params.orderId,
  (value) => {
    const id = Number(value ?? 0)
    if (id > 0) void loadOrderDetail(id, { silent: true })
  },
  { immediate: true },
)
const orderLoaded = computed(() => !!orderDetail.value)
const returnCheck = computed(() => {
  const detail = orderDetail.value
  if (!detail) return { ok: false, reason: 'UNKNOWN' as const }
  const deliveredEvent = detail.timeline?.find((e) => e.action === 'DELIVERED')
  const deliveredAt = deliveredEvent ? new Date(deliveredEvent.createdAt).getTime() : null
  return canApplyReturn(
    {
      id: detail.order.id,
      status: detail.order.status,
      shop: detail.shop ?? null,
      deliveredAt: Number.isFinite(deliveredAt) ? deliveredAt : null,
    },
    Date.now(),
  )
})

function goReturnApply(): void {
  void router.push(`/student/return-apply/${orderId}`)
}

const fileList = ref<Array<{ url: string; file?: File }>>([])

function onUploadPlaceholder(): void {
  showToast('图片上传后端暂未支持，已跳过')
  // 清理占位文件，避免内存驻留
  fileList.value = fileList.value.filter((f) => typeof f.url === 'string' && f.url !== '')
}

/** v5 N3：提交即生成本地工单（带编号 + 30 分钟承诺时效）→ 进工单时间轴页 */
function onSubmitPlaceholder(): void {
  if (!form.value.reason.trim()) {
    showToast('请填写问题描述')
    return
  }
  const ticket = ticketStore.createTicket({
    orderId,
    type: AFTER_SALE_TYPE_TEXT[form.value.type] ?? form.value.type,
    reason: form.value.reason.trim(),
  })
  showToast(`已受理，工单号 ${ticket.ticketNo}`)
  void router.push(`/student/support-ticket/${ticket.id}`)
}

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.aftersale-page {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  &__return {
    margin: var(--app-space-3) var(--app-space-3) 0;
  }

  &__return-entry {
    width: 100%;
    padding: var(--app-space-3) var(--app-space-4);
    border: none;
    border-radius: var(--app-radius-xl);
    color: #fff;
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
    text-align: left;
    background: var(--app-gradient-primary);
    box-shadow: var(--app-shadow-primary);
    cursor: pointer;
  }

  &__return-hint {
    margin: 0;
    padding: var(--app-space-3) var(--app-space-4);
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    background: var(--app-color-bg-card);
    box-shadow: var(--app-shadow-card-2);
  }

  &__upload {
    padding: var(--app-space-3) var(--app-space-4);
  }

  &__upload-hint {
    margin: var(--app-space-2) 0 0;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__footer {
    margin-top: var(--app-space-6);
    padding: 0 var(--app-space-4);
  }
}
</style>
