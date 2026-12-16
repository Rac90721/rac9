import { defineStore } from 'pinia'
import { ref } from 'vue'
import { themeCssVarsOf, themeOf } from '@/utils/theme'
import type { ThemeId } from '@/types/theme'

const THEME_KEY = 'campus_delivery_theme'

/**
 * 主题 store（v4.1 P3：3 套主题色，CSS 变量全局切换，localStorage 持久化）。
 * 仅覆盖 primary 系 token（价格/警示保持品牌一致，保证卡片对比度与 UI 红线）。
 */
export const useThemeStore = defineStore('theme', () => {
  const themeId = ref<ThemeId>(readTheme())

  function readTheme(): ThemeId {
    try {
      return themeOf(localStorage.getItem(THEME_KEY))
    } catch {
      return 'orange'
    }
  }

  /** 应用主题：覆盖 documentElement 上的 CSS 变量（优先级高于 :root 样式表） */
  function applyTheme(id: ThemeId): void {
    themeId.value = id
    const vars = themeCssVarsOf(id)
    for (const [name, value] of Object.entries(vars)) {
      document.documentElement.style.setProperty(name, value)
    }
    try {
      localStorage.setItem(THEME_KEY, id)
    } catch {
      // Quota 兜底：仅本次会话生效
    }
  }

  /** 启动时应用已保存主题（main.ts 调用） */
  function applyStoredTheme(): void {
    applyTheme(themeId.value)
  }

  return { themeId, applyTheme, applyStoredTheme }
})
