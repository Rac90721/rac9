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

---

<!-- v8-named-images:start -->

## v8 一菜一图（named/*.webp · 191 张）

按 200 个菜名逐菜配实物照：**191 张** `dishes/named/nNNN.webp`（`n000`–`n199` 编号 = 菜名清单索引，跳过 9 个 fallback 索引），合计约 **1761KB**（单张 1.9KB–17.8KB，≤18KB）；其中 110 张为去水印处理（裁去底部 8.5% 水印带），另有 24 张带水印/广告字样/一图多名的图片已重新检索替换。

| 项 | 值 |
|---|---|
| 生成脚本 | `scripts/build-named-assets.py`（重跑见 `scripts/README.md`） |
| 原料（外部） | `D:\外卖平台\v8-dish\manifest_raw.json` + `raw/<file>`（按菜名检索实拍图：首轮 Bing，v8-r2 复检替换 24 张走 360/百度图片） |
| 尺寸/质量 | `cropBand` 来源先裁底部 8.5% 水印带（昵图网 nximg 110 张）→ 中心裁方 → 288×288 → webp quality 60（>18KB 自动降档 q50/256px…） |
| 张数/总量 | 191 张 / 1803718 字节（单张最大 18238 字节 = n140） |
| 代码映射 | `src/constants/dishNamedImages.ts`（自动生成，勿手改） |
| 来源披露 | 完整 URL 清单见 `deliverables/qa-acceptance/v8/manifest_raw.json` |

**9 个 fallback 菜名**（爬图跑偏，主理人目检裁定不用爬图 → 回落 `gen-*` 品类图）：

| 索引 | 菜名 | art（回落文件） |
|---|---|---|
| 070 | 水果盒子 | `gen-fruit-box.webp` |
| 072 | 鲜果切盒 | `gen-fruit-box.webp` |
| 073 | 什锦鲜果盒 | `gen-fruit-box.webp` |
| 075 | 草莓蓝莓鲜果杯 | `gen-fruit-berry.webp` |
| 076 | 蓝莓鲜果杯 | `gen-fruit-berry.webp` |
| 085 | 杂粮饭轻食碗 | `gen-salad.webp` |
| 096 | 美式咖啡 | `gen-coffee.webp` |
| 100 | 丝绒拿铁 | `gen-coffee.webp` |
| 195 | 芝士蛋糕 | `gen-cake.webp` |

**别名**：运营位菜名 `珍珠奶茶（中杯）` → 正名 `珍珠奶茶`（`n042`），见 `DISH_NAME_ALIASES`。

**合规声明**：191 张实物照来自公开图片检索（URL 见上表清单），已裁去图库水印并替换带广告字样的图片，仅作本项目演示/教学素材；
版权归原作者，如需商用请替换为自有素材（替换后重跑 `scripts/build-named-assets.py`，零代码改动）。

<!-- v8-named-images:end -->
