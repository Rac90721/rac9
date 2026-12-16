<template>
  <span class="user-avatar" :style="rootStyle">
    <AppImage
      v-if="resolvedSrc"
      :src="resolvedSrc"
      :alt="displayName"
      class="user-avatar__img"
      :style="{ width: `${size}px`, height: `${size}px` }"
    >
      <template #fallback>
        <span class="user-avatar__fallback" :style="fallbackStyle">{{ initial }}</span>
      </template>
    </AppImage>
    <!-- 无头像：昵称首字彩圈兜底（Mock 成员行为不变） -->
    <span v-else class="user-avatar__fallback" :style="fallbackStyle">{{ initial }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import AppImage from '@/components/common/AppImage.vue'
import { BUILTIN_AVATARS } from '@/constants/profile-assets'
import { avatarKindOf } from '@/utils/profile'

interface Props {
  /** 头像（内置 key avatar-N / data URL / /uploads 路径 / 空） */
  avatar?: string | null
  /** 昵称（首字彩圈兜底用） */
  nickname?: string | null
  /** 兜底文案（无昵称时，如「同学」） */
  fallbackText?: string
  /** 尺寸（px） */
  size?: number
}

const props = withDefaults(defineProps<Props>(), {
  avatar: null,
  nickname: null,
  fallbackText: '同学',
  size: 28,
})

const AVATAR_COLORS = ['#FF6B35', '#3B82F6', '#07C160', '#F59E0B', '#8B5CF6', '#EC4899', '#0EA5E9', '#EF4444']

/** 头像解析：内置 key → SVG data-URI；上传/路径 → 原样 */
const resolvedSrc = computed(() => {
  const avatar = props.avatar
  if (!avatar) return null
  if (avatarKindOf(avatar) === 'builtin') return BUILTIN_AVATARS[avatar] ?? null
  return avatar
})

const displayName = computed(() => props.nickname?.trim() || props.fallbackText)
const initial = computed(() => displayName.value.slice(0, 1))

/** 首字彩圈色：昵称字符码稳定映射（同人同色） */
const fallbackColor = computed(() => {
  const name = displayName.value
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)!) % 9973
  return AVATAR_COLORS[hash % AVATAR_COLORS.length] ?? AVATAR_COLORS[0]!
})

const rootStyle = computed(() => ({ width: `${props.size}px`, height: `${props.size}px` }))
const fallbackStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  fontSize: `${Math.round(props.size * 0.42)}px`,
  background: `linear-gradient(135deg, ${fallbackColor.value}, ${fallbackColor.value}CC)`,
}))
</script>

<style scoped lang="scss">
.user-avatar {
  display: inline-flex;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 50%;
  vertical-align: middle;

  &__img {
    display: block;
    border-radius: 50%;
    object-fit: cover;
  }

  &__fallback {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    color: #fff;
    font-weight: var(--app-font-weight-bold);
  }
}
</style>
