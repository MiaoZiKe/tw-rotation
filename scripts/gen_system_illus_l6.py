#!/usr/bin/env python3
"""S-03 準系統（2027-01-18）文章的實物插圖：沿用 gen_system_illus.py 的等角 2.5D 畫法與配色，
另存成 site/articles/tech/img/system/l6-*.svg（加前綴，避免和其他分支新增的同名插圖衝突）。
畫的是通用零件結構（示意、非實物比例），不含任何公司外觀、商標、文字。
用法：python3 scripts/gen_system_illus_l6.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_system_illus as g
from gen_system_illus import box, tq, rq, lq, line3, pline, cyl, fan, shadow, put, add, poly, lt, dk, GOLD, PCB, STEEL, GRN, ORG, BLU


def _socket(x, y):
    """空的處理器插槽：金色針腳格＋固定框，沒有處理器、沒有散熱座。"""
    s = box(x, y, 3, 32, 34, 3, '#47536b', .7) + tq(x + 3, y + 3, 26, 28, 6.1, '#2a3142', '#171b26', .4)
    for i in range(6):
        for j in range(6):
            s += tq(x + 5 + i * 4, y + 5 + j * 4.3, 1.6, 1.6, 6.2, GOLD)
    s += pline([(x - 2, y, 6), (x - 2, y + 34, 6)], '#c5cfdd', 1.6)
    return s


# ---------------------------------------------------------------- 準系統（機殼＋主機板＋電源＋風扇；處理器插槽、記憶體插槽、硬碟槽都空著）
def barebone():
    w, d, h = 170, 120, 26
    g.sc.cur = 1; add(shadow(0, 0, w, d) + box(0, 0, 0, w, d, 3, '#47536b'))
    put(0, 0, 6, d, box(0, 0, 3, 6, d, h - 3, '#8d9bb0', .8), 3)
    put(0, 0, w, 6, box(0, 0, 3, w, 6, h - 3, '#8d9bb0', .8), 3)
    for i in range(2):   # 電源供應器（已裝）
        y = 10 + i * 34
        put(w - 46, y, 40, 30, box(w - 46, y, 3, 40, 30, 18, '#6c7a92', .8) + rq(w - 6, y + 3, 6, 24, 9, '#2a3142') + ''.join(rq(w - 6, y + 5 + j * 4, 7, 2, 7, '#566580') for j in range(5)), 3)
    g.sc.cur = 2; add(box(10, 12, 3, 110, 66, 2, PCB, .6) + ''.join(line3((14, 66 + k * 3, 5.1), (116, 66 + k * 3, 5.1), '#9fe0b8', .8, .7) for k in range(3)))   # 主機板（已裝）；先畫，插槽才不會被蓋住
    for i in range(2): put(20 + i * 42, 24, 32, 34, _socket(20 + i * 42, 24), 5)   # 空插槽
    for i in range(5):   # 空的記憶體插槽（沒有模組）
        x = 14 + i * 20
        put(x, 16, 12, 5, box(x, 16, 5, 12, 4, 3, '#232a3a', .5) + tq(x + 1, 17, 10, 2, 8.1, '#0f131b'), 5)
    for i in range(4):   # 風扇牆（已裝）
        x = 12 + i * 38
        put(x, 78, 32, 22, box(x, 80, 3, 32, 22, 16, '#2a3142', .8) + fan(x + 16, 91, 19.1, 9.5, BLU), 3)
    fw = box(0, d - 8, 0, w, 8, h, '#9aa7ba', .9) + lq(d, 8, 5, 100, 16, '#6b788e', '#434d60', .5)
    for i in range(6):   # 前方硬碟槽：空的黑洞
        fw += lq(d, 11 + i * 16.4, 7, 14, 12, '#0f131b', '#171b26', .4)
    fw += lq(d, 118, 15, 3, 3, GRN) + lq(d, 124, 15, 3, 3, ORG)
    put(0, d - 8, w, 8, fw, 0)


# ---------------------------------------------------------------- 記憶體模組
def dimm():
    g.sc.cur = 0; add(shadow(0, 0, 150, 30, 4))
    m = box(0, 10, 0, 150, 4, 34, PCB, .8)
    for i in range(8): m += lq(14, 8 + i * 17.5, 10, 12, 14, '#1c212e', '#0f131b', .5)
    for i in range(30): m += lq(14, 3 + i * 4.9, .5, 3, 5, GOLD)
    m += lq(14, 72, 0, 4, 6, '#3d4659')   # 防呆缺口
    put(0, 10, 150, 4, m, 0)


# ---------------------------------------------------------------- 硬碟（2.5 吋固態硬碟＋抽取架）
def ssd():
    g.sc.cur = 0; add(shadow(0, 0, 110, 80, 5))
    t = box(0, 0, 0, 110, 80, 14, '#6c7a92', .8) + box(6, 6, 14, 98, 68, 3, '#c5cfdd', .7)
    t += tq(20, 18, 50, 26, 17.1, '#eef1f5', '#9aa3b2', .5) + ''.join(tq(24, 22 + k * 5, 34 - k * 6, 2, 17.2, '#9aa3b2') for k in range(3))
    t += lq(80, 6, 3, 98, 8, '#2a3142') + ''.join(lq(80, 10 + k * 6, 5, 3, 4, '#566580') for k in range(10)) + lq(80, 94, 8, 4, 3, GRN)
    t += rq(110, 20, 2, 40, 9, '#2a3142') + ''.join(rq(110, 23 + k * 3, 3, 1.6, 6, GOLD) for k in range(11))
    put(0, 0, 110, 80, t, 0)


# ---------------------------------------------------------------- 電源供應器
def psu():
    g.sc.cur = 0; add(shadow(0, 0, 120, 70, 5))
    p = box(0, 0, 0, 120, 70, 36, '#6c7a92', .8)
    p += ''.join(line3((8 + k * 6, 6, 36.1), (8 + k * 6, 64, 36.1), '#566580', 1) for k in range(18))
    p += rq(120, 8, 6, 54, 24, '#2a3142', '#171b26', .5) + ''.join(rq(120, 12 + k * 6, 10, 3, 16, '#566580') for k in range(8))
    p += lq(70, 10, 8, 40, 20, '#2a3142', '#171b26', .5) + ''.join(lq(70, 14 + k * 4.4, 12, 2.4, 12, GOLD) for k in range(8)) + lq(70, 96, 26, 4, 4, GRN)
    put(0, 0, 120, 70, p, 0)


# ---------------------------------------------------------------- 風扇模組（扁平，一排並列）
def fanwall():
    g.sc.cur = 0; add(shadow(0, 0, 168, 40, 4))
    add(box(0, 0, 0, 168, 40, 3, '#47536b', .8))   # 共用底座
    for i in range(4):
        x = 4 + i * 41
        put(x, 4, 38, 32, box(x, 4, 3, 38, 32, 7, '#2a3142', .8) + fan(x + 19, 20, 10.1, 13.5, BLU) + lq(36, x + 3, 5, 3, 3, GRN), 3)


# ---------------------------------------------------------------- 毛胚屋（格局隔好、水電管線拉好、沒有家具）
def house():
    g.sc.cur = 0; add(shadow(0, 0, 170, 130, 6))
    add(box(0, 0, 0, 170, 130, 5, '#a9adb3', .8) + ''.join(line3((0, 20 + k * 22, 5.1), (170, 20 + k * 22, 5.1), '#8f949b', .7, .6) for k in range(5)))
    wall = '#c9ccd1'
    put(0, 0, 6, 130, box(0, 0, 5, 6, 130, 70, wall, .8)
        + rq(6, 40, 30, 40, 26, '#7d8a9c', '#5b6470', .6)   # 窗洞
        + pline([(6.2, 96, 5), (6.2, 96, 62), (6.2, 118, 62)], BLU, 2.2) + pline([(6.2, 102, 5), (6.2, 102, 56), (6.2, 118, 56)], '#e5534b', 2.2)   # 水管（藍冷紅熱）
        + pline([(6.2, 14, 66), (6.2, 30, 66), (6.2, 30, 40)], ORG, 1.6) + rq(6.3, 27, 36, 6, 6, '#eef1f5', '#8a8f96', .5), 5)   # 電線＋插座盒
    put(0, 0, 170, 6, box(0, 0, 5, 170, 6, 70, wall, .8)
        + lq(6, 30, 30, 46, 26, '#7d8a9c', '#5b6470', .6)
        + pline([(120, 6.2, 66), (150, 6.2, 66), (150, 6.2, 36)], ORG, 1.6) + lq(6.3, 147, 32, 6, 6, '#eef1f5', '#8a8f96', .5), 5)
    put(90, 6, 6, 70, box(90, 6, 5, 6, 70, 70, lt(wall, .05), .8) + rq(96, 40, 5, 22, 48, '#a9adb3', '#5b6470', .6), 6)   # 隔間牆＋門洞
    put(150, 100, 14, 14, cyl(156, 108, 5, 4, 3, '#5b6470') + cyl(140, 120, 5, 3, 2.4, '#5b6470'), 6)   # 地上排水孔


# ---------------------------------------------------------------- 空的主機板（處理器座空著、記憶體插槽空著；空座畫法同 l6-barebone）
def board_empty():
    g.sc.cur = 1
    s = shadow(0, 0, 160, 120) + box(0, 0, 0, 160, 120, 4, PCB)
    for i in range(6): s += line3((10, 12 + i * 18, 4), (36, 12 + i * 18, 4), '#9fe0b8', .9, .8)
    for i in range(10): s += lq(120, 40 + i * 6, .2, 3.5, 4, GOLD)
    add(s)
    for i, (y, h) in enumerate([(10, 14), (30, 10), (46, 14), (66, 10)]):   # 後方連接埠
        put(0, y, 16, h, box(0, y, 4, 16, h, 12, STEEL, .8) + rq(16, y + 2, 7, h - 4, 5, '#171b26'), 4)
    put(40, 22, 32, 34, _socket(40, 22), 5)   # 空處理器座：金色針腳＋固定桿
    for i in range(4):   # 空記憶體插槽
        x = 92 + i * 14
        put(x, 14, 6, 70, box(x, 14, 4, 6, 70, 3, '#232a3a', .6) + tq(x + 1.5, 16, 3, 66, 7.1, '#0f131b'), 4)
    for i in range(4): put(40 + i * 10, 70, 6, 6, cyl(43 + i * 10, 73, 4, 3.4, 9, ['#4f8fe6', '#c5cfdd'][i % 2]), 4)
    put(30, 96, 80, 8, box(24, 96, 4, 100, 8, 5, '#232a3a', .7) + tq(26, 98, 96, 4, 9, '#0f131b'), 4)
    put(30, 106, 60, 8, box(24, 108, 4, 60, 8, 5, '#232a3a', .7) + tq(26, 110, 56, 4, 9, '#0f131b'), 4)


def _inner(name):
    t = open(os.path.join(g.OUT, name + '.svg'), encoding='utf-8').read()
    return t[t.index('<g transform'):t.rindex('</svg>')]


def compose(name, names):
    """三件併一張 4:3 組圖（上兩件、下一件置中），讓手機上一張圖就看完一組。"""
    pos = [(0, 0), (240, 0), (120, 180)]
    body = ''.join('<svg x="%d" y="%d" width="240" height="180" viewBox="0 0 240 180">%s</svg>' % (x, y, _inner(n)) for (x, y), n in zip(pos, names))
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" width="480" height="360" role="img">'
           '<style>*{vector-effect:non-scaling-stroke}</style>%s</svg>' % body)
    open(os.path.join(g.OUT, name + '.svg'), 'w', encoding='utf-8').write(svg); print(name, len(svg))


def main():
    for n, fn in [('l6-barebone', barebone), ('l6-dimm', dimm), ('l6-ssd', ssd), ('l6-psu', psu), ('l6-fanwall', fanwall), ('l6-house', house), ('l6-board-empty', board_empty)]:
        g.build(n, fn)
    compose('l6-set-installed', ['l6-board-empty', 'l6-psu', 'l6-fanwall'])
    compose('l6-set-pending', ['cpu', 'l6-dimm', 'l6-ssd'])
if __name__ == '__main__': main()
