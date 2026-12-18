<template>
  <div class="user-page" :data-scheme="scheme">
    <!-- ① 身份卡（主题渐变头图：随主题切换，var(--app-grad-hero)） -->
    <div class="user-page__profile-card" role="button" @click="goProfileEdit">
      <div class="user-page__avatar">
        <UserAvatar :avatar="userStore.userInfo?.avatar" :nickname="nickname" :size="52" />
      </div>
      <div class="user-page__profile-info">
        <div class="user-page__nickname">{{ nickname }}</div>
        <div v-if="bio" class="user-page__bio">{{ bio }}</div>
        <div class="user-page__profile-meta">
          <span class="user-page__level">LV.{{ progress.level }} {{ progress.name }}</span>
          <span class="user-page__student-no">学号 {{ studentNo }}</span>
        </div>
      </div>
      <van-icon name="edit" size="16" color="rgba(255,255,255,0.9)" />
    </div>

    <!-- ② 核心资产（4 数字格：券 / 足迹 / 经验 / 拼单） -->
    <div class="user-page__assets">
      <button class="user-page__asset" type="button" @click="go('/student/user/coupons')">
        <span class="user-page__asset-num">{{ couponCount }}</span>
        <span class="user-page__asset-label">神券</span>
      </button>
      <button class="user-page__asset" type="button" @click="go('/student/history')">
        <span class="user-page__asset-num">{{ historyCount }}</span>
        <span class="user-page__asset-label">足迹</span>
      </button>
      <button class="user-page__asset" type="button" @click="go('/student/level')">
        <span class="user-page__asset-num">{{ progress.exp }}</span>
        <span class="user-page__asset-label">经验</span>
      </button>
      <button class="user-page__asset" type="button" @click="go('/student/group')">
        <span class="user-page__asset-num">{{ groupCount }}</span>
        <span class="user-page__asset-label">拼单</span>
      </button>
    </div>

    <!-- ③ 会员 · 等级卡 -->
    <div class="user-page__member">
      <button class="user-page__level-card" type="button" @click="go('/student/level')">
        <div class="user-page__level-head">
          <span class="user-page__level-name">LV.{{ progress.level }} {{ progress.name }}</span>
          <span class="user-page__level-gap">
            {{ progress.maxed ? '已满级' : `还差 ${progress.toNext} 经验升 LV${progress.level + 1}` }}
          </span>
        </div>
        <div class="user-page__level-bar">
          <div class="user-page__level-fill" :style="{ width: `${progress.percent}%` }" />
        </div>
        <div class="user-page__level-rule">规则：每消费 1 元 = 10 经验</div>
      </button>
      <button class="user-page__member-row" type="button" @click="go('/student/user/membership')">
        <span class="user-page__member-title">校园外卖会员</span>
        <span class="user-page__member-price">¥30/月</span>
      </button>
    </div>

    <!-- ④ 多层选项框（v10 三方案原型：scheme=A 手风琴 / B 一级 Tabs / C 手风琴网格） -->
    <div class="user-page__list">
      <ProfileOptionsA v-if="scheme === 'A'" :groups="groups" :cards="cards" @select="runOption" />
      <ProfileOptionsB
        v-else-if="scheme === 'B'"
        :groups="groups"
        :cards="cards"
        :previews="previews"
        :unread-count="unreadCount"
        @select="runOption"
      />
      <ProfileOptionsC v-else :groups="groups" :cards="cards" @select="runOption" />

      <p class="user-page__version">rac9 v{{ appVersion }} · Mock 演示版（等级/退货/客服为本地演示数据）</p>

      <!-- 阶段 1：三方案原型切换开关（模拟测评 / E2E 用；阶段 2 锁定最佳方案后移除） -->
      <div class="user-page__scheme-switch" role="group" aria-label="原型方案切换">
        <button
          v-for="item in SCHEME_SWITCH"
          :key="item.key"
          class="user-page__scheme-btn"
          :class="{ 'user-page__scheme-btn--active': scheme === item.key }"
          type="button"
          :data-scheme-switch="item.key"
          :aria-pressed="scheme === item.key ? 'true' : 'false'"
          @click="switchScheme(item.key)"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <!-- 我的徽章弹层 -->
    <van-popup v-model:show="badgeSheetShow" position="bottom" round>
      <div class="user-page__sheet">
        <div class="user-page__sheet-head">
          <span class="user-page__sheet-title">我的徽章</span>
          <span class="user-page__sheet-meta">已点亮 {{ badgeStore.unlockedCount }}/{{ badgeStore.badges.length }}</span>
        </div>
        <div class="user-page__badges-grid">
          <div
            v-for="badge in badgeStore.badges"
            :key="badge.key"
            class="user-page__badge"
            :class="{ 'user-page__badge--locked': !badge.unlocked }"
          >
            <span class="user-page__badge-icon">{{ badge.unlocked ? '🏅' : '🔒' }}</span>
            <span class="user-page__badge-name">{{ badge.name }}</span>
            <span class="user-page__badge-progress">
              {{ Math.min(badge.progress, badge.target) }}/{{ badge.target }}
            </span>
          </div>
        </div>
      </div>
    </van-popup>

    <!-- 主题切换弹层 -->
    <van-action-sheet
      v-model:show="themeSheetShow"
      :actions="themeActions"
      cancel-text="取消"
      description="选择主题色"
      @select="onThemePick"
    />

    <!-- 设置弹层（v6：重置演示数据） -->
    <van-popup v-model:show="settingsSheetShow" position="bottom" round>
      <div class="user-page__sheet">
        <div class="user-page__sheet-head">
          <span class="user-page__sheet-title">设置</span>
          <span class="user-page__sheet-meta">版本 v{{ appVersion }}</span>
        </div>
        <van-cell-group inset>
          <van-cell title="当前主题" :value="themeName" />
          <van-cell title="等级经验" :value="`LV${progress.level} · ${progress.exp} 经验`" />
          <van-cell title="退货记录" :value="`${returnCount} 条（本地演示）`" />
        </van-cell-group>
        <div class="user-page__sheet-actions">
          <van-button plain round block type="warning" size="small" @click="onResetDemo">
            重置演示数据（等级 / 退货 / 主题）
          </van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/store/user'
import { useMembershipStore } from '@/store/membership'
import { useRequest } from '@/api/useRequest'
import { getCoupons } from '@/api/coupon'
import { useMessageStore } from '@/store/message'
import { useBadgeStore } from '@/store/badge'
import { useLevelStore } from '@/store/level'
import { useReturnStore } from '@/store/return'
import { useGroupStore } from '@/store/group'
import UserAvatar from '@/components/common/UserAvatar.vue'
import { useProfileOptions, type SchemeKey } from '@/pages/user/composables/useProfileOptions'
import ProfileOptionsA from '@/pages/user/components/ProfileOptionsA.vue'
import ProfileOptionsB from '@/pages/user/components/ProfileOptionsB.vue'
import ProfileOptionsC from '@/pages/user/components/ProfileOptionsC.vue'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const messageStore = useMessageStore()
const badgeStore = useBadgeStore()
const levelStore = useLevelStore()
const returnStore = useReturnStore()
const group = useGroupStore()
const membership = useMembershipStore()

// ---------- 数据加载：券（选项「我的优惠券」张数 + 资产格「神券」共用） ----------
const { data: couponsData, run: loadCoupons } = useRequest(getCoupons, { manual: true })
const couponCount = computed(() => (couponsData.value?.coupons ?? []).length)

// ---------- v10：多层选项框模型（分组 / 成员 / 值 / 弹层 / 退出统一在 useProfileOptions） ----------
const {
  groups,
  cards,
  previews,
  unreadCount,
  progress,
  returnCount,
  historyCount,
  groupCount,
  themeName,
  themeActions,
  badgeSheetShow,
  themeSheetShow,
  settingsSheetShow,
  runOption,
  onThemePick,
  onResetDemo,
} = useProfileOptions(couponCount)

/** 弹层 Esc 关闭（键盘可达性 + 自动化逐项点击复位） */
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  badgeSheetShow.value = false
  settingsSheetShow.value = false
  themeSheetShow.value = false
}

onMounted(() => {
  messageStore.loadForCurrentUser()
  group.initSync()
  levelStore.load()
  returnStore.reload()
  membership.load()
  void loadCoupons(undefined, { silent: true })
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})

const nickname = computed(() => userStore.userInfo?.nickname || '同学')
const studentNo = computed(() => userStore.userInfo?.studentNo ?? '--')
const bio = computed(() => userStore.userInfo?.bio ?? '')

function goProfileEdit(): void {
  void router.push('/student/user/profile-edit')
}

const appVersion = '9.0.0'

function go(path: string): void {
  void router.push(path)
}

// ---------- v10：三方案原型切换（scheme=A|B|C，无效回落 A；读 route.query，setup 内响应式） ----------
const SCHEME_KEYS: readonly string[] = ['A', 'B', 'C']
const SCHEME_SWITCH: readonly { key: SchemeKey; label: string }[] = [
  { key: 'A', label: '方案A 手风琴' },
  { key: 'B', label: '方案B 选项卡' },
  { key: 'C', label: '方案C 网格' },
]

/** 当前方案（query.scheme 无效时默认 A） */
const scheme = computed<SchemeKey>(() => {
  const raw = String(route.query.scheme ?? '').toUpperCase()
  return SCHEME_KEYS.includes(raw) ? (raw as SchemeKey) : 'A'
})

/** 原型切换：只改 query，不离开当前页 */
function switchScheme(next: SchemeKey): void {
  if (next === scheme.value) return
  void router.replace({ path: route.path, query: { ...route.query, scheme: next } })
}
</script>

<style scoped lang="scss">
.user-page {
  min-height: 100vh;
  padding-bottom: calc(72px + var(--app-safe-bottom));
  background: linear-gradient(180deg, #ffe3c8 0%, #ffeddc 42%, #fff6ec 100%);

  // ① 身份卡：头图用主题渐变（三主题 computed 互异）
  &__profile-card {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 172px;
    padding: var(--app-space-6) var(--app-space-4);
    border-radius: 0 0 var(--app-radius-xl) var(--app-radius-xl);
    background: var(--app-grad-hero);
    overflow: hidden;
    cursor: pointer;
  }

  &__avatar {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    margin-right: var(--app-space-3);
    border: 2px solid rgb(255 255 255 / 65%);
    border-radius: 50%;
    background: rgb(255 255 255 / 22%);
  }

  &__profile-info {
    flex: 1;
    min-width: 0;
  }

  &__nickname {
    color: #fff;
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__bio {
    max-width: 220px;
    margin-top: 2px;
    color: rgb(255 255 255 / 85%);
    font-size: var(--app-font-xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__profile-meta {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    margin-top: 4px;
  }

  &__level {
    padding: 1px 8px;
    border-radius: var(--app-radius-pill);
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-xs);
    font-weight: var(--app-font-weight-medium);
    background: rgb(255 255 255 / 88%);
  }

  &__student-no {
    color: rgb(255 255 255 / 85%);
    font-size: var(--app-font-xs);
  }

  // ② 核心资产 4 格
  &__assets {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    margin: var(--app-space-3) var(--app-space-3) 0;
    padding: var(--app-space-3) 0;
    border-radius: var(--app-radius-xl);
    background: linear-gradient(135deg, #ffd5b2 0%, #ffe6cf 100%);
    box-shadow: var(--app-shadow-card-2);
  }

  &__asset {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    border: none;
    background: transparent;
    cursor: pointer;
  }

  &__asset-num {
    color: var(--app-color-text-title);
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
    font-variant-numeric: tabular-nums;
  }

  &__asset-label {
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
  }

  // ③ 会员 · 等级卡
  &__member {
    margin: var(--app-space-3) var(--app-space-3) 0;
    border-radius: var(--app-radius-xl);
    background: linear-gradient(135deg, #ffdcbd 0%, #fed 100%);
    box-shadow: var(--app-shadow-card-2);
    overflow: hidden;
  }

  &__level-card {
    display: block;
    width: 100%;
    padding: var(--app-space-4);
    border: none;

    // 透明渐变（K17 卡片渐变覆盖口径；视觉沿用外层会员·等级卡暖色底）
    background: linear-gradient(180deg, rgb(255 255 255 / 0%) 0%, rgb(255 255 255 / 0%) 100%);
    text-align: left;
    cursor: pointer;
  }

  &__level-head {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    margin-bottom: var(--app-space-2);
  }

  &__level-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__level-gap {
    margin-left: auto;
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
  }

  &__level-bar {
    height: 6px;
    margin-bottom: var(--app-space-2);
    border-radius: var(--app-radius-pill);
    background: var(--app-color-primary-soft);
    overflow: hidden;
  }

  &__level-fill {
    height: 100%;
    border-radius: var(--app-radius-pill);
    background: var(--app-gradient-primary);
    transition: width 0.4s ease;
  }

  &__level-rule {
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
  }

  &__member-row {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    width: 100%;
    padding: var(--app-space-3) var(--app-space-4);
    border: none;
    border-top: 1px solid var(--app-color-border);
    background: transparent;
    cursor: pointer;
  }

  &__member-title {
    flex: 1;
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    text-align: left;
  }

  &__member-price {
    color: var(--app-color-price);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-bold);
  }

  // ④ 多层选项框（v10：三方案共用容器，内部形态由各自方案组件决定）
  &__list {
    display: flex;
    flex-direction: column;
    gap: var(--app-space-2);
    margin: var(--app-space-3) var(--app-space-3) 0;
  }

  &__version {
    margin: var(--app-space-2) 0 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
    text-align: center;
  }

  // 阶段 1：三方案原型切换开关（虚线描边弱化，不抢业务入口视觉）
  &__scheme-switch {
    display: flex;
    gap: 6px;
  }

  &__scheme-btn {
    flex: 1;
    min-width: 0;
    min-height: 30px;
    padding: 0 4px;
    border: 1px dashed var(--app-color-border);
    border-radius: var(--app-radius-pill);
    color: var(--app-color-text-3);
    font-size: 10px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    background: rgb(255 255 255 / 55%);
    cursor: pointer;

    &--active {
      border-style: solid;
      border-color: var(--app-color-primary);
      color: var(--app-color-primary-deep);
      font-weight: var(--app-font-weight-medium);
      background: var(--app-color-primary-soft);
    }
  }

  &__sheet {
    padding: var(--app-space-4) var(--app-space-3);
    padding-bottom: calc(var(--app-space-6) + var(--app-safe-bottom));
  }

  &__sheet-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
    padding: 0 var(--app-space-2);
  }

  &__sheet-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__sheet-meta {
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
  }

  &__sheet-actions {
    margin-top: var(--app-space-4);
    padding: 0 var(--app-space-2);
  }

  &__badges-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--app-space-2);
  }

  &__badge {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--app-space-3) var(--app-space-1);
    border-radius: var(--app-radius-lg);
    background: var(--app-color-bg-page);

    &--locked {
      filter: grayscale(0.9);
      opacity: 0.65;
    }
  }

  &__badge-icon {
    font-size: 20px;
  }

  &__badge-name {
    margin-top: 2px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-xs);
  }

  &__badge-progress {
    color: var(--app-color-text-3);
    font-size: 10px;
  }
}
</style>
