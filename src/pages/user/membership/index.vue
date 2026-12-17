<template>
  <div class="membership-page">
    <van-nav-bar title="我的会员" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 会员卡：高端渐变卡面 -->
    <div class="membership-page__card">
      <div class="membership-page__card-glow" />
      <div class="membership-page__card-head">
        <span class="membership-page__card-name">校园外卖 · 尊享会员</span>
        <span class="membership-page__card-badge">
          {{ membership.isActive ? '已开通' : '未开通' }}
        </span>
      </div>
      <div class="membership-page__card-price">
        <Money v-if="!membership.isActive" :cents="PLAN.priceCents" size="xl" precision="0" color="default" />
        <span v-else class="membership-page__card-expire">
          有效期至 {{ membership.expireText.slice(0, 10) }}
        </span>
        <span class="membership-page__card-period">/ 月</span>
      </div>
      <div class="membership-page__card-rights">
        <span v-for="right in RIGHTS" :key="right" class="membership-page__right">
          <van-icon name="checked" size="12" /> {{ right }}
        </span>
      </div>
    </div>

    <!-- 权益说明 -->
    <van-cell-group inset title="会员权益">
      <van-cell v-for="item in RIGHTS_DETAIL" :key="item.title" :title="item.title" :label="item.desc" />
    </van-cell-group>

    <!-- 购买按钮 -->
    <div class="membership-page__footer">
      <van-button
        v-if="!membership.isActive"
        type="primary"
        round
        block
        :loading="membership.purchasing"
        :disabled="membership.purchasing"
        @click="onPurchase"
      >
        立即开通 · ¥30/月
      </van-button>
      <van-button v-else plain round block disabled>会员生效中，结算自动免配送费</van-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { useMembershipStore } from '@/store/membership'
import { MEMBERSHIP_PLAN } from '@/types/membership'
import Money from '@/components/common/Money.vue'

const router = useRouter()
const membership = useMembershipStore()

const PLAN = MEMBERSHIP_PLAN
const RIGHTS = ['全场免配送费', '专属客服', '每月 6 张无门槛券']
const RIGHTS_DETAIL = [
  { title: '全场免配送费', desc: '会员价 ¥30/月：有效期内所有订单配送费 ¥0（演示级，真实抵扣待后端会员接口）' },
  { title: '专属客服', desc: '售后问题优先处理通道' },
  { title: '每月 6 张无门槛券', desc: '会员每月可领 6 张无门槛券 + 全场 9 折（演示级）' },
]

async function onPurchase(): Promise<void> {
  // v6 R2 D-08：开通确认弹层（¥30/月 三处一致：主价 / 按钮 / 确认弹层）
  try {
    await showConfirmDialog({
      title: '开通会员',
      message: `¥30/月 立即开通？开通后享全场免配送费 + 每月 6 张无门槛券`,
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return
  }
  const ok = await membership.purchase(PLAN.id)
  if (ok) {
    showToast('开通成功')
  }
}

function goBack(): void {
  void router.back()
}

onMounted(() => {
  void membership.load()
})
</script>

<style scoped lang="scss">
.membership-page {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);

  &__card {
    position: relative;
    margin: var(--app-space-4);
    padding: var(--app-space-5);
    border-radius: var(--app-radius-xl);
    color: #f7e7d0;
    background: linear-gradient(135deg, #2b2b3c 0%, #4a3a5e 45%, #8a5a44 100%);
    box-shadow: 0 10px 28px rgba(74, 58, 94, 0.35);
    overflow: hidden;
  }

  &__card-glow {
    position: absolute;
    top: -60px;
    right: -40px;
    width: 180px;
    height: 180px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 215, 150, 0.35), transparent 70%);
  }

  &__card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--app-space-3);
  }

  &__card-name {
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
    letter-spacing: 1px;
  }

  &__card-badge {
    padding: 2px 10px;
    border-radius: var(--app-radius-xl);
    font-size: var(--app-font-xs);
    color: #2b2b3c;
    background: linear-gradient(90deg, #ffd796, #f7e7d0);
  }

  &__card-price {
    display: flex;
    align-items: baseline;
    margin-bottom: var(--app-space-4);
  }

  &__card-expire {
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-bold);
  }

  &__card-period {
    margin-left: 4px;
    font-size: var(--app-font-xs);
    opacity: 0.8;
  }

  &__card-rights {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-3);
  }

  &__right {
    display: flex;
    align-items: center;
    gap: 2px;
    font-size: var(--app-font-xs);
    opacity: 0.9;
  }

  &__footer {
    margin-top: var(--app-space-8);
    padding: 0 var(--app-space-4);
  }
}
</style>
