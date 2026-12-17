# 本地图片素材表（v5 · 33 个文件 / 全部项目自有）

生成方式：`python scripts/build-assets.py`（PIL：居中裁切 → 缩放 → 压质，progressive JPEG）。
文件名 = `src/constants/localImages.ts` 的 glob key（`assets/images/` 后去扩展名），放入即生效，无需改代码。

| key | seed 源（`app/backend/data/uploads/seed/`） | 目标尺寸 | 体积 | 用途 |
|---|---|---|---|---|
| `banners/banner-1` | `banner-1.jpg`（原图 2.35MB，已重压） | 750×300 | 35.1KB | 首页 Banner 1 |
| `banners/banner-2` | `banner-2.jpg` | 750×300 | 49.2KB | 首页 Banner 2 |
| `banners/banner-3` | `banner-3.jpg` | 750×300 | 41.8KB | 首页 Banner 3 |
| `shops/shop-1` | `shop-1.jpg` | 320×320 | 29.0KB | 第一食堂快餐封面 |
| `shops/shop-2` | `shop-2.jpg` | 320×320 | 29.0KB | 二食堂套餐窗口封面 |
| `shops/shop-3` | `shop-3.jpg` | 320×320 | 23.7KB | 校园便利店封面 |
| `dishes/dish-3` | `rice-a.jpg` | 320×320 | 27.8KB | 宫保鸡丁饭 |
| `dishes/dish-4` | `soda.jpg` | 320×320 | 13.4KB | 矿泉水 550ml |
| `dishes/dish-5` | `milk-tea.jpg` | 320×320 | 17.4KB | 珍珠奶茶 |
| `misc/flash-1` | `rice-a.jpg` | 300×420 | 32.4KB | 秒杀 宫保鸡丁饭 |
| `misc/flash-2` | `milk-tea.jpg` | 300×420 | 20.0KB | 秒杀 珍珠奶茶 |
| `misc/flash-3` | `noodles-a.jpg` | 300×420 | 22.9KB | 秒杀 拉面套餐 |
| `misc/flash-4` | `fries.jpg` | 300×420 | 22.7KB | 秒杀 汉堡薯条双人餐 |
| `misc/guess-0` | `burger.jpg` | 400×480 | 38.3KB | 猜你喜欢 芝士汉堡 |
| `misc/guess-1` | `rice-b.jpg` | 400×320 | 18.9KB | 猜你喜欢 黄焖鸡米饭 |
| `misc/guess-2` | `mango.jpg` | 400×480 | 16.1KB | 猜你喜欢 芒果冰沙 |
| `misc/guess-3` | `noodles-b.jpg` | 400×320 | 22.4KB | 猜你喜欢 黑椒牛肉面 |
| `misc/guess-4` | `salad.jpg` | 400×480 | 33.7KB | 猜你喜欢 轻食沙拉碗 |
| `misc/guess-5` | `cake.jpg` | 400×320 | 21.0KB | 猜你喜欢 草莓奶油松饼 |
| `misc/reco-8` | `dessert.jpg` | 400×320 | 21.1KB | 推荐候选（订单页/首页引擎） |
| `misc/review-1` | `bread.jpg` | 400×400 | 38.9KB | 评价晒图 1 |
| `misc/review-2` | `cake.jpg` | 400×400 | 25.5KB | 评价晒图 2 |
| `misc/review-3` | `salad.jpg` | 400×400 | 30.3KB | 评价晒图 3 |
| `misc/review-4` | `soup.jpg` | 400×400 | 24.4KB | 评价晒图 4 |
| `misc/review-5` | `yogurt.jpg` | 400×400 | 26.4KB | 评价晒图 5 |
| `cats/cat-food` | `cat-food.jpg` | 320×320 | 21.9KB | 金刚区 · 快餐 |
| `cats/cat-noodle` | `cat-noodle.jpg` | 320×320 | 17.9KB | 金刚区 · 面食 |
| `cats/cat-milkTea` | `cat-milkTea.jpg` | 320×320 | 15.8KB | 金刚区 · 奶茶 |
| `cats/cat-fried` | `cat-fried.jpg` | 320×320 | 15.3KB | 金刚区 · 炸鸡 |
| `cats/cat-fruit` | `cat-fruit.jpg` | 320×320 | 21.7KB | 金刚区 · 水果 |
| `cats/cat-snack` | `cat-snack.jpg` | 320×320 | 17.8KB | 金刚区 · 零食 |
| `cats/cat-drink` | `cat-drink.jpg` | 320×320 | 11.1KB | 金刚区 · 饮品 |
| `cats/cat-all` | `cat-all.jpg` | 320×320 | 21.7KB | 金刚区 · 全部 |

合计 33 个文件 / 约 824KB（单图 ≤50KB，首屏关键图远低于 300KB 预算）。

## 来源与合规声明

1. **只用**仓库自带 `app/backend/data/uploads/seed/` 的项目自有 seed 实拍（51 张）；仅做裁切 + 缩放 + 压质，不调色、不改内容、不引入任何外部版权图。
2. **禁止**使用 `research/ui_learn/imgs`（320 张 Bing 抓取）与 `research/posters/imgs`（5005 张，带素材站水印）——版权与画质双不合格。
3. Unsplash 外链仅作为 `withLocalFallback()` 的 fallback：本地 key 命中时不会发起外链请求（断外网也能全图显示）。
4. 空态插画为 `components/common/AppState.vue` 内的内联 SVG（`<symbol>`），不落盘、不占素材额度。
5. 同一张图允许跨页复用（如 `rice-a.jpg` → `dishes/dish-3` + `misc/flash-1`），但**同一屏不重复出现同一图 ≥2 次**：
   首页的秒杀（flash-1..4）与猜你喜欢（guess-0..5）已错开；`recommend-config` 的 8 条候选已改为互不相同 key。
6. 更换素材：把新图放进 `app/backend/data/uploads/seed/` 并更新 `scripts/build-assets.py` 的映射，重跑脚本即可（key 不变，零代码改动）。
