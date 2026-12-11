<template>
  <div class="address-list">
    <van-nav-bar title="收货地址" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 三态：骨架屏 / 错误重试 / 空态 -->
    <LoadingSkeleton v-if="loading" type="list" :rows="4" />
    <template v-else-if="loadError">
      <van-empty image="network" description="网络异常，请检查网络连接">
        <van-button size="small" type="primary" round @click="loadList">重新加载</van-button>
      </van-empty>
    </template>
    <template v-else-if="list.length === 0">
      <EmptyState icon="cart" description="还没有收货地址，添加一个吧" />
    </template>

    <!-- 地址列表 -->
    <div v-else class="address-list__body">
      <van-swipe-cell v-for="item in list" :key="item.id">
        <div class="address-list__item" role="button" @click="onEdit(item)">
          <div class="address-list__head">
            <span v-if="item.isDefault" class="address-list__default">默认</span>
          </div>
          <div class="address-list__info">
            <span class="address-list__contact">{{ item.contactName }}</span>
            <span class="address-list__phone">{{ maskPhone(item.contactPhone) }}</span>
          </div>
          <div class="address-list__detail app-ellipsis-2">
            {{ campusMap[item.campusId] ?? `校区 ${item.campusId}` }} · {{ item.detail }}
          </div>
          <div v-if="!item.isDefault" class="address-list__set-default" @click.stop="onSetDefault(item)">
            设为默认
          </div>
        </div>
        <template #right>
          <van-button square type="primary" text="编辑" class="address-list__swipe-btn" @click="onEdit(item)" />
          <van-button square type="danger" text="删除" class="address-list__swipe-btn" @click="onDelete(item)" />
        </template>
      </van-swipe-cell>
    </div>

    <!-- 底部固定：新增收货地址 -->
    <BottomBar>
      <template #right>
        <van-button type="primary" round block @click="onCreate">新增收货地址</van-button>
      </template>
    </BottomBar>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { deleteAddress, getAddressList, setDefaultAddress } from '@/api/address'
import { getCampuses } from '@/api/browse'
import { maskPhone } from '@/utils/format'
import { BottomBar, EmptyState, LoadingSkeleton } from '@/components'
import type { Address } from '@/types/address'

const router = useRouter()

const list = ref<Address[]>([])
const loading = ref(true)
const loadError = ref(false)
/** 校区名映射（GET /campuses；失败降级显示「校区 N」） */
const campusMap = ref<Record<number, string>>({})

async function loadList(): Promise<void> {
  loading.value = true
  loadError.value = false
  try {
    list.value = await getAddressList()
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function onCreate(): void {
  void router.push('/student/user/address-edit')
}

function onEdit(item: Address): void {
  void router.push(`/student/user/address-edit/${item.id}`)
}

async function onSetDefault(item: Address): Promise<void> {
  try {
    await setDefaultAddress(item.id)
    showToast('已设为默认地址')
    void loadList() // 后端保证唯一默认，重新拉取列表刷新排序与标记
  } catch {
    // Toast 已由请求层弹
  }
}

async function onDelete(item: Address): Promise<void> {
  try {
    await showConfirmDialog({
      title: '删除地址',
      message: `确定删除「${item.contactName} · ${item.detail}」吗？`,
      confirmButtonColor: 'var(--app-color-primary)',
    })
  } catch {
    return
  }
  await deleteAddress(item.id)
  showToast('已删除')
  void loadList()
}

function goBack(): void {
  void router.back()
}

onMounted(() => {
  void loadList()
  // 校区名（静默加载，失败降级）
  void getCampuses(undefined, { silent: true })
    .then((campuses) => {
      const map: Record<number, string> = {}
      for (const c of campuses) map[c.id] = c.name
      campusMap.value = map
    })
    .catch(() => {
      // 静默失败：显示「校区 N」兜底
    })
})
</script>

<style scoped lang="scss">
.address-list {
  min-height: 100vh;
  padding-bottom: 90px;
  background: var(--app-color-bg-page);

  &__body {
    padding: var(--app-space-2) var(--app-space-3) 0;
  }

  &__item {
    position: relative;
    margin-bottom: var(--app-space-2);
    padding: var(--app-space-3) var(--app-space-4);
    background: var(--app-color-bg-card);
    border-radius: var(--app-radius-lg);
    cursor: pointer;
  }

  &__head {
    display: flex;
    align-items: center;
    margin-bottom: var(--app-space-1);
  }

  &__default {
    margin-left: var(--app-space-2);
    padding: 2px 6px;
    border-radius: var(--app-radius-sm);
    color: var(--app-color-success);
    font-size: var(--app-font-xs);
    background: var(--app-color-success-soft);
  }

  &__info {
    margin-bottom: 2px;
  }

  &__contact {
    margin-right: var(--app-space-2);
    color: var(--app-color-text-1);
    font-size: var(--app-font-md);
    font-weight: var(--app-font-weight-medium);
  }

  &__phone {
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__detail {
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
  }

  &__set-default {
    margin-top: var(--app-space-2);
    color: var(--app-color-info);
    font-size: var(--app-font-xs);
  }

  &__swipe-btn {
    height: 100%;
  }
}
</style>
