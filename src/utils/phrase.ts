/**
 * 快捷短语纯函数（v4.1 P3，全部可单测）。
 */
import { PHRASE_MAX, PHRASE_TEXT_MAX, type QuickPhrase } from '@/types/phrase'

/** 校验：去空格后 1~20 字 */
export function validatePhrase(text: string): { valid: boolean; message?: string } {
  const trimmed = text.trim()
  if (trimmed.length === 0) return { valid: false, message: '短语不能为空' }
  if (trimmed.length > PHRASE_TEXT_MAX) {
    return { valid: false, message: `短语最多 ${PHRASE_TEXT_MAX} 个字` }
  }
  return { valid: true }
}

/** 追加（去重：同文案不重复；超出上限返回原列表与错误标记） */
export function addPhrase(list: QuickPhrase[], text: string, id = `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`): {
  list: QuickPhrase[]
  ok: boolean
  reason?: 'DUPLICATE' | 'FULL'
} {
  const trimmed = text.trim()
  if (list.some((p) => p.text === trimmed)) return { list, ok: false, reason: 'DUPLICATE' }
  if (list.length >= PHRASE_MAX) return { list, ok: false, reason: 'FULL' }
  return { list: [...list, { id, text: trimmed }], ok: true }
}

/** 删除 */
export function removePhrase(list: QuickPhrase[], id: string): QuickPhrase[] {
  return list.filter((p) => p.id !== id)
}
