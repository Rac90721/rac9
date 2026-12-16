/**
 * 本地图片素材映射（四期任务二）。
 * 通过 import.meta.glob（eager）扫描 `src/assets/images/**`，构建
 * 「相对 images 目录、去扩展名的路径 → 打包后 URL」映射。
 *
 * ⚠️ 惰性加载（getLocalImages 内调用 glob）：import.meta.glob 是 vite 编译期宏，
 * 必须避免在 vite.config 依赖链（mock/dev-mock → handlers → 本模块）的模块顶层执行——
 * config 由 esbuild 打包、无该宏转换，顶层调用会直接崩。函数内调用 + 调用方 try/catch 兜底，
 * config 上下文安全回退空表。
 *
 * 约定目录（放入即生效，无需改代码）：
 *   assets/images/banners/banner-1.webp …（首页 Banner）
 *   assets/images/shops/shop-1.webp …（档口封面）
 *   assets/images/dishes/dish-{skuId}.webp …（菜品图）
 *   assets/images/misc/review-1.webp、flash-1.webp、guess-1.webp、reco-1.webp …（评价/秒杀/猜你喜欢/推荐）
 *
 * 目录不存在或单图缺失 = 空表/缺键，`withLocalFallback()` 自动回退远程源，零报错。
 */

let cache: Record<string, string> | null = null

export function getLocalImages(): Record<string, string> {
  if (cache) return cache
  const modules = import.meta.glob('../assets/images/**/*.{webp,jpg,jpeg,png}', {
    eager: true,
  }) as Record<string, { default: string }>
  const map: Record<string, string> = {}
  for (const [path, mod] of Object.entries(modules)) {
    const key = path
      .replace('../assets/images/', '')
      .replace(/\.(webp|jpg|jpeg|png)$/, '')
      .replaceAll('\\', '/')
    map[key] = mod.default
  }
  cache = map
  return map
}
