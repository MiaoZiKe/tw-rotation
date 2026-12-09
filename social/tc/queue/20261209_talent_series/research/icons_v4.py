"""向量式繪製 Andy 提供的兩個圖示（4 倍超取樣＋抗鋸齒；不貼點陣原圖）。
openai_icon(px)：六瓣交織花結（黑線、白填，逐瓣畫弧線並處理上下交織）。
dot_icon(px)：純黑圓球＋右上兩道斜向白色膠囊高光（比例量自 Andy 截圖；他的圖高光在右上）。
回傳 RGBA 圖（透明底），呼叫端自行貼上。"""
from __future__ import annotations
import math
from PIL import Image, ImageChops, ImageDraw

SS = 8  # 超取樣倍率


def _petal_masks(N, P):
    """六瓣：每瓣是一條粗線（圓頭）；外輪廓＝黑，內填＝白。P=(d,半長,瓣寬,線寬,傾角度)（皆以 N 為比例）。"""
    d, hl, wd, sw, tilt = P
    outs, ins = [], []
    for i in range(6):
        th = math.radians(60 * i - 90)
        cx = N / 2 + d * N * math.cos(th)
        cy = N / 2 + d * N * math.sin(th)
        u = th + math.pi / 2 + math.radians(tilt)
        ux, uy = math.cos(u), math.sin(u)
        for width, lst in ((wd * N, outs), ((wd - 2 * sw) * N, ins)):
            lay = Image.new("L", (N, N), 0)
            dd = ImageDraw.Draw(lay)
            p0 = (cx - ux * hl * N, cy - uy * hl * N)
            p1 = (cx + ux * hl * N, cy + uy * hl * N)
            dd.line((*p0, *p1), fill=255, width=int(width))
            r = width / 2
            for p in (p0, p1):
                dd.ellipse((p[0] - r, p[1] - r, p[0] + r, p[1] + r), fill=255)
            lst.append(lay)
    return outs, ins


PARAMS = (0.22, 0.15, 0.27, 0.045, 28)


def openai_icon(px: int) -> Image.Image:
    N = px * SS
    outs, ins = _petal_masks(N, PARAMS)
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    black = Image.new("RGBA", (N, N), (10, 10, 10, 255))
    white = Image.new("RGBA", (N, N), (255, 255, 255, 255))
    order = [0, 1, 2, 3, 4, 5]
    for i in order:  # 後畫的蓋住先畫的
        im.paste(black, (0, 0), outs[i])
        im.paste(white, (0, 0), ins[i])
    # 第 1 瓣壓在第 6 瓣上（閉合交織）
    ov = ImageChops.multiply(outs[0], outs[5])
    im.paste(black, (0, 0), ImageChops.multiply(outs[0], ov))
    im.paste(white, (0, 0), ImageChops.multiply(ins[0], ov))
    # 還原其餘壓在第 1 瓣之上的瓣（第 2 瓣）不受影響
    return im.resize((px, px), Image.LANCZOS)


def dot_icon(px: int) -> Image.Image:
    N = px * SS
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    R = N / 2
    c = N / 2
    d.ellipse((0, 0, N - 1, N - 1), fill=(10, 10, 10, 255))
    # 高光：以球半徑為單位（量自截圖）
    for (x0, y0, x1, y1, hw) in [(-0.02, -0.46, 0.17, -0.20, 0.09), (0.47, -0.68, 0.64, -0.43, 0.07)]:
        p0 = (c + x0 * R, c + y0 * R)
        p1 = (c + x1 * R, c + y1 * R)
        d.line((*p0, *p1), fill=(245, 245, 245, 255), width=int(hw * 2 * R))
        for p in (p0, p1):
            d.ellipse((p[0] - hw * R, p[1] - hw * R, p[0] + hw * R, p[1] + hw * R), fill=(245, 245, 245, 255))
    return im.resize((px, px), Image.LANCZOS)


if __name__ == "__main__":
    from pathlib import Path
    out = Path(__file__).resolve().parent / "cover_v4"
    out.mkdir(exist_ok=True)
    A = Image.open(Path(__file__).resolve().parents[1] / "logo_user" / "openai_icon_andy.png").convert("RGB").crop((16, 12, 80, 76))
    B = Image.open(Path(__file__).resolve().parents[1] / "logo_user" / "dot_icon_andy.png").convert("RGB").crop((68, 29, 169, 130))
    S = 256
    sheet = Image.new("RGB", (S * 2 * 2 + 60, S + 40), (255, 255, 255))
    for j, (orig, f) in enumerate([(A, openai_icon), (B, dot_icon)]):
        x = j * (2 * S + 20)
        sheet.paste(orig.resize((S, S), Image.LANCZOS), (x, 20))
        r = f(S)
        bg = Image.new("RGB", (S, S), (255, 255, 255))
        bg.paste(r, (0, 0), r)
        sheet.paste(bg, (x + S, 20))
    sheet.save(out / "icon_compare.jpg", quality=95)
