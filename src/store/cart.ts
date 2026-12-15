import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { calcCartTotal } from '@/utils/price'

/**
 * 本地购物车（Pinia + localStorage 持久化，按档口 shopId 隔离）。
 *
 * 设计决策：
 * - 纯本地：下单链路走 POST /quotes（直接提交 items），不依赖后端 cart 表；
 *   后端购物车接口仅作多设备同步用途，将来接入同步层时本 store 接口不变。
 * - 金额一律以「分」为单位的整数存储与计算，展示层用 Money 组件转元。
 * - 跨店策略：store 只提供 hasOtherShop 判断与 add 结果（'ok' | 'conflict'），
 *   清空/确认的 UI 决策由页面层负责。
 */

export interface CartLine {
  shopId: number
  skuId: number
  skuName: string
  /** 商品 id（「再来一单」从订单详情回填时后端无此字段，可缺省） */
  productId?: number
  productName?: string
  /** 单价（分）——加购时快照，结算以报价接口为准；含加料的组合单价 */
  priceCents: number
  qty: number
  /** 加购时可售量快照（展示上限用） */
  sellable: number
  /** 商品图（三期批次 C 拼单行/结算展示用，可选） */
  imageUrl?: string | null
  /** 加料映射（toppingId → 数量）；后端暂无加料数据，预留记录 */
  toppings?: Record<number, number>
}

const STORAGE_KEY = 'campus_delivery_cart'
const MAX_QTY_PER_LINE = 99 // 与后端单规格上限一致

function load(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (l): l is CartLine =>
        typeof l === 'object' &&
        l !== null &&
        typeof (l as CartLine).skuId === 'number' &&
        typeof (l as CartLine).qty === 'number' &&
        (l as CartLine).qty > 0,
    )
  } catch {
    return []
  }
}

export type AddCartResult = 'ok' | 'conflict'

export const useCartStore = defineStore('cart', () => {
  const lines = ref<CartLine[]>(load())

  watch(
    lines,
    (v) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(v))
    },
    { deep: true },
  )

  /** 当前购物车所属档口（空车为 null） */
  const currentShopId = computed<number | null>(() =>
    lines.value.length > 0 ? (lines.value[0]?.shopId ?? null) : null,
  )

  /** 是否已有其他档口的商品（跨店加购检测） */
  function hasOtherShop(shopId: number): boolean {
    const cur = currentShopId.value
    return cur !== null && cur !== shopId
  }

  /** 某规格当前数量 */
  function qtyOf(skuId: number): number {
    return lines.value.find((l) => l.skuId === skuId)?.qty ?? 0
  }

  /** 加购（数量累加）。跨店时不写入，返回 'conflict' 由页面层弹确认 */
  function add(line: Omit<CartLine, 'qty'>, qty = 1): AddCartResult {
    if (!Number.isInteger(qty) || qty <= 0) return 'ok'
    if (hasOtherShop(line.shopId)) return 'conflict'

    const exist = lines.value.find((l) => l.skuId === line.skuId)
    const nextQty = Math.min((exist?.qty ?? 0) + qty, Math.min(MAX_QTY_PER_LINE, line.sellable))
    if (exist) {
      exist.qty = nextQty
    } else {
      lines.value.push({ ...line, qty: nextQty })
    }
    return 'ok'
  }

  /** 减购；减到 0 移除该行 */
  function minus(skuId: number): void {
    const exist = lines.value.find((l) => l.skuId === skuId)
    if (!exist) return
    exist.qty -= 1
    if (exist.qty <= 0) {
      lines.value = lines.value.filter((l) => l.skuId !== skuId)
    }
  }

  /** 设定目标数量（弹层 stepper 用）；≤0 移除 */
  function setQty(skuId: number, qty: number): void {
    if (!Number.isInteger(qty) || qty <= 0) {
      lines.value = lines.value.filter((l) => l.skuId !== skuId)
      return
    }
    const exist = lines.value.find((l) => l.skuId === skuId)
    if (exist) {
      exist.qty = Math.min(qty, Math.min(MAX_QTY_PER_LINE, exist.sellable))
    }
  }

  /** 清空购物车 */
  function clear(): void {
    lines.value = []
  }

  /**
   * 整单替换（「再来一单」回填用）：清空并按成交快照填入。
   * 回填后价格/库存可能已变，须引导用户重新走报价流程。
   */
  function replaceWith(next: CartLine[]): void {
    lines.value = next.map((l) => ({ ...l, qty: Math.max(1, Math.min(l.qty, 99)) }))
  }

  /** 汇总（全分）：总数量 + 总金额 */
  const { count, totalCents } = (() => {
    const count = computed(() => calcCartTotal(lines.value).count)
    const totalCents = computed(() => calcCartTotal(lines.value).totalCents)
    return { count, totalCents }
  })()

  /** 是否为空车 */
  const isEmpty = computed(() => lines.value.length === 0)

  return {
    lines,
    currentShopId,
    hasOtherShop,
    qtyOf,
    add,
    minus,
    setQty,
    clear,
    replaceWith,
    count,
    totalCents,
    isEmpty,
  }
})
