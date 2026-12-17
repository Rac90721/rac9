<template>
  <div class="group-history">
    <van-nav-bar title="拼单记录" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 三态 -->
    <LoadingSkeleton v-if="loading" type="list" :rows="3" />
    <EmptyState
      v-else-if="activeRooms.length === 0 && records.length === 0"
      icon="friends-o"
      description="还没有拼单记录，去档口页发起第一单吧"
    />

    <div v-else class="group-history__sections">
      <!-- v7 R2 F-07：进行中房间置顶（刚建完房立刻可见，不再只显示「还没有拼单记录」） -->
      <template v-if="activeRooms.length > 0">
        <div class="group-history__section-title">进行中</div>
        <div class="group-history__list">
          <div
            v-for="room in activeRooms"
            :key="room.roomId"
            class="group-history__card"
            role="button"
            @click="openActive(room.roomId)"
          >
            <div class="group-history__head">
              <span class="group-history__shop app-ellipsis">{{ room.shopName }}</span>
              <span class="group-history__status group-history__status--active">进行中</span>
            </div>
            <div class="group-history__members app-ellipsis">
              {{ room.members.map((m) => m.nickname).join('、') }} 共 {{ room.members.length }} 人
            </div>
            <div class="group-history__foot">
              <span class="group-history__time">{{ formatTime(room.createdAt) }}</span>
              <Money :cents="groupTotalCents(room.lines)" size="md" color="price" />
            </div>
          </div>
        </div>
      </template>

      <template v-if="records.length > 0">
        <div v-if="activeRooms.length > 0" class="group-history__section-title">历史记录</div>
        <div class="group-history__list">
          <div
            v-for="record in records"
            :key="record.roomId"
            class="group-history__card"
            role="button"
            @click="openRecord(record)"
          >
            <div class="group-history__head">
              <span class="group-history__shop app-ellipsis">{{ record.shopName }}</span>
              <span
                class="group-history__status"
                :class="{ 'group-history__status--closed': record.status === 'CLOSED' }"
              >
                {{ groupStatusTextOf(record.status) }}
              </span>
            </div>
            <div class="group-history__members app-ellipsis">
              {{ record.memberNames.join('、') }} 共 {{ record.memberNames.length }} 人
            </div>
            <div class="group-history__foot">
              <span class="group-history__time">{{ formatTime(record.createdAt) }}</span>
              <Money :cents="record.totalCents" size="md" color="price" />
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGroupStore } from '@/store/group'
import { groupStatusTextOf, groupTotalCents } from '@/utils/group'
import { formatTime } from '@/utils/format'
import EmptyState from '@/components/common/EmptyState.vue'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'
import Money from '@/components/common/Money.vue'
import type { GroupHistoryRecord, GroupRoom } from '@/types/group'

const router = useRouter()
const group = useGroupStore()

const loading = ref(true)
const records = computed<GroupHistoryRecord[]>(() => group.historyRecords)
/** v7 R2 F-07：进行中的拼单房间（拼单中/结算中，置顶展示） */
const activeRooms = computed<GroupRoom[]>(() => group.myRooms)

function openActive(roomId: string): void {
  void router.push(`/student/group/${roomId}`)
}

function goBack(): void {
  void router.back()
}

/** 点击记录：活动房间直进房间页；已结束房间提示 */
function openRecord(record: GroupHistoryRecord): void {
  const result = group.openRoom(record.roomId)
  if (result.ok) {
    void router.push(`/student/group/${record.roomId}`)
  } else {
    void router.push(`/student/group/${record.roomId}`) // 房间页渲染「已关闭」态
  }
}

onMounted(() => {
  group.initSync()
  setTimeout(() => {
    loading.value = false
  }, 200)
})
</script>

<style scoped lang="scss">
.group-history {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);

  &__list {
    padding: var(--app-space-3) var(--app-space-3) 0;
  }

  &__section-title {
    padding: var(--app-space-3) var(--app-space-3) 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-bold);
  }

  &__card {
    padding: var(--app-space-4);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
    cursor: pointer;

    &:active {
      opacity: 0.9;
    }
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__shop {
    max-width: 220px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__status {
    padding: 1px 10px;
    border-radius: var(--app-radius-xl);
    color: #fff;
    font-size: var(--app-font-xs);
    background: var(--app-color-success);

    &--closed {
      background: var(--app-color-text-4);
    }

    &--active {
      background: var(--app-color-primary);
    }
  }

  &__members {
    margin-bottom: var(--app-space-2);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__time {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }
}
</style>
