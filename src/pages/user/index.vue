<template>
  <div class="user-page">
    <!-- 顶部渐变用户卡（v4.1 P1：资料头像/昵称/签名/背景，点击进编辑页） -->
    <div
      class="user-page__profile-card"
      :style="{ background: profileBackground }"
      role="button"
      @click="goProfileEdit"
    >
      <div class="user-page__profile-glow" />
      <div class="user-page__avatar">
        <UserAvatar :avatar="userStore.userInfo?.avatar" :nickname="nickname" :size="56" />
      </div>
      <div class="user-page__profile-info">
        <div class="user-page__nickname">{{ nickname }}</div>
        <div v-if="bio" class="user-page__bio">{{ bio }}</div>
        <div class="user-page__profile-meta">
          <span class="user-page__level">LV.3 资深干饭人</span>
          <span class="user-page__student-no">学号 {{ studentNo }}</span>
        </div>
      </div>
      <van-icon name="edit" size="18" color="rgba(255,255,255,0.9)" />
    </div>

    <!-- 8 宫格功能入口 -->
    <div class="user-page__grid">
      <div v-for="entry in GRID_ENTRIES" :key="entry.key" class="user-page__grid-item" role="button" @click="entry.onClick()">
        <span class="user-page__grid-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <!-- 我的地址 -->
            <g v-if="entry.key === 'address'">
              <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </g>
            <!-- 我的评价 -->
            <g v-else-if="entry.key === 'review'">
              <path d="M12 3l2.7 5.6 6.3.8-4.6 4.4 1.2 6.2-5.6-3-5.6 3 1.2-6.2L3 9.4l6.3-.8L12 3z" />
            </g>
            <!-- 我的足迹 -->
            <g v-else-if="entry.key === 'footprint'">
              <circle cx="12" cy="12" r="8" />
              <path d="M12 4v4M4 12h4M20 12h-4M12 20v-4" opacity=".6" />
              <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
            </g>
            <!-- 发票助手 -->
            <g v-else-if="entry.key === 'invoice'">
              <rect x="5" y="4" width="14" height="16" rx="2" />
              <path d="M9 8.5h6M9 12h6M9 15.5h4" />
            </g>
            <!-- 优惠券 -->
            <g v-else-if="entry.key === 'coupon'">
              <rect x="3" y="6" width="18" height="12" rx="2" />
              <path d="M3 11h4l1.5 2 2-3 1.5 1.5L14 9l1.5 2H21" />
            </g>
            <!-- 会员 -->
            <g v-else-if="entry.key === 'membership'">
              <path d="M4 9l2.5 2L9 7l3 3 3-3 2.5 3L20 7v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V9z" opacity=".85" />
              <path d="M12 4.5v3" />
            </g>
            <!-- 售后 -->
            <g v-else-if="entry.key === 'aftersale'">
              <path d="M12 3a9 9 0 0 1 9 9 8 8 0 0 1-1 4l1.5 3-3.5-.8A9 9 0 1 1 12 3z" />
            </g>
            <!-- 客服 -->
            <g v-else>
              <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6z" opacity=".9" transform="translate(2 -2) scale(0.9)" />
              <path d="M8 9h8M8 13h5" />
            </g>
          </svg>
        </span>
        <span class="user-page__grid-text">{{ entry.text }}</span>
      </div>
    </div>

    <!-- v4.1 P3：成就徽章（已点亮彩色 + 未点亮置灰 + 进度条） -->
    <div class="user-page__badges">
      <div class="user-page__badges-head">
        <span class="user-page__badges-title">我的成就</span>
        <span class="user-page__badges-count">已点亮 {{ badgeStore.unlockedCount }}/{{ badgeStore.badges.length }}</span>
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
          <span class="user-page__badge-progress">{{ Math.min(badge.progress, badge.target) }}/{{ badge.target }}</span>
          <div class="user-page__badge-bar">
            <div
              class="user-page__badge-fill"
              :style="{ width: `${Math.min(100, Math.round((badge.progress / badge.target) * 100))}%` }"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- 我的服务 -->
    <van-cell-group inset title="我的服务" class="user-page__group">
      <van-cell title="我的订单" icon="orders-o" is-link @click="goOrders" />
      <van-cell title="消息中心" icon="chat-o" is-link @click="goMessages">
        <template #value>
          <van-badge v-if="messageStore.unreadCount > 0" :content="messageStore.unreadCount" max="99" />
        </template>
      </van-cell>
      <van-cell title="口味偏好" icon="fire-o" is-link @click="goPreference" />
      <van-cell title="快捷短语" icon="edit" is-link @click="goPhrases" />
      <van-cell title="主题装扮" icon="brush-o" is-link @click="themeSheetShow = true">
        <template #value>
          <span class="user-page__theme-value">{{ themeName }}</span>
        </template>
      </van-cell>
      <van-cell title="联系客服" icon="service-o" is-link @click="onContact" />
      <van-cell title="帮助与反馈" icon="question-o" is-link @click="onContact" />
    </van-cell-group>

    <!-- 更多推荐 -->
    <van-cell-group inset title="更多推荐" class="user-page__group">
      <van-cell title="宿舍拼单" icon="friends-o" is-link @click="goGroupHistory" />
      <van-cell title="邀请有奖" icon="gift-o" is-link @click="goInvite" />
      <van-cell title="晒单广场" icon="photo-o" is-link @click="goReviewSquare" />
      <van-cell title="校园卡充值（敬请期待）" icon="gold-coin-o" />
    </van-cell-group>

    <!-- 退出登录 -->
    <div class="user-page__logout">
      <van-button plain round block type="danger" @click="onLogout">退出登录</van-button>
    </div>

    <!-- v5：版本可见（US-15） -->
    <p class="user-page__version">rac9 v{{ appVersion }} · Mock 演示版</p>

    <!-- 客服通道弹层（批次 4：GET /support 真实数据；失败降级空态可取消） -->
    <van-action-sheet
      v-model:show="contactSheetShow"
      :actions="supportActions"
      :loading="supportLoading"
      cancel-text="取消"
      description="客服通道"
      @select="onSupportSelect"
    />

    <!-- 主题切换弹层（v4.1 P3：3 套主题色，全局 CSS 变量即时生效） -->
    <van-action-sheet
      v-model:show="themeSheetShow"
      :actions="themeActions"
      cancel-text="取消"
      description="选择主题色"
      @select="onThemePick"
    />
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
import { getSupportInfo } from '@/api/support'
import { useMessageStore } from '@/store/message'
import { useBadgeStore } from '@/store/badge'
import { useThemeStore } from '@/store/theme'
import UserAvatar from '@/components/common/UserAvatar.vue'
import { PROFILE_BACKGROUNDS } from '@/constants/profile-assets'
import { THEME_LIST } from '@/utils/theme'

const router = useRouter()
const userStore = useUserStore()
const messageStore = useMessageStore()
const badgeStore = useBadgeStore()
const themeStore = useThemeStore()

// ---------- v4.1 P3：主题切换弹层 ----------
const themeSheetShow = ref(false)
const themeName = computed(
  () => THEME_LIST.find((t) => t.id === themeStore.themeId)?.name ?? '活力橙',
)

function onThemePick(action: { id?: string }): void {
  const id = action.id as 'orange' | 'green' | 'blue'
  if (id) themeStore.applyTheme(id)
  themeSheetShow.value = false
}

/** 主题选项（名称 + 色点，actions 支持 subname 展示色值） */
const themeActions = computed(() =>
  THEME_LIST.map((t) => ({ name: t.name, id: t.id, subname: t.colors.primary })),
)

// 进入个人中心即装载消息（红点角标数据源）
onMounted(() => {
  messageStore.loadForCurrentUser()
})
const cart = useCartStore()
const membership = useMembershipStore()

const nickname = computed(() => userStore.userInfo?.nickname || '同学')
const studentNo = computed(() => userStore.userInfo?.studentNo ?? '--')
const bio = computed(() => userStore.userInfo?.bio ?? '')
const profileBackground = computed(() => {
  const id = userStore.userInfo?.homeBackgroundId ?? 'bg-1'
  return PROFILE_BACKGROUNDS[id] ?? PROFILE_BACKGROUNDS['bg-1']!
})

function goProfileEdit(): void {
  void router.push('/student/user/profile-edit')
}

/** v5：版本号（与 package.json 的 version 保持同步；我的页底部可见） */
const appVersion = '5.0.0'

interface GridEntry {
  key: string
  text: string
  onClick: () => void
}

const GRID_ENTRIES: GridEntry[] = [
  { key: 'address', text: '我的地址', onClick: () => go('/student/user/address-list') },
  { key: 'review', text: '我的评价', onClick: () => go('/student/orders') },
  { key: 'footprint', text: '我的足迹', onClick: () => go('/student/history') },
  { key: 'invoice', text: '发票助手', onClick: () => comingSoon('发票助手') },
  { key: 'coupon', text: '优惠券', onClick: () => go('/student/user/coupons') },
  { key: 'membership', text: '会员', onClick: () => go('/student/user/membership') },
  { key: 'aftersale', text: '售后服务', onClick: () => go('/student/orders') },
  { key: 'service', text: '联系客服', onClick: () => onContact() },
]

function go(path: string): void {
  void router.push(path)
}

function comingSoon(name: string): void {
  showToast(`${name}功能建设中，敬请期待`)
}

function goOrders(): void {
  void router.push('/student/orders')
}

function goMessages(): void {
  void router.push('/student/message-center')
}

function goPreference(): void {
  void router.push('/student/user/preference')
}

function goPhrases(): void {
  void router.push('/student/user/phrases')
}

function goGroupHistory(): void {
  void router.push('/student/group-history')
}

function goInvite(): void {
  void router.push('/student/invite')
}

function goReviewSquare(): void {
  void router.push('/student/review-square')
}

// ---------- 客服（批次 4：GET /support 匿名可访问；失败降级提示） ----------
const contactSheetShow = ref(false)
const { data: supportData, loading: supportLoading, run: loadSupport } = useRequest(getSupportInfo, { manual: true })

const supportActions = computed(() => {
  const info = supportData.value
  if (!info) return []
  const actions: Array<{ name: string; value: string; type: string }> = []
  if (info.phone) actions.push({ name: `客服电话 ${info.phone}`, value: info.phone, type: 'PHONE' })
  for (const channel of info.channels ?? []) {
    actions.push({ name: `${channelLabel(channel.type)}：${channel.value}`, value: channel.value, type: channel.type })
  }
  return actions
})

/** 渠道类型中文文案（未知类型原样展示） */
function channelLabel(type: string): string {
  const map: Record<string, string> = { PHONE: '电话', QQ: 'QQ', WECHAT: '微信', EMAIL: '邮箱' }
  return map[type] ?? type
}

async function onContact(): Promise<void> {
  contactSheetShow.value = true
  if (!supportData.value) {
    await loadSupport(undefined, { silent: true })
  }
}

function onSupportSelect(action: { name: string; value: string; type: string }): void {
  contactSheetShow.value = false
  if (action.type === 'PHONE') {
    window.location.href = `tel:${action.value}`
    return
  }
  void navigator.clipboard?.writeText(action.value).then(() => {
    showToast('已复制到剪贴板')
  })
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

void membership.load()
</script>

<style scoped lang="scss">
.user-page {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  // 顶部渐变用户卡
  &__profile-card {
    position: relative;
    display: flex;
    align-items: center;
    padding: var(--app-space-6) var(--app-space-4) var(--app-space-5);
    background: linear-gradient(135deg, #ff6b35 0%, #ff9f43 70%, #ffc46b 100%);
    overflow: hidden;
  }

  &__profile-glow {
    position: absolute;
    top: -50px;
    right: -30px;
    width: 180px;
    height: 180px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.3), transparent 70%);
  }

  &__avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 58px;
    height: 58px;
    margin-right: var(--app-space-3);
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.25);
    border: 2px solid rgba(255, 255, 255, 0.6);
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
    color: rgba(255, 255, 255, 0.85);
    font-size: var(--app-font-xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__theme-value {
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
  }

  // v4.1 P3：成就徽章
  &__badges {
    padding: var(--app-space-3) var(--app-space-4) 0;
  }

  &__badges-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__badges-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__badges-count {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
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
    padding: var(--app-space-3) var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);

    &--locked {
      filter: grayscale(0.9);
      opacity: 0.7;
    }
  }

  &__badge-icon {
    font-size: 22px;
  }

  &__badge-name {
    margin-top: 2px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-xs);
    font-weight: var(--app-font-weight-medium);
    white-space: nowrap;
  }

  &__badge-progress {
    margin-top: 1px;
    color: var(--app-color-text-4);
    font-size: 10px;
  }

  &__badge-bar {
    width: 100%;
    height: 3px;
    margin-top: 4px;
    border-radius: 2px;
    background: var(--app-color-bg-page);
    overflow: hidden;
  }

  &__badge-fill {
    height: 100%;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--app-color-price), var(--app-color-primary));
  }

  &__profile-meta {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    margin-top: 4px;
  }

  &__level {
    padding: 1px 8px;
    border-radius: var(--app-radius-sm);
    color: #7a4a10;
    font-size: var(--app-font-xs);
    background: linear-gradient(90deg, #ffd796, #f7e7d0);
  }

  &__student-no {
    color: rgba(255, 255, 255, 0.85);
    font-size: var(--app-font-xs);
  }

  // 8 宫格
  &__grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    margin: -18px var(--app-space-3) 0;
    padding: var(--app-space-4) var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
  }

  &__grid-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--app-space-2) 0;
    cursor: pointer;
  }

  &__grid-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 42px;
    height: 42px;
    margin-bottom: 6px;
    border-radius: var(--app-radius-md);
    color: var(--app-color-primary);
    background: var(--app-color-primary-soft);

    svg {
      width: 22px;
      height: 22px;
    }
  }

  &__grid-text {
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
  }

  &__group {
    margin-top: var(--app-space-3);
  }

  &__logout {
    margin-top: var(--app-space-8);
    padding: 0 var(--app-space-4);
  }

  // v5：版本号（页脚小字）
  &__version {
    margin: var(--app-space-4) 0 0;
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
    text-align: center;
  }

  &__member-active {
    color: var(--app-color-warning);
    font-size: var(--app-font-xs);
  }

  &__hint {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }
}
</style>
