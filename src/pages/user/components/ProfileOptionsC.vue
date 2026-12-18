<template>
  <div class="opt-c">
    <!-- ① 独立一级选项：我的消息 / 邀请有奖（两列并排，整卡可点直达） -->
    <div class="opt-c__cards">
      <button
        v-for="card in cards"
        :key="card.key"
        class="opt-c__card"
        :class="`opt-c__card--${card.key}`"
        type="button"
        :data-opt-key="card.key"
        :aria-label="`${card.label}，${card.desc}`"
        @click="emit('select', card.key)"
      >
        <span class="opt-c__card-top">
          <span class="opt-c__card-icon">
            <van-icon :name="card.icon" size="18" />
          </span>
          <van-icon class="opt-c__chevron" name="arrow" size="12" />
        </span>
        <span class="opt-c__card-title">{{ card.label }}</span>
        <ProfileOptionBadge
          v-if="card.key === 'message'"
          :text="card.badgeText"
          :active="card.badgeActive"
        />
        <span v-else class="opt-c__card-desc">{{ card.shortDesc }}</span>
      </button>
    </div>

    <!-- ② 4 个可折叠一级选项栏（单开手风琴；展开为 2 列宫格 tile） -->
    <ProfileOptionGroupCard
      v-for="group in groups"
      :key="group.key"
      :group="group"
      :open="openKey === group.key"
      variant="grid"
      @toggle="toggle(group.key)"
    >
      <div class="opt-c__grid">
        <button
          v-for="opt in group.options"
          :key="opt.key"
          class="opt-c__tile"
          :class="{ 'opt-c__tile--danger': opt.danger }"
          type="button"
          :data-opt-key="opt.key"
          @click="emit('select', opt.key)"
        >
          <span class="opt-c__tile-icon">
            <van-icon :name="opt.icon" size="16" />
          </span>
          <span class="opt-c__tile-body">
            <span class="opt-c__tile-label">{{ opt.label }}</span>
            <span v-if="opt.value" class="opt-c__tile-value">{{ opt.value }}</span>
          </span>
        </button>
      </div>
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
 * 方案 C · 手风琴选项框 + 二级网格
 * - 我的消息 / 邀请有奖：两列并排独立卡（图标 + 标题 + 副标/未读徽标）
 * - 个人信息 / 我的权益 / 记录与服务 / 系统设置：4 个可折叠一级选项栏（单开手风琴，默认全部收起）
 * - 展开面板内为 2 列宫格 tile（图标 + 标签 + 可选小值，触摸区 ≥64px 高）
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
.opt-c {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-2);

  // ── 两块并排独立卡 ──
  &__cards {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--app-space-2);
  }

  &__card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    min-width: 0;
    padding: var(--app-space-3);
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
      transform: scale(0.975);
      box-shadow: var(--app-shadow-card);
    }
  }

  &__card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    margin-bottom: 2px;
  }

  &__card-icon {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 11px;
    color: #fff;
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-primary-deep));
    box-shadow: 0 4px 10px rgb(255 107 53 / 22%);
  }

  &__card--invite &__card-icon {
    background: linear-gradient(135deg, #ffc46b 0%, var(--app-color-warning) 100%);
    box-shadow: 0 4px 10px rgb(255 159 67 / 24%);
  }

  &__card-title {
    max-width: 100%;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__card-desc {
    max-width: 100%;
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

  // ── 二级 2 列宫格 ──
  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--app-space-2);
  }

  &__tile {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    min-width: 0;
    min-height: 64px;
    padding: var(--app-space-2) 10px;
    border: none;
    border-radius: var(--app-radius-lg);
    background: #fff;
    box-shadow: 0 1px 4px rgb(31 35 41 / 6%);
    text-align: left;
    cursor: pointer;
    transition:
      transform var(--app-dur-press) ease,
      background var(--app-dur-press) ease;

    &:active {
      transform: scale(0.975);
      background: var(--app-color-primary-soft);
    }
  }

  &__tile-icon {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: 10px;
    color: var(--app-color-primary-deep);
    background: var(--app-color-primary-soft);
  }

  &__tile-body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }

  &__tile-label {
    max-width: 100%;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__tile-value {
    max-width: 100%;
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__tile--danger &__tile-icon {
    color: var(--app-color-danger);
    background: var(--app-color-danger-soft);
  }

  &__tile--danger &__tile-label {
    color: var(--app-color-danger);
  }
}
</style>
