# scripts/ 素材与构建脚本

| 脚本 | 作用 | 输入 → 输出 |
|---|---|---|
| `build-assets.py` | v5 本地素材（banner/封面/旧菜品/杂项，progressive JPEG） | `app/backend/data/uploads/seed/` → `src/assets/images/**` |
| `build-assets-v6.py` | v6 33 张品类图 `dishes/gen-*.webp` | ImageGen 原图 → `src/assets/images/dishes/gen-*.webp` |
| `build-named-assets.py` | **v8 一菜一图**：191 张实物图 + 自动生成映射 TS + README 披露 | `D:\外卖平台\v8-dish` → `src/assets/images/dishes/named/nNNN.webp`、`src/constants/dishNamedImages.ts`、`src/assets/images/README.md` |
| `color-metrics-v6.mjs` / `shot-v6*.mjs` | 配色度量 / 截图巡检 | — |

## v8 一菜一图重跑（`scripts/build-named-assets.py`）

元数据目录**在仓库外**（需自备，默认 `D:\外卖平台\v8-dish`，可用环境变量 `V8_DISH_DIR` 覆盖）：

```
D:\外卖平台\v8-dish\
├── manifest_raw.json   # 200 条 {i, name, art, file, src, w, h, ok}
└── raw\<file>          # 按菜名从 Bing 图片检索下载的原始实拍图
```

```bash
# 仓库根目录；用带 Pillow 的 envs/default 解释器
"C:/Users/Admin（无密码）/.workbuddy/binaries/python/envs/default/Scripts/python.exe" \
  scripts/build-named-assets.py
```

脚本行为：

1. 读 `manifest_raw.json` 的 200 条，**跳过 9 个 fallback 索引** `[70,72,73,75,76,85,96,100,195]`
   （水果盒子/鲜果切盒/什锦鲜果盒/草莓蓝莓鲜果杯/蓝莓鲜果杯/杂粮饭轻食碗/美式咖啡/丝绒拿铁/芝士蛋糕
   ——爬图跑偏，运行时回落 `gen-*` 品类图）。
2. 其余 191 张：中心裁方 → 288×288 → webp quality 60；单张 >18KB 自动降档（q50 / 256px…），
   总量超 2.2MB 时继续对最大张降档；输出 `src/assets/images/dishes/named/n{i:03d}.webp`。
3. 重新生成 `src/constants/dishNamedImages.ts`（`DISH_NAMED_IMAGES` / `DISH_NAME_ALIASES`，**勿手改**）。
4. 重写 `src/assets/images/README.md` 中 `<!-- v8-named-images:start/end -->` 披露节（幂等）。

输出为幂等（每次先清 `named/n*.webp` 再写）；改素材只需替换 `v8-dish` 原料后重跑，业务代码零改动。
