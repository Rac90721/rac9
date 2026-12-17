#!/usr/bin/env python
"""v6 素材管道：主理人 ImageGen 33 张品类菜品图（v6-assets-gen/dish-*.png）
→ 前端素材位 `src/assets/images/dishes/gen-*.webp`（288×288 q64，≈10KB/张）。

- 来源：`D:/外卖平台/v6-assets-gen/dish-{name}.png`（2048² PNG，~5.5MB/张）
- 输出：`src/assets/images/dishes/gen-{name}.webp`，key 与 `localImages` glob 去扩展名后的
  `dishes/gen-{name}` 一致（`constants/dishImage.ts` 的 `DISH_ART_KEYS` 使用该命名）
- 预算：33 张合计 ≤0.36MB（K21 dist ≤ v5×1.30；单张 ≤18KB）

用法：python scripts/build-assets-v6.py
"""
from __future__ import annotations

import io
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "src" / "assets" / "images" / "dishes"
SRC_DIR = ROOT.parent / "v6-assets-gen"

# (name, 目标边, 质量, 单张上限 KB)
NAMES: list[str] = [
    "beef-noodle",
    "bread",
    "breakfast",
    "burger",
    "cake",
    "chicken-rice",
    "coffee",
    "cola",
    "curry-rice",
    "daily",
    "fried-chicken",
    "fries",
    "fruit-berry",
    "fruit-box",
    "fruit-cup",
    "fruit-mango",
    "fruit-platter",
    "fruit-watermelon",
    "fruit-tea",
    "gaifan",
    "gongbao",
    "huangmenji",
    "icecream",
    "malatang",
    "milk-tea",
    "mixed-noodle",
    "oden",
    "salad",
    "snack-chips",
    "snack-nuts",
    "snack",
    "water",
    "wonton",
]

SIZE = 288
QUALITY = 64
MAX_KB = 18


def encode_under_budget(img: Image.Image, quality: int, max_kb: int) -> tuple[bytes, int]:
    q = quality
    data = b""
    while q >= 40:
        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=q, method=6)
        data = buf.getvalue()
        if len(data) <= max_kb * 1024:
            return data, q
        q -= 4
    return data, q


def main() -> int:
    if not SRC_DIR.is_dir():
        print(f"[build-assets-v6] 源目录不存在: {SRC_DIR}", file=sys.stderr)
        return 1
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    total = 0
    for name in NAMES:
        src = SRC_DIR / f"dish-{name}.png"
        if not src.is_file():
            print(f"[build-assets-v6] 缺少源文件: {src}", file=sys.stderr)
            return 1
        with Image.open(src) as raw:
            img = ImageOps.fit(raw.convert("RGB"), (SIZE, SIZE), method=Image.LANCZOS, centering=(0.5, 0.5))
        data, used_q = encode_under_budget(img, QUALITY, MAX_KB)
        dest = OUT_DIR / f"gen-{name}.webp"
        dest.write_bytes(data)
        total += len(data)
        print(f"gen-{name:<14} {SIZE}x{SIZE} q{used_q} {len(data) / 1024:5.1f}KB")
    print(f"[build-assets-v6] 共 {len(NAMES)} 张，合计 {total / 1024:.1f}KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
