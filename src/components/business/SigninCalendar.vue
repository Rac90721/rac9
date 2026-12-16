<template>
  <div class="signin-calendar">
    <div class="signin-calendar__head">
      <span class="signin-calendar__title">签到日历</span>
      <span class="signin-calendar__streak">
        已连续 <b>{{ streak }}</b> 天 · 明日可得 <b>{{ rewardOf(streak + 1) }}</b> 金币
      </span>
    </div>

    <div v-if="missed" class="signin-calendar__missed">
      <van-icon name="warning-o" size="13" />
      昨日漏签啦，连续签到已中断，今天签到重新开始（补签功能敬请期待）
    </div>

    <div class="signin-calendar__week">
      <span v-for="day in WEEK_LABELS" :key="day" class="signin-calendar__week-day">{{ day }}</span>
    </div>
    <div class="signin-calendar__grid">
      <div
        v-for="(cell, index) in cells"
        :key="index"
        class="signin-calendar__cell"
        :class="{
          'signin-calendar__cell--empty': cell.date === null,
          'signin-calendar__cell--today': cell.date === today,
          'signin-calendar__cell--signed': cell.date !== null && signedDates.has(cell.date),
        }"
      >
        <template v-if="cell.date !== null">
          <span class="signin-calendar__day">{{ dayOf(cell.date) }}</span>
          <span v-if="signedDates.has(cell.date)" class="signin-calendar__mark">✓</span>
        </template>
      </div>
    </div>

    <div class="signin-calendar__rewards">
      <span class="signin-calendar__rewards-label">连续奖励</span>
      <span class="signin-calendar__reward">1 天 +10</span>
      <span class="signin-calendar__reward">3 天 +30</span>
      <span class="signin-calendar__reward">7 天 +100</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import dayjs from 'dayjs'
import {
  buildMonthGrid,
  missedYesterday,
  signedDatesOf,
  streakOf,
} from '@/utils/signin'
import type { SignState } from '@/utils/signin'

interface Props {
  state: SignState
  /** 奖励档位函数（演示口径，默认 10/30/100） */
  rewardOf?: (streak: number) => number
}

const props = withDefaults(defineProps<Props>(), {
  rewardOf: (streak: number) => (streak >= 7 ? 100 : streak >= 3 ? 30 : 10),
})

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日']

const today = dayjs().format('YYYY-MM-DD')

const cells = computed(() =>
  buildMonthGrid(dayjs().year(), dayjs().month() + 1),
)

const signedDates = computed(() => signedDatesOf(props.state))
const streak = computed(() => streakOf(props.state))
const missed = computed(() => missedYesterday(props.state))
const rewardOf = computed(() => props.rewardOf)

function dayOf(date: string): string {
  return String(dayjs(date, 'YYYY-MM-DD').date())
}
</script>

<style scoped lang="scss">
.signin-calendar {
  margin: var(--app-space-3) var(--app-space-3) 0;
  padding: var(--app-space-4);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-lg);
  box-shadow: var(--app-shadow-card);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
  }

  &__title {
    color: var(--app-color-text-title);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__streak {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);

    b {
      color: var(--app-color-price);
      font-size: var(--app-font-md);
    }
  }

  &__missed {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: var(--app-space-2) var(--app-space-3);
    margin-bottom: var(--app-space-3);
    border-radius: var(--app-radius-md);
    color: var(--app-color-warning);
    font-size: var(--app-font-xs);
    background: var(--app-color-warning-soft, rgba(245, 158, 11, 0.12));
  }

  &__week {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    margin-bottom: 2px;
  }

  &__week-day {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-align: center;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 4px;
  }

  &__cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 40px;
    border-radius: var(--app-radius-md);
    background: var(--app-color-bg-page);

    &--today {
      border: 1px solid var(--app-color-primary);
    }

    &--signed {
      background: var(--app-color-primary-soft);
    }
  }

  &__day {
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__mark {
    margin-top: 1px;
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    font-weight: var(--app-font-weight-bold);
  }

  &__rewards {
    display: flex;
    align-items: center;
    gap: var(--app-space-3);
    margin-top: var(--app-space-3);
    padding-top: var(--app-space-3);
    border-top: 1px dashed var(--app-color-border);
  }

  &__rewards-label {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__reward {
    padding: 2px 10px;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
  }
}
</style>
