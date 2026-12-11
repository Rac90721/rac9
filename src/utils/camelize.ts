import { camelCase, isPlainObject } from 'lodash-es'

/**
 * 深度 snake_case → camelCase 键转换。
 *
 * 背景：后端响应中「数据库行直接透传」的字段是 snake_case（如 total_cents），
 * 「手工构造」的字段是 camelCase（如 itemAmountCents），同一响应内混用。
 * 前端统一转换后只面对 camelCase。
 *
 * 安全性：
 * - 仅转换「对象」的键名；数组递归；其余值（字符串/数字/null/Date）原样保留。
 * - 因此 detail_json 这类「值为 JSON 字符串」的字段不会被误改内容，只会把键名转成 detailJson。
 * - 已是 camelCase 的键（无下划线）经 camelCase() 后保持原样。
 */
export function camelizeKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => camelizeKeys(item)) as T
  }
  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      result[camelCase(key)] = camelizeKeys(val)
    }
    return result as T
  }
  return value
}
