<template>
  <div class="user-page">
    <!-- ① 身份卡（主题渐变头图：随主题切换，var(--app-grad-hero)） -->
    <div class="user-page__profile-card" role="button" @click="goProfileEdit">
      <div class="user-page__profile-glow" />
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
        <span class="user-page__asset-num">{{ group.myRooms.length }}</span>
        <span class="user-page__asset-label">拼单</span>
      </button>
    </div>

    <!-- ③ 会员 · 等级卡 -->
    <div class="user-page__member">
      <button class="user-page__level-card" type="button" @click="go('/student/level')">
        <div class="user-page__level-head">
          <span class="user-page__level-badge">LV.{{ progress.level }}</span>
          <span class="user-page__level-name">{{ progress.name }}</span>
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
        <van-icon name="arrow" size="12" color="var(--app-color-text-4)" />
      </button>
    </div>

    <!-- ④ 功能列表（分组行：全部入口可达） -->
    <div class="user-page__list">
      <van-cell-group inset class="user-page__group">
        <van-cell title="我的订单" icon="orders-o" is-link @click="go('/student/orders')" />
        <van-cell title="我的地址" icon="location-o" is-link @click="go('/student/user/address-list')" />
        <van-cell title="我的优惠券" icon="coupon-o" is-link @click="go('/student/user/coupons')" />
        <van-cell title="我的足迹" icon="underway-o" is-link @click="go('/student/history')" />
        <van-cell title="我的拼单" icon="friends-o" is-link @click="go('/student/group')" />
        <van-cell title="口味偏好" icon="fire-o" is-link @click="go('/student/user/preference')" />
        <van-cell title="快捷短语" icon="edit" is-link @click="go('/student/user/phrases')" />
        <van-cell title="我的徽章" icon="medal-o" is-link @click="badgeSheetShow = true">
          <template #value>
            <span class="user-page__cell-value">已点亮 {{ badgeStore.unlockedCount }}/{{ badgeStore.badges.length }}</span>
          </template>
        </van-cell>
        <van-cell title="主题装扮" icon="brush-o" is-link @click="themeSheetShow = true">
          <template #value>
            <span class="user-page__cell-value">{{ themeName }}</span>
          </template>
        </van-cell>
      </van-cell-group>

      <van-cell-group inset class="user-page__group">
        <van-cell title="会员中心" icon="diamond-o" is-link @click="go('/student/user/membership')">
          <template #value>
            <span class="user-page__cell-value">¥30/月</span>
          </template>
        </van-cell>
        <van-cell title="服务工单" icon="service-o" is-link @click="go('/student/support-ticket')" />
        <van-cell title="智能客服" icon="chat-o" is-link @click="go('/student/chat')" />
        <van-cell title="消息中心" icon="chat-o" is-link @click="go('/student/message-center')" />
        <van-cell title="邀请有奖" icon="gift-o" is-link @click="go('/student/invite')" />
        <van-cell title="晒单广场" icon="photo-o" is-link @click="go('/student/review-square')" />
        <van-cell title="设置" icon="setting-o" is-link @click="settingsSheetShow = true" />
      </van-cell-group>

      <div class="user-page__logout">
        <van-button plain round block type="danger" size="small" @click="onLogout">退出登录</van-button>
      </div>
      <p class="user-page__version">rac9 v{{ appVersion }} · Mock 演示版（等级/退货/客服为本地演示数据）</p>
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
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useUserStore } from '@/store/user'
import { useCartStore } from '@/store/cart'
import { useMembershipStore } from '@/store/membership'
import { useRequest } from '@/api/useRequest'
import { getCoupons } from '@/api/coupon'
import { useMessageStore } from '@/store/message'
import { useBadgeStore } from '@/store/badge'
import { useThemeStore } from '@/store/theme'
import { useLevelStore } from '@/store/level'
import { useReturnStore } from '@/store/return'
import { useGroupStore } from '@/store/group'
import { useHistoryStore } from '@/store/history'
import UserAvatar from '@/components/common/UserAvatar.vue'
import { THEME_LIST } from '@/utils/theme'

const router = useRouter()
const userStore = useUserStore()
const messageStore = useMessageStore()
const badgeStore = useBadgeStore()
const themeStore = useThemeStore()
const levelStore = useLevelStore()
const returnStore = useReturnStore()
const group = useGroupStore()
const historyStore = useHistoryStore()
const cart = useCartStore()
const membership = useMembershipStore()

// ---------- v6：等级进度（我的页徽章 + 进度条） ----------
const progress = computed(() => levelStore.progress)
const returnCount = computed(() => returnStore.records.length)

// ---------- 主题切换弹层 ----------
const themeSheetShow = ref(false)
const themeName = computed(
  () => THEME_LIST.find((t) => t.id === themeStore.themeId)?.name ?? '活力橙',
)

function onThemePick(action: { id?: string }): void {
  const id = action.id as 'orange' | 'green' | 'blue'
  if (id) themeStore.applyTheme(id)
  themeSheetShow.value = false
}

const themeActions = computed(() =>
  THEME_LIST.map((t) => ({ name: t.name, id: t.id, subname: t.colors.primary })),
)

// ---------- 弹层：徽章 / 设置 / 客服 ----------
const badgeSheetShow = ref(false)
const settingsSheetShow = ref(false)

function onResetDemo(): void {
  levelStore.reset()
  returnStore.reset()
  themeStore.applyTheme('orange')
  settingsSheetShow.value = false
  showToast('已重置演示数据')
}

// ---------- 数据加载 ----------
const { data: couponsData, run: loadCoupons } = useRequest(getCoupons, { manual: true })
const couponCount = computed(() => (couponsData.value?.coupons ?? []).length)
const historyCount = computed(() => historyStore.shops.length)

onMounted(() => {
  messageStore.loadForCurrentUser()
  group.initSync()
  levelStore.load()
  returnStore.reload()
  membership.load()
  void loadCoupons(undefined, { silent: true })
})

const nickname = computed(() => userStore.userInfo?.nickname || '同学')
const studentNo = computed(() => userStore.userInfo?.studentNo ?? '--')
const bio = computed(() => userStore.userInfo?.bio ?? '')

function goProfileEdit(): void {
  void router.push('/student/user/profile-edit')
}

const appVersion = '6.0.0'

function go(path: string): void {
  void router.push(path)
}

async function onLogout(): Promise<void> {
  try {
    await showConfirmDialog({
      title: '退出登录',
      message: '确定退出当前账号吗？',
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return
  }
  userStore.clear()
  cart.clear()
  showToast('已退出登录')
  void router.replace('/login')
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

  &__profile-glow {
    position: absolute;
    top: -50px;
    right: -30px;
    width: 170px;
    height: 170px;
    border-radius: 50%;
    background: radial-gradient(circle, rgb(255 255 255 / 32%), transparent 70%);
    pointer-events: none;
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
    color: var(--app-color-text-3);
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
    background: transparent;
    text-align: left;
    cursor: pointer;
  }

  &__level-head {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    margin-bottom: var(--app-space-2);
  }

  &__level-badge {
    padding: 1px 8px;
    border-radius: var(--app-radius-sm);
    color: #fff;
    font-size: var(--app-font-xs);
    font-weight: var(--app-font-weight-bold);
    background: var(--app-gradient-primary);
  }

  &__level-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__level-gap {
    margin-left: auto;
    color: var(--app-color-text-3);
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
    color: var(--app-color-text-3);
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

  // ④ 功能列表
  &__list {
    margin-top: var(--app-space-3);
  }

  &__group {
    margin-top: var(--app-space-2);

    :deep(.van-cell) {
      padding: 11px var(--app-space-4);
    }
  }

  &__cell-value {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__logout {
    margin: var(--app-space-5) var(--app-space-4) 0;
  }

  &__version {
    margin: var(--app-space-3) 0 0;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-align: center;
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
    color: var(--app-color-text-3);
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
    color: var(--app-color-text-4);
    font-size: 10px;
  }
}
</style>
