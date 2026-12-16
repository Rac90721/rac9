/**
 * 快捷短语类型（v4.1 P3）。
 * 演示级本地实现：localStorage 按 userId 隔离，最多 10 条。
 * 真实接口切换点：api/personalize.ts（欠债 #21）。
 */

export interface QuickPhrase {
  id: string
  text: string
}

export const PHRASE_MAX = 10
export const PHRASE_TEXT_MAX = 20
