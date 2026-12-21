#!/usr/bin/env python3
"""头像与 favicon 优化（构建产物，源图在 src/assets）。

用法：python tools/image_assets.py <src_assets_dir> <out_dir>
产物：<out_dir>/avatar.jpg（256x256）、<out_dir>/favicon.txt（base64 PNG data URI）。
"""
import base64
import io
import math
import os
import sys

from PIL import Image, ImageDraw

FAVICON_N = 4.5        # 超椭圆指数（squircle）
FAVICON_PX = 64
FAVICON_SUPERSAMPLE = 8


def optimize_avatar(src_dir, out_dir):
    im = Image.open(os.path.join(src_dir, "avatar.jpg")).convert("RGB")
    im = im.resize((256, 256), Image.LANCZOS)
    dst = os.path.join(out_dir, "avatar.jpg")
    im.save(dst, "JPEG", quality=84, optimize=True, progressive=True)
    with open(dst, "rb") as fh:
        return len(fh.read())


def squircle_png(im, px=FAVICON_PX, n=FAVICON_N):
    """超椭圆（squircle, |x|^n+|y|^n<=1）裁切 + 超采样抗锯齿 + 调色板量化。"""
    big = px * FAVICON_SUPERSAMPLE
    im = im.convert("RGB").resize((big, big), Image.LANCZOS)
    mask = Image.new("L", (big, big), 0)
    draw = ImageDraw.Draw(mask)
    for yy in range(big):                       # 逐行解析求 x 截距，比逐点判定快一倍
        ny = abs((yy + 0.5) / big * 2 - 1)
        rem = 1.0 - ny ** n
        if rem <= 0:
            continue
        nx_max = rem ** (1.0 / n)
        x = int(nx_max * big / 2)
        draw.line([(big // 2 - x, yy), (big // 2 + x, yy)], fill=255)
    im = im.resize((px, px), Image.LANCZOS)
    mask = mask.resize((px, px), Image.LANCZOS)
    out = Image.new("RGBA", (px, px))
    out.paste(im, (0, 0), mask)
    out = out.quantize(colors=96, method=Image.FASTOCTREE, dither=Image.Dither.NONE)
    buf = io.BytesIO()
    out.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def write_mobile_icons(im, out_dir):
    """给手机补的标准图标：favicon.ico + 16/32 PNG + apple-touch-icon 180 + manifest 192/512。"""
    for px in (16, 32, 192, 512):
        with open(os.path.join(out_dir, "favicon-%dx%d.png" % (px, px)), "wb") as fh:
            fh.write(squircle_png(im, px=px))
    ico = Image.open(io.BytesIO(squircle_png(im, px=64))).convert("RGBA")
    ico.save(os.path.join(out_dir, "favicon.ico"), format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
    # apple-touch-icon: iOS 自己会裁圆角，源图用满幅头像（透明角会变黑）
    touch = im.convert("RGB").resize((180, 180), Image.LANCZOS).quantize(colors=128, method=Image.FASTOCTREE, dither=Image.Dither.NONE)
    touch.save(os.path.join(out_dir, "apple-touch-icon.png"), "PNG", optimize=True)


def main():
    src_dir, out_dir = sys.argv[1], sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)
    avatar_bytes = optimize_avatar(src_dir, out_dir)
    im = Image.open(os.path.join(src_dir, "avatar.jpg"))
    png = squircle_png(im)
    b64 = base64.b64encode(png).decode()
    with open(os.path.join(out_dir, "favicon.txt"), "w", encoding="ascii") as fh:
        fh.write(b64)
    write_mobile_icons(im, out_dir)
    print("avatar: %d B; favicon: %d B png / %d b64; mobile icons written" % (avatar_bytes, len(png), len(b64)), flush=True)


if __name__ == "__main__":
    main()
