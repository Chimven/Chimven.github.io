#!/usr/bin/env python3
"""子集化两枚站点字体，输出独立 woff2 文件（构建产物，不再内嵌 CSS）。

输入：tools/fonts/ 里的原始可变字体（完整版，已 .gitignore）。
输出目录参数 2：AnthropicSerif.woff2 / NotoSerifSC.woff2。

字符集策略（沿用旧 subset-fonts.py 的结论）：
- 收集 src/posts.json + src/assets/app.js + src 下三个 HTML 实际出现的全部非空格字符；
- 叠加 SAFE_EXTRA（ASCII/Latin-1 补全、通用标点、间隔号/乘号/撇号/箭头）；
- 按 RANGES 映射到各字体负责的 unicode-range 子集。
依赖：fonttools + brotli（否则 woff2 读写失败）。
"""
import io
import os
import sys

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "tools", ".build")
SOURCES = [
    os.path.join(SRC, "posts.json"),
    os.path.join(SRC, "assets", "app.js"),
    os.path.join(SRC, "index.html"),
    os.path.join(SRC, "post.html"),
    os.path.join(SRC, "about.html"),
]
ORIGINALS = {
    "AnthropicSerif": os.path.join(ROOT, "tools", "fonts", "AnthropicSerif.woff2"),
    "NotoSerifSC": os.path.join(ROOT, "tools", "fonts", "NotoSerifSC.woff2"),
}

SAFE_EXTRA = list(range(0x20, 0x7F)) + list(range(0xA0, 0x100))
SAFE_EXTRA += list(range(0x2010, 0x2028)) + list(range(0x2030, 0x205F))
SAFE_EXTRA += [0xB7, 0xD7, 0x2019, 0x2191, 0x2192]

RANGES = {
    "AnthropicSerif": [
        (0x20, 0x7F), (0xA0, 0x2FF), (0x1E00, 0x1EFF),
        (0x2010, 0x205E), (0x2070, 0x209F), (0x20A0, 0x20CF),
    ],
    "NotoSerifSC": [
        (0x3000, 0x303F), (0x4E00, 0x9FFF), (0xFF00, 0xFFEF),
        (0x2010, 0x205E), (0x2070, 0x209F), (0x20A0, 0x20CF),
        (0xB7, 0xB7), (0xD7, 0xD7), (0x2191, 0x2192),
    ],
}


def collect_codepoints():
    used = set()
    for p in SOURCES:
        if not os.path.exists(p):
            continue
        with open(p, encoding="utf-8") as fh:
            for ch in fh.read():
                if not ch.isspace():
                    used.add(ord(ch))
    return used


def unicodes(family):
    codepoints = collect_codepoints()
    keep = {cp for cp in codepoints if any(lo <= cp <= hi for lo, hi in RANGES[family])}
    keep |= {cp for cp in SAFE_EXTRA if any(lo <= cp <= hi for lo, hi in RANGES[family])}
    return sorted(keep)


def subset(data, family):
    font = TTFont(io.BytesIO(data), recalcTimestamp=False)
    opts = Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.hinting = False
    opts.notdef_outline = True
    opts.drop_tables = ["DSIG"]
    opts.recalc_timestamp = False  # 不写 head.modified=now，否则每次构建 hash 都变
    subsetter = Subsetter(options=opts)
    subsetter.populate(unicodes=unicodes(family))
    subsetter.subset(font)
    buf = io.BytesIO()
    font.save(buf)
    font.close()
    return buf.getvalue()


def main():
    os.makedirs(OUT, exist_ok=True)
    for family, orig in ORIGINALS.items():
        with open(orig, "rb") as fh:
            old = fh.read()
        new = subset(old, family)
        dst = os.path.join(OUT, family + ".woff2")
        with open(dst, "wb") as fh:
            fh.write(new)
        print("%s: %d -> %d B" % (family, len(old), len(new)), flush=True)


if __name__ == "__main__":
    main()
