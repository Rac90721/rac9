import { computed, ref, type ComputedRef } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useUserStore } from '@/store/user'
import { useCartStore } from '@/store/cart'
import { useMessageStore } from '@/store/message'
import { useBadgeStore } from '@/store/badge'
import { useThemeStore } from '@/store/theme'
import { useLevelStore } from '@/store/level'
import { useReturnStore } from '@/store/return'
import { useGroupStore } from '@/store/group'
import { useHistoryStore } from '@/store/history'
import { THEME_LIST } from '@/utils/theme'
import type { ThemeId } from '@/types/theme'

/**
 * 我的页「多层选项框」数据模型（v10）
 *
 * 三套候选方案（A 手风琴 / B 一级 Tabs / C 手风琴 + 二级网格）**共用同一份分组与语义**，
 * 只比较呈现与交互形态；因此分组、成员、顺序、动作全部收敛在这里，方案组件只负责渲染。
 *
 * 统一功能清单 = 15 个旧入口 + 个人资料 + 退出登录 = 17 个可点项（key 固定，供模拟脚本与 E2E 使用）：
 * - 独立一级（不归入任何折叠组）：message 我的消息 / invite 邀请有奖
 * - personal 个人信息：profile / address / preference / phrases
 * - benefits 我的权益：coupons / membership / badge
 * - records 记录与服务：footprint / group / review-square / ticket / chat
 * - system 系统设置：theme / settings / logout
 */
export type OptionKey =
  | 'message'
  | 'invite'
  | 'profile'
  | 'address'
  | 'preference'
  | 'phrases'
  | 'coupons'
  | 'membership'
  | 'badge'
  | 'footprint'
  | 'group'
  | 'review-square'
  | 'ticket'
  | 'chat'
  | 'theme'
  | 'settings'
  | 'logout'

/** 可折叠一级选项栏（方案 B 中同时是 Tabs 的 4 个内容分组） */
export type GroupKey = 'personal' | 'benefits' | 'records' | 'system'

/** 一级选项（独立卡 + 折叠组），顺序即页面展示顺序 */
export type TopKey = 'message' | 'invite' | GroupKey

/** 三套候选方案标识 */
export type SchemeKey = 'A' | 'B' | 'C'

/** 二级选项 / 独立入口（data-opt-key 的 key 闭集） */
export interface ProfileOption {
  key: OptionKey
  label: string
  /** van-icon 名称 */
  icon: string
  /** 右侧值（张数 / 价格 / 当前主题等），空串表示不展示 */
  value: string
  /** 危险动作（退出登录）→ 红色文字样式 */
  danger: boolean
}

/** 折叠一级选项栏（含其二级选项） */
export interface ProfileOptionGroup {
  key: GroupKey
  label: string
  icon: string
  /** 一级栏右侧摘要副标（数量） */
  summary: string
  options: ProfileOption[]
}

/** 独立一级卡（我的消息 / 邀请有奖） */
export interface ProfileOptionCard {
  key: 'message' | 'invite'
  label: string
  icon: string
  /** A / B 用的完整副标 */
  desc: string
  /** C（2 列窄卡）用的精简副标 */
  shortDesc: string
  /** 未读徽标文案（含未读数字 / 全部已读）；空串表示不展示 */
  badgeText: string
  /** true = 有未读（红底白字），false = 已读完（柔底） */
  badgeActive: boolean
}

/** 方案 B 消息 Tab 的最近消息预览（≤2 条） */
export interface MessagePreview {
  id: string
  title: string
  body: string
  read: boolean
}

/** 主题弹层 action（与 van-action-sheet 的 select 回调形状一致） */
export interface ThemeAction {
  name: string
  id: ThemeId
  subname: string
}

/** 需要 router.push 的二级选项（其余为弹层 / 退出登录） */
const ROUTE_OF_OPTION: Partial<Record<OptionKey, string>> = {
  message: '/student/message-center',
  invite: '/student/invite',
  profile: '/student/user/profile-edit',
  address: '/student/user/address-list',
  preference: '/student/user/preference',
  phrases: '/student/user/phrases',
  coupons: '/student/user/coupons',
  membership: '/student/user/membership',
  footprint: '/student/history',
  group: '/student/group',
  'review-square': '/student/review-square',
  ticket: '/student/support-ticket',
  chat: '/student/chat',
}

/** 页面一级顺序（A/C 的展示顺序；B 的 Tab 顺序） */
export const TOP_ORDER: readonly TopKey[] = [
  'message',
  'invite',
  'personal',
  'benefits',
  'records',
  'system',
]

/** 折叠组顺序 */
export const GROUP_ORDER: readonly GroupKey[] = ['personal', 'benefits', 'records', 'system']

/**
 * 我的页选项模型（含弹层状态与动作）。
 * @param couponCount 可用券张数（由我的页的券列表请求派生，调用方持有请求）
 */
export function useProfileOptions(couponCount: ComputedRef<number>) {
  const router = useRouter()
  const userStore = useUserStore()
  const cart = useCartStore()
  const messageStore = useMessageStore()
  const badgeStore = useBadgeStore()
  const themeStore = useThemeStore()
  const levelStore = useLevelStore()
  const returnStore = useReturnStore()
  const group = useGroupStore()
  const historyStore = useHistoryStore()

  // ---------- 等级进度 / 退货条数 / 足迹 / 拼单（卡片、资产格、弹层共用） ----------
  const progress = computed(() => levelStore.progress)
  const returnCount = computed(() => returnStore.records.length)
  const historyCount = computed(() => historyStore.shops.length)
  const groupCount = computed(() => group.myRooms.length)

  // ---------- 主题切换弹层 ----------
  const themeSheetShow = ref(false)
  const themeName = computed(
    () => THEME_LIST.find((t) => t.id === themeStore.themeId)?.name ?? '活力橙',
  )
  const themeActions = computed<ThemeAction[]>(() =>
    THEME_LIST.map((t) => ({ name: t.name, id: t.id, subname: t.colors.primary })),
  )

  function onThemePick(action: { id?: string }): void {
    const id = action.id as ThemeId | undefined
    if (id) themeStore.applyTheme(id)
    themeSheetShow.value = false
  }

  // ---------- 弹层：徽章 / 设置 ----------
  const badgeSheetShow = ref(false)
  const settingsSheetShow = ref(false)

  function onResetDemo(): void {
    levelStore.reset()
    returnStore.reset()
    themeStore.applyTheme('orange')
    settingsSheetShow.value = false
    showToast('已重置演示数据')
  }

  // ---------- 独立一级：我的消息 / 邀请有奖 ----------
  const unreadCount = computed(() => messageStore.unreadCount)

  const cards = computed<ProfileOptionCard[]>(() => [
    {
      key: 'message',
      label: '我的消息',
      icon: 'envelop-o',
      desc: '订单进度 · 拼单邀请 · 券到期提醒',
      shortDesc: '订单 · 拼单 · 券提醒',
      badgeText: unreadCount.value > 0 ? `未读 ${unreadCount.value} 条` : '全部已读',
      badgeActive: unreadCount.value > 0,
    },
    {
      key: 'invite',
      label: '邀请有奖',
      icon: 'gift-o',
      desc: '邀请好友 · 双方各得 3 元券包',
      shortDesc: '双方各得 3 元券包',
      badgeText: '',
      badgeActive: false,
    },
  ])

  /** 方案 B 消息 Tab：最近 ≤2 条消息预览 */
  const previews = computed<MessagePreview[]>(() =>
    messageStore.items.slice(0, 2).map((m) => ({
      id: m.id,
      title: m.title,
      body: m.body,
      read: m.read,
    })),
  )

  // ---------- 4 个折叠一级选项栏 ----------
  const groups = computed<ProfileOptionGroup[]>(() => {
    const personal: ProfileOption[] = [
      { key: 'profile', label: '个人资料', icon: 'idcard', value: '', danger: false },
      { key: 'address', label: '我的地址', icon: 'location-o', value: '', danger: false },
      { key: 'preference', label: '口味偏好', icon: 'like-o', value: '', danger: false },
      { key: 'phrases', label: '快捷短语', icon: 'comment-o', value: '', danger: false },
    ]
    const benefits: ProfileOption[] = [
      {
        key: 'coupons',
        label: '我的优惠券',
        icon: 'coupon-o',
        value: `${couponCount.value} 张`,
        danger: false,
      },
      { key: 'membership', label: '会员中心', icon: 'vip-card-o', value: '¥30/月', danger: false },
      {
        key: 'badge',
        label: '我的徽章',
        icon: 'medal-o',
        value: `已点亮 ${badgeStore.unlockedCount}/${badgeStore.badges.length}`,
        danger: false,
      },
    ]
    const records: ProfileOption[] = [
      {
        key: 'footprint',
        label: '我的足迹',
        icon: 'clock-o',
        value: `${historyCount.value} 条`,
        danger: false,
      },
      {
        key: 'group',
        label: '我的拼单',
        icon: 'friends-o',
        value: `${groupCount.value} 个`,
        danger: false,
      },
      { key: 'review-square', label: '晒单广场', icon: 'photo-o', value: '', danger: false },
      { key: 'ticket', label: '服务工单', icon: 'after-sale', value: '', danger: false },
      { key: 'chat', label: '智能客服', icon: 'service-o', value: '', danger: false },
    ]
    const system: ProfileOption[] = [
      { key: 'theme', label: '主题装扮', icon: 'brush-o', value: themeName.value, danger: false },
      { key: 'settings', label: '通用设置', icon: 'setting-o', value: '', danger: false },
      { key: 'logout', label: '退出登录', icon: 'revoke', value: '', danger: true },
    ]
    return [
      {
        key: 'personal',
        label: '个人信息',
        icon: 'contact-o',
        summary: `共 ${personal.length} 项`,
        options: personal,
      },
      {
        key: 'benefits',
        label: '我的权益',
        icon: 'vip-card-o',
        summary: `共 ${benefits.length} 项`,
        options: benefits,
      },
      {
        key: 'records',
        label: '记录与服务',
        icon: 'notes-o',
        summary: `共 ${records.length} 项`,
        options: records,
      },
      {
        key: 'system',
        label: '系统设置',
        icon: 'setting-o',
        summary: `共 ${system.length} 项`,
        options: system,
      },
    ]
  })

  // ---------- 退出登录（确认弹窗 → 清会话 → /login） ----------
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

  /** 执行某个可点项：路由 / 弹层 / 退出登录 */
  function runOption(key: OptionKey): void {
    const path = ROUTE_OF_OPTION[key]
    if (path) {
      void router.push(path)
      return
    }
    switch (key) {
      case 'badge':
        badgeSheetShow.value = true
        break
      case 'theme':
        themeSheetShow.value = true
        break
      case 'settings':
        settingsSheetShow.value = true
        break
      case 'logout':
        void onLogout()
        break
      default:
        break
    }
  }

  return {
    // 数据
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
    // 弹层开关
    badgeSheetShow,
    themeSheetShow,
    settingsSheetShow,
    // 动作
    runOption,
    onThemePick,
    onResetDemo,
    onLogout,
  }
}
