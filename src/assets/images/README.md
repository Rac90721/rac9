# 本地图片素材表（v5 · 33 个文件 / 全部项目自有）

生成方式：`python scripts/build-assets.py`（PIL：居中裁切 → 缩放 → 压质，progressive JPEG）。
文件名 = `src/constants/localImages.ts` 的 glob key（`assets/images/` 后去扩展名），放入即生效，无需改代码。

| key | seed 源（`app/backend/data/uploads/seed/`） | 目标尺寸 | 体积 |
|---|---|---|---|
| `banners/banner-1` | `banner-1.jpg` | 750×300 | 31.2KB |
| `banners/banner-2` | `banner-2.jpg` | 750×300 | 40.0KB |
| `banners/banner-3` | `banner-3.jpg` | 750×300 | 36.7KB |
| `shops/shop-1` | `shop-1.jpg` | 200×200 | 12.6KB |
| `shops/shop-2` | `shop-2.jpg` | 200×200 | 11.7KB |
| `shops/shop-3` | `shop-3.jpg` | 200×200 | 9.9KB |
| `dishes/dish-3` | `shop-6.jpg` | 220×220 | 10.3KB |
| `dishes/dish-4` | `soda.jpg` | 220×220 | 7.7KB |
| `dishes/dish-5` | `milk-tea.jpg` | 220×220 | 9.8KB |
| `misc/flash-1` | `shop-6.jpg` | 240×336 | 13.5KB |
| `misc/flash-2` | `milk-tea.jpg` | 240×336 | 13.6KB |
| `misc/flash-3` | `shop-7.jpg` | 240×336 | 17.0KB |
| `misc/flash-4` | `fries.jpg` | 240×336 | 15.2KB |
| `misc/guess-0` | `burger.jpg` | 320×384 | 24.0KB |
| `misc/guess-1` | `rice-b.jpg` | 320×256 | 13.0KB |
| `misc/guess-2` | `mango.jpg` | 320×384 | 10.0KB |
| `misc/guess-3` | `noodles-b.jpg` | 320×256 | 15.7KB |
| `misc/guess-4` | `salad.jpg` | 320×384 | 23.4KB |
| `misc/guess-5` | `cake.jpg` | 320×256 | 14.2KB |
| `misc/reco-8` | `dessert.jpg` | 320×256 | 13.9KB |
| `misc/review-1` | `bread.jpg` | 280×280 | 19.3KB |
| `misc/review-2` | `cake.jpg` | 280×280 | 13.8KB |
| `misc/review-3` | `salad.jpg` | 280×280 | 17.1KB |
| `misc/review-4` | `soup.jpg` | 280×280 | 14.7KB |
| `misc/review-5` | `yogurt.jpg` | 280×280 | 14.4KB |
| `cats/cat-food` | `cat-food.jpg` | 160×160 | 8.8KB |
| `cats/cat-noodle` | `cat-noodle.jpg` | 160×160 | 7.3KB |
| `cats/cat-milkTea` | `cat-milkTea.jpg` | 160×160 | 6.6KB |
| `cats/cat-fried` | `cat-fried.jpg` | 160×160 | 6.3KB |
| `cats/cat-fruit` | `cat-fruit.jpg` | 160×160 | 8.8KB |
| `cats/cat-snack` | `cat-snack.jpg` | 160×160 | 7.3KB |
| `cats/cat-drink` | `cat-drink.jpg` | 160×160 | 4.8KB |
| `cats/cat-all` | `cat-all.jpg` | 160×160 | 8.8KB |

合计 33 个文件 / 约 492KB（单图 ≤40KB；首屏关键图 banner-1 + flash-1/2 + shop-1..3 远低于 300KB 预算）。

> 用途对照：`banners/*` 首页 Banner（`/cms/home` 的 `image_url` 直连此三张）；`shops/*` 档口封面（`/shops` 与 `/shops/{id}/menu` 的 `image_url`、档口 hero 头图）；
> `dishes/dish-{skuId}` 菜品图（宫保鸡丁饭 / 矿泉水 / 珍珠奶茶）；`misc/flash-*` 秒杀；`misc/guess-*` 猜你喜欢；`misc/reco-8` 推荐候选；
> `misc/review-*` 评价晒图；`cats/cat-*` 金刚区实拍（未命中回退内置 SVG）。

> v5 R2 语义修订（D-14）：`dishes/dish-3`（宫保鸡丁饭）与 `misc/flash-1`（秒杀 宫保鸡丁饭）原取 `rice-a.jpg` 实为汉堡图 → 改取 `shop-6.jpg`（米饭盘）；
> `misc/flash-3`（拉面套餐）原取 `noodles-a.jpg`（意面虾）→ 改取 `shop-7.jpg`（中式汤面）。

## 来源与合规声明

1. **只用**仓库自带 `app/backend/data/uploads/seed/` 的项目自有 seed 实拍（51 张）；仅做裁切 + 缩放 + 压质，不调色、不改内容、不引入任何外部版权图。
2. **禁止**使用 `research/ui_learn/imgs`（320 张 Bing 抓取）与 `research/posters/imgs`（5005 张，带素材站水印）——版权与画质双不合格。
3. Unsplash 外链仅作为 `withLocalFallback()` 的 fallback：本地 key 命中时不会发起外链请求（断外网也能全图显示）。
4. 空态插画为 `components/common/AppState.vue` 内的内联 SVG，不落盘、不占素材额度。
5. 同一张图允许跨页复用（如 `shop-6.jpg` → `dishes/dish-3` + `misc/flash-1`，同一道菜的两个位），但**同一屏不重复出现同一图 ≥2 次**：
   首页的秒杀（flash-1..4）与猜你喜欢（guess-0..5）已错开；`recommend-config` 的 8 条候选已改为互不相同 key。
6. 尺寸按 2× DPR 显示尺寸定档（金刚区 52px → 160px、菜品 88px → 220px、封面 96px → 200px、Banner 750px 全宽），兼顾清晰度与体积。
7. 更换素材：把新图放进 `app/backend/data/uploads/seed/` 并更新 `scripts/build-assets.py` 的映射，重跑脚本即可（key 不变，零代码改动）。
