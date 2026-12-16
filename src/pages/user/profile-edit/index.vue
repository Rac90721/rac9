<template>
  <div class="profile-edit">
    <van-nav-bar title="编辑资料" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <van-button size="mini" round type="primary" :loading="saving" @click="onSave">保存</van-button>
      </template>
    </van-nav-bar>

    <!-- 头像预览 -->
    <div class="profile-edit__preview">
      <UserAvatar :avatar="draftAvatar" :nickname="draftNickname || '同学'" :size="72" />
    </div>

    <!-- 内置头像宫格 -->
    <van-cell-group inset title="选择头像（内置）">
      <div class="profile-edit__avatar-grid">
        <button
          v-for="key in BUILTIN_AVATAR_KEYS"
          :key="key"
          class="profile-edit__avatar-item"
          :class="{ 'profile-edit__avatar-item--active': draftAvatar === key }"
          type="button"
          @click="onPickBuiltin(key)"
        >
          <img :src="BUILTIN_AVATARS[key]" alt="内置头像" class="profile-edit__avatar-img" />
        </button>
      </div>
      <div class="profile-edit__upload">
        <van-uploader
          :after-read="onUpload"
          :max-count="1"
          :max-size="2 * 1024 * 1024"
          accept="image/*"
          @oversize="showToast('图片不能超过 2MB')"
        >
          <van-button size="small" round plain type="primary" icon="photograph">
            本地上传（自动压缩至 200×200）
          </van-button>
        </van-uploader>
      </div>
    </van-cell-group>

    <!-- 昵称 + 签名 -->
    <van-cell-group inset title="基本资料">
      <van-field
        v-model="draftNickname"
        label="昵称"
        placeholder="2~16 个字符"
        maxlength="16"
        show-word-limit
      />
      <van-field
        v-model="draftBio"
        label="个性签名"
        placeholder="一句话介绍自己（≤50 字）"
        maxlength="50"
        show-word-limit
      />
    </van-cell-group>

    <!-- 主页背景 -->
    <van-cell-group inset title="主页背景">
      <div class="profile-edit__backgrounds">
        <button
          v-for="key in PROFILE_BACKGROUND_KEYS"
          :key="key"
          class="profile-edit__background"
          :class="{ 'profile-edit__background--active': draftBackground === key }"
          :style="{ background: PROFILE_BACKGROUNDS[key] }"
          type="button"
          @click="draftBackground = key"
        >
          <van-icon v-if="draftBackground === key" name="success" color="#fff" size="18" />
        </button>
      </div>
    </van-cell-group>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import type { UploaderAfterRead } from 'vant'
import { useUserStore } from '@/store/user'
import { BUILTIN_AVATARS, BUILTIN_AVATAR_KEYS, PROFILE_BACKGROUNDS, PROFILE_BACKGROUND_KEYS } from '@/constants/profile-assets'
import { compressAvatarFile } from '@/utils/image-compress'
import UserAvatar from '@/components/common/UserAvatar.vue'

const router = useRouter()
const userStore = useUserStore()

const draftNickname = ref('')
const draftBio = ref('')
const draftAvatar = ref<string | null>(null)
const draftBackground = ref('bg-1')
const saving = ref(false)

onMounted(() => {
  const info = userStore.userInfo
  draftNickname.value = info?.nickname ?? ''
  draftBio.value = info?.bio ?? ''
  draftAvatar.value = info?.avatar ?? null
  draftBackground.value = info?.homeBackgroundId ?? 'bg-1'
})

function onPickBuiltin(key: string): void {
  draftAvatar.value = key
}

/**
 * 本地上传（硬性约束）：≤2MB 原始图 → canvas 200×200 → WebP/JPEG 0.8 → dataURL ≤ 预算。
 * 压缩失败/超预算 → 提示并回退内置头像（绝不留碎图、绝不拖垮 store）。
 */
async function onUpload(item: UploaderAfterRead): Promise<void> {
  const file = item.file
  if (!(file instanceof File)) return
  const result = await compressAvatarFile(file)
  if (result.ok && result.dataUrl) {
    draftAvatar.value = result.dataUrl
    showToast('头像已压缩保存（约 200×200）')
    return
  }
  if (result.reason === 'TOO_LARGE') showToast('图片不能超过 2MB')
  else if (result.reason === 'QUOTA_EXCEEDED') {
    showToast('压缩后仍超预算，已回退内置头像')
    draftAvatar.value = 'avatar-1'
  } else {
    showToast('图片处理失败，请换一张试试')
  }
}

async function onSave(): Promise<void> {
  if (saving.value) return
  saving.value = true
  try {
    const result = userStore.updateProfile({
      nickname: draftNickname.value,
      bio: draftBio.value,
      avatar: draftAvatar.value,
      homeBackgroundId: draftBackground.value,
    })
    if (!result.ok) {
      showToast(result.message ?? '保存失败')
      return
    }
    showToast('资料已保存')
    void router.back()
  } finally {
    saving.value = false
  }
}

function goBack(): void {
  void router.back()
}
</script>

<style scoped lang="scss">
.profile-edit {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);

  &__preview {
    display: flex;
    justify-content: center;
    padding: var(--app-space-5) 0 var(--app-space-3);
  }

  &__avatar-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--app-space-3);
    padding: var(--app-space-3) var(--app-space-4);
  }

  &__avatar-item {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 6px;
    border: 2px solid transparent;
    border-radius: 50%;
    background: transparent;
    cursor: pointer;

    &--active {
      border-color: var(--app-color-primary);
    }
  }

  &__avatar-img {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    object-fit: cover;
  }

  &__upload {
    display: flex;
    justify-content: center;
    padding: 0 var(--app-space-4) var(--app-space-4);
  }

  &__backgrounds {
    display: flex;
    gap: var(--app-space-3);
    padding: var(--app-space-3) var(--app-space-4);
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__background {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 72px;
    height: 44px;
    border: 2px solid transparent;
    border-radius: var(--app-radius-md);
    cursor: pointer;

    &--active {
      border-color: var(--app-color-primary);
    }
  }
}
</style>
