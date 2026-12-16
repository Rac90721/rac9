<template>
  <div class="phrases-page">
    <van-nav-bar title="快捷短语" left-arrow fixed placeholder @click-left="goBack" />

    <!-- 新增 -->
    <van-cell-group inset>
      <van-field
        v-model="draft"
        placeholder="如：放楼下 / 不要香菜 / 多给双筷子（≤20 字）"
        maxlength="20"
        show-word-limit
      >
        <template #button>
          <van-button size="small" type="primary" round :disabled="draft.trim() === ''" @click="onAdd">
            添加
          </van-button>
        </template>
      </van-field>
    </van-cell-group>

    <!-- 列表（三态） -->
    <LoadingSkeleton v-if="loading" type="list" :rows="3" />
    <EmptyState v-else-if="phrases.length === 0" icon="edit" description="还没有快捷短语，添加后可在结算页与 IM 一键使用" />
    <van-cell-group v-else inset title="我的短语（{{ phrases.length }}/10）">
      <van-cell v-for="phrase in phrases" :key="phrase.id" :title="phrase.text">
        <template #right-icon>
          <van-icon name="cross" color="var(--app-color-text-4)" @click="onRemove(phrase.id)" />
        </template>
      </van-cell>
    </van-cell-group>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { usePhraseStore } from '@/store/phrase'
import { validatePhrase } from '@/utils/phrase'
import EmptyState from '@/components/common/EmptyState.vue'
import LoadingSkeleton from '@/components/common/LoadingSkeleton.vue'

const router = useRouter()
const phraseStore = usePhraseStore()

const draft = ref('')
const loading = ref(true)
const phrases = computed(() => phraseStore.phrases)

function onAdd(): void {
  const check = validatePhrase(draft.value)
  if (!check.valid) {
    showToast(check.message ?? '短语不合法')
    return
  }
  const result = phraseStore.add(draft.value)
  if (!result.ok) {
    showToast(result.reason === 'FULL' ? '最多 10 条短语' : '短语已存在')
    return
  }
  draft.value = ''
  showToast('已添加')
}

function onRemove(id: string): void {
  phraseStore.remove(id)
}

function goBack(): void {
  void router.back()
}

onMounted(() => {
  phraseStore.loadForCurrentUser()
  setTimeout(() => {
    loading.value = false
  }, 150)
})
</script>

<style scoped lang="scss">
.phrases-page {
  min-height: 100vh;
  padding-bottom: var(--app-space-6);
  background: var(--app-color-bg-page);
}
</style>
