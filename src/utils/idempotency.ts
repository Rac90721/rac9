/**
 * 幂等键工具。
 * 后端约定：创建单据/状态变更接口带 `Idempotency-Key` 头（≤64 字符）。
 * 同键同内容 → 返回原结果；同键不同内容 → 409。
 * 使用策略：每次用户「点击提交」生成一个新键；重试/断网重发沿用同一个键。
 */
export function newIdempotencyKey(): string {
  const uuid = crypto.randomUUID()
  return uuid.replace(/-/g, '')
}
