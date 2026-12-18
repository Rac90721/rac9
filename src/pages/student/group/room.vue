<template>
  <div class="group-room">
    <van-nav-bar title="宿舍拼单" left-arrow fixed placeholder @click-left="goBack" />

    <!-- ============ 异常态（房间不存在/已关闭/满员/超时/跨店） ============ -->
    <van-empty v-if="joinError !== null" :description="joinErrorText">
      <van-button size="small" type="primary" round @click="goHome">返回首页</van-button>
    </van-empty>

    <!-- ============ 房间主体 ============ -->
    <template v-else-if="room">
      <!-- 顶栏：状态 + 房码 + 复制 + 店铺 -->
      <div class="group-room__head">
        <div class="group-room__head-top">
          <span
            class="group-room__status"
            :class="{
              'group-room__status--done': room.status === 'FINISHED',
              'group-room__status--closed': room.status === 'CLOSED',
            }"
          >
            {{ groupStatusTextOf(room.status) }}
          </span>
          <div class="group-room__code" role="button" @click="onCopyCode">
            房间码 <b>{{ room.roomId }}</b>
            <van-icon name="description" size="14" />
          </div>
          <van-button
            v-if="room.status === 'OPEN' && isLeader"
            size="mini"
            round
            plain
            type="danger"
            @click="onCloseRoom"
          >
            关闭房间
          </van-button>
          <van-button
            v-else-if="room.status === 'OPEN' && !isLeader"
            size="mini"
            round
            plain
            type="default"
            @click="onLeaveRoom"
          >
            退出
          </van-button>
        </div>
        <div class="group-room__shop">
          <van-icon name="shop-o" size="14" />
          {{ room.shopName }}
          <van-button size="mini" round plain type="primary" class="group-room__go-shop" @click="goShop">
            去档口加购
          </van-button>
        </div>

        <!-- 成员头像叠放 + 合计 -->
        <div class="group-room__members">
          <div class="group-room__avatars">
            <span
              v-for="(member, index) in room.members"
              :key="member.userId"
              class="group-room__avatar"
              :style="{ zIndex: 10 - index }"
            >
              <UserAvatar :avatar="memberAvatarOf(member.userId)" :nickname="member.nickname" :size="30" />
            </span>
            <span v-if="room.members.length < GROUP_MEMBER_MAX" class="group-room__avatar group-room__avatar--empty">
              {{ GROUP_MEMBER_MAX - room.members.length }} 席
            </span>
          </div>
          <div class="group-room__total">
            <span class="group-room__total-label">合计</span>
            <Money :cents="totalCents" size="lg" color="price" />
          </div>
        </div>
      </div>

      <!-- 完成/关闭横幅 -->
      <van-notice-bar
        v-if="room.status === 'FINISHED'"
        left-icon="passed"
        :scrollable="false"
        wrapable
        text="拼单已完成，订单已由发起人结算，可在拼单记录中查看"
        background="var(--app-color-success-soft, rgba(7,193,96,.12))"
        color="var(--app-color-success)"
      />
      <van-notice-bar
        v-else-if="room.status === 'CLOSED'"
        left-icon="info-o"
        :scrollable="false"
        wrapable
        text="房间已关闭（超时未结算或发起人主动关闭）"
        background="var(--app-color-bg-page)"
        color="var(--app-color-text-3)"
      />
      <van-notice-bar
        v-else-if="room.status === 'SETTLING'"
        left-icon="clock-o"
        :scrollable="false"
        wrapable
        text="发起人正在结算，请稍候…"
        background="var(--app-color-primary-soft)"
        color="var(--app-color-primary-deep)"
      />

      <!-- 合并购物车行（贡献者标注；权限：成员自己行 / leader 任意行） -->
      <div class="group-room__lines">
        <LoadingSkeleton v-if="!room.lines.length" type="list" :rows="2" />
        <div v-for="line in room.lines" :key="`${line.ownerUserId}-${line.skuId}`" class="group-room__line">
          <AppImage :src="line.imageUrl ?? undefined" :alt="line.skuName" class="group-room__line-img" />
          <div class="group-room__line-info">
            <div class="group-room__line-name app-ellipsis">{{ line.skuName }}</div>
            <div class="group-room__line-owner">
              <span class="group-room__line-avatar">
                <UserAvatar :avatar="memberAvatarOf(line.ownerUserId)" :nickname="line.ownerName" :size="16" />
              </span>
              {{ line.ownerName }} 贡献
            </div>
            <Money :cents="line.priceCents * line.qty" size="sm" color="price" />
          </div>
          <div v-if="room.status === 'OPEN'" class="group-room__line-actions">
            <template v-if="canOperateLine(line)">
              <van-button
                size="mini"
                round
                plain
                type="default"
                icon="minus"
                @click="onMinus(line)"
              />
              <span class="group-room__line-qty">{{ line.qty }}</span>
              <van-button
                size="mini"
                round
                plain
                type="primary"
                icon="plus"
                @click="onPlus(line)"
              />
            </template>
            <span v-else class="group-room__line-lock">他人商品</span>
            <van-icon
              v-if="canOperateLine(line)"
              name="delete-o"
              class="group-room__line-remove"
              @click="onRemoveLine(line)"
            />
          </div>
        </div>
      </div>

      <!-- 底部：leader 结算 / 成员等待 -->
      <div v-if="room.status === 'OPEN'" class="group-room__footer">
        <template v-if="isLeader">
          <div class="group-room__footer-tip">
            {{ room.lines.length > 0 ? `共 ${room.lines.length} 行商品，发起人可结算` : '暂无商品，去档口加购或等成员加购' }}
          </div>
          <van-button
            type="primary"
            round
            block
            :disabled="room.lines.length === 0"
            @click="onSettle"
          >
            发起结算
          </van-button>
        </template>
        <template v-else>
          <div class="group-room__footer-wait">
            <van-icon name="clock-o" />
            等待发起人结算
          </div>
        </template>
      </div>
      <div v-else class="group-room__footer">
        <van-button round block plain type="primary" @click="goHistory">查看拼单记录</van-button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useGroupStore } from '@/store/group'
import { useUserStore } from '@/store/user'
import { canOperateLine as canOperateLineOf, groupStatusTextOf } from '@/utils/group'
import { GROUP_MEMBER_MAX, type GroupCartLine } from '@/types/group'
import AppImage from '@/components/common/AppImage.vue'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'
import Money from '@/components/common/Money.vue'
import UserAvatar from '@/components/common/UserAvatar.vue'

const route = useRoute()
const router = useRouter()
const group = useGroupStore()
const userStore = useUserStore()

/** 成员头像：本人读资料头像，其他成员暂无（Mock 首字彩圈兜底） */
function memberAvatarOf(userId: number): string | null {
  if (userStore.userInfo?.userId === userId) return userStore.userInfo.avatar ?? null
  return null
}

const roomId = computed(() => String(route.params.roomId ?? ''))
const joinError = ref<string | null>(null)

const room = computed(() => group.room)
const totalCents = computed(() => group.totalCents)
const isLeader = computed(() => group.isLeader)

const JOIN_ERROR_TEXT: Record<string, string> = {
  ROOM_NOT_FOUND: '房间不存在或已解散',
  ROOM_CLOSED: '房间已关闭，无法加入',
  ROOM_FULL: '房间成员已满（5 人），换个房间试试',
  ROOM_TIMEOUT: '房间超过 24 小时未结算，已自动关闭',
}

const joinErrorText = computed(() => (joinError.value ? JOIN_ERROR_TEXT[joinError.value] ?? '无法进入房间' : ''))

function canOperateLine(line: GroupCartLine): boolean {
  return canOperateLineOf(line, group.currentUserId, isLeader.value)
}

async function onCopyCode(): Promise<void> {
  const link = `${window.location.origin}${window.location.pathname}#/student/group/${roomId.value}`
  try {
    await navigator.clipboard.writeText(`拼单房间码：${roomId.value}\n链接：${link}`)
    showToast('房码与链接已复制')
  } catch {
    showToast(`房间码 ${roomId.value}`)
  }
}

function goShop(): void {
  if (!room.value) return
  void router.push(`/student/shop/${room.value.shopId}`)
}

function goHome(): void {
  void router.replace('/student/home')
}

function goBack(): void {
  void router.back()
}

function goHistory(): void {
  void router.push('/student/group-history')
}

function onPlus(line: GroupCartLine): void {
  group.addLine(
    {
      skuId: line.skuId,
      skuName: line.skuName,
      priceCents: line.priceCents,
      imageUrl: line.imageUrl,
    },
    1,
  )
}

function onMinus(line: GroupCartLine): void {
  group.minusLine(line.skuId)
}

function onRemoveLine(line: GroupCartLine): void {
  group.removeLine(line.skuId, line.ownerUserId)
}

async function onCloseRoom(): Promise<void> {
  try {
    await showConfirmDialog({
      title: '关闭房间',
      message: '关闭后成员无法再加购，且不可恢复。确定关闭吗？',
      confirmButtonColor: 'var(--app-color-danger)',
    })
  } catch {
    return
  }
  group.closeRoom()
  showToast('房间已关闭')
}

async function onLeaveRoom(): Promise<void> {
  try {
    await showConfirmDialog({
      title: '退出拼单',
      message: '退出后将移除你加购的商品，确定退出吗？',
      confirmButtonColor: 'var(--app-color-danger)',
    })
  } catch {
    return
  }
  group.leaveRoom()
  showToast('已退出拼单')
  goHome()
}

function onSettle(): void {
  const result = group.settleRoom()
  if (!result.ok) {
    showToast(
      result.reason === 'EMPTY_CART' ? '购物车为空，先加购商品' : '当前状态不可结算',
    )
    return
  }
  // 结算闭环：合并商品带入结算页（备注带房码与成员）
  void router.push(`/student/settle/${room.value.shopId}?groupRoom=${roomId.value}`)
}

onMounted(() => {
  group.initSync()
  const result = group.openRoom(roomId.value)
  if (!result.ok) joinError.value = result.reason ?? 'ROOM_NOT_FOUND'
})
</script>

<style scoped lang="scss">
.group-room {
  min-height: 100vh;
  padding-bottom: 96px;
  background: var(--app-color-bg-page);

  &__head {
    padding: var(--app-space-3) var(--app-space-4);
    background: var(--app-color-bg-card);
  }

  &__head-top {
    display: flex;
    align-items: center;
    gap: var(--app-space-3);
  }

  &__status {
    flex-shrink: 0;
    padding: 2px 10px;
    border-radius: var(--app-radius-xl);
    color: #fff;
    font-size: var(--app-font-xs);
    background: var(--app-color-primary);

    &--done {
      background: var(--app-color-success);
    }

    &--closed {
      background: var(--app-color-text-4);
    }
  }

  &__code {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 4px;
    min-width: 0;
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    cursor: pointer;

    b {
      color: var(--app-color-text-1);
      font-size: var(--app-font-lg);
      letter-spacing: 2px;
    }
  }

  &__shop {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: var(--app-space-2);
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__go-shop {
    margin-left: auto;
  }

  &__members {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: var(--app-space-3);
  }

  &__avatars {
    display: flex;
  }

  &__avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    margin-right: -8px;
    border: 2px solid var(--app-color-bg-card);
    border-radius: 50%;
    color: #fff;
    font-size: var(--app-font-xs);
    font-weight: var(--app-font-weight-bold);

    &--empty {
      color: var(--app-color-text-4);
      font-size: 10px;
      background: var(--app-color-bg-page);
    }
  }

  &__total {
    display: flex;
    align-items: baseline;
    gap: var(--app-space-2);
  }

  &__total-label {
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__lines {
    padding: var(--app-space-3) var(--app-space-4) 0;
  }

  &__line {
    display: flex;
    align-items: center;
    padding: var(--app-space-3);
    margin-bottom: var(--app-space-2);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    box-shadow: var(--app-shadow-card);
  }

  // v9 R3：复合选择器提特异性（0,3,0），固定 48×48 与 AppImage 默认 100% 解耦（任何 CSS 顺序生效）
  &__line-img:is(.van-image, .app-image__fallback) {
    flex-shrink: 0;
    width: 48px;
    height: 48px;
    margin-right: var(--app-space-3);
    border-radius: var(--app-radius-md);
  }

  &__line-info {
    flex: 1;
    min-width: 0;
  }

  &__line-name {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__line-owner {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 2px 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__line-avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    color: #fff;
    font-size: 10px;
  }

  &__line-actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--app-space-2);
  }

  &__line-qty {
    min-width: 18px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    text-align: center;
  }

  &__line-lock {
    color: var(--app-color-text-4);
    font-size: var(--app-font-xs);
  }

  &__line-remove {
    color: var(--app-color-text-4);
    cursor: pointer;
  }

  &__footer {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: var(--app-space-3);
    padding: var(--app-space-3) var(--app-space-4) calc(var(--app-space-3) + env(safe-area-inset-bottom));
    background: var(--app-color-bg-card);
    box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.06);

    .van-button {
      flex-shrink: 0;
      width: 200px;
    }
  }

  &__footer-tip {
    flex: 1;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__footer-wait {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: 4px;
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }
}
</style>
