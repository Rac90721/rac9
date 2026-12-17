#!/usr/bin/env python
"""v5 素材管道：把仓库自带 seed 实拍压成前端素材位（src/assets/images/**）。

来源：`app/backend/data/uploads/seed/`（项目自有 seed，51 张，随仓库入库）。
合规：**只用自有 seed**，仅做居中裁切 + 缩放 + 压质；不使用 `research/ui_learn`（抓取图）
与 `research/posters`（带水印）任何素材；Unsplash 仅作前端 fallback（不落盘）。
输出：`src/assets/images/<key>.jpg`，key 与 `src/constants/localImages.ts` 的 glob 去扩展名后一致。

用法：python scripts/build-assets.py
"""
from __future__ import annotations

import io
import sys
from pathlib import Path

from PIL import Image, ImageOps

# ROOT = 仓库根（rac9-latest/）
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "src" / "assets" / "images"
# 默认从同级工作区取后端 seed（rac9-latest 与 app/backend 同级目录结构）
SEED_DIR = ROOT.parent / "app" / "backend" / "data" / "uploads" / "seed"

# (key, seed 文件名, 目标宽, 目标高, 质量, 体积上限 KB)
ASSETS: list[tuple[str, str, int, int, int, int]] = [
    # ── Banner（首页 750×300）──
    ("banners/banner-1", "banner-1.jpg", 750, 300, 68, 40),
    ("banners/banner-2", "banner-2.jpg", 750, 300, 68, 40),
    ("banners/banner-3", "banner-3.jpg", 750, 300, 68, 40),
    # ── 档口封面 ──
    ("shops/shop-1", "shop-1.jpg", 200, 200, 74, 16),
    ("shops/shop-2", "shop-2.jpg", 200, 200, 74, 16),
    ("shops/shop-3", "shop-3.jpg", 200, 200, 74, 16),
    # ── 菜品 ──
    ("dishes/dish-3", "rice-a.jpg", 220, 220, 74, 16),
    ("dishes/dish-4", "soda.jpg", 220, 220, 74, 16),
    ("dishes/dish-5", "milk-tea.jpg", 220, 220, 74, 16),
    # ── 秒杀（2:3 竖图）──
    ("misc/flash-1", "rice-a.jpg", 240, 336, 72, 22),
    ("misc/flash-2", "milk-tea.jpg", 240, 336, 72, 22),
    ("misc/flash-3", "noodles-a.jpg", 240, 336, 72, 22),
    ("misc/flash-4", "fries.jpg", 240, 336, 72, 22),
    # ── 猜你喜欢 ──
    ("misc/guess-0", "burger.jpg", 320, 384, 70, 24),
    ("misc/guess-1", "rice-b.jpg", 320, 256, 70, 24),
    ("misc/guess-2", "mango.jpg", 320, 384, 70, 24),
    ("misc/guess-3", "noodles-b.jpg", 320, 256, 70, 24),
    ("misc/guess-4", "salad.jpg", 320, 384, 70, 24),
    ("misc/guess-5", "cake.jpg", 320, 256, 70, 24),
    # ── 推荐 ──
    ("misc/reco-8", "dessert.jpg", 320, 256, 70, 24),
    # ── 评价晒图 ──
    ("misc/review-1", "bread.jpg", 280, 280, 70, 24),
    ("misc/review-2", "cake.jpg", 280, 280, 70, 24),
    ("misc/review-3", "salad.jpg", 280, 280, 70, 24),
    ("misc/review-4", "soup.jpg", 280, 280, 70, 24),
    ("misc/review-5", "yogurt.jpg", 280, 280, 70, 24),
    # ── 金刚区实拍（cats，未命中时组件回退内置 SVG）──
    ("cats/cat-food", "cat-food.jpg", 160, 160, 74, 12),
    ("cats/cat-noodle", "cat-noodle.jpg", 160, 160, 74, 12),
    ("cats/cat-milkTea", "cat-milkTea.jpg", 160, 160, 74, 12),
    ("cats/cat-fried", "cat-fried.jpg", 160, 160, 74, 12),
    ("cats/cat-fruit", "cat-fruit.jpg", 160, 160, 74, 12),
    ("cats/cat-snack", "cat-snack.jpg", 160, 160, 74, 12),
    ("cats/cat-drink", "cat-drink.jpg", 160, 160, 74, 12),
    ("cats/cat-all", "cat-all.jpg", 160, 160, 74, 12),
]


def encode_under_budget(img: Image.Image, quality: int, max_kb: int) -> tuple[bytes, int]:
    """按质量压到体积上限内（逐级 -4，最低 46）；返回 (字节, 实际质量)。"""
    q = quality
    data = b""
    while q >= 46:
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=q, optimize=True, progressive=True)
        data = buf.getvalue()
        if len(data) <= max_kb * 1024:
            return data, q
        q -= 4
    return data, q


def main() -> int:
    if not SEED_DIR.is_dir():
        print(f"[build-assets] seed 目录不存在: {SEED_DIR}", file=sys.stderr)
        return 1
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    total = 0
    rows: list[str] = []
    for key, seed_name, width, height, quality, max_kb in ASSETS:
        src = SEED_DIR / seed_name
        if not src.is_file():
            print(f"[build-assets] 缺少 seed 源文件: {src}", file=sys.stderr)
            return 1
        with Image.open(src) as raw:
            img = ImageOps.exif_transpose(raw).convert("RGB")
            # 居中裁切到目标比例后再缩放到目标尺寸（不拉伸变形）
            fitted = ImageOps.fit(img, (width, height), method=Image.LANCZOS, centering=(0.5, 0.5))
        data, used_q = encode_under_budget(fitted, quality, max_kb)
        dest = OUT_DIR / f"{key}.jpg"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        total += len(data)
        line = f"{key:<22} ← {seed_name:<20} {width}×{height} q{used_q} {len(data) / 1024:6.1f}KB"
        rows.append(line)
        print(line)

    print(f"[build-assets] 共 {len(ASSETS)} 个文件，合计 {total / 1024:.1f}KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
