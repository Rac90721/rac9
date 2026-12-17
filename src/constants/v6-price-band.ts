/**
 * v6 类目价格带（2025 真实行情调研，生成与校验共用）。
 * 单位：分（cents）。来源见 PRD §4.2 / 设计 D.6（三个皮匠、36氪、虎嗅、新华网等 2025-12 报道）。
 */

export interface PriceBand {
  minCents: number
  maxCents: number
}

/** 按 art key（品类）定义价格带 */
export const PRICE_BANDS: Record<string, PriceBand> = {
  gaifan: { minCents: 1200, maxCents: 2600 },
  gongbao: { minCents: 1200, maxCents: 2600 },
  huangmenji: { minCents: 1200, maxCents: 2600 },
  'curry-rice': { minCents: 1200, maxCents: 2600 },
  'chicken-rice': { minCents: 1200, maxCents: 2600 },
  'beef-noodle': { minCents: 1000, maxCents: 2200 },
  'mixed-noodle': { minCents: 1000, maxCents: 2200 },
  wonton: { minCents: 1000, maxCents: 2200 },
  burger: { minCents: 800, maxCents: 2600 },
  'fried-chicken': { minCents: 800, maxCents: 2600 },
  fries: { minCents: 800, maxCents: 2600 },
  'milk-tea': { minCents: 600, maxCents: 2000 },
  'fruit-tea': { minCents: 600, maxCents: 2000 },
  coffee: { minCents: 990, maxCents: 2000 },
  water: { minCents: 300, maxCents: 1200 },
  cola: { minCents: 300, maxCents: 1200 },
  'fruit-platter': { minCents: 600, maxCents: 2500 },
  'fruit-cup': { minCents: 600, maxCents: 2500 },
  'fruit-mango': { minCents: 600, maxCents: 2500 },
  'fruit-berry': { minCents: 600, maxCents: 2500 },
  'fruit-watermelon': { minCents: 600, maxCents: 2500 },
  'fruit-box': { minCents: 600, maxCents: 2500 },
  'snack-chips': { minCents: 200, maxCents: 1800 },
  'snack-nuts': { minCents: 200, maxCents: 1800 },
  snack: { minCents: 200, maxCents: 1800 },
  malatang: { minCents: 1500, maxCents: 2200 },
  salad: { minCents: 1600, maxCents: 2800 },
  breakfast: { minCents: 400, maxCents: 1500 },
  cake: { minCents: 500, maxCents: 2200 },
  bread: { minCents: 500, maxCents: 2200 },
  icecream: { minCents: 200, maxCents: 1800 },
  daily: { minCents: 200, maxCents: 2000 },
  oden: { minCents: 200, maxCents: 1800 },
}

/** 按 8 类目（kind）定义价格带（用于类目级抽检） */
export const KIND_PRICE_BANDS: Record<string, PriceBand> = {
  快餐: { minCents: 1200, maxCents: 2600 },
  面食: { minCents: 1000, maxCents: 2200 },
  奶茶: { minCents: 600, maxCents: 2000 },
  炸鸡: { minCents: 800, maxCents: 2600 },
  水果: { minCents: 600, maxCents: 2500 },
  零食: { minCents: 200, maxCents: 1800 },
  饮品: { minCents: 300, maxCents: 2000 },
  便利店: { minCents: 200, maxCents: 2000 },
}

/** 锚点价约束（US-16 ⑤） */
export const ANCHOR_BANDS: Record<string, PriceBand> = {
  宫保鸡丁饭: { minCents: 1990, maxCents: 2290 },
  珍珠奶茶: { minCents: 900, maxCents: 1500 },
  馄饨面: { minCents: 1420, maxCents: 2290 },
  脆皮炸鸡: { minCents: 1990, maxCents: 1990 },
}

/** 价格是否落在品类价格带（无已知品类 → 视为不合规） */
export function inPriceBand(art: string, cents: number): boolean {
  const band = PRICE_BANDS[art]
  if (!band) return false
  return cents >= band.minCents && cents <= band.maxCents
}

/** 类目名 → 是否落在类目价格带 */
export function inKindPriceBand(kind: string, cents: number): boolean {
  const band = KIND_PRICE_BANDS[kind]
  if (!band) return false
  return cents >= band.minCents && cents <= band.maxCents
}
