#!/usr/bin/env python3
"""系統廠 S-07（2027-01-22 筆電 vs AI 伺服器）專用實物插圖：輸出 site/articles/tech/img/system/s07-*.svg。
借用共用產生器 scripts/gen_system_illus.py 的等角繪圖函式（只 import，不改它）。
畫的是通用外觀（示意、非實物比例），不含任何公司外觀、商標、文字。
用法：python3 scripts/gen_system_illus_s07.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_system_illus as g
from gen_system_illus import box, tq, lq, rq, line3, pline, shadow, put, add, poly, dk, lt, GRN, ORG, BLU, DARK

ALU = '#a9b4c6'      # 筆電機身（中間灰，深淺底都看得到）
SCR = '#2a3142'


def _laptop(x0, y0, z0, open_=True, w=120, d=82):
    """一台筆電：底座（鍵盤＋觸控板）＋螢幕。open_=False 畫闔起來的。"""
    base = box(x0, y0, z0, w, d, 6, ALU, .9)
    if not open_:
        base += box(x0, y0, z0 + 6, w, d, 4, lt(ALU, .06), .8)
        base += lq(y0 + d, x0 + w / 2 - 10, z0 + 3, 20, 1.6, dk(ALU, .35))
        return base
    # 鍵盤區
    kb = tq(x0 + 10, y0 + 10, w - 20, d * .5, z0 + 6, dk(ALU, .55), dk(ALU, .7), .5)
    for r in range(4):
        for c in range(10):
            kb += tq(x0 + 13 + c * ((w - 26) / 10), y0 + 12 + r * (d * .5 - 4) / 4, (w - 26) / 10 - 2, (d * .5 - 4) / 4 - 2, z0 + 6.2, '#cfd6e2', None)
    # 觸控板
    kb += tq(x0 + w / 2 - 18, y0 + d * .5 + 16, 36, 20, z0 + 6.1, lt(ALU, .12), dk(ALU, .4), .5)
    # 螢幕（後緣直立，略往後仰）
    lid = poly([(x0, y0, z0 + 6), (x0 + w, y0, z0 + 6), (x0 + w, y0 - 12, z0 + 80), (x0, y0 - 12, z0 + 80)], dk(ALU, .12), dk(ALU, .6), .9)
    lid += poly([(x0 + 6, y0 - 1, z0 + 12), (x0 + w - 6, y0 - 1, z0 + 12), (x0 + w - 6, y0 - 11, z0 + 75), (x0 + 6, y0 - 11, z0 + 75)], SCR, '#171b26', .5)
    # 螢幕上的簡單畫面：一條藍帶＋三條灰線（無文字）
    lid += poly([(x0 + 12, y0 - 2, z0 + 58), (x0 + w - 12, y0 - 2, z0 + 58), (x0 + w - 12, y0 - 10, z0 + 70), (x0 + 12, y0 - 10, z0 + 70)], BLU, None)
    for i in range(3):
        zz = z0 + 22 + i * 10
        lid += poly([(x0 + 14, y0 - 2, zz), (x0 + w * .6, y0 - 2, zz), (x0 + w * .6, y0 - 3.2, zz + 5), (x0 + 14, y0 - 3.2, zz + 5)], '#566580', None)
    return lid, base + kb


def laptop():
    g.sc.cur = 0
    add(shadow(0, 0, 120, 82, 6))
    lid, base = _laptop(0, 0, 0)
    g.sc.items.append((1, base))
    g.sc.items.append((0.5, lid))


def laptops():
    """同一款筆電闔起來疊成一高疊、最上面一台掀開：表示同一型號大量做（12-04 版面審：構圖與成衣不同、看得出是筆電）。"""
    g.sc.cur = 0
    W_, D_ = 120, 82
    add(shadow(0, 0, W_, D_, 6))
    n = 5
    for lv in range(n):
        z = lv * 10.5
        s = _laptop(0, 0, z, open_=False, w=W_, d=D_)
        # 鉸鏈：右側面靠後緣的深色條，闔起來的筆電一眼看得出開合處
        s += rq(W_, 3, z + 4.2, 16, 3.2, dk(ALU, .5), dk(ALU, .7), .5)
        # 上蓋與底座的接縫（前面、右面各一條亮線）
        s += line3((0, D_, z + 6), (W_, D_, z + 6), lt(ALU, .45), .7)
        s += line3((W_, 0, z + 6), (W_, D_, z + 6), lt(ALU, .3), .7)
        g.sc.items.append((10 + lv, s))
    lid, base = _laptop(0, 0, n * 10.5, w=W_, d=D_)
    g.sc.items.append((10 + n + .5, lid))
    g.sc.items.append((10 + n + 1, base))


def shirts_svg():
    """同一款襯衫摺好疊成三疊（平面正視示意）：領口、前襟、釦子、胸袋、袖子摺線都畫出來，每疊同色同大小。"""
    C, Cd, Cl, W_ = '#5b8fd6', '#2f5b99', '#8fb3e6', '#f4f1ea'
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180" width="240" height="180" role="img">',
           '<ellipse cx="120" cy="158" rx="112" ry="6" fill="#5b6b82" opacity=".22"/>']
    for i in range(3):
        x = 10 + i * 76
        cx = x + 34
        # 下面幾件的摺邊（同色，一層一層）
        for k in range(3, 0, -1):
            y = 112 + (k - 1) * 13
            out.append('<rect x="%d" y="%d" width="68" height="13" rx="3" fill="%s" stroke="%s" stroke-width="1.2"/>' % (x, y, C if k % 2 else Cl, Cd))
            out.append('<path d="M%d %d h68" stroke="%s" stroke-width="1" opacity=".6"/>' % (x, y + 6, Cd))
        # 最上面一件：身體
        out.append('<path d="M%d 32 L%d 26 L%d 26 L%d 32 L%d 116 L%d 116 Z" fill="%s" stroke="%s" stroke-width="1.4" stroke-linejoin="round"/>' % (x, x + 18, x + 50, x + 68, x + 68, x, C, Cd))
        # 袖子摺到背面留下的兩條直摺線
        out.append('<path d="M%d 44 V112 M%d 44 V112" stroke="%s" stroke-width="1.2" opacity=".7"/>' % (x + 10, x + 58, Cd))
        # 領口內側（看得到後領）
        out.append('<path d="M%d 26 Q%d 15 %d 26 Z" fill="%s" stroke="%s" stroke-width="1.2"/>' % (cx - 14, cx, cx + 14, Cd, Cd))
        out.append('<path d="M%d 26 Q%d 19 %d 26" fill="none" stroke="%s" stroke-width="3"/>' % (cx - 13, cx, cx + 13, W_))
        # 前襟（門襟）
        out.append('<rect x="%d" y="30" width="8" height="86" fill="%s" stroke="%s" stroke-width="1.1"/>' % (cx - 4, Cl, Cd))
        # 釦子 5 顆
        for b in range(5):
            out.append('<circle cx="%d" cy="%d" r="2.2" fill="%s" stroke="%s" stroke-width=".8"/>' % (cx, 40 + b * 16, W_, Cd))
        # 領片（左右兩片尖領，白色）
        out.append('<path d="M%d 24 L%d 27 L%d 44 L%d 33 Z" fill="%s" stroke="%s" stroke-width="1.1" stroke-linejoin="round"/>' % (cx - 15, cx, cx - 8, cx - 18, W_, Cd))
        out.append('<path d="M%d 24 L%d 27 L%d 44 L%d 33 Z" fill="%s" stroke="%s" stroke-width="1.1" stroke-linejoin="round"/>' % (cx + 15, cx, cx + 8, cx + 18, W_, Cd))
        # 左胸口袋
        out.append('<path d="M%d 52 h13 v13 l-6.5 3 l-6.5 -3 Z" fill="none" stroke="%s" stroke-width="1.1"/>' % (x + 14, Cd))
    out.append('</svg>')
    svg = ''.join(out)
    with open(os.path.join(g.OUT, 's07-shirts.svg'), 'w', encoding='utf-8') as fh:
        fh.write(svg)
    print('s07-shirts', len(svg))


def suit_svg():
    """訂製西裝：衣架上的一件西裝外套＋旁邊的軟尺（平面示意，不用等角）。"""
    J, Jd, L = '#4a5878', '#323d55', '#e0b043'
    body = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180" width="240" height="180" role="img">',
        '<ellipse cx="120" cy="170" rx="70" ry="5" fill="#5b6b82" opacity=".22"/>',
        # 衣架
        '<path d="M120 14 q0 -8 7 -8 q7 0 7 7 q0 6 -9 9 L120 24" fill="none" stroke="#9aa7ba" stroke-width="3" stroke-linecap="round"/>',
        '<path d="M58 44 L120 24 L182 44" fill="none" stroke="#9aa7ba" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
        # 外套主體（左右兩片＋袖子）
        '<path d="M62 44 L120 30 L178 44 L186 160 L124 164 L120 96 L116 164 L54 160 Z" fill="%s" stroke="%s" stroke-width="1.6" stroke-linejoin="round"/>' % (J, Jd),
        '<path d="M62 44 L44 150 L58 152 L70 70 Z" fill="%s" stroke="%s" stroke-width="1.4" stroke-linejoin="round"/>' % (Jd, '#232b3d'),
        '<path d="M178 44 L196 150 L182 152 L170 70 Z" fill="%s" stroke="%s" stroke-width="1.4" stroke-linejoin="round"/>' % (Jd, '#232b3d'),
        # 襯衫＋領帶
        '<path d="M104 34 L120 30 L136 34 L120 96 Z" fill="#f4f1ea" stroke="#8a8372" stroke-width="1"/>',
        '<path d="M116 40 L124 40 L126 46 L122 84 L120 90 L118 84 L114 46 Z" fill="#e5534b" stroke="#8a2d28" stroke-width="1"/>',
        # 翻領
        '<path d="M104 34 L94 60 L108 66 L120 96 Z" fill="%s" stroke="#232b3d" stroke-width="1.2" stroke-linejoin="round"/>' % Jd,
        '<path d="M136 34 L146 60 L132 66 L120 96 Z" fill="%s" stroke="#232b3d" stroke-width="1.2" stroke-linejoin="round"/>' % Jd,
        # 鈕扣、口袋
        '<circle cx="120" cy="112" r="3" fill="#c5cfdd" stroke="#232b3d" stroke-width=".8"/><circle cx="120" cy="130" r="3" fill="#c5cfdd" stroke="#232b3d" stroke-width=".8"/>',
        '<path d="M74 122 h28" stroke="#232b3d" stroke-width="2" stroke-linecap="round"/><path d="M138 122 h28" stroke="#232b3d" stroke-width="2" stroke-linecap="round"/>',
        '<path d="M146 76 h18" stroke="#232b3d" stroke-width="2" stroke-linecap="round"/>',
        # 量身用的軟尺（從肩膀垂下，黃底刻度）
        '<path d="M182 44 C200 60 212 80 210 110 C208 136 196 150 204 168" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round"/>' % L,
        '<path d="M182 44 C200 60 212 80 210 110 C208 136 196 150 204 168" fill="none" stroke="#7a5a1c" stroke-width="7" stroke-dasharray="1 5"/>',
        # 粉片（裁縫畫線用）
        '<path d="M24 120 l18 -6 l4 12 l-18 6 z" fill="#f4f1ea" stroke="#8a8372" stroke-width="1"/>',
        '<path d="M32 104 l10 34" stroke="#f4f1ea" stroke-width="1.4" stroke-dasharray="3 3" opacity=".9"/>',
        '</svg>',
    ]
    with open(os.path.join(g.OUT, 's07-suit.svg'), 'w', encoding='utf-8') as fh:
        fh.write(''.join(body))
    print('s07-suit', len(''.join(body)))


def main():
    os.makedirs(g.OUT, exist_ok=True)
    for n, fn in [('s07-laptop', laptop), ('s07-laptops', laptops)]:
        g.build(n, fn)
    shirts_svg()
    suit_svg()


if __name__ == '__main__':
    main()
