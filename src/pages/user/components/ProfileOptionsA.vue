<template>
  <div class="opt-a">
    <!-- ① 独立一级选项：我的消息 / 邀请有奖（整卡可点直达，不归入任何折叠组） -->
    <button
      v-for="card in cards"
      :key="card.key"
      class="opt-a__card"
      :class="`opt-a__card--${card.key}`"
      type="button"
      :data-opt-key="card.key"
      :aria-label="`${card.label}，${card.desc}`"
      @click="emit('select', card.key)"
    >
      <span class="opt-a__card-icon">
        <van-icon :name="card.icon" size="20" />
      </span>
      <span class="opt-a__card-body">
        <span class="opt-a__card-title">
          <span class="opt-a__card-label">{{ card.label }}</span>
          <ProfileOptionBadge
            v-if="card.badgeText"
            :text="card.badgeText"
            :active="card.badgeActive"
          />
        </span>
        <span class="opt-a__card-desc">{{ card.desc }}</span>
      </span>
      <van-icon class="opt-a__chevron" name="arrow" size="14" />
    </button>

    <!-- ② 4 个可折叠一级选项栏（单开手风琴：展开一个自动收起其它；默认全部收起） -->
    <ProfileOptionGroupCard
      v-for="group in groups"
      :key="group.key"
      :group="group"
      :open="openKey === group.key"
      @toggle="toggle(group.key)"
    >
      <!-- 二级选项栏：紧凑单列行（缩进小圆点 + 标签 + 右侧值 + ›） -->
      <button
        v-for="opt in group.options"
        :key="opt.key"
        class="opt-a__row"
        :class="{ 'opt-a__row--danger': opt.danger }"
        type="button"
        :data-opt-key="opt.key"
        @click="emit('select', opt.key)"
      >
        <span class="opt-a__dot" />
        <span class="opt-a__row-label">{{ opt.label }}</span>
        <span v-if="opt.value" class="opt-a__row-value">{{ opt.value }}</span>
        <van-icon class="opt-a__chevron" name="arrow" size="12" />
      </button>
    </ProfileOptionGroupCard>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ProfileOptionBadge from '@/pages/user/components/ProfileOptionBadge.vue'
import ProfileOptionGroupCard from '@/pages/user/components/ProfileOptionGroupCard.vue'
import type {
  GroupKey,
  OptionKey,
  ProfileOptionCard,
  ProfileOptionGroup,
} from '@/pages/user/composables/useProfileOptions'

/**
 * 我的页多层选项框 · 手风琴列表（v10 定稿方案 A；200 模拟用户选优胜出：综合 0.8126）
 * - 我的消息 / 邀请有奖：两块独立一级卡（整卡 1 次点击直达）
 * - 个人信息 / 我的权益 / 记录与服务 / 系统设置：4 个可折叠一级选项栏（单开手风琴，默认全部收起，header 带一级副标）
 * - 展开面板内为紧凑单列二级行（缩进 + 小圆点 + 标签 + 右侧值 + ›）
 */
defineProps<{ groups: ProfileOptionGroup[]; cards: ProfileOptionCard[] }>()

const emit = defineEmits<{ (e: 'select', key: OptionKey): void }>()

/** 当前展开的一级栏（单开：null = 全部收起） */
const openKey = ref<GroupKey | null>(null)

function toggle(key: GroupKey): void {
  openKey.value = openKey.value === key ? null : key
}
</script>

<style scoped lang="scss">
.opt-a {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-2);

  // ── 独立一级卡 ──
  &__card {
    display: flex;
    align-items: center;
    gap: var(--app-space-3);
    width: 100%;
    min-height: 68px;
    padding: var(--app-space-3) var(--app-space-4);
    border: none;
    border-radius: var(--app-radius-xl);
    background: var(--app-grad-card);
    box-shadow: var(--app-shadow-card-2);
    text-align: left;
    cursor: pointer;
    transition:
      transform var(--app-dur-press) ease,
      box-shadow var(--app-dur-press) ease;

    &:active {
      transform: scale(0.985);
      box-shadow: var(--app-shadow-card);
    }
  }

  &__card-icon {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 42px;
    height: 42px;
    border-radius: var(--app-radius-lg);
    color: #fff;
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-primary-deep));
    box-shadow: 0 4px 10px rgb(255 107 53 / 22%);
  }

  &__card--invite &__card-icon {
    background: linear-gradient(135deg, #ffc46b 0%, var(--app-color-warning) 100%);
    box-shadow: 0 4px 10px rgb(255 159 67 / 24%);
  }

  &__card-body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  &__card-title {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    min-width: 0;
  }

  &__card-label {
    flex-shrink: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
    white-space: nowrap;
  }

  &__card-desc {
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__chevron {
    flex-shrink: 0;
    color: var(--app-color-text-3);
  }

  // ── 二级面板内的紧凑单列行 ──
  &__row {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;

    // 触控下限：50px@390 → 约 46px@360（≥44px）· 约 41px@320（QA-01 P3）
    min-height: 50px;
    padding: 0 var(--app-space-3) 0 18px;
    border: none;
    background: transparent;
    text-align: left;
    cursor: pointer;

    & + &::before {
      content: '';
      position: absolute;
      top: 0;
      right: var(--app-space-3);
      left: 32px;
      height: 1px;
      background: var(--app-color-border);
    }

    &:active {
      background: var(--app-color-primary-soft);
    }
  }

  &__dot {
    flex-shrink: 0;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--app-color-primary);
    opacity: 0.55;
  }

  &__row-label {
    flex: 1;
    min-width: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__row-value {
    flex-shrink: 0;
    max-width: 46%;
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__row--danger &__row-label,
  &__row--danger &__chevron {
    color: var(--app-color-danger);
  }

  &__row--danger &__dot {
    background: var(--app-color-danger);
  }
}
</style>
