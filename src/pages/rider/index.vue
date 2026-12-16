<template>
  <div class="rider-page">
    <!-- 收入统计卡（演示级 mock，待办 #15） -->
    <div class="rider-page__earnings">
      <div class="rider-page__earnings-item">
        <span class="rider-page__earnings-label">今日完成</span>
        <span class="rider-page__earnings-value">{{ riderStore.earnings.todayCount }} 单</span>
      </div>
      <div class="rider-page__earnings-item">
        <span class="rider-page__earnings-label">今日收入（估）</span>
        <Money :cents="riderStore.earnings.todayCents" size="lg" color="price" class="rider-page__earnings-value" />
      </div>
      <div class="rider-page__earnings-item">
        <span class="rider-page__earnings-label">近 7 日（估）</span>
        <Money :cents="riderStore.earnings.weekCents" size="lg" color="price" class="rider-page__earnings-value" />
      </div>
      <div class="rider-page__earnings-item">
        <span class="rider-page__earnings-label">累计</span>
        <span class="rider-page__earnings-value">{{ riderStore.earnings.totalCount }} 单</span>
      </div>
    </div>

    <!-- 三态 -->
    <van-loading v-if="riderStore.loading && riderStore.tasks.length === 0" class="rider-page__loading" color="var(--app-color-primary)">
      任务加载中…
    </van-loading>
    <EmptyState v-else-if="riderStore.tasks.length === 0" icon="orders-o" description="暂无配送任务，等待派单中…" />

    <!-- 任务卡 -->
    <div v-else class="rider-page__tasks">
      <div v-for="task in riderStore.tasks" :key="task.taskId" class="rider-page__card">
        <div class="rider-page__card-head">
          <span class="rider-page__card-shop app-ellipsis">{{ task.shopName }}</span>
          <span class="rider-page__card-status">{{ riderStatusTextOf(task.status) }}</span>
        </div>
        <div class="rider-page__card-meta">
          <span>交付点：{{ task.deliveryPointName }}</span>
          <span class="rider-page__card-no">{{ task.taskNo }}</span>
        </div>
        <div class="rider-page__card-actions">
          <van-button
            v-if="primaryActionOf(task.status) === 'ACCEPT'"
            type="primary"
            round
            size="small"
            @click="onAccept(task)"
          >
            接单
          </van-button>
          <van-button
            v-if="primaryActionOf(task.status) === 'PICKUP'"
            type="primary"
            round
            size="small"
            @click="openCodeSheet(task, 'PICKUP')"
          >
            我已取餐（输取件码）
          </van-button>
          <van-button
            v-if="primaryActionOf(task.status) === 'DELIVER'"
            type="success"
            round
            size="small"
            @click="openCodeSheet(task, 'DELIVER')"
          >
            确认送达（输收货码）
          </van-button>
          <van-button
            v-if="task.status === 'ASSIGNED'"
            round
            size="small"
            plain
            type="danger"
            @click="onReject(task)"
          >
            拒单
          </van-button>
        </div>
      </div>
    </div>

    <!-- 取件码/收货码输入弹层 -->
    <van-dialog
      v-model:show="codeSheetShow"
      :title="codeSheetTitle"
      show-cancel-button
      confirm-button-text="提交"
      confirm-button-color="var(--app-color-primary)"
      @confirm="onSubmitCode"
    >
      <div class="rider-page__dialog">
        <van-field v-model="codeInput" :placeholder="codeSheetPlaceholder" />
      </div>
    </van-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { showToast } from 'vant'
import { useRiderStore } from '@/store/rider'
import { primaryActionOf, riderStatusTextOf } from '@/utils/rider'
import EmptyState from '@/components/common/EmptyState.vue'
import Money from '@/components/common/Money.vue'
import type { RiderTaskListItem } from '@/types/rider'

const riderStore = useRiderStore()

// ---------- 动作 ----------
async function onAccept(task: RiderTaskListItem): Promise<void> {
  const ok = await riderStore.act(task.taskId, { action: 'ACCEPT', expectedVersion: task.version })
  if (ok) showToast('已接单，请前往档口取餐')
}

async function onReject(task: RiderTaskListItem): Promise<void> {
  const ok = await riderStore.act(task.taskId, { action: 'REJECT', expectedVersion: task.version, note: '骑手拒单' })
  if (ok) showToast('已拒单，任务将重新派单')
}

// ---------- 取件码 / 收货码 ----------
const codeSheetShow = ref(false)
const codeInput = ref('')
const codeAction = ref<'PICKUP' | 'DELIVER'>('PICKUP')
let codeTarget: RiderTaskListItem | null = null

const codeSheetTitle = computed(() => (codeAction.value === 'PICKUP' ? '输入门店出示的取件码' : '输入学生出示的收货码'))
const codeSheetPlaceholder = computed(() => (codeAction.value === 'PICKUP' ? '如 48291357' : '如 12345678'))

function openCodeSheet(task: RiderTaskListItem, action: 'PICKUP' | 'DELIVER'): void {
  codeTarget = task
  codeAction.value = action
  codeInput.value = ''
  codeSheetShow.value = true
}

async function onSubmitCode(): Promise<void> {
  if (!codeTarget) return
  const code = codeInput.value.trim()
  if (!code) {
    showToast('请输入校验码')
    return
  }
  const body =
    codeAction.value === 'PICKUP'
      ? { action: 'PICKUP' as const, expectedVersion: codeTarget.version, pickupCode: code }
      : { action: 'DELIVER' as const, expectedVersion: codeTarget.version, recvCode: code }
  const ok = await riderStore.act(codeTarget.taskId, body)
  if (ok) showToast(codeAction.value === 'PICKUP' ? '已取餐，开始配送' : '已送达，任务完成')
}

onMounted(() => {
  riderStore.startPolling()
  void riderStore.reload()
})

onUnmounted(() => {
  riderStore.stopPolling()
})
</script>

<style scoped lang="scss">
.rider-page {
  &__earnings {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: var(--app-space-3);
    margin-bottom: var(--app-space-4);
  }

  &__earnings-item {
    display: flex;
    flex-direction: column;
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
  }

  &__earnings-label {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__earnings-value {
    font-weight: var(--app-font-weight-bold);
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: var(--app-space-8) 0;
  }

  &__tasks {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
    gap: var(--app-space-3);
  }

  &__card {
    padding: var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
  }

  &__card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__card-shop {
    max-width: 200px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__card-status {
    padding: 1px 10px;
    border-radius: var(--app-radius-xl);
    color: #fff;
    font-size: var(--app-font-xs);
    background: var(--app-color-primary);
  }

  &__card-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__card-no {
    color: var(--app-color-text-4);
  }

  &__card-actions {
    display: flex;
    gap: var(--app-space-2);
  }

  &__dialog {
    padding: var(--app-space-3) var(--app-space-4);
  }
}
</style>
