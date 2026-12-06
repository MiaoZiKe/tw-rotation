#!/usr/bin/env python3
"""S-06 組裝地點（2027-01-21）文章的實物插圖：沿用 gen_system_illus.py 的等角 2.5D 畫法與配色，
另存成 site/articles/tech/img/system/s06-*.svg（加前綴，避免和其他分支新增的同名插圖衝突；共用產生器不改）。
畫的是通用結構（示意、非實物比例），不含任何公司外觀、商標、文字；組圖只加圓圈數字 1、2、3 對應圖說。
用法：python3 scripts/gen_system_illus_s06.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_system_illus as g
from gen_system_illus import box, tq, rq, lq, line3, shadow, put, add, dk, lt, GOLD, PCB


# ---------------------------------------------------------------- 超級晶片模組（運算板）：一塊板上一顆處理器＋兩顆繪圖晶片
def _gpu_pkg(x, y):
    """繪圖晶片封裝：藍色基板＋中間晶粒＋兩側紫色記憶體疊層（gpu.svg 的縮小版）。"""
    s = box(x, y, 4, 52, 44, 3, '#4d6fa3', .7)
    for (mx, my) in [(x + 3, y + 4), (x + 3, y + 24), (x + 39, y + 4), (x + 39, y + 24)]:
        s += box(mx, my, 7, 10, 16, 6, '#8a67b5', .6)
    s += box(x + 16, y + 8, 7, 20, 28, 4, '#34405c', .6) + tq(x + 18, y + 10, 16, 24, 11.05, '#44527a', '#222a3d', .4)
    return s


def superchip():
    g.sc.cur = 0
    w, d = 170, 120
    add(shadow(0, 0, w, d) + box(0, 0, 0, w, d, 4, PCB))
    s = ''
    for i in range(7): s += line3((8, 10 + i * 15, 4.05), (40, 10 + i * 15, 4.05), '#9fe0b8', .9, .8)   # 走線
    for i in range(16): s += lq(d, 30 + i * 7, .5, 4, 3, GOLD)   # 板邊金手指
    add(s)
    # 處理器：銀色上蓋的方形封裝
    c = box(12, 34, 4, 46, 46, 5, '#8fa0bd', .7) + tq(16, 38, 38, 38, 9.05, '#c5cfdd', '#5b6a85', .5) + tq(26, 48, 18, 18, 9.1, '#e1e8f1', '#8795ac', .5)
    put(12, 34, 46, 46, c, 4)
    put(76, 8, 52, 44, _gpu_pkg(76, 8), 4)    # 繪圖晶片 1
    put(76, 66, 52, 44, _gpu_pkg(76, 66), 4)  # 繪圖晶片 2
    for i in range(4):   # 處理器到繪圖晶片的短連線
        put(58, 40 + i * 9, 18, 2, line3((58, 40 + i * 9, 4.1), (76, 30 + i * 18, 4.1), GOLD, 1), 4)
    for i in range(3):   # 電源接頭
        put(140 + i * 9, 40, 6, 40, box(140 + i * 9, 40, 4, 6, 40, 7, '#2a3142', .6), 4)


def _inner(name):
    t = open(os.path.join(g.OUT, name + '.svg'), encoding='utf-8').read()
    return t[t.index('<g transform'):t.rindex('</svg>')]


def _badge(x, y, n):
    # 圓圈編號：半徑 20、字級 26（viewBox 單位），手機縮到 390 寬時仍看得清楚
    return ('<circle cx="%d" cy="%d" r="20" fill="#1f6feb" stroke="#ffffff" stroke-width="3"/>'
            '<text x="%d" y="%d" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="26" font-weight="700" fill="#ffffff">%d</text>' % (x, y, x, y + 9, n))


def compose(name, names, pos, size, scale=1.0, badges=True, badge_at=None):
    """把幾張 240×180 的插圖排進同一張圖；scale 放大每個物件（插圖本身四周有留白，放大後可略為貼邊）。"""
    w, h = round(240 * scale), round(180 * scale)
    body = ''.join('<svg x="%d" y="%d" width="%d" height="%d" viewBox="0 0 240 180">%s</svg>' % (x, y, w, h, _inner(n)) for (x, y), n in zip(pos, names))
    bp = badge_at or [(max(x + 30, 24), max(y + 30, 24)) for (x, y) in pos]   # 預設放物件左上角；擠到別的物件時另給位置
    if badges: body += ''.join(_badge(bx, by, i + 1) for i, (bx, by) in enumerate(bp))
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" role="img">'
           '<style>*{vector-effect:non-scaling-stroke}</style>%s</svg>' % (size[0], size[1], size[0], size[1], body))
    open(os.path.join(g.OUT, name + '.svg'), 'w', encoding='utf-8').write(svg); print(name, len(svg))


def main():
    g.build('s06-superchip', superchip)
    # 三地各做哪一層：1 工廠（台灣，新產品導入）、2 整櫃（墨西哥）、3 運算模組（德州）
    # 物件放大 1.12 倍（四周留白相疊、實際圖形不重疊），編號圈不壓到物件
    compose('s06-sites', ['factory', 'rack', 's06-superchip'], [(-12, -8), (222, -8), (105, 164)], (480, 360), scale=1.12)
    # 台灣：1 工廠、2 零組件料架；畫布改 4:3（480×360），和其他組圖同比例，上下留白放進 SVG
    compose('s06-tw', ['factory', 'parts'], [(-24, 40), (200, 112)], (480, 360), scale=1.2,
            badge_at=[(24, 70), (300, 86)])   # 物件錯開放大 1.2 倍；編號 2 放料架上方空白處，不壓工廠


if __name__ == '__main__': main()
