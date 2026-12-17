<template>
  <div class="aftersale-page">
    <van-nav-bar title="申请售后" left-arrow fixed placeholder @click-left="goBack" />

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
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { AFTER_SALE_TYPE_TEXT, AfterSaleType } from '@/constants/enums'
import { useTicketStore } from '@/store/ticket'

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
