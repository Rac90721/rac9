<template>
  <div class="rider-card">
    <!-- 头像：后端无头像字段 → 占位图标 -->
    <div class="rider-card__avatar">
      <img v-if="avatar" :src="avatar" alt="骑手头像" @error="imgFailed = true" />
      <van-icon v-else name="manager-o" size="26" color="var(--app-color-info)" />
    </div>

    <div class="rider-card__info">
      <div class="rider-card__name">{{ name ?? '骑手' }}</div>
      <div class="rider-card__status">{{ statusText ?? '配送中' }}</div>
    </div>

    <!-- 虚拟拨号：后端暂无学生端骑手电话 → 占位禁用 -->
    <a v-if="phone" :href="`tel:${phone}`" class="rider-card__call rider-card__call--active">
      <van-icon name="phone-o" />
      联系骑手
    </a>
    <button v-else class="rider-card__call" type="button" @click="onCallPlaceholder">
      <van-icon name="phone-o" />
      联系骑手
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { showToast } from 'vant'

interface Props {
  /** 骑手姓名（后端暂无学生端接口 → 占位「骑手」） */
  name?: string | null
  /** 骑手电话（V3 后端已下发 deliveryTask.rider.phone；为空时虚拟拨号禁用） */
  phone?: string | null
  /** 头像（后端暂无） */
  avatar?: string | null
  /** 状态文案（如「骑手配送中」） */
  statusText?: string
}

const props = withDefaults(defineProps<Props>(), {
  name: null,
  phone: null,
  avatar: null,
  statusText: '配送中',
})

const imgFailed = ref(false)
watch(
  () => props.avatar,
  () => {
    imgFailed.value = false
  },
)

function onCallPlaceholder(): void {
  showToast('暂不支持直接联系骑手，如有问题请申请售后')
}
</script>

<style scoped lang="scss">
.rider-card {
  display: flex;
  align-items: center;
  padding: var(--app-space-3) var(--app-space-4);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-lg);

  &__avatar {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    margin-right: var(--app-space-3);
    border-radius: 50%;
    background: var(--app-color-info-soft);
    overflow: hidden;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name {
    margin-bottom: 2px;
    color: var(--app-color-text-1);
    font-size: var(--app-font-lg);
    font-weight: var(--app-font-weight-medium);
  }

  &__status {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__call {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    padding: 6px 12px;
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-4);
    font-size: var(--app-font-sm);
    background: var(--app-color-bg-page);
    text-decoration: none;
    cursor: pointer;

    :deep(.van-icon) {
      margin-right: 4px;
    }

    &--active {
      color: var(--app-color-info);
      border-color: var(--app-color-info);
      background: var(--app-color-info-soft);
    }
  }
}
</style>
