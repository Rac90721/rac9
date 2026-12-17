<template>
  <section class="ticket-timeline">
    <header class="ticket-timeline__head">
      <div class="ticket-timeline__no">工单号 {{ ticket.ticketNo }}</div>
      <span class="ticket-timeline__status" :class="overdue ? 'is-overdue' : 'is-processing'">
        {{ overdued ? '已超时' : '处理中' }}
      </span>
    </header>

    <dl class="ticket-timeline__meta">
      <div class="ticket-timeline__meta-item">
        <dt>受理时间</dt>
        <dd>{{ createdAtText }}</dd>
      </div>
      <div class="ticket-timeline__meta-item">
        <dt>承诺时效</dt>
        <dd>{{ PROMISE_MINUTES }} 分钟</dd>
      </div>
      <div class="ticket-timeline__meta-item">
        <dt>当前处理人</dt>
        <dd>{{ ticket.handler }}</dd>
      </div>
      <div class="ticket-timeline__meta-item">
        <dt>问题类型</dt>
        <dd>{{ ticket.type }}</dd>
      </div>
    </dl>

    <ol class="ticket-timeline__nodes">
      <li
        v-for="node in ticket.nodes"
        :key="node.key"
        class="ticket-timeline__node"
        :class="{ 'is-latest': node.key === latestKey }"
      >
        <span class="ticket-timeline__dot" />
        <div class="ticket-timeline__node-body">
          <div class="ticket-timeline__node-head">
            <span class="ticket-timeline__node-label">{{ node.label }}</span>
            <span class="ticket-timeline__node-time">{{ timeOf(node.at) }}</span>
          </div>
          <p class="ticket-timeline__node-note">{{ node.note }}</p>
        </div>
      </li>
    </ol>

    <p v-if="overdued" class="ticket-timeline__overdue">已超时，可升级处理（点「催办」或直接联系客服）</p>

    <footer class="ticket-timeline__foot">
      <button
        class="ticket-timeline__urge"
        type="button"
        :disabled="remainMs > 0"
        @click="onUrge"
      >
        {{ remainMs > 0 ? `催办冷却中 ${remainText}` : '催办' }}
      </button>
      <span class="ticket-timeline__urge-count">已催办 {{ ticket.urgeCount }} 次（5 分钟内不重复）</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { showToast } from 'vant'
import dayjs from 'dayjs'
import { useTicketStore } from '@/store/ticket'
import {
  TICKET_PROMISE_MINUTES,
  isOverdue as isTicketOverdue,
  urgeRemainMs,
  type Ticket,
} from '@/utils/ticket'

/**
 * 工单时间轴（v5 · N3）：工单号 + 受理时间 + 承诺时效 + 处理人 + ≥2 节点 + 催办（5 分钟节流）。
 * 数据全部来自 store/ticket.ts（localStorage），无新增接口。
 */
interface Props {
  ticket: Ticket
}

const props = defineProps<Props>()

const PROMISE_MINUTES = TICKET_PROMISE_MINUTES
const store = useTicketStore()

/** 本地秒级时钟：驱动「超时判定」与「催办倒计时」 */
const nowMs = ref(Date.now())
let timer = 0

onMounted(() => {
  timer = window.setInterval(() => {
    nowMs.value = Date.now()
  }, 1000)
})

onUnmounted(() => {
  window.clearInterval(timer)
})

const overdued = computed(() => isTicketOverdue(props.ticket, nowMs.value))
const remainMs = computed(() => urgeRemainMs(props.ticket, nowMs.value))
const remainText = computed(() => {
  const seconds = Math.ceil(remainMs.value / 1000)
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
})

const createdAtText = computed(() => timeOf(props.ticket.createdAt, 'MM-DD HH:mm'))
const latestKey = computed(() => props.ticket.nodes[props.ticket.nodes.length - 1]?.key ?? '')

function timeOf(at: number, pattern = 'HH:mm'): string {
  const parsed = dayjs(at)
  return parsed.isValid() ? parsed.format(pattern) : '--:--'
}

function onUrge(): void {
  const result = store.urge(props.ticket.id)
  if (result === 'ok') {
    showToast('已催办，客服将优先处理')
    return
  }
  const seconds = Math.ceil(result / 1000)
  showToast(`催办太频繁，${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒后可再催`)
}
</script>

<style scoped lang="scss">
.ticket-timeline {
  padding: var(--app-space-4);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-xl);
  box-shadow: var(--app-shadow-card-2);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
  }

  &__no {
    color: var(--app-color-text-title);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
    font-variant-numeric: tabular-nums;
  }

  &__status {
    padding: 2px 10px;
    border-radius: var(--app-radius-pill);
    font-size: var(--app-font-xs);

    &.is-processing {
      color: var(--app-color-info);
      background: var(--app-color-info-soft);
    }

    &.is-overdue {
      color: var(--app-color-price);
      background: var(--app-color-primary-soft-2);
    }
  }

  &__meta {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--app-space-2);
    margin: 0 0 var(--app-space-3);
    padding: var(--app-space-2) var(--app-space-3);
    border-radius: var(--app-radius-md);
    background: var(--app-color-bg-page);
  }

  &__meta-item {
    min-width: 0;

    dt {
      color: var(--app-color-text-3);
      font-size: var(--app-font-xs);
    }

    dd {
      margin: 2px 0 0;
      color: var(--app-color-text-1);
      font-size: var(--app-font-sm);
      font-weight: var(--app-font-weight-medium);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &__nodes {
    margin: 0;
    padding: 0 0 0 var(--app-space-3);
    list-style: none;
    border-left: 2px dashed var(--app-color-border);
  }

  &__node {
    position: relative;
    padding: 0 0 var(--app-space-3) var(--app-space-3);

    &:last-child {
      padding-bottom: 0;
    }

    &.is-latest .ticket-timeline__dot {
      background: var(--app-color-primary);
      box-shadow: 0 0 0 3px var(--app-color-primary-soft);
    }
  }

  &__dot {
    position: absolute;
    top: 4px;
    left: -19px;
    width: 10px;
    height: 10px;
    border: 2px solid var(--app-color-primary);
    border-radius: 50%;
    background: var(--app-color-bg-card);
  }

  &__node-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--app-space-2);
  }

  &__node-label {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__node-time {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
    font-variant-numeric: tabular-nums;
  }

  &__node-note {
    margin: 2px 0 0;
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    line-height: 1.5;
  }

  &__overdue {
    margin: var(--app-space-3) 0 0;
    padding: var(--app-space-2) var(--app-space-3);
    border-radius: var(--app-radius-md);
    color: var(--app-color-price);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft-2);
  }

  &__foot {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    margin-top: var(--app-space-4);
  }

  &__urge {
    flex-shrink: 0;
    min-width: 104px;
    height: 36px;
    padding: 0 var(--app-space-4);
    border: none;
    border-radius: var(--app-radius-pill);
    color: #fff;
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-bold);
    background: var(--app-gradient-primary);
    box-shadow: var(--app-shadow-primary);
    cursor: pointer;

    &:disabled {
      color: var(--app-color-text-4);
      background: var(--app-color-bg-page);
      box-shadow: none;
      cursor: not-allowed;
    }
  }

  &__urge-count {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }
}
</style>
