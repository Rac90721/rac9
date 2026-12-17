<template>
  <div class="level-page">
    <van-nav-bar title="我的等级" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 当前等级卡 -->
    <div class="level-page__hero">
      <div class="level-page__hero-top">
        <span class="level-page__hero-badge">LV.{{ progress.level }}</span>
        <span class="level-page__hero-name">{{ progress.name }}</span>
      </div>
      <div class="level-page__bar">
        <div class="level-page__bar-fill" :style="{ width: `${progress.percent}%` }" />
      </div>
      <div class="level-page__hero-meta">
        <span class="level-page__exp">{{ progress.exp }} 经验</span>
        <span v-if="!progress.maxed" class="level-page__to-next">
          距离 LV{{ progress.nextThreshold !== null ? progress.level + 1 : '' }} 还差 {{ progress.toNext }} 经验
        </span>
        <span v-else class="level-page__to-next">已是最高等级</span>
      </div>
    </div>

    <!-- 6 档横滑卡片（已解锁高亮 / 未解锁置灰 + 锁标） -->
    <div class="level-page__section-title">等级体系（左右滑动查看 6 档）</div>
    <div class="level-page__cards">
      <div
        v-for="def in LEVEL_TABLE"
        :key="def.level"
        class="level-card"
        :class="{
          'level-card--unlocked': progress.exp >= def.threshold,
          'level-card--current': def.level === progress.level,
          'level-card--locked': progress.exp < def.threshold,
        }"
      >
        <div class="level-card__head">
          <span class="level-card__lv">LV{{ def.level }}</span>
          <van-icon v-if="progress.exp < def.threshold" name="lock" size="12" />
          <van-icon v-else name="passed" size="12" />
        </div>
        <span class="level-card__name">{{ def.name }}</span>
        <span class="level-card__threshold">累计 {{ def.threshold }} 经验</span>
        <span class="level-card__benefit">{{ def.benefit }}</span>
        <span class="level-card__status">
          {{ progress.exp >= def.threshold ? '已解锁' : `还差 ${def.threshold - progress.exp} 经验` }}
        </span>
      </div>
    </div>

    <!-- 规则 -->
    <div class="level-page__rule">
      <van-icon name="info-o" size="14" color="var(--app-color-primary)" />
      <span>规则：每消费 1 元 = 10 经验（实付 ¥16.00 → +160 经验）；退款扣回经验但等级不回退。</span>
    </div>

    <!-- 经验流水 -->
    <van-cell-group inset title="经验流水">
      <van-cell
        v-for="(log, index) in levelStore.logs.slice(0, 8)"
        :key="`${log.orderId}-${index}`"
        :title="log.exp >= 0 ? `订单 #${log.orderId} 下单奖励` : `订单 #${log.orderId} 退款扣回`"
        :label="formatTime(log.at)"
      >
        <template #value>
          <span class="level-page__log-exp" :class="{ 'level-page__log-exp--minus': log.exp < 0 }">
            {{ log.exp >= 0 ? '+' : '' }}{{ log.exp }} 经验
          </span>
        </template>
      </van-cell>
      <van-cell v-if="levelStore.logs.length === 0" title="暂无经验记录" label="下单支付成功即可获得经验" />
    </van-cell-group>

    <div class="level-page__hint">演示级数据：经验记录保存在本机 localStorage（rac9-level-v1），可在设置页重置</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useLevelStore } from '@/store/level'
import { LEVEL_TABLE } from '@/utils/level'
import { formatTime } from '@/utils/format'

const router = useRouter()
const levelStore = useLevelStore()

const progress = computed(() => levelStore.progress)

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.level-page {
  min-height: 100vh;
  padding-bottom: var(--app-space-8);
  background: var(--app-grad-page);

  &__hero {
    margin: var(--app-space-3);
    padding: var(--app-space-4);
    border-radius: var(--app-radius-xl);
    background: var(--app-grad-hero);
    box-shadow: var(--app-shadow-card);
  }

  &__hero-top {
    display: flex;
    align-items: baseline;
    gap: var(--app-space-2);
    margin-bottom: var(--app-space-3);
  }

  &__hero-badge {
    color: #fff;
    font-size: var(--app-font-2xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__hero-name {
    color: rgb(255 255 255 / 90%);
    font-size: var(--app-font-md);
  }

  &__bar {
    height: 8px;
    margin-bottom: var(--app-space-2);
    border-radius: var(--app-radius-pill);
    background: rgb(255 255 255 / 30%);
    overflow: hidden;
  }

  &__bar-fill {
    height: 100%;
    border-radius: var(--app-radius-pill);
    background: #fff;
    transition: width 0.4s ease;
  }

  &__hero-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: rgb(255 255 255 / 90%);
    font-size: var(--app-font-xs);
  }

  &__section-title {
    padding: var(--app-space-2) var(--app-space-4) var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__cards {
    display: flex;
    gap: var(--app-space-3);
    padding: 0 var(--app-space-3) var(--app-space-3);
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
  }

  &__rule {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    margin: 0 var(--app-space-3) var(--app-space-3);
    padding: var(--app-space-3);
    border-radius: var(--app-radius-lg);
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    line-height: 1.5;
    background: var(--app-color-primary-soft);
  }

  &__log-exp {
    color: var(--app-color-primary);
    font-weight: var(--app-font-weight-bold);

    &--minus {
      color: var(--app-color-danger);
    }
  }

  &__hint {
    padding: var(--app-space-3) var(--app-space-4) 0;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-align: center;
  }
}

.level-card {
  display: flex;
  flex: 0 0 148px;
  flex-direction: column;
  gap: 4px;
  padding: var(--app-space-3);
  border-radius: var(--app-radius-xl);
  background: var(--app-grad-card);
  box-shadow: var(--app-shadow-card-2);
  scroll-snap-align: start;

  &--locked {
    filter: grayscale(0.9);
    opacity: 0.62;
  }

  &--current {
    border: 2px solid var(--app-color-primary);
    box-shadow: 0 4px 14px rgb(255 107 53 / 18%);
  }

  &--unlocked &__lv {
    color: var(--app-color-primary-deep);
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: var(--app-color-primary);
  }

  &__lv {
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__threshold {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__benefit {
    min-height: 30px;
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    line-height: 1.4;
  }

  &__status {
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-xs);
    font-weight: var(--app-font-weight-medium);
  }
}
</style>
