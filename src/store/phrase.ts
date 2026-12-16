import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useUserStore } from '@/store/user'
import { addPhrase, removePhrase } from '@/utils/phrase'
import { PHRASE_MAX, type QuickPhrase } from '@/types/phrase'

const KEY_PREFIX = 'campus_delivery_quick_phrases'

function phrasesKeyOf(userId: number): string {
  return `${KEY_PREFIX}_${userId}`
}

function readPhrases(key: string | null): QuickPhrase[] {
  try {
    if (!key) return []
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return (parsed as QuickPhrase[])
      .filter((p) => typeof p?.id === 'string' && typeof p?.text === 'string')
      .slice(0, PHRASE_MAX)
  } catch {
    return []
  }
}

/**
 * 快捷短语 store（v4.1 P3：按 userId 隔离，≤10 条，增删改 + 去重）。
 */
export const usePhraseStore = defineStore('phrase', () => {
  const userStore = useUserStore()

  const phrases = ref<QuickPhrase[]>([])
  const revision = ref(0)
  let currentKey: string | null = null

  function loadForCurrentUser(): void {
    const userId = userStore.userInfo?.userId
    currentKey = userId !== null && userId !== undefined ? phrasesKeyOf(userId) : null
    phrases.value = readPhrases(currentKey)
  }

  function persist(): void {
    if (!currentKey) return
    try {
      localStorage.setItem(currentKey, JSON.stringify(phrases.value))
    } catch {
      // Quota 兜底
    }
  }

  /** 新增（去重/上限校验；返回 ok/reason） */
  function add(text: string): { ok: boolean; reason?: 'DUPLICATE' | 'FULL' } {
    const result = addPhrase(phrases.value, text)
    if (!result.ok) return { ok: false, reason: result.reason }
    phrases.value = result.list
    revision.value += 1
    persist()
    return { ok: true }
  }

  function remove(id: string): void {
    phrases.value = removePhrase(phrases.value, id)
    revision.value += 1
    persist()
  }

  watch(
    () => userStore.userInfo?.userId ?? null,
    () => loadForCurrentUser(),
    { immediate: true },
  )

  const count = computed(() => phrases.value.length)

  return { phrases, count, revision, loadForCurrentUser, add, remove }
})
