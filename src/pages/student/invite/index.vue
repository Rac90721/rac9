<template>
  <div class="invite-page">
    <van-nav-bar title="邀请有奖" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 三态 -->
    <LoadingSkeleton v-if="loading" type="card" :rows="2" />

    <template v-else>
      <!-- 邀请卡：邀请码 + 复制 + 奖励汇总 -->
      <div class="invite-page__hero">
        <div class="invite-page__hero-title">邀请好友一起拼单</div>
        <div class="invite-page__hero-sub">好友下单成功，双方各得 3 元券包</div>
        <div class="invite-page__code" role="button" @click="onCopy">
          我的邀请码 <b>{{ summary.code }}</b>
          <van-icon name="description" size="14" />
        </div>
        <div class="invite-page__stats">
          <span>已邀请 <b>{{ summary.inviteCount }}</b> 人</span>
          <span>累计奖励 <Money :cents="summary.rewardCents" size="sm" color="price" /></span>
        </div>
      </div>

      <!-- 邀请记录 -->
      <div class="invite-page__section">
        <div class="invite-page__section-title">邀请记录</div>
        <EmptyState v-if="records.length === 0" icon="friends-o" description="还没有邀请记录，快去分享邀请码" />
        <div v-else class="invite-page__records">
          <div v-for="record in records" :key="record.id" class="invite-page__record">
            <div class="invite-page__record-info">
              <span class="invite-page__record-name">{{ record.inviteeName }}</span>
              <span class="invite-page__record-time">{{ relativeTime(record.joinedAt) }}</span>
            </div>
            <div class="invite-page__record-right">
              <Money :cents="record.rewardCents" size="md" color="price" />
              <span class="invite-page__record-status">{{ record.status === 'REWARDED' ? '已到账' : '待领取' }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getInviteRecords, getInviteSummary } from '@/api/invite'
import { relativeTime } from '@/utils/format'
import EmptyState from '@/components/common/EmptyState.vue'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'
import Money from '@/components/common/Money.vue'
import type { InviteRecord, InviteSummary } from '@/types/invite'

const router = useRouter()

const loading = ref(true)
const summary = ref<InviteSummary>({ code: 'CAMPUS000000', inviteCount: 0, rewardCents: 0 })
const records = ref<InviteRecord[]>([])

async function load(): Promise<void> {
  loading.value = true
  const [sum, list] = await Promise.all([getInviteSummary(), getInviteRecords()])
  summary.value = sum
  records.value = list
  loading.value = false
}

async function onCopy(): Promise<void> {
  const link = `${window.location.origin}${window.location.pathname}#/student/home?invite=${summary.value.code}`
  try {
    await navigator.clipboard.writeText(`我的校园外卖邀请码：${summary.value.code}\n链接：${link}`)
    showToast('邀请码与链接已复制')
  } catch {
    showToast(`邀请码 ${summary.value.code}`)
  }
}

function goBack(): void {
  void router.back()
}

onMounted(() => {
  void load()
})
</script>

<style scoped lang="scss">
.invite-page {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);

  &__hero {
    padding: var(--app-space-5) var(--app-space-4);
    margin: var(--app-space-3) var(--app-space-3) 0;
    border-radius: var(--app-radius-lg);
    color: #fff;
    background: linear-gradient(120deg, var(--app-color-primary), var(--app-color-warning));
    box-shadow: var(--app-shadow-card);
  }

  &__hero-title {
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__hero-sub {
    margin-top: 2px;
    font-size: var(--app-font-xs);
    opacity: 0.9;
  }

  &__code {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: var(--app-space-2) var(--app-space-3);
    margin: var(--app-space-3) 0;
    border-radius: var(--app-radius-md);
    font-size: var(--app-font-sm);
    background: rgba(255, 255, 255, 0.18);
    cursor: pointer;

    b {
      font-size: var(--app-font-lg);
      letter-spacing: 2px;
    }
  }

  &__stats {
    display: flex;
    gap: var(--app-space-5);
    font-size: var(--app-font-sm);

    b {
      font-size: var(--app-font-lg);
    }
  }

  &__section {
    padding: var(--app-space-4) var(--app-space-3) 0;
  }

  &__section-title {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__records {
    padding: 0 var(--app-space-1);
  }

  &__record {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--app-space-3) var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
  }

  &__record-info {
    display: flex;
    flex-direction: column;
  }

  &__record-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__record-time {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__record-right {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
  }

  &__record-status {
    padding: 1px 8px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-success);
    font-size: var(--app-font-xs);
    background: var(--app-color-success-soft, rgba(7, 193, 96, 0.12));
  }
}
</style>
