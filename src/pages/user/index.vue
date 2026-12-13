<template>
  <div class="user-page">
    <van-nav-bar title="个人中心" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 顶部：头像 / 昵称 / 学号（后端无用户信息接口 → 占位展示） -->
    <div class="user-page__profile">
      <div class="user-page__avatar">
        <van-icon name="manager-o" size="32" color="var(--app-color-primary)" />
      </div>
      <div class="user-page__profile-info">
        <div class="user-page__nickname">{{ nickname }}</div>
        <div class="user-page__student-no">学号：{{ studentNo }}</div>
      </div>
    </div>

    <!-- 功能区 -->
    <van-cell-group inset class="user-page__group">
      <van-cell title="我的会员" icon="vip-card-o" is-link @click="goMembership">
        <template #value>
          <span v-if="membership.isActive" class="user-page__member-active">生效中</span>
          <span v-else class="user-page__hint">免配送费</span>
        </template>
      </van-cell>
      <van-cell title="我的订单" icon="orders-o" is-link @click="goOrders" />
      <van-cell title="我的优惠券" icon="coupon-o" is-link @click="goCoupons" />
      <van-cell title="收货地址管理" icon="location-o" is-link @click="goAddressList" />
      <van-cell title="联系客服" icon="service-o" is-link @click="onContact" />
    </van-cell-group>

    <!-- 退出登录（二次确认 + 清理本地缓存） -->
    <div class="user-page__logout">
      <van-button plain round block type="danger" @click="onLogout">退出登录</van-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useUserStore } from '@/store/user'
import { useCartStore } from '@/store/cart'
import { useMembershipStore } from '@/store/membership'

const router = useRouter()
const userStore = useUserStore()
const cart = useCartStore()
const membership = useMembershipStore()

// 后端登录响应无昵称/头像/学号（问题清单跟进）→ 占位展示
const nickname = computed(() => userStore.userInfo?.nickname ?? '同学')
const studentNo = computed(() => userStore.userInfo?.studentNo ?? '--')

function goOrders(): void {
  void router.push('/student/orders')
}

function goAddressList(): void {
  void router.push('/student/user/address-list')
}

function goCoupons(): void {
  void router.push('/student/user/coupons')
}

function goMembership(): void {
  void router.push('/student/user/membership')
}

function onContact(): void {
  // TODO: 等待后端提供客服联系方式（问题清单）
  showToast('客服功能建设中，如有问题请申请售后')
}

async function onLogout(): Promise<void> {
  // 二次确认（额外要求 1）
  try {
    await showConfirmDialog({
      title: '退出登录',
      message: '确定退出当前账号吗？',
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return // 用户取消
  }
  // 清理本地缓存：会话（token + 用户信息）+ 购物车；
  // 地址簿按 userId 隔离存储（切账号自动隔离，换回账号仍在）
  userStore.clear()
  cart.clear()
  showToast('已退出登录')
  void router.replace('/login')
}

function goBack(): void {
  void router.back()
}

void membership.load()
</script>

<style scoped lang="scss">
.user-page {
  min-height: 100vh;
  background: var(--app-color-bg-page);

  &__profile {
    display: flex;
    align-items: center;
    padding: var(--app-space-6) var(--app-space-4);
    background: var(--app-color-bg-card);
    border-bottom: 1px solid var(--app-color-border);
  }

  &__avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 60px;
    height: 60px;
    margin-right: var(--app-space-4);
    border-radius: 50%;
    background: var(--app-color-primary-soft);
  }

  &__profile-info {
    min-width: 0;
  }

  &__nickname {
    margin-bottom: 4px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-xl);
    font-weight: var(--app-font-weight-bold);
  }

  &__student-no {
    color: var(--app-color-text-3);
    font-size: var(--app-font-sm);
  }

  &__group {
    margin-top: var(--app-space-3);
  }

  &__logout {
    margin-top: var(--app-space-8);
    padding: 0 var(--app-space-4);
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
