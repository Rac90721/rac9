<template>
  <div class="rider-card">
    <!-- 头像：后端无头像字段 → 占位图标 -->
    <div class="rider-card__avatar">
      <img v-if="avatar && !imgFailed" :src="avatar" alt="骑手头像" @error="imgFailed = true" />
      <van-icon v-else name="manager-o" size="26" color="var(--app-color-info)" />
    </div>

    <div class="rider-card__info">
      <div class="rider-card__name">{{ name ?? '骑手' }}</div>
      <div class="rider-card__status">{{ statusText ?? '配送中' }}</div>

      <!-- 星级评价（v5 · N4）：1–5 星，提交后回显「已评价 ★4」 -->
      <div v-if="orderId !== null" class="rider-card__rate">
        <div class="rider-card__stars" role="radiogroup" aria-label="给骑手打分">
          <button
            v-for="n in 5"
            :key="n"
            class="rider-card__star"
            :class="{ 'is-active': n <= effectiveStars }"
            type="button"
            :aria-label="`${n} 星`"
            @click="rate(n)"
          >
            ★
          </button>
        </div>
        <span v-if="submitted" class="rider-card__rated">已评价 ★{{ effectiveStars }}</span>
      </div>

      <!-- 差评（≤2 星）原因 chips -->
      <div v-if="orderId !== null && effectiveStars > 0 && effectiveStars <= 2" class="rider-card__reasons">
        <button
          v-for="reason in RIDER_BAD_REASONS"
          :key="reason"
          class="rider-card__reason"
          :class="{ 'is-picked': pickedReasons.includes(reason) }"
          type="button"
          @click="pickReason(reason)"
        >
          {{ reason }}
        </button>
      </div>
    </div>

    <!-- 隐私号转接占位：不渲染真实手机号（页面任何位置都不出现 11 位号码） -->
    <button class="rider-card__call" type="button" @click="onCallPlaceholder">
      <van-icon name="phone-o" />
      隐私号转接 · 号码已保护
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { showToast } from 'vant'
import { RIDER_BAD_REASONS, useRiderReviewStore } from '@/store/riderReview'

/**
 * 骑手卡（v5 · N4 改造）：
 * - **不再渲染任何真实手机号**：`phone` prop 保留（兼容既有调用方），但不进入 DOM，
 *   联系按钮固定文案「隐私号转接 · 号码已保护」，点击走转接占位 toast。
 * - 有 `orderId` 时渲染 1–5 星打分；提交后回显「已评价 ★n」，刷新不丢（localStorage）。
 * - ≤2 星展示差评原因 chips（送餐慢 / 态度差 / 包装破损 / 其他）。
 */
interface Props {
  /** 骑手姓名（后端暂无学生端接口 → 占位「骑手」） */
  name?: string | null
  /** 骑手电话（**不渲染**，仅保留入参兼容；隐私号转接已替代真实号码） */
  phone?: string | null
  /** 头像（后端暂无） */
  avatar?: string | null
  /** 状态文案（如「骑手配送中」） */
  statusText?: string
  /** 订单 id：传入才渲染星级评价 */
  orderId?: number | null
}

const props = withDefaults(defineProps<Props>(), {
  name: null,
  phone: null,
  avatar: null,
  statusText: '配送中',
  orderId: null,
})

const reviewStore = useRiderReviewStore()

const imgFailed = ref(false)

watch(
  () => props.avatar,
  () => {
    imgFailed.value = false
  },
)

/** 购物车式受控：本地打分（选中态），提交后写 store */
const selectedStars = ref(0)
const pickedReasons = ref<string[]>([])
const submitted = ref(false)

/** 回显优先级：本次提交 > store 已存 > 0 */
const storedStars = computed(() =>
  props.orderId === null ? null : reviewStore.ratingOf(props.orderId),
)
const effectiveStars = computed(() => selectedStars.value || storedStars.value || 0)

watch(
  () => props.orderId,
  (orderId) => {
    selectedStars.value = orderId === null ? 0 : (reviewStore.ratingOf(orderId) ?? 0)
    pickedReasons.value = orderId === null ? [] : reviewStore.reasonsOf(orderId)
    submitted.value = false
  },
  { immediate: true },
)

function rate(stars: number): void {
  if (props.orderId === null) return
  selectedStars.value = stars
  // ≤2 星才保留原因；改回好评时清空原因
  if (stars > 2) pickedReasons.value = []
  reviewStore.rate(props.orderId, stars, pickedReasons.value)
  submitted.value = true
  showToast(`已评价 ★${stars}`)
}

function pickReason(reason: string): void {
  const next = pickedReasons.value.includes(reason)
    ? pickedReasons.value.filter((r) => r !== reason)
    : [...pickedReasons.value, reason]
  pickedReasons.value = next
  if (props.orderId !== null && effectiveStars.value > 0) {
    reviewStore.rate(props.orderId, effectiveStars.value, next)
  }
}

function onCallPlaceholder(): void {
  // 隐私号转接占位：不暴露任何真实号码
  showToast('已通过隐私号转接（演示占位），对方号码已保护')
}
</script>

<style scoped lang="scss">
.rider-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  padding: var(--app-space-3) var(--app-space-4);
  background: var(--app-color-bg-card);
  border-radius: var(--app-radius-xl);
  box-shadow: var(--app-shadow-card-2);

  &__avatar {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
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

  &__rate {
    display: flex;
    align-items: center;
    gap: var(--app-space-2);
    margin-top: var(--app-space-1);
  }

  &__stars {
    display: flex;
    gap: 2px;
  }

  &__star {
    padding: 0 2px;
    border: none;
    color: var(--app-color-text-4);
    font-size: 16px;
    line-height: 1;
    background: transparent;
    cursor: pointer;

    &.is-active {
      color: var(--app-color-amber);
    }

    &:active {
      transform: scale(0.9);
      transition: transform var(--app-dur-press) var(--app-ease-spring);
    }
  }

  &__rated {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__reasons {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: var(--app-space-1);
  }

  &__reason {
    padding: 2px 8px;
    border: 1px solid var(--app-color-border);
    border-radius: var(--app-radius-pill);
    color: var(--app-color-text-2);
    font-size: var(--app-font-xs);
    background: var(--app-color-bg-page);
    cursor: pointer;

    &.is-picked {
      border-color: var(--app-color-primary);
      color: var(--app-color-primary-deep);
      background: var(--app-color-primary-soft-2);
    }
  }

  // v5 R2 D-12：窄屏（390）下不再三列挤压——隐私号转接按钮整行落到卡片底部
  &__call {
    display: flex;
    flex-basis: 100%;
    align-items: center;
    justify-content: center;
    margin-top: var(--app-space-3);
    padding: 9px 12px;
    border: 1px solid var(--app-color-primary);
    border-radius: var(--app-radius-pill);
    color: var(--app-color-primary-deep);
    font-size: var(--app-font-sm);
    line-height: 1.2;
    background: var(--app-color-primary-soft-2);
    cursor: pointer;

    :deep(.van-icon) {
      margin-right: 4px;
    }
  }
}
</style>
