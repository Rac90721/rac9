<template>
  <div class="opt-b">
    <!-- 一级分段 Tabs（6 个一级：我的消息 / 邀请有奖 / 个人信息 / 我的权益 / 记录与服务 / 系统设置） -->
    <div ref="tabsEl" class="opt-b__tabs" role="tablist" aria-label="我的分类">
      <button
        v-for="(tab, index) in tabs"
        :key="tab.key"
        class="opt-b__tab"
        :class="{ 'opt-b__tab--active': activeTab === tab.key }"
        type="button"
        role="tab"
        :data-opt-tab="tab.key"
        :data-opt-tab-active="activeTab === tab.key ? 'true' : 'false'"
        :aria-selected="activeTab === tab.key ? 'true' : 'false'"
        @click="selectTab(tab.key)"
        @keydown="onTabKeydown($event, index)"
      >
        <span class="opt-b__tab-label">{{ tab.label }}</span>
        <span v-if="tab.key === 'message' && unreadCount > 0" class="opt-b__tab-dot">
          {{ unreadCount }}
        </span>
      </button>
    </div>

    <!-- 我的消息 Tab：消息预览卡 + 主按钮直达消息中心 -->
    <div
      v-if="activeTab === 'message' && messageCard"
      class="opt-b__panel"
      role="tabpanel"
      data-opt-tab-panel="message"
    >
      <div class="opt-b__panel-head">
        <span class="opt-b__panel-title">{{ messageCard.label }}</span>
        <ProfileOptionBadge :text="messageCard.badgeText" :active="messageCard.badgeActive" />
      </div>
      <ul v-if="previews.length > 0" class="opt-b__msg-list">
        <li v-for="item in previews" :key="item.id" class="opt-b__msg">
          <span class="opt-b__msg-dot" :class="{ 'opt-b__msg-dot--unread': !item.read }" />
          <span class="opt-b__msg-body">
            <span class="opt-b__msg-title">{{ item.title }}</span>
            <span class="opt-b__msg-text">{{ item.body }}</span>
          </span>
        </li>
      </ul>
      <p v-else class="opt-b__empty">
        <span class="opt-b__empty-title">暂无新消息</span>
        <span class="opt-b__empty-desc">{{ messageCard.desc }}</span>
      </p>
      <button
        class="opt-b__cta"
        type="button"
        data-opt-key="message"
        @click="emit('select', 'message')"
      >
        进入消息中心
      </button>
    </div>

    <!-- 邀请有奖 Tab：邀请福利卡 + 主按钮直达邀请有奖 -->
    <div
      v-else-if="activeTab === 'invite' && inviteCard"
      class="opt-b__panel"
      role="tabpanel"
      data-opt-tab-panel="invite"
    >
      <div class="opt-b__panel-head">
        <span class="opt-b__panel-title">{{ inviteCard.label }}</span>
        <span class="opt-b__panel-note">{{ inviteCard.desc }}</span>
      </div>
      <ol class="opt-b__steps">
        <li class="opt-b__step">
          <span class="opt-b__step-no">1</span>
          <span class="opt-b__step-text">分享邀请链接给同学</span>
        </li>
        <li class="opt-b__step">
          <span class="opt-b__step-no">2</span>
          <span class="opt-b__step-text">好友注册并完成首单</span>
        </li>
        <li class="opt-b__step">
          <span class="opt-b__step-no">3</span>
          <span class="opt-b__step-text">双方各得 3 元券包</span>
        </li>
      </ol>
      <button
        class="opt-b__cta"
        type="button"
        data-opt-key="invite"
        @click="emit('select', 'invite')"
      >
        打开邀请有奖
      </button>
    </div>

    <!-- 4 个分组 Tab：当前 Tab 的二级选项行（v-if 保证 DOM 内只有当前 Tab 的 data-opt-key） -->
    <div
      v-else
      class="opt-b__panel"
      role="tabpanel"
      :data-opt-tab-panel="activeTab"
    >
      <div class="opt-b__panel-head">
        <span class="opt-b__panel-title">{{ activeGroup?.label }}</span>
        <span class="opt-b__panel-note">{{ activeGroup?.summary }}</span>
      </div>
      <div class="opt-b__rows">
        <button
          v-for="opt in activeGroup?.options ?? []"
          :key="opt.key"
          class="opt-b__row"
          :class="{ 'opt-b__row--danger': opt.danger }"
          type="button"
          :data-opt-key="opt.key"
          @click="emit('select', opt.key)"
        >
          <span class="opt-b__row-icon">
            <van-icon :name="opt.icon" size="16" />
          </span>
          <span class="opt-b__row-label">{{ opt.label }}</span>
          <span v-if="opt.value" class="opt-b__row-value">{{ opt.value }}</span>
          <van-icon class="opt-b__chevron" name="arrow" size="12" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import ProfileOptionBadge from '@/pages/user/components/ProfileOptionBadge.vue'
import type {
  MessagePreview,
  OptionKey,
  ProfileOptionCard,
  ProfileOptionGroup,
  TopKey,
} from '@/pages/user/composables/useProfileOptions'

/**
 * 方案 B · 一级分段 Tabs + 二级列表
 * - 顶部一条可横向滑动的分段 Tabs（我的消息 / 邀请有奖 / 个人信息 / 我的权益 / 记录与服务 / 系统设置）
 * - 默认选中「个人信息」；下方只渲染当前一级的内容，二级行无需展开
 * - 我的消息 Tab = 消息预览卡 + 「进入消息中心」CTA；邀请有奖 Tab = 邀请福利卡 + 「打开邀请有奖」CTA
 * - 键盘可操作：← / → 切换 Tab（自动聚焦并滚动居中）
 */
const props = defineProps<{
  groups: ProfileOptionGroup[]
  cards: ProfileOptionCard[]
  previews: MessagePreview[]
  unreadCount: number
}>()

const emit = defineEmits<{ (e: 'select', key: OptionKey): void }>()

interface OptionTab {
  key: TopKey
  label: string
}

/** 一级 Tab 顺序：我的消息 → 邀请有奖 → 个人信息 → 我的权益 → 记录与服务 → 系统设置 */
const tabs = computed<OptionTab[]>(() => [
  { key: 'message', label: cardLabel('message', '我的消息') },
  { key: 'invite', label: cardLabel('invite', '邀请有奖') },
  ...props.groups.map((group) => ({ key: group.key as TopKey, label: group.label })),
])

const activeTab = ref<TopKey>('personal')

const activeGroup = computed<ProfileOptionGroup | null>(
  () => props.groups.find((group) => group.key === activeTab.value) ?? null,
)
const messageCard = computed<ProfileOptionCard | null>(
  () => props.cards.find((card) => card.key === 'message') ?? null,
)
const inviteCard = computed<ProfileOptionCard | null>(
  () => props.cards.find((card) => card.key === 'invite') ?? null,
)

const tabsEl = ref<HTMLElement | null>(null)

function cardLabel(key: 'message' | 'invite', fallback: string): string {
  return props.cards.find((card) => card.key === key)?.label ?? fallback
}

/** 让选中 Tab 在横滑条里居中（不滚动页面） */
function centerTab(key: TopKey): void {
  const el = tabsEl.value
  if (!el) return
  const btn = el.querySelector<HTMLElement>(`[data-opt-tab="${key}"]`)
  if (!btn) return
  const target = btn.offsetLeft - (el.clientWidth - btn.clientWidth) / 2
  el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
}

function selectTab(key: TopKey): void {
  activeTab.value = key
  centerTab(key)
}

/** ← / → 切换相邻 Tab（roving focus） */
function onTabKeydown(event: KeyboardEvent, index: number): void {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
  event.preventDefault()
  const step = event.key === 'ArrowRight' ? 1 : -1
  const next = tabs.value[(index + step + tabs.value.length) % tabs.value.length]
  if (!next) return
  selectTab(next.key)
  void nextTick(() => {
    tabsEl.value?.querySelector<HTMLElement>(`[data-opt-tab="${next.key}"]`)?.focus()
  })
}
</script>

<style scoped lang="scss">
.opt-b {
  display: flex;
  flex-direction: column;
  gap: var(--app-space-2);

  // ── 一级分段 Tabs（可横向滑动） ──
  &__tabs {
    position: relative;
    display: flex;
    gap: 6px;
    padding: 4px;
    border-radius: var(--app-radius-xl);
    background: var(--app-color-primary-soft);
    box-shadow: inset 0 1px 2px rgb(31 35 41 / 5%);
    overflow: auto hidden;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }

  &__tabs::-webkit-scrollbar {
    display: none;
  }

  &__tab {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 4px;
    min-height: 36px;
    padding: 0 var(--app-space-3);
    border: none;
    border-radius: var(--app-radius-pill);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    white-space: nowrap;
    background: transparent;
    cursor: pointer;
    transition:
      color var(--app-dur-press) ease,
      background var(--app-dur-press) ease;
  }

  &__tab--active {
    color: var(--app-color-primary-deep);
    font-weight: var(--app-font-weight-bold);
    background: #fff;
    box-shadow: 0 2px 6px rgb(31 35 41 / 8%);
  }

  &__tab-dot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 15px;
    height: 15px;
    padding: 0 4px;
    border-radius: var(--app-radius-pill);
    color: #fff;
    font-size: 10px;
    font-weight: var(--app-font-weight-bold);
    line-height: 15px;
    background: var(--app-color-danger);
  }

  // ── 内容面板 ──
  &__panel {
    padding: var(--app-space-3) var(--app-space-3) var(--app-space-4);
    border-radius: var(--app-radius-xl);
    background: var(--app-grad-card);
    box-shadow: var(--app-shadow-card-2);
    animation: opt-b-panel-in var(--app-dur-enter) ease;
  }

  &__panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--app-space-2);
    margin-bottom: var(--app-space-2);
    padding: 0 2px;
  }

  &__panel-title {
    flex-shrink: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
    white-space: nowrap;
  }

  &__panel-note {
    min-width: 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  // ── 二级选项行 ──
  &__rows {
    display: flex;
    flex-direction: column;
  }

  &__row {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 52px;
    padding: 0 2px;
    border: none;
    background: transparent;
    text-align: left;
    cursor: pointer;

    & + &::before {
      content: '';
      position: absolute;
      top: 0;
      right: 2px;
      left: 40px;
      height: 1px;
      background: var(--app-color-border);
    }

    &:active {
      background: var(--app-color-primary-soft);
    }
  }

  &__row-icon {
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

  &__row--danger &__row-icon {
    color: var(--app-color-danger);
    background: var(--app-color-danger-soft);
  }

  &__chevron {
    flex-shrink: 0;
    color: var(--app-color-text-3);
  }

  // ── 消息预览 / 邀请福利 ──
  &__msg-list,
  &__steps {
    display: flex;
    flex-direction: column;
    gap: var(--app-space-2);
    margin: 0 0 var(--app-space-3);
    padding: 0;
    list-style: none;
  }

  &__msg {
    display: flex;
    align-items: flex-start;
    gap: var(--app-space-2);
    padding: var(--app-space-2) 10px;
    border-radius: var(--app-radius-lg);
    background: var(--app-bg-warm);
  }

  &__msg-dot {
    flex-shrink: 0;
    width: 6px;
    height: 6px;
    margin-top: 6px;
    border-radius: 50%;
    background: var(--app-color-text-4);
  }

  &__msg-dot--unread {
    background: var(--app-color-danger);
  }

  &__msg-body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__msg-title {
    max-width: 100%;
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-medium);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__msg-text {
    max-width: 100%;
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0 0 var(--app-space-3);
    padding: var(--app-space-4) var(--app-space-3);
    border-radius: var(--app-radius-lg);
    text-align: center;
    background: var(--app-bg-warm);
  }

  &__empty-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-medium);
  }

  &__empty-desc {
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
  }

  &__step {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    padding: var(--app-space-2) 10px;
    border-radius: var(--app-radius-lg);
    background: var(--app-bg-warm);
  }

  &__step-no {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    color: #fff;
    font-size: 10px;
    font-weight: var(--app-font-weight-bold);
    background: linear-gradient(135deg, var(--app-color-primary), var(--app-color-primary-deep));
  }

  &__step-text {
    flex: 1;
    min-width: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  // ── 主 CTA ──
  &__cta {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 44px;
    margin-top: var(--app-space-1);
    border: none;
    border-radius: var(--app-radius-pill);
    color: #fff;
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
    background: var(--app-grad-cta);
    box-shadow: var(--app-shadow-primary);
    cursor: pointer;

    &:active {
      opacity: 0.9;
    }
  }
}

@keyframes opt-b-panel-in {
  0% {
    opacity: 0;
    transform: translateY(-4px);
  }

  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
