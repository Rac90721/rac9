/**
 * CMS 首页装修类型（批次 4：接真实后端 V4 契约）。
 * GET /cms/home?campusId=1（匿名可访问）→ { banners, kingkong }
 */

export interface CmsBanner {
  id: string
  title: string
  subtitle: string | null
  imageUrl: string | null
  /** [from, to] 两个色值（#RRGGBB）；缺省时前端用品牌渐变 */
  gradient?: [string, string] | null
  /** 前端路由 path（后端只存路径文本，跳转归前端） */
  link: string | null
  available: boolean
}

export interface CmsKingkong {
  key: string
  text: string
  icon: string | null
  gradient?: [string, string] | null
  keyword: string | null
}

export interface CmsHomeResult {
  banners: CmsBanner[]
  kingkong: CmsKingkong[]
}
