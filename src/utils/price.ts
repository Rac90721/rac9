/**
 * 价格计算纯函数（约束：金额一律以「分」为单位的整数计算，展示层才转元）。
 * 规格计价模型：规格组（每组单选一个 SKU）+ 加料（每项可选数量），
 * 覆盖后端现状（单组规格、无加料）与未来扩展（多组/加料），全部纯函数、可单测。
 */

/** 规格选项（计价所需最小字段） */
export interface SkuChoice {
  /** 所属规格组下标（从 0 开始） */
  groupIndex: number
  skuId: number
  priceCents: number
}

/** 加料选择（数量 ≥ 1 才计费） */
export interface ToppingChoice {
  toppingId: number
  qty: number
  priceCents: number
}

/**
 * 计算所选规格合计（分）。
 * 同一规格组取最后一次选择（防重复累计）；未选完的组不参与（返回已选部分金额，
 * 是否「选完」由调用方根据组数校验，本函数不抛错——展示实时价用）。
 */
export function calcSkuTotal(choices: SkuChoice[]): number {
  const byGroup = new Map<number, number>()
  for (const c of choices) {
    if (!Number.isInteger(c.priceCents) || c.priceCents < 0) continue
    byGroup.set(c.groupIndex, c.priceCents)
  }
  let total = 0
  for (const price of byGroup.values()) total += price
  return total
}

/** 计算加料合计（分）；非法数量/价格按 0 处理 */
export function calcToppingTotal(toppings: ToppingChoice[]): number {
  let total = 0
  for (const t of toppings) {
    if (!Number.isInteger(t.qty) || t.qty <= 0) continue
    if (!Number.isInteger(t.priceCents) || t.priceCents < 0) continue
    total += t.qty * t.priceCents
  }
  return total
}

/** 一道菜的合计（分）= 规格合计 + 加料合计 */
export function calcDishTotal(choices: SkuChoice[], toppings: ToppingChoice[]): number {
  return calcSkuTotal(choices) + calcToppingTotal(toppings)
}

/** 购物车行小计（分） */
export function calcLineTotal(priceCents: number, qty: number): number {
  if (!Number.isInteger(priceCents) || priceCents < 0) return 0
  if (!Number.isInteger(qty) || qty <= 0) return 0
  return priceCents * qty
}

/** 购物车汇总（分） */
export function calcCartTotal(lines: ReadonlyArray<{ priceCents: number; qty: number }>): {
  count: number
  totalCents: number
} {
  let count = 0
  let totalCents = 0
  for (const line of lines) {
    const qty = Number.isInteger(line.qty) && line.qty > 0 ? line.qty : 0
    count += qty
    totalCents += calcLineTotal(line.priceCents, qty)
  }
  return { count, totalCents }
}

/**
 * 起送差额（分）：未达标返回正差额，达标/无门槛返回 0。
 * minOrderCents ≤ 0 视为无起送门槛。
 */
export function diffToMinOrder(totalCents: number, minOrderCents: number): number {
  if (!Number.isInteger(totalCents) || totalCents < 0) return minOrderCents > 0 ? minOrderCents : 0
  if (!Number.isInteger(minOrderCents) || minOrderCents <= 0) return 0
  return totalCents >= minOrderCents ? 0 : minOrderCents - totalCents
}

/** 起售价候选（只需要价格；状态/可售由调用方先过滤） */
export interface PriceCandidate {
  priceCents: number
}

/**
 * 起售价（分）：**过滤 0 元规格项**后取最小价（v5 F4 根因修复）。
 *
 * 背景：多规格商品的 `skus` 里混着「去冰 / 少冰 / 正常冰」这类 0 元加价项，
 * 直接 `min(priceCents)` 会把菜品行算成 `¥0.00`（用户看到的假价格）。
 * 口径：只取 `priceCents > 0` 的有效规格；全部为 0（或都非法）时回退原最小价；
 * 空数组返回 0。
 */
export function startingPriceCents(skus: ReadonlyArray<PriceCandidate>): number {
  if (!Array.isArray(skus) || skus.length === 0) return 0
  const prices = skus
    .map((sku) => sku?.priceCents)
    .filter((price): price is number => Number.isInteger(price) && price >= 0)
  if (prices.length === 0) return 0
  const paid = prices.filter((price) => price > 0)
  const pool = paid.length > 0 ? paid : prices
  return Math.min(...pool)
}
