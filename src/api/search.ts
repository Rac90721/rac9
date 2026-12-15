/**
 * 搜索接口（批次 1：接真实后端 V4/V6 契约）。
 * - searchProducts：跨店商品搜索 GET /search/products?keyword=&limit=
 * - inShopSearch：店内搜索 GET /shops/{id}/products/search?keyword=&limit=
 * - getHotWords：热词 GET /search/hot（失败回退 HOT_KEYWORDS 由页面层处理）
 * - getSuggestWords：联想 GET /search/suggest?keyword=
 */
import { get } from './request'
import { API } from '@/constants/api'
import type { RequestOptions } from '@/types/api'
import type {
  HotWordsResult,
  SearchProductsResult,
  SuggestResult,
} from '@/types/search'

/** 跨店商品搜索（搜索页商品 Tab） */
export function searchProducts(
  keyword: string,
  options?: RequestOptions,
): Promise<SearchProductsResult> {
  return get<SearchProductsResult>(
    API.SEARCH_PRODUCTS,
    { keyword, limit: 20 },
    options,
  )
}

/** 店内搜索（档口页搜索条，仅本店商品） */
export function inShopSearch(
  shopId: number,
  keyword: string,
  options?: RequestOptions,
): Promise<SearchProductsResult> {
  return get<SearchProductsResult>(
    API.shopProductSearch(shopId),
    { keyword, limit: 20 },
    options,
  )
}

/** 热门搜索词 */
export function getHotWords(options?: RequestOptions): Promise<HotWordsResult> {
  return get<HotWordsResult>(API.SEARCH_HOT, undefined, options)
}

/** 搜索联想（实时下拉候选） */
export function getSuggestWords(
  keyword: string,
  options?: RequestOptions,
): Promise<SuggestResult> {
  return get<SuggestResult>(API.SEARCH_SUGGEST, { keyword }, options)
}
