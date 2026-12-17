<template>
  <div class="group-home">
    <van-nav-bar title="宿舍拼单" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 头像区 -->
    <div class="group-home__hero">
      <span class="group-home__hero-title">和室友一起拼，凑满减更划算</span>
      <span class="group-home__hero-sub">6 位房码分享给同学 · 同店合购 · 发起人统一结算</span>
    </div>

    <!-- 3 入口：创建拼单 / 输房码加入 / 我的拼单 -->
    <div class="group-home__entries">
      <button class="group-home__entry group-home__entry--primary" type="button" @click="onCreate">
        <van-icon name="add-o" size="20" />
        <span class="group-home__entry-title">创建拼单</span>
        <span class="group-home__entry-desc">用当前购物车商品开房</span>
      </button>

      <div class="group-home__entry group-home__entry--join">
        <span class="group-home__entry-title">输房码加入</span>
        <div class="group-home__join-row">
          <input
            v-model="roomCode"
            class="group-home__code-input"
            type="text"
            maxlength="6"
            placeholder="输入 6 位房码"
            aria-label="房码"
          />
          <button class="group-home__join-btn" type="button" @click="onJoin">加入</button>
        </div>
      </div>

      <div class="group-home__entry group-home__entry--mine">
        <span class="group-home__entry-title">我的拼单</span>
        <span v-if="group.myRooms.length === 0" class="group-home__entry-desc">暂无进行中的拼单</span>
        <button
          v-for="room in group.myRooms"
          :key="room.roomId"
          class="group-home__room"
          type="button"
          @click="goRoom(room.roomId)"
        >
          <span class="group-home__room-code">{{ room.roomId }}</span>
          <span class="group-home__room-name app-ellipsis">{{ room.shopName }}</span>
          <span class="group-home__room-meta">{{ room.members.length }} 人 · {{ groupStatusTextOf(room.status) }}</span>
        </button>
        <button class="group-home__history-link" type="button" @click="goHistory">查看拼单记录 ›</button>
      </div>
    </div>

    <!-- 最近进行中 1 条 -->
    <div v-if="recentRoom" class="group-home__recent">
      <div class="group-home__recent-head">
        <span class="group-home__recent-title">最近进行中</span>
        <span class="group-home__recent-code">房码 {{ recentRoom.roomId }}</span>
      </div>
      <div class="group-home__recent-body">
        <span class="group-home__recent-shop">{{ recentRoom.shopName }}</span>
        <span class="group-home__recent-meta">
          {{ recentRoom.members.length }} 人参与 · {{ groupStatusTextOf(recentRoom.status) }}
        </span>
      </div>
      <van-button type="primary" round block size="small" @click="goRoom(recentRoom.roomId)">
        进入房间
      </van-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getShopList } from '@/api/browse'
import { useCartStore } from '@/store/cart'
import { useGroupStore } from '@/store/group'
import { groupStatusTextOf } from '@/utils/group'

const router = useRouter()
const cart = useCartStore()
const group = useGroupStore()

const roomCode = ref('')

/** v7 R2 F-03：shopId → 真实店名缓存（房名不再写死「档口 #id」） */
const shopNames = ref<Record<number, string>>({})

async function resolveShopName(shopId: number): Promise<string> {
  if (shopNames.value[shopId]) return shopNames.value[shopId]!
  try {
    const list = await getShopList(undefined, { silent: true })
    const next: Record<number, string> = { ...shopNames.value }
    for (const shop of list) next[shop.id] = shop.name
    shopNames.value = next
  } catch {
    // 接口不可用 → 回退档口编号
  }
  return shopNames.value[shopId] ?? `档口 #${shopId}`
}

const recentRoom = computed(() => group.myRooms[0] ?? null)

async function onCreate(): Promise<void> {
  if (cart.lines.length === 0) {
    showToast('购物车为空，先去档口加购再发起拼单')
    void router.push('/student/home')
    return
  }
  const first = cart.lines[0]!
  const shopName = await resolveShopName(first.shopId)
  const room = group.createRoom(
    first.shopId,
    `${shopName} 拼单`,
    cart.lines.map((l) => ({
      skuId: l.skuId,
      skuName: l.productName ?? l.skuName,
      priceCents: l.priceCents,
      qty: l.qty,
      imageUrl: l.imageUrl ?? null,
    })),
  )
  cart.clear()
  showToast(`房间 ${room.roomId} 已创建`)
  void router.push(`/student/group/${room.roomId}`)
}

function onJoin(): void {
  const code = roomCode.value.trim().toUpperCase()
  if (!/^[A-Z2-9]{6}$/.test(code)) {
    showToast('请输入 6 位房码')
    return
  }
  const result = group.joinRoom(code)
  if (!result.ok) {
    showToast(result.reason === 'ROOM_NOT_FOUND' ? '房间不存在或已结束' : '房间已关闭或超时')
    return
  }
  showToast('已加入拼单')
  void router.push(`/student/group/${code}`)
}

function goRoom(roomId: string): void {
  void router.push(`/student/group/${roomId}`)
}

function goHistory(): void {
  void router.push('/student/group-history')
}

function goBack(): void {
  void router.back()
}

onMounted(() => {
  group.initSync()
})
</script>

<style scoped lang="scss">
.group-home {
  min-height: 100vh;
  padding-bottom: calc(80px + var(--app-safe-bottom));
  background: var(--app-grad-page);

  &__hero {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: var(--app-space-4);
    background: var(--app-grad-hero);
  }

  &__hero-title {
    color: #fff;
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__hero-sub {
    color: rgb(255 255 255 / 85%);
    font-size: var(--app-font-xs);
  }

  &__entries {
    display: flex;
    flex-direction: column;
    gap: var(--app-space-3);
    padding: var(--app-space-4) var(--app-space-3) 0;
  }

  &__entry {
    display: flex;
    flex-direction: column;
    gap: var(--app-space-2);
    width: 100%;
    padding: var(--app-space-4);
    border: none;
    border-radius: var(--app-radius-xl);
    text-align: left;
    background: var(--app-grad-card);
    box-shadow: var(--app-shadow-card-2);

    &--primary {
      color: #fff;
      background: var(--app-gradient-primary);
      cursor: pointer;

      .group-home__entry-title,
      .group-home__entry-desc {
        color: #fff;
      }
    }
  }

  &__entry-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__entry-desc {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__join-row {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
  }

  &__code-input {
    flex: 1;
    min-width: 0;
    height: 36px;
    padding: 0 var(--app-space-3);
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-md);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    letter-spacing: 2px;
    background: var(--app-color-bg-page);
    outline: none;
  }

  &__join-btn {
    flex-shrink: 0;
    height: 36px;
    padding: 0 var(--app-space-4);
    border: none;
    border-radius: var(--app-radius-md);
    color: #fff;
    font-size: var(--app-font-sm);
    background: var(--app-color-primary);
    cursor: pointer;
  }

  &__room {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    width: 100%;
    padding: var(--app-space-2) var(--app-space-3);
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-md);
    background: var(--app-color-bg-card);
    cursor: pointer;
  }

  &__room-code {
    flex-shrink: 0;
    padding: 1px 6px;
    border-radius: var(--app-radius-sm);
    color: #fff;
    font-size: var(--app-font-xs);
    background: var(--app-color-primary);
  }

  &__room-name {
    flex: 1;
    min-width: 0;
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
    text-align: left;
  }

  &__room-meta {
    flex-shrink: 0;
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__history-link {
    align-self: flex-start;
    border: none;
    padding: 0;
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: transparent;
    cursor: pointer;
  }

  &__recent {
    margin: var(--app-space-4) var(--app-space-3) 0;
    padding: var(--app-space-4);
    border-radius: var(--app-radius-xl);
    background: var(--app-grad-card);
    box-shadow: var(--app-shadow-card);
  }

  &__recent-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-2);
  }

  &__recent-title {
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-bold);
  }

  &__recent-code {
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-sm);
    font-weight: var(--app-font-weight-bold);
  }

  &__recent-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-bottom: var(--app-space-3);
  }

  &__recent-shop {
    color: var(--app-color-text-1);
    font-size: var(--app-font-sm);
  }

  &__recent-meta {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }
}
</style>
