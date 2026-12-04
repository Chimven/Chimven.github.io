#!/usr/bin/env python3
"""把 assets/style.css 里 base64 内嵌的两枚字体裁成「站点实际用到的字符子集」。

背景：style.css 曾因 Noto Serif SC 全量 data URI 涨到 2.4MB（render-blocking）。
本站静态文本全部来自 posts.json + assets/app.js + 三个 HTML，合计只用 1,043 个
非空格字符，加上安全集共 1,212 个码位；按 unicode-range 切分后 Noto Serif SC
1,613,964 → 307,344 B（省 5.25×），Anthropic Serif 164,732 → 133,696 B（19%，
GPOS 与 gvar 变量轴占大头）。两枚字体仍保持 base64 内嵌（单请求、无 FOUT）。

用法：
    pip install fonttools brotli        # brotli 不装 WOFF2 解码会报错
    python tools/subset-fonts.py        # 就地重写 assets/style.css

原字体备份在 tools/fonts/（已加 .gitignore，不随仓库走）。
"""
import base64
import os
import re
import sys

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = os.path.join(ROOT, "assets", "style.css")
SOURCES = [
    os.path.join(ROOT, "posts.json"),
    os.path.join(ROOT, "assets", "app.js"),
    os.path.join(ROOT, "index.html"),
    os.path.join(ROOT, "post.html"),
    os.path.join(ROOT, "about.html"),
]

# 站点用不到字形、但未来很可能用到的字符（ASCII/Latin-1 补全、
# 通用标点 U+2010-2027/2030-205E、间隔号/乘号/撇号/上箭头/右箭头）。
SAFE_EXTRA = list(range(0x20, 0x7F)) + list(range(0xA0, 0x100))
SAFE_EXTRA += list(range(0x2010, 0x2028)) + list(range(0x2030, 0x205F))
SAFE_EXTRA += [0xB7, 0xD7, 0x2019, 0x2191, 0x2192]

# style.css 里两枚 data URI 的 unicode-range 声明（来自 @font-face）。
# Anthropic Serif 只有拉丁/意大利体那部分，Noto Serif SC 吃全部 CJK。
RANGES = {
    "Anthropic Serif": [
        (0x20, 0x7F), (0xA0, 0x2FF), (0x1E00, 0x1EFF),
        (0x2010, 0x205E), (0x2070, 0x209F), (0x20A0, 0x20CF),
    ],
    "Noto Serif SC": [
        (0x3000, 0x303F), (0x4E00, 0x9FFF), (0xFF00, 0xFFEF),
        (0x2010, 0x205E), (0x2070, 0x209F), (0x20A0, 0x20CF),
        (0xB7, 0xB7), (0xD7, 0xD7), (0x2191, 0x2192),
    ],
}


def in_ranges(cp, ranges):
    return any(lo <= cp <= hi for lo, hi in ranges)


def collect_codepoints():
    """站点实际出现的全部非空格字符。"""
    used = set()
    for path in SOURCES:
        with open(path, encoding="utf-8") as fh:
            for ch in fh.read():
                if not ch.isspace():
                    used.add(ord(ch))
    return used


def unicodes(family):
    codepoints = collect_codepoints()
    keep = {cp for cp in codepoints if in_ranges(cp, RANGES[family])}
    keep |= {cp for cp in SAFE_EXTRA if in_ranges(cp, RANGES[family])}
    return sorted(keep)


def subset(data, family):
    font = TTFont(io_bytes(data))
    opts = Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.hinting = False
    opts.notdef_outline = True
    opts.drop_tables = ["DSIG"]
    Subsetter(options=opts).populate(unicodes=unicodes(family)).subset(font)
    out = io_new()
    font.save(out)
    font.close()
    return out.getvalue()


def io_bytes(data):
    import io
    return io.BytesIO(data)


def io_new():
    import io
    return io.BytesIO()


FAMILY_RE = re.compile(r"""@font-face\s*{[^}]*?font-family:\s*["']([^"']+)["']""",
                        re.S)
DATA_RE = re.compile('url\("data:font/woff2;base64,([A-Za-z0-9+/=]+)"\)')


def main():
    with open(CSS, encoding="utf-8") as fh:
        css = fh.read()
    matches = list(DATA_RE.finditer(css))
    if len(matches) != 2:
        sys.exit("期望在 style.css 找到 2 枚 data URI，实际 %d" % len(matches))
    # 从后往前替换，避免偏移失效
    for m in reversed(matches):
        start = max(m.start() - 400, 0)
        head = css[start:m.start()]
        fam = FAMILY_RE.search(head)
        family = fam.group(1) if fam else "Anthropic Serif"
        old = base64.b64decode(m.group(1))
        new = subset(old, family)
        print("%s: %d -> %d B" % (family, len(old), len(new)))
        css = css[:m.start(1)] + base64.b64encode(new).decode() + css[m.end(1):]
    with open(CSS, "w", encoding="utf-8") as fh:
        fh.write(css)
    print("style.css 重写完成，%d 字符" % len(css))


if __name__ == "__main__":
    main()
