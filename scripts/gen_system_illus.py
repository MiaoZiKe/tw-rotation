#!/usr/bin/env python3
"""系統廠兩篇文章（2027-01-16／01-17）的實物插圖產生器：等角 2.5D SVG，輸出 site/articles/tech/img/system/*.svg。
畫的是通用零件結構（示意、非實物比例），不含任何公司外觀、商標、文字。
配色一律用中間色調：疊在淺色或深色卡片底上都看得出輪廓（<img> 載入的 SVG 吃不到網頁的 CSS 變數）。
用法：python3 scripts/gen_system_illus.py"""
import math, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'articles', 'tech', 'img', 'system')
W, H, PAD = 240, 180, 12

def _rgb(h): h = h.lstrip('#'); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def _hex(c): return '#%02x%02x%02x' % tuple(max(0, min(255, round(v))) for v in c)
def mix(h, t, k): a, b = _rgb(h), _rgb(t); return _hex([a[i] + (b[i] - a[i]) * k for i in range(3)])
def dk(h, k): return mix(h, '#000000', k)
def lt(h, k): return mix(h, '#ffffff', k)

class Sc:
    def __init__(s): s.items = []; s.pts = []; s.cur = None
    def P(s, x, y, z):
        px, py = (x - y) * 0.866, (x + y) * 0.5 - z
        s.pts.append((px, py)); return px, py
sc = None
def P(x, y, z): return sc.P(x, y, z)
def f(v): return ('%.1f' % v).rstrip('0').rstrip('.')
def poly(pts3, fill, stroke=None, sw=0.8, op=None):
    p = ' '.join('%s,%s' % tuple(map(f, P(*q))) for q in pts3)
    return '<polygon points="%s" fill="%s"%s%s stroke-linejoin="round"/>' % (
        p, fill, (' stroke="%s" stroke-width="%s"' % (stroke, sw)) if stroke else '', (' opacity="%s"' % op) if op else '')
def line3(a, b, stroke, sw=1, op=None):
    (x1, y1), (x2, y2) = P(*a), P(*b)
    return '<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" stroke-width="%s" stroke-linecap="round"%s/>' % (f(x1), f(y1), f(x2), f(y2), stroke, sw, (' opacity="%s"' % op) if op else '')
def pline(pts3, stroke, sw=1, fill='none'):
    p = ' '.join('%s,%s' % tuple(map(f, P(*q))) for q in pts3)
    return '<polyline points="%s" fill="%s" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"/>' % (p, fill, stroke, sw)
def box(x, y, z, w, d, h, base, sw=0.8, k=None):
    k = k or {}
    top, l, r = k.get('top', lt(base, .18)), k.get('l', base), k.get('r', dk(base, .28)); ln = k.get('ln', dk(base, .55))
    return (poly([(x + w, y, z), (x + w, y + d, z), (x + w, y + d, z + h), (x + w, y, z + h)], r, ln, sw)
            + poly([(x, y + d, z), (x + w, y + d, z), (x + w, y + d, z + h), (x, y + d, z + h)], l, ln, sw)
            + poly([(x, y, z + h), (x + w, y, z + h), (x + w, y + d, z + h), (x, y + d, z + h)], top, ln, sw))
def tq(x, y, w, d, z, fill, stroke=None, sw=.6): return poly([(x, y, z), (x + w, y, z), (x + w, y + d, z), (x, y + d, z)], fill, stroke, sw)
def rq(x, y, z, dy, dz, fill, stroke=None, sw=.6): return poly([(x, y, z), (x, y + dy, z), (x, y + dy, z + dz), (x, y, z + dz)], fill, stroke, sw)   # 面朝右下（x=常數）
def lq(y, x, z, dx, dz, fill, stroke=None, sw=.6): return poly([(x, y, z), (x + dx, y, z), (x + dx, y, z + dz), (x, y, z + dz)], fill, stroke, sw)   # 面朝左下（y=常數）
def circ(x, y, z, r, fill, stroke=None, sw=.7):
    cx, cy = P(x, y, z)
    return '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s"%s/>' % (f(cx), f(cy), f(1.2247 * r), f(.7071 * r), fill, (' stroke="%s" stroke-width="%s"' % (stroke, sw)) if stroke else '')
def cyl(x, y, z, r, h, base, sw=.8):
    cx, cy = P(x, y, z); rx, ry = 1.2247 * r, .7071 * r; ln = dk(base, .55)
    sc.P(x, y, z + h)
    return ('<path d="M%s,%s L%s,%s A%s,%s 0 0 0 %s,%s L%s,%s Z" fill="%s" stroke="%s" stroke-width="%s"/>' % (
        f(cx - rx), f(cy - h), f(cx - rx), f(cy), f(rx), f(ry), f(cx + rx), f(cy), f(cx + rx), f(cy - h), dk(base, .1), ln, sw)
        + '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s" stroke="%s" stroke-width="%s"/>' % (f(cx), f(cy - h), f(rx), f(ry), lt(base, .22), ln, sw))
def fan(x, y, z, r, base, n=7):
    s = circ(x, y, z, r, dk(base, .35), dk(base, .6))
    for i in range(n):
        a = i * 2 * math.pi / n
        s += poly([(x, y, z), (x + r * .92 * math.cos(a), y + r * .92 * math.sin(a), z), (x + r * .92 * math.cos(a + .75), y + r * .92 * math.sin(a + .75), z)], base if i % 2 else lt(base, .12), dk(base, .5), .4)
    return s + circ(x, y, z, r * .26, dk(base, .55), dk(base, .7))
def shadow(x, y, w, d, e=6): return poly([(x - e, y - e, 0), (x + w + e, y - e, 0), (x + w + e, y + d + e, 0), (x - e, y + d + e, 0)], '#5b6b82', None, 0, .22)
def add(s): sc.items.append((sc.cur if sc.cur is not None else 0, s))

def build(name, fn):
    global sc
    sc = Sc(); fn()
    body = ''.join(s for _, s in sorted(sc.items, key=lambda t: t[0]))
    xs, ys = [p[0] for p in sc.pts], [p[1] for p in sc.pts]
    bw, bh = max(xs) - min(xs), max(ys) - min(ys)
    k = min((W - 2 * PAD) / bw, (H - 2 * PAD) / bh)
    tx, ty = W / 2 - (min(xs) + bw / 2) * k, H / 2 - (min(ys) + bh / 2) * k
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" role="img"><style>*{vector-effect:non-scaling-stroke}</style>'
           '<g transform="translate(%s %s) scale(%s)">%s</g></svg>' % (W, H, W, H, f(tx), f(ty), '%.4f' % k, body))
    with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as fh: fh.write(svg)
    print(name, len(svg))

def put(x, y, w, d, svg, z=0): sc.cur = x + w / 2 + y + d / 2 + z * .01; add(svg)

GOLD, STEEL, DARK, PCB, SIL, ORG, BLU, RED, GRN, CARD = '#e0b043', '#9aa7ba', '#3d4659', '#3f9b6a', '#7488ad', '#f08a3c', '#4f8fe6', '#e5534b', '#46c37b', '#c99a62'

# ---------------------------------------------------------------- 晶片（封裝好的處理器）
def chip():
    sub = '#4d6fa3'
    s = shadow(0, 0, 100, 100) + box(0, 0, 0, 100, 100, 6, sub)
    # 底面錫球／接點（右、左側面各一排）
    for i in range(9):
        s += rq(100, 6 + i * 10.5, 1.5, 4, 2.5, GOLD)
        s += lq(100, 6 + i * 10.5, 1.5, 4, 2.5, GOLD)
    for i in range(7):   # 基板上的小電容
        s += box(8 + i * 12, 4, 6, 6, 3, 2.5, '#2f3748', .5) + box(8 + i * 12, 93, 6, 6, 3, 2.5, '#2f3748', .5)
    s += box(14, 14, 6, 72, 72, 9, '#c5cfdd', 1)                      # 金屬上蓋
    s += tq(20, 20, 60, 60, 15, '#d9e1ec', dk('#c5cfdd', .4), .6)
    for i in range(4):                                                 # 上蓋刻字（用線條表示，不放文字）
        s += line3((28, 34 + i * 10, 15), (28 + (44 if i % 2 == 0 else 30), 34 + i * 10, 15), '#7b889c', 1.4)
    s += poly([(2, 2, 6), (13, 2, 6), (2, 13, 6)], GOLD, dk(GOLD, .5), .5)   # 第一腳記號
    put(0, 0, 100, 100, s)
    sc.pts.append(sc.P(100, 100, 0))

# ---------------------------------------------------------------- 繪圖晶片（晶粒＋四疊高頻寬記憶體）
def gpu():
    s = shadow(0, 0, 130, 100) + box(0, 0, 0, 130, 100, 5, '#4d6fa3')
    s += tq(4, 4, 122, 92, 5, dk('#4d6fa3', .12))
    for i in range(10):
        s += rq(130, 5 + i * 9.5, 1, 4, 2, GOLD) + lq(100, 5 + i * 12, 1, 5, 2, GOLD)
    sc.cur = 10
    add(s)
    # 左右各兩疊記憶體（疊層）
    for j, (x, y) in enumerate([(8, 10), (8, 56), (92, 10), (92, 56)]):
        b = box(x, y, 5, 30, 34, 10, '#8a67b5')
        b += ''.join(rq(x + 30, y + 2, 6 + i * 2.4, 30, 1, lt('#8a67b5', .35)) for i in range(4))
        b += ''.join(lq(y + 34, x + 2, 6 + i * 2.4, 26, 1, lt('#8a67b5', .3)) for i in range(4))
        put(x, y, 30, 34, b, 5)
    d = box(44, 22, 5, 42, 54, 6, '#34405c') + tq(48, 26, 34, 46, 11, '#44527a', '#222a3d', .5)
    for i in range(1, 5): d += line3((48 + i * 6.8, 26, 11), (48 + i * 6.8, 72, 11), '#6d7fb0', .6)
    for i in range(1, 6): d += line3((48, 26 + i * 7.6, 11), (82, 26 + i * 7.6, 11), '#6d7fb0', .6)
    put(44, 22, 42, 54, d, 6)
    for i in range(4):   # 晶粒與記憶體之間的短連線
        for x1, x2 in ((38, 44), (86, 92)):
            put(x1, 30 + i * 12, 6, 2, line3((x1, 30 + i * 12, 5.2), (x2, 30 + i * 12, 5.2), GOLD, 1.2), 5)

# ---------------------------------------------------------------- 處理器（插槽）
def cpu():
    s = shadow(0, 0, 110, 110) + box(0, 0, 0, 110, 110, 8, '#47536b')
    s += tq(8, 8, 94, 94, 8, '#2f3748', '#1f2533', .6)
    for i in range(8):                                                  # 插槽的針腳格
        for j in range(8):
            s += circ(16 + i * 11.2, 16 + j * 11.2, 8.1, 1.3, GOLD)
    sc.cur = 5; add(s)
    c = box(14, 14, 8, 82, 82, 4, '#8fa0bd', .8) + tq(18, 18, 74, 74, 12, '#c5cfdd', '#5b6a85', .6)
    c += tq(34, 34, 42, 42, 12.05, '#e1e8f1', '#8795ac', .6)
    c += poly([(18, 18, 12.1), (30, 18, 12.1), (18, 30, 12.1)], GOLD, dk(GOLD, .5), .5)
    put(14, 14, 82, 82, c, 8)
    arm = box(-8, 6, 8, 6, 98, 5, '#aab6c8', .8) + box(-8, 6, 13, 6, 8, 12, '#aab6c8', .8)   # 固定扳手
    put(-8, 6, 6, 98, arm, 8)
    put(2, 2, 100, 100, box(98, 6, 8, 8, 20, 5, '#aab6c8', .8) , 9)

# ---------------------------------------------------------------- 網路卡／資料處理卡（PCIe 卡）
def nic():
    s = shadow(0, 0, 150, 70) + box(0, 0, 0, 150, 70, 3, '#2f7a5a')
    for i in range(14): s += lq(70, 24 + i * 8, .2, 5, 3, GOLD, dk(GOLD, .5), .3)       # 金手指
    s += lq(70, 12, .2, 6, 3, GOLD) if False else ''
    for i in range(4): s += line3((20, 14 + i * 12, 3), (70, 14 + i * 12, 3), '#8fd0a9', .9, .7)
    sc.cur = 5; add(s)
    for i in range(5): put(86 + i * 10, 56, 6, 3, box(86 + i * 10, 56, 3, 6, 3, 2.5, '#2f3748', .5), 3)
    br = box(0, 0, 0, 3, 70, 34, '#aab6c8', .8)                           # 檔板
    port = ''
    for k in range(2):
        y0 = 8 + k * 30
        port += box(-12, y0, 6, 14, 22, 12, '#5d6a80', .8) + rq(-12, y0 + 3, 8, 16, 8, '#171b26', None)
        port += ''.join(rq(-12, y0 + 5 + i * 3, 9.5, 1.2, 4, GOLD) for i in range(5))
    put(-12, 0, 15, 70, br + port, 0)
    hs = box(36, 18, 3, 40, 34, 8, '#8fa0bd', .8)
    for i in range(1, 9): hs += line3((36 + i * 4.4, 18, 11), (36 + i * 4.4, 52, 11), '#566580', 1)
    hs += tq(38, 20, 36, 30, 11, '#a9b6c9') if False else ''
    put(36, 18, 40, 34, hs, 3)
    put(90, 14, 30, 30, box(90, 14, 3, 30, 30, 4, '#34405c') + tq(95, 19, 20, 20, 7, '#4a5a82', '#222a3d', .5), 3)

# ---------------------------------------------------------------- 電路板（主機板）
def board():
    s = shadow(0, 0, 160, 120) + box(0, 0, 0, 160, 120, 4, PCB)
    for i in range(6): s += line3((10, 12 + i * 18, 4), (60 + (i % 3) * 14, 12 + i * 18, 4), '#9fe0b8', .9, .8)
    for i in range(5): s += line3((100 + i * 10, 20, 4), (100 + i * 10, 100, 4), '#9fe0b8', .8, .5)
    for i in range(10): s += lq(120, 40 + i * 6, .2, 3.5, 4, GOLD)
    sc.cur = 1; add(s)
    # 後方連接埠
    for i, (y, h) in enumerate([(10, 14), (30, 10), (46, 14), (66, 10)]):
        put(0, y, 16, h, box(0, y, 4, 16, h, 12, STEEL, .8) + rq(16, y + 2, 7, h - 4, 5, '#171b26'), 4)
    # 處理器插槽＋處理器
    put(40, 22, 40, 40, box(40, 22, 4, 40, 40, 4, '#47536b') + box(44, 26, 8, 32, 32, 3, '#c5cfdd', .7) + tq(50, 32, 20, 20, 11, '#e1e8f1', '#8795ac', .5), 4)
    # 記憶體插槽（右側一排，兩條已插模組）
    for i in range(4):
        x = 92 + i * 14
        m = box(x, 14, 4, 6, 70, 3, '#232a3a', .6)
        if i in (0, 1, 3):
            m += box(x + 1, 18, 7, 4, 62, 10, '#2f7a5a', .5) + ''.join(box(x + 1, 22 + j * 14, 17, 4, 9, 2, '#1c212e', .3) for j in range(4))
        put(x, 14, 6, 70, m, 4)
    # 電感與電容（處理器旁）
    for i in range(4): put(40 + i * 10, 70, 6, 6, cyl(43 + i * 10, 73, 4, 3.4, 9, ['#4f8fe6', '#c5cfdd'][i % 2]), 4)
    put(84, 4, 8, 8, box(14, 8, 4, 18, 12, 8, '#8fa0bd', .7) + ''.join(line3((14 + i * 3.6, 8, 12), (14 + i * 3.6, 20, 12), '#566580', .9) for i in range(1, 5)), 4)
    # 擴充插槽（前方長條）
    put(30, 96, 80, 8, box(24, 96, 4, 100, 8, 5, '#232a3a', .7) + tq(26, 98, 96, 4, 9, '#0f131b'), 4)
    put(30, 106, 60, 8, box(24, 108, 4, 60, 8, 5, '#232a3a', .7) + tq(26, 110, 56, 4, 9, '#0f131b'), 4)

# ---------------------------------------------------------------- 八顆晶片主板（HGX 類）
def hgx():
    bw, bd = 200, 110
    s = shadow(0, 0, bw, bd) + box(0, 0, 0, bw, bd, 4, '#2f7a5a')
    for i in range(4): s += line3((10 + i * 47 + 19, 44, 4), (10 + i * 47 + 19, 66, 4), BLU, 1.6)   # 高速通道走線
    s += line3((10, 55, 4), (bw - 10, 55, 4), BLU, 1.6)
    for i in range(14): s += lq(bd, 20 + i * 12, .2, 6, 4, GOLD)
    sc.cur = 1; add(s)
    for i in range(3): put(bw - 12, 8 + i * 34, 12, 26, box(bw - 12, 8 + i * 34, 4, 10, 26, 8, '#232a3a', .7) + ''.join(rq(bw - 2, 11 + i * 34 + j * 5, 8, 3, 3, GOLD) for j in range(5)), 4)
    sx = [10 + i * 44 for i in range(4)]
    for r, y in enumerate([4, 70]):
        for i, x in enumerate(sx):
            m = box(x, y, 4, 38, 36, 3, '#4d6fa3', .7)
            hs = box(x + 3, y + 3, 7, 32, 30, 14, '#aab6c8', .8)
            for j in range(1, 8): hs += line3((x + 3 + j * 4, y + 3, 21), (x + 3 + j * 4, y + 33, 21), '#6b7a92', 1)
            put(x, y, 38, 36, m + hs, 4)
            put(x, y, 38, 36, '', 4)
    for i, x in enumerate([22, 62, 102, 142]):
        put(x, 46, 28, 18, box(x, 46, 4, 28, 18, 3, '#34405c', .7) + box(x + 4, 49, 7, 20, 12, 7, '#7e5fb0', .8), 4)

# ---------------------------------------------------------------- 整台伺服器（打開上蓋）
def server():
    w, d, h = 170, 120, 26
    s = shadow(0, 0, w, d) + box(0, 0, 0, w, d, 3, '#47536b')
    sc.cur = 1; add(s)
    put(0, 0, 6, d, box(0, 0, 3, 6, d, h - 3, '#8d9bb0', .8), 3)           # 左（內側）牆
    put(0, 0, w, 6, box(0, 0, 3, w, 6, h - 3, '#8d9bb0', .8), 3)           # 後牆
    # 後方：電源供應器
    for i in range(2):
        y = 10 + i * 34
        put(w - 46, y, 40, 30, box(w - 46, y, 3, 40, 30, 18, '#6c7a92', .8) + rq(w - 6, y + 3, 6, 24, 9, '#2a3142') + ''.join(rq(w - 6, y + 5 + j * 4, 7, 2, 7, '#566580') for j in range(5)), 3)
    # 主機板與兩顆處理器散熱座、記憶體
    put(10, 12, 90, 66, box(10, 12, 3, 90, 66, 2, PCB, .6), 3)
    for i in range(2):
        x = 20 + i * 42
        hs = box(x, 24, 5, 32, 34, 14, '#aab6c8', .8) + ''.join(line3((x + j * 4, 24, 19), (x + j * 4, 58, 19), '#6b7a92', 1) for j in range(1, 8))
        put(x, 24, 32, 34, hs, 5)
    for i in range(4): put(14 + i * 22, 16, 3, 6, box(14 + i * 22, 16, 5, 18, 5, 8, '#232a3a', .5) + box(14 + i * 22 + 1, 17, 13, 16, 3, 2, '#7e5fb0', .3), 5)
    # 風扇牆（靠前）
    for i in range(4):
        x = 12 + i * 38
        put(x, 78, 32, 22, box(x, 80, 3, 32, 22, 16, '#2a3142', .8) + fan(x + 16, 91, 19.1, 9.5, '#4f8fe6'), 3)
    # 前牆＋前面板
    fw = box(0, d - 8, 0, w, 8, h, '#9aa7ba', .9)
    fw += lq(d, 8, 5, 100, 16, '#6b788e', '#434d60', .5)
    for i in range(6):
        fw += lq(d, 11 + i * 16.4, 7, 14, 12, '#2a3142', '#171b26', .4) + lq(d, 14 + i * 16.4, 11, 8, 2, '#8fa0bd')
    fw += lq(d, 118, 15, 3, 3, GRN) + lq(d, 124, 15, 3, 3, ORG)
    for i in range(10): fw += lq(d, 134 + (i % 5) * 6, 6 + (i // 5) * 9, 3, 3, '#2a3142')
    put(0, d - 8, w, 8, fw, 0)
    sc.cur = 999
    # 被掀開的上蓋（浮在右上方）
    lid = box(40, -52, 52, w, 80, 3, '#b4bfd0', .8) if False else ''
    sc.items.append((998, box(95, 5, 62, 90, 70, 3, '#b8c3d3', .8) + ''.join(tq(105 + i * 12, 30, 6, 2.4, 65.1, '#7b889c') for i in range(5))))

# ---------------------------------------------------------------- 機櫃
def rack():
    w, d, h = 120, 96, 160
    s = shadow(0, 0, w, d, 8) + box(0, 0, 0, w, d, 8, '#47536b') + box(3, 3, 8, w - 6, d - 6, h - 16, '#59677f', .9) + box(0, 0, h - 8, w, d, 8, '#47536b')
    sc.cur = 0; add(s)
    n = 10; uh = (h - 44) / n
    for i in range(n):
        z = 14 + i * uh
        g = i in (3, 4, 5, 6)
        p = lq(d - 3, 8, z, w - 16, uh - 2.4, '#b4bfd0' if not g else '#c8d2e2', '#3a4457', .6)
        for j in range(6): p += lq(d - 3, 12 + j * 12, z + 2, 10, uh - 6.4, '#2a3142', '#171b26', .3)
        zc = z + (uh - 2.4) / 2 - 1.6
        p += lq(d - 3, w - 30, zc, 3.4, 3.4, GRN) + lq(d - 3, w - 23, zc, 3.4, 3.4, ORG if g else BLU)
        p += ''.join(lq(d - 3, w - 40 + j * 0, zc, 0, 0, '#000') for j in range(0))
        put(0, d - 3, w, 3, p, z * .01 + 1)
    z = h - 28
    put(0, d - 3, w, 3, lq(d - 3, 8, z, w - 16, 12, '#4f8fe6', '#2a4f8a', .6) + ''.join(lq(d - 3, 14 + j * 7.5, z + 4, 5, 4, '#171b26') for j in range(13)), 5)
    side = ''.join(rq(w, 14 + j * 12, 14 + i * 8, 8, 3.5, '#3a4457') for j in range(7) for i in range(15))
    side += rq(w, d - 14, 10, 7, h - 30, '#e5534b', '#8a2d28', .6)
    put(w, 0, 1, d, side, 3)
    cabs = pline([(w, 24, 120), (w + 14, 24, 96), (w + 14, 24, 34), (w + 6, 24, 6)], '#e0b043', 2.2) + pline([(w, 38, 120), (w + 22, 38, 92), (w + 22, 38, 36), (w + 12, 38, 6)], '#4f8fe6', 2.2)
    put(w, 0, 22, d, cabs, 4)
    for x, y in ((8, 8), (w - 14, 8), (8, d - 14), (w - 14, d - 14)): put(x, y, 6, 6, cyl(x + 3, y + 3, -3, 4, 3, '#171b26'), -2)

# ---------------------------------------------------------------- 組裝產線
def factory():
    sc.cur = 0
    add(shadow(-6, -6, 196, 56, 4))
    # 後方廠房（只當背景，比輸送帶小）
    b = box(10, -56, 0, 120, 40, 40, '#8fa0bd', .9)
    b += ''.join(lq(-16, 18 + i * 22, 20, 14, 10, '#5b8fd6', '#2a4f8a', .5) for i in range(5))
    b += rq(130, -50, 0, 18, 26, '#566580', '#2a3142', .5) + rq(130, -26, 16, 8, 8, '#5b8fd6', '#2a4f8a', .5)
    rid = -36
    b += poly([(10, -16, 40), (130, -16, 40), (130, rid, 56), (10, rid, 56)], '#d36b5a', '#7c3b32', .8)
    b += poly([(130, -56, 40), (130, -16, 40), (130, rid, 56)], '#c25b4a', '#7c3b32', .8)
    b += cyl(26, -48, 40, 5, 26, '#aab6c8')
    sc.items.append((-500, b))
    # 輸送帶
    cb = box(0, 0, 0, 190, 34, 14, '#47536b') + tq(2, 2, 186, 30, 14, '#2a3142', None) + ''.join(line3((6 + i * 10, 3, 14.1), (6 + i * 10, 31, 14.1), '#566580', 1) for i in range(18))
    cb += ''.join(lq(34, 6 + i * 22, 0, 3, 14, '#2a3142') for i in range(8))
    put(0, 0, 190, 34, cb, 0)
    sc.items.append((300, box(8, 7, 14, 34, 22, 2, PCB, .7) + ''.join(line3((12, 11 + i * 5, 16), (32, 11 + i * 5, 16), '#9fe0b8', .8) for i in range(3)))) 
    sc.items.append((301, box(62, 7, 14, 34, 22, 2, PCB, .7) + box(70, 11, 16, 14, 14, 5, '#8fa0bd', .7) + box(88, 11, 16, 5, 5, 2, '#232a3a', .5))) 
    sc.items.append((302, box(130, 5, 14, 42, 26, 12, '#9aa7ba', .8) + lq(31, 135, 17, 24, 5, '#2a3142') + lq(31, 163, 18, 3, 3, GRN))) 
    # 機械手臂（在輸送帶前方，往上再往後伸到板子上方）
    ax, ay = 88, 44
    arm = cyl(ax, ay, 0, 11, 8, '#47536b') + box(ax - 5, ay - 5, 8, 10, 10, 46, ORG, .8) + box(ax - 5, ay - 28, 48, 10, 33, 8, ORG, .8)
    arm += box(ax - 2, ay - 28, 34, 4, 4, 14, '#47536b', .6) + box(ax - 7, ay - 30, 30, 14, 8, 5, '#47536b', .7)
    put(ax - 7, ay - 5, 14, 10, arm, 0); sc.items[-1] = (2000, sc.items[-1][1])
    put(-2, 40, 8, 8, cyl(2, 44, 0, 3.4, 28, '#aab6c8') + cyl(2, 44, 28, 4.6, 8, GRN), 0)
    sc.items.append((2001, cyl(176, 46, 0, 3.4, 28, '#aab6c8') + cyl(176, 46, 28, 4.6, 8, ORG)))

# ---------------------------------------------------------------- 測試
def test():
    sc.cur = 0
    add(shadow(0, 0, 190, 100, 4) + box(0, 0, 0, 190, 100, 5, '#7b6a55') + tq(2, 2, 186, 96, 5, '#8c7a63', None))
    # 受測機器（機殼打開接測試線）
    sv = box(14, 40, 5, 80, 50, 14, '#9aa7ba', .8) + lq(90, 18, 8, 50, 8, '#2a3142') + lq(90, 70, 10, 3, 3, GRN) + lq(90, 76, 10, 3, 3, ORG)
    sv += tq(18, 44, 72, 42, 19, '#2f3748', '#171b26', .5) + box(22, 48, 19, 30, 30, 5, PCB, .6) + box(30, 56, 24, 14, 14, 3, '#c5cfdd', .6)
    put(14, 40, 80, 50, sv, 5)
    # 測試探針臂
    pr = box(40, 30, 24, 4, 4, 40, '#aab6c8', .7) + box(34, 30, 60, 32, 4, 5, '#aab6c8', .7) + ''.join(line3((38 + i * 6, 32, 60), (38 + i * 6, 32, 38), '#e0b043', 1.2) for i in range(5))
    put(34, 28, 32, 8, pr, 30)
    # 測試線（橘）從機器連到儀器
    put(60, 30, 80, 10, pline([(94, 70, 12), (110, 70, 12), (110, 50, 7), (128, 50, 7)], ORG, 2) + pline([(94, 80, 14), (116, 80, 14), (116, 62, 7), (128, 62, 7)], '#4f8fe6', 2), 8)
    # 儀器：螢幕＋波形＋打勾
    mon = box(134, 6, 5, 40, 44, 12, '#47536b', .8) + box(150, 22, 17, 8, 8, 14, '#47536b', .7)
    put(134, 6, 40, 44, mon, 5)
    scr = box(120, 8, 31, 54, 6, 38, '#2a3142', .9) + lq(14, 123, 34, 48, 32, '#0f1a22', '#171b26', .5)
    scr += pline([(125, 14, 50), (131, 14, 58), (137, 14, 44), (143, 14, 56), (149, 14, 48), (155, 14, 54), (161, 14, 50)], '#46c37b', 1.4)
    scr += pline([(160, 14, 38), (164, 14, 35), (170, 14, 43)], '#46c37b', 2.4)
    put(120, 8, 54, 6, scr, 31)
    put(0, 0, 4, 4, '', 0)

# ---------------------------------------------------------------- 出貨紙箱
def parcel():
    sc.cur = 0
    add(shadow(0, 0, 130, 100, 6))
    pal = box(0, 0, 0, 130, 100, 10, '#a98050', .8) + ''.join(lq(100, 6 + i * 26, 1, 14, 8, '#7a5a35') for i in range(5))
    pal += ''.join(rq(130, 6 + i * 26, 1, 14, 8, '#7a5a35') for i in range(4))
    put(0, 0, 130, 100, pal, 0)
    def carton(x, y, z, w, d, h, label=False, up=False):
        c = box(x, y, z, w, d, h, CARD, .9)
        c += tq(x + w / 2 - 5, y, w=10, d=d, z=z + h, fill='#ecd9b0', stroke=None) if False else ''
        c += poly([(x + w / 2 - 5, y, z + h), (x + w / 2 + 5, y, z + h), (x + w / 2 + 5, y + d, z + h), (x + w / 2 - 5, y + d, z + h)], '#ecd9b0', '#b79a63', .5)
        c += poly([(x + w / 2 - 5, y + d, z + h), (x + w / 2 + 5, y + d, z + h), (x + w / 2 + 5, y + d, z + h - 10), (x + w / 2 - 5, y + d, z + h - 10)], '#d9c08e', None)
        if label:
            c += lq(y + d, x + 6, z + 6, 24, 16, '#f4f1ea', '#8a8372', .5)
            c += ''.join(lq(y + d, x + 9 + i * 2.6, z + 8, 1.2, 8 + (i % 2) * 2, '#2a3142') for i in range(7)) + lq(y + d, x + 9, z + 4, 18, 2, '#9aa3b2') if False else ''
            c += ''.join(lq(y + d, x + 9 + i * 2.6, z + 8, 1.2, 9 if i % 3 else 6, '#2a3142') for i in range(8))
        if up:   # 箭頭符號（向上）
            c += poly([(x + w, y + 8, z + 8), (x + w, y + 22, z + 8), (x + w, y + 22, z + 18), (x + w, y + 25, z + 18), (x + w, y + 15, z + 27), (x + w, y + 5, z + 18), (x + w, y + 8, z + 18)], '#2a3142', None)
        return c
    put(0, 0, 60, 50, carton(2, 2, 10, 60, 46, 36, label=True, up=False), 10)
    put(66, 2, 60, 46, carton(66, 2, 10, 60, 46, 36, up=True), 10)
    put(2, 52, 60, 46, carton(2, 52, 10, 60, 46, 36, up=True), 10)
    put(66, 52, 60, 46, carton(66, 52, 10, 60, 46, 36, label=True), 10)
    put(10, 20, 70, 60, carton(14, 26, 46, 80, 56, 30, label=True), 46)

# ---------------------------------------------------------------- 零件採購（貨架＋零件＋採購單）
def parts():
    def at(k, svg): sc.items.append((k, svg))
    at(0, shadow(0, 0, 150, 60, 6))
    for lv, z in enumerate((0, 52, 100)):
        at(lv * 1000, box(0, 0, z, 150, 60, 4, '#47536b'))
        at(lv * 1000 + 1, '' )
    # 後兩根立柱先畫，前兩根最後畫
    at(1, box(0, 0, 4, 6, 6, 96, '#6c7a92', .7) + box(144, 0, 4, 6, 6, 96, '#6c7a92', .7))
    at(9000, box(0, 54, 4, 6, 6, 96, '#6c7a92', .7) + box(144, 54, 4, 6, 6, 96, '#6c7a92', .7))
    for i in range(6):   # 下層：電池
        at(10 + i, cyl(20 + i * 22, 30, 4, 7, 26, ['#4f8fe6', '#e0b043'][i % 2]) + cyl(20 + i * 22, 30, 30, 2.6, 2, '#c5cfdd'))
    at(1010, box(10, 12, 56, 42, 40, 12, '#2a3142', .8) + fan(31, 32, 68.1, 16, '#4f8fe6'))
    at(1011, box(66, 14, 56, 34, 34, 12, '#aab6c8', .8) + ''.join(line3((66 + i * 4.2, 14, 68), (66 + i * 4.2, 48, 68), '#6b7a92', 1) for i in range(1, 8)))
    at(1012, box(108, 14, 56, 34, 32, 4, PCB, .8) + box(116, 22, 60, 16, 16, 4, '#c5cfdd', .7))
    at(2010, cyl(34, 30, 104, 22, 7, '#e0b043') + circ(34, 30, 111.1, 9, '#2a3142') + circ(34, 30, 111.2, 3.4, '#c5cfdd'))
    at(2011, box(76, 12, 104, 60, 40, 4, '#cfd8e6', .8) + ''.join(box(82 + (i % 5) * 10.4, 18 + (i // 5) * 10.4, 108, 7, 7, 3, '#34405c', .4) for i in range(15)))
    sheet = box(-26, 8, 0, 3, 44, 78, '#f1efe8', .8)
    sheet += ''.join(rq(-23, 18, 56 - i * 11, 30, 1.8, '#9aa3b2') for i in range(5))
    sheet += ''.join(pline([(-23, 13, 62 - i * 22 + 4), (-23, 16, 62 - i * 22), (-23, 21, 62 - i * 22 + 8)], '#46c37b', 2.2) for i in range(3))
    at(-30, sheet)

def chassis():
    s = shadow(0, 0, 170, 120) + box(0, 0, 0, 170, 120, 3, '#47536b')
    sc.cur = 1; add(s)
    put(0, 0, 6, 120, box(0, 0, 3, 6, 120, 23, '#8d9bb0', .8), 3)
    put(0, 0, 170, 6, box(0, 0, 3, 170, 6, 23, '#8d9bb0', .8), 3)
    put(164, 0, 6, 120, box(164, 0, 3, 6, 120, 23, '#8d9bb0', .8), 3)
    for i in range(6): put(14 + i * 24, 20, 8, 8, box(14 + i * 24, 20, 3, 8, 8, 3, '#c5cfdd', .5) + '', 3)   # 螺絲柱
    for i in range(4): put(14 + i * 24, 84, 8, 8, box(14 + i * 24, 84, 3, 8, 8, 3, '#c5cfdd', .5), 3)
    put(10, 70, 150, 4, ''.join(line3((12, 56 + i * 3, 3.2), (158, 56 + i * 3, 3.2), '#566580', .8, .5) for i in range(3)) if False else '', 3)
    fw = box(0, 112, 0, 170, 8, 26, '#9aa7ba', .9) + lq(120, 8, 5, 104, 16, '#6b788e', '#434d60', .5)
    for i in range(6): fw += lq(120, 11 + i * 16.8, 7, 14, 12, '#2a3142', '#171b26', .4)
    put(0, 112, 170, 8, fw, 0)

# ---------------------------------------------------------------- 2027-01-19 S-04 追加：準系統（L6，有主機板、電源、風扇，處理器插槽空著）
def barebone():
    w, d, h = 170, 120, 26
    s = shadow(0, 0, w, d) + box(0, 0, 0, w, d, 3, '#47536b')
    sc.cur = 1; add(s)
    put(0, 0, 6, d, box(0, 0, 3, 6, d, h - 3, '#8d9bb0', .8), 3)
    put(0, 0, w, 6, box(0, 0, 3, w, 6, h - 3, '#8d9bb0', .8), 3)
    for i in range(2):
        y = 10 + i * 34
        put(w - 46, y, 40, 30, box(w - 46, y, 3, 40, 30, 18, '#6c7a92', .8) + rq(w - 6, y + 3, 6, 24, 9, '#2a3142') + ''.join(rq(w - 6, y + 5 + j * 4, 7, 2, 7, '#566580') for j in range(5)), 3)
    put(10, 12, 90, 66, box(10, 12, 3, 90, 66, 2, PCB, .6), 3)
    for i in range(2):   # 空的處理器插槽：亮色外框＋金色針腳格，上面什麼都沒裝
        x = 20 + i * 42
        sk = tq(x, 24, 32, 34, 5.05, '#e6ebf2', '#5d6a80', .8) + tq(x + 3, 27, 26, 28, 5.1, '#2f3748', None)
        sk += ''.join(circ(x + 6 + (j % 7) * 3.4, 30 + (j // 7) * 3.4, 5.2, .7, GOLD) for j in range(49))
        sk += line3((x + 32, 24, 5.2), (x + 32, 58, 5.2), '#c5cfdd', 1.6) + line3((x + 32, 24, 5.2), (x + 38, 21, 9), '#c5cfdd', 1.6)   # 拉桿打開
        sc.items.append((101 + i, sk))
    for i in range(4): sc.items.append((101, tq(14 + i * 22, 17, 18, 3, 5.05, '#e6ebf2', '#5d6a80', .5) + tq(15 + i * 22, 18, 16, 1, 5.1, '#2f3748')))   # 空的記憶體插槽（只有槽、沒插條）
    for i in range(4):
        x = 12 + i * 38
        put(x, 78, 32, 22, box(x, 80, 3, 32, 22, 16, '#2a3142', .8) + fan(x + 16, 91, 19.1, 9.5, '#4f8fe6'), 3)
    fw = box(0, d - 8, 0, w, 8, h, '#9aa7ba', .9) + lq(d, 8, 5, 100, 16, '#6b788e', '#434d60', .5)
    for i in range(6): fw += lq(d, 11 + i * 16.4, 7, 14, 12, '#3b4456', '#171b26', .4)   # 前方硬碟槽空著
    fw += lq(d, 118, 15, 3, 3, '#6b7a92') + lq(d, 124, 15, 3, 3, '#6b7a92')
    put(0, d - 8, w, 8, fw, 0)

# ---------------------------------------------------------------- 記憶體條（兩條）
def memory():
    for i in range(2):
        y = i * 26
        m = box(0, y, 0, 150, 6, 34, PCB, .8)
        m += ''.join(lq(y + 6, 8 + j * 17.5, 9, 12, 16, '#232a3a', '#11151d', .4) for j in range(8))
        m += ''.join(lq(y + 6, 4 + j * 4.7, 0.5, 2.6, 5, GOLD) for j in range(31))
        m += lq(y + 6, 70, 0, 4, 6, '#2a3142')
        put(0, y, 150, 6, m, i)
    sc.cur = -1; add(shadow(0, 0, 150, 32, 4))

# ---------------------------------------------------------------- 固態硬碟（2.5 吋盒裝＋M.2 條）
def ssd():
    sc.cur = -1; add(shadow(0, 0, 118, 90, 5))
    d = box(0, 0, 0, 80, 90, 10, '#9aa7ba', .9) + tq(8, 10, 64, 70, 10.1, '#b8c3d3', '#6b788e', .5)
    d += lq(90, 6, 2, 24, 6, '#2a3142') + ''.join(lq(90, 8 + j * 3, 3, 1.6, 4, GOLD) for j in range(7))
    put(0, 0, 80, 90, d, 0)
    m = box(96, 6, 0, 22, 84, 2, PCB, .7)
    m += ''.join(box(99, 14 + j * 20, 2, 16, 15, 2.4, '#232a3a', .4) for j in range(3))
    m += ''.join(lq(90, 98 + j * 2.4, 0, 1.4, 2, GOLD) for j in range(7))
    put(96, 6, 22, 84, m, 1)

# ---------------------------------------------------------------- 多櫃叢集（三櫃並排＋上方走線）
def cluster():
    w, d, h = 60, 70, 120
    sc.cur = -1; add(shadow(0, 0, 3 * w + 20, d, 6))
    for k in range(3):
        x = k * (w + 10)
        r = box(x, 0, 0, w, d, h, '#59677f', .9)
        for i in range(9):
            z = 10 + i * 11.4
            r += lq(d, x + 5, z, w - 10, 9, '#b4bfd0', '#3a4457', .5)
            r += ''.join(lq(d, x + 8 + j * 7, z + 2, 5, 5, '#2a3142') for j in range(5))
            r += lq(d, x + w - 13, z + 3, 2.6, 2.6, GRN)
        put(x, 0, w, d, r, 0)
    tray = box(0, 20, h + 6, 3 * w + 20, 14, 4, '#e0b043', .7)
    for k in range(3):
        x = k * (w + 10) + w / 2
        tray += pline([(x, 27, h + 6), (x, 27, h)], '#4f8fe6', 2.4)
    sc.items.append((6000, tray))

def main():
    os.makedirs(OUT, exist_ok=True)
    for n, fn in [('chip', chip), ('gpu', gpu), ('cpu', cpu), ('nic', nic), ('board', board), ('hgx', hgx), ('server', server), ('chassis', chassis), ('rack', rack), ('factory', factory), ('test', test), ('parcel', parcel), ('parts', parts), ('barebone', barebone), ('memory', memory), ('ssd', ssd), ('cluster', cluster)]:
        build(n, fn)
if __name__ == '__main__': main()
