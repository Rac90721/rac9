<template>
  <div class="support-ticket-page">
    <van-nav-bar title="服务工单" left-arrow fixed placeholder @click-left="goBack" />

    <template v-if="ticket">
      <!-- 顶部状态 -->
      <div class="support-ticket-page__head" :class="{ 'support-ticket-page__head--overdue': overdue }">
        <div class="support-ticket-page__head-title">{{ overdue ? '已超时 · 可升级处理' : '客服处理中' }}</div>
        <div class="support-ticket-page__head-desc">
          承诺 {{ TICKET_PROMISE_MINUTES }} 分钟内首次回复，超时可点「催办」
        </div>
      </div>

      <!-- 工单时间轴（v5 N3） -->
      <div class="support-ticket-page__section">
        <TicketTimeline :ticket="ticket" />
      </div>

      <!-- 联系客服（真实接口 /support：匿名可访问；仅作辅助行） -->
      <div class="support-ticket-page__section">
        <van-cell-group inset>
          <van-cell title="客服热线" :value="support?.phone ?? '400-800-2026'" icon="phone-o" />
          <van-cell
            v-for="channel in support?.channels ?? []"
            :key="channel.type"
            :title="`在线客服（${channel.type}）`"
            :value="channel.value"
            icon="chat-o"
          />
        </van-cell-group>
      </div>
    </template>

    <!-- 无工单：引导去售后或新建 -->
    <AppState
      v-else
      type="empty"
      illustration="order"
      title="还没有工单"
      description="从订单售后或订单详情进入，即可生成带编号的服务工单"
    >
      <van-button block round type="primary" @click="createFromQuery">发起工单</van-button>
    </AppState>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getSupportInfo } from '@/api/support'
import { useTicketStore } from '@/store/ticket'
import { AppState, TicketTimeline } from '@/components'
import { TICKET_PROMISE_MINUTES, isOverdue, type Ticket } from '@/utils/ticket'
import type { RequestOptions } from '@/types/api'
import type { SupportInfo } from '@/types/support'

const route = useRoute()
const router = useRouter()
const ticketStore = useTicketStore()

/** 当前展示的工单 id（**存 id 而非对象**：催办会替换 store 里的对象，需重新取值才能响应式） */
const activeId = ref('')

/** 工单 id（路由参数；空则按 query.orderId 聚合） */
const ticketId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
/** 订单 id（query.orderId，可选） */
const orderId = computed(() => {
  const raw = route.query.orderId
  const parsed = typeof raw === 'string' ? Number(raw) : 0
  return Number.isFinite(parsed) ? parsed : 0
})

/** 工单（响应式来自 store，催办/新增都会即时反映） */
const ticket = computed<Ticket | null>(() => (activeId.value ? ticketStore.byId(activeId.value) : null))

/** 取工单：id 直查 → 按订单聚合 → 无则空 */
function loadTicket(): void {
  if (ticketId.value && ticketStore.byId(ticketId.value)) {
    activeId.value = ticketId.value
    return
  }
  if (orderId.value > 0) {
    const list = ticketStore.listOf(orderId.value)
    if (list.length > 0) {
      activeId.value = list[0].id
      return
    }
  }
  activeId.value = ''
}

/** 无工单时按订单新建一笔（详情页入口保证进来就能看到时间轴） */
function createFromQuery(): void {
  const created = ticketStore.createTicket({
    orderId: orderId.value,
    type: '订单咨询',
    reason: '订单相关问题咨询',
  })
  activeId.value = created.id
  void router.replace(`/student/support-ticket/${created.id}`)
}

const overdue = computed(() => (ticket.value ? isOverdue(ticket.value, Date.now()) : false))

// 客服通道（匿名接口；失败不影响工单主信息）
const support = ref<SupportInfo | null>(null)
onMounted(async () => {
  loadTicket()
  // 订单维度进入且尚无工单：当场建一笔（演示级，无后端）
  if (!ticket.value && orderId.value > 0) createFromQuery()
  try {
    support.value = await getSupportInfo({ silent: true } as RequestOptions)
  } catch {
    support.value = null
  }
})

watch([ticketId, orderId], () => loadTicket())

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.support-ticket-page {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);

  &__head {
    padding: var(--app-space-4);
    color: var(--app-color-info);
    background: var(--app-color-info-soft);

    &--overdue {
      color: var(--app-color-price);
      background: var(--app-color-primary-soft-2);
    }
  }

  &__head-title {
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__head-desc {
    margin-top: 4px;
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
  }

  &__section {
    padding: var(--app-space-3) var(--app-space-3) 0;
  }
}
</style>
