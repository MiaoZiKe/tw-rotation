"""極簡 SVG 轉 PNG（只支援絕對座標 M/L/C/Z、evenodd、純色 fill），供 EP3 輝達 LOGO 使用（環境沒有 SVG 轉檔工具）。
用法：python3 svg_mini.py in.svg out.png 寬度
"""
import re
import sys

from PIL import Image, ImageChops, ImageDraw


def parse_color(s):
    s = s.strip()
    m = re.match(r"rgb\((\d+),\s*(\d+),\s*(\d+)\)", s)
    if m:
        return tuple(int(v) for v in m.groups())
    return {"black": (0, 0, 0), "white": (255, 255, 255)}.get(s, (0, 0, 0))


def subpaths(d):
    toks = re.findall(r"[MLCZmlcz]|-?\d*\.?\d+(?:e-?\d+)?", d)
    out, cur, i, cmd, pos = [], [], 0, None, (0.0, 0.0)
    while i < len(toks):
        t = toks[i]
        if t in "MLCZ":
            cmd = t
            i += 1
            if t == "Z":
                if cur:
                    out.append(cur)
                cur = []
                continue
            if t == "M" and cur:
                out.append(cur); cur = []
        nums = lambda k: [float(x) for x in toks[i:i + k]]
        if cmd == "M" or cmd == "L":
            x, y = nums(2); i += 2
            cur.append((x, y)); pos = (x, y)
        elif cmd == "C":
            x1, y1, x2, y2, x, y = nums(6); i += 6
            x0, y0 = pos
            for k in range(1, 17):
                u = k / 16
                a, b, c, e = (1 - u) ** 3, 3 * (1 - u) ** 2 * u, 3 * (1 - u) * u * u, u ** 3
                cur.append((a * x0 + b * x1 + c * x2 + e * x, a * y0 + b * y1 + c * y2 + e * y))
            pos = (x, y)
        else:
            i += 1
    if cur:
        out.append(cur)
    return out


def render(svg, width):
    txt = open(svg, encoding="utf-8").read()
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', txt).group(1).split()]
    ss = 4
    k = width * ss / vb[2]
    W, H = int(vb[2] * k), int(vb[3] * k)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for m in re.finditer(r"<path([^>]*)/?>", txt):
        attrs = m.group(1)
        d = re.search(r'\sd="([^"]+)"', attrs).group(1)
        fm = re.search(r"fill:([^;\"]+)", attrs)
        col = parse_color(fm.group(1) if fm else "black")
        mask = Image.new("1", (W, H), 0)
        for sp in subpaths(d):
            if len(sp) < 3:
                continue
            t = Image.new("1", (W, H), 0)
            ImageDraw.Draw(t).polygon([((x - vb[0]) * k, (y - vb[1]) * k) for x, y in sp], fill=1)
            mask = ImageChops.logical_xor(mask, t)
        layer = Image.new("RGBA", (W, H), col + (255,))
        img.paste(layer, (0, 0), mask.convert("L"))
    return img.resize((W // ss, H // ss), Image.LANCZOS)


if __name__ == "__main__":
    render(sys.argv[1], int(sys.argv[3])).save(sys.argv[2])
