<template>
  <div class="preference-page">
    <van-nav-bar title="口味偏好" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <van-button size="mini" round type="primary" :loading="saving" @click="onSave">保存</van-button>
      </template>
    </van-nav-bar>

    <!-- 辣度偏好（单选） -->
    <van-cell-group inset title="辣度偏好">
      <div class="preference-page__options">
        <span
          v-for="option in SPICY_OPTIONS"
          :key="option.key"
          class="preference-page__chip"
          :class="{ 'preference-page__chip--active': draft.spicy === option.key }"
          role="button"
          @click="draft.spicy = option.key as SpicyLevel"
        >
          {{ option.text }}
        </span>
      </div>
    </van-cell-group>

    <!-- 忌口（多选） -->
    <van-cell-group inset title="忌口（多选）">
      <div class="preference-page__options">
        <span
          v-for="option in AVOID_OPTIONS"
          :key="option.key"
          class="preference-page__chip"
          :class="{ 'preference-page__chip--active': draft.avoid.includes(option.key) }"
          role="button"
          @click="toggleAvoid(option.key)"
        >
          {{ option.text }}
        </span>
      </div>
    </van-cell-group>

    <!-- 饮品甜度 / 冰量（单选） -->
    <van-cell-group inset title="饮品甜度">
      <div class="preference-page__options">
        <span
          v-for="option in SWEETNESS_OPTIONS"
          :key="option.key"
          class="preference-page__chip"
          :class="{ 'preference-page__chip--active': draft.sweetness === option.key }"
          role="button"
          @click="draft.sweetness = option.key as SweetnessLevel"
        >
          {{ option.text }}
        </span>
      </div>
    </van-cell-group>

    <van-cell-group inset title="饮品冰量">
      <div class="preference-page__options">
        <span
          v-for="option in ICE_OPTIONS"
          :key="option.key"
          class="preference-page__chip"
          :class="{ 'preference-page__chip--active': draft.ice === option.key }"
          role="button"
          @click="draft.ice = option.key as IceLevel"
        >
          {{ option.text }}
        </span>
      </div>
    </van-cell-group>

    <!-- 常吃品类（多选） -->
    <van-cell-group inset title="常吃品类（多选，影响猜你喜欢排序）">
      <div class="preference-page__options">
        <span
          v-for="option in CATEGORY_OPTIONS"
          :key="option.key"
          class="preference-page__chip"
          :class="{ 'preference-page__chip--active': draft.favoriteCategories.includes(option.key) }"
          role="button"
          @click="toggleCategory(option.key)"
        >
          {{ option.text }}
        </span>
      </div>
    </van-cell-group>

    <!-- 预览与重置 -->
    <div class="preference-page__foot">
      <div v-if="previewTags.length > 0" class="preference-page__preview">
        <span class="preference-page__preview-label">结算页将出现：</span>
        <span v-for="tag in previewTags" :key="tag" class="preference-page__preview-tag">{{ tag }}</span>
      </div>
      <van-button size="small" round plain type="default" @click="onReset">恢复默认</van-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { usePreferenceStore } from '@/store/preference'
import { defaultPreferences, remarkTagsOf } from '@/utils/preference'
import {
  AVOID_OPTIONS,
  CATEGORY_OPTIONS,
  ICE_OPTIONS,
  SPICY_OPTIONS,
  SWEETNESS_OPTIONS,
  type IceLevel,
  type SpicyLevel,
  type SweetnessLevel,
  type UserPreferences,
} from '@/types/preference'

const router = useRouter()
const preferenceStore = usePreferenceStore()

const draft = ref<UserPreferences>(defaultPreferences())
const saving = ref(false)

const previewTags = computed(() => remarkTagsOf(draft.value))

onMounted(() => {
  preferenceStore.loadForCurrentUser()
  draft.value = { ...preferenceStore.preferences }
})

function toggleAvoid(key: string): void {
  const list = draft.value.avoid.includes(key)
    ? draft.value.avoid.filter((k) => k !== key)
    : [...draft.value.avoid, key]
  draft.value = { ...draft.value, avoid: list }
}

function toggleCategory(key: string): void {
  const list = draft.value.favoriteCategories.includes(key)
    ? draft.value.favoriteCategories.filter((k) => k !== key)
    : [...draft.value.favoriteCategories, key]
  draft.value = { ...draft.value, favoriteCategories: list }
}

function onSave(): void {
  if (saving.value) return
  saving.value = true
  try {
    preferenceStore.update(draft.value)
    showToast('偏好已保存')
    void router.back()
  } finally {
    saving.value = false
  }
}

function onReset(): void {
  draft.value = defaultPreferences()
  showToast('已恢复默认（保存后生效）')
}

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.preference-page {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);

  &__options {
    display: flex;
    flex-wrap: wrap;
    gap: var(--app-space-2);
    padding: var(--app-space-3) var(--app-space-4);
  }

  &__chip {
    padding: 6px 16px;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-text-2);
    font-size: var(--app-font-sm);
    background: var(--app-color-bg-page);
    cursor: pointer;

    &--active {
      color: #fff;
      background: linear-gradient(90deg, var(--app-color-primary), var(--app-color-warning));
    }
  }

  &__foot {
    display: flex;
    flex-direction: column;
    gap: var(--app-space-3);
    padding: var(--app-space-4);
  }

  &__preview {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--app-space-2);
  }

  &__preview-label {
    color: var(--app-color-text-3);
    font-size: var(--app-font-xs);
  }

  &__preview-tag {
    padding: 2px 10px;
    border-radius: var(--app-radius-xl);
    color: var(--app-color-primary);
    font-size: var(--app-font-xs);
    background: var(--app-color-primary-soft);
  }
}
</style>
