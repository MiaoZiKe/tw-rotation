"""EP4 新增頁（Andy 12-11「需要有一頁說明 廣達 緯創 緯穎 台積電 鴻海 等 AI 受惠公司 近年來分紅 年薪比例成長幅度」）。
期間 2023→2025（AI 爆發→AI Agent；鴻海 2022 年度分紅查無，取四家都有的同期間）。每家兩條橫條：橘＝分紅總額成長、藍＝非主管平均年薪成長。
查無照實標（廣達、緯創分紅未公告金額；緯穎 2025 申報人數口徑變，年薪不比）。資料 ep4_bonus.json。"""
from __future__ import annotations

import json
from pathlib import Path

import inner_v3_kit as K
import inner_ep2_covid as E2

D = json.load(open(Path(__file__).with_name("ep4_bonus.json"), encoding="utf-8"))
GREY_T = (120, 130, 145)


def _g(p):
    return p[1] / p[0] - 1 if p else None


def page(pg):
    top = K.page_title(pg, "AI 受惠公司：分紅、年薪漲多少？", "2023→2025（AI 爆發→AI Agent）・依分紅成長排序")
    x0, x1 = K.X0, K.X1
    # 圖例
    ly = top + 18
    pg.d.rounded_rectangle((x0 + 6, ly - 12, x0 + 50, ly + 12), 6, fill=K.ORANGE)
    pg.reg("圖例橘", "page", (x0 + 6, ly - 12, x0 + 50, ly + 12))
    e = K.T(pg, (x0 + 60, ly), "分紅總額", 30, 900, K.INK, "圖例橘字", "page", "lm", num=0)
    pg.d.rounded_rectangle((e[2] + 30, ly - 12, e[2] + 74, ly + 12), 6, fill=K.BLUE)
    pg.reg("圖例藍", "page", (e[2] + 30, ly - 12, e[2] + 74, ly + 12))
    K.T(pg, (e[2] + 84, ly), "非主管平均年薪", 30, 900, K.INK, "圖例藍字", "page", "lm", num=0)
    rows = D["rows"]
    y = top + 52
    bot = K.BODY_END - 198
    rh = (bot - y) / len(rows)
    lab_w = 250
    bx0 = x0 + lab_w
    bmax = x1 - 370 - bx0          # 留 370 給數字標籤
    gmax = max(max(_g(r["b"]) or 0, _g(r["s"]) or 0) for r in rows)
    for i, r in enumerate(rows):
        ry = y + i * rh
        cb = (x0, ry + 8, x1, ry + rh - 8)
        cn = f"列{i}"
        pg.d.rounded_rectangle(cb, 18, fill=K.BLUE_L if i % 2 == 0 else K.WHITE)
        pg.reg(cn, "page", cb)
        cy = (cb[1] + cb[3]) / 2
        if not E2.logo_slot(pg, r["code"], x0 + 16, cy, 80, 44, cn, f"{cn}LOGO"):
            raise SystemExit(f"{r['name']} 沒有 LOGO")
        if r.get("m"):
            K.T(pg, (x0 + 108, cy - 18), r["name"], 34, 900, K.INK, f"{cn}名", cn, "lm", num=0)
            K.T(pg, (x0 + 104, cy + 20), r["m"], 30, 900, K.ORANGE_D if r["m"] != "月數不估" else GREY_T, f"{cn}月", cn, "lm", num=0)
        else:
            K.T(pg, (x0 + 108, cy), r["name"], 34, 900, K.INK, f"{cn}名", cn, "lm", num=0)
        for k, (key, col, unit) in enumerate((("b", K.ORANGE, "億"), ("s", K.BLUE, "萬"))):
            yy = cy - 20 if k == 0 else cy + 20
            p = r[key]
            if p is None:
                K.T(pg, (bx0, yy), r.get(f"{key}_note", "查無"), 30, 700, GREY_T, f"{cn}{key}缺", cn, "lm", num=0)
                continue
            g = _g(p)
            w = max(8, bmax * g / gmax)
            bb = (bx0, yy - 12, bx0 + w, yy + 12)
            pg.d.rounded_rectangle(bb, 8, fill=col)
            pg.reg(f"{cn}{key}條", cn, bb)
            fmt = (lambda v: f"{v:,.0f}") if p[1] >= 100 else (lambda v: f"{v:.1f}")
            txt = f"{g * 100:+.0f}%（{fmt(p[0])}→{fmt(p[1])}{unit}）"
            K.T(pg, (bb[2] + 12, yy), txt, 30, 900, K.ORANGE_D if key == "b" else K.BLUE_D, f"{cn}{key}值", cn, "lm")
    nb = (x0, bot + 12, x1, K.BODY_END)
    pg.d.rounded_rectangle(nb, 20, fill=K.BLUE_L)
    pg.reg("口徑框", "page", nb)
    K.T(pg, (x0 + 24, bot + 50), "分紅＝公司公告員工酬勞；台積電含業績獎金", 30, 700, K.SUB, "口徑1", "口徑框", "lm", num=0)
    K.T(pg, (x0 + 24, bot + 98), "年薪＝非主管平均；廣達、緯創分紅查無", 30, 700, K.SUB, "口徑2", "口徑框", "lm", num=0)
    K.T(pg, (x0 + 24, bot + 146), "月數＝每人分紅÷平均月薪；緯穎、鴻海分紅含子公司", 30, 700, K.SUB, "口徑3", "口徑框", "lm", num=0)
    K.conclusion_bar(pg, "分紅漲得比年薪快", "台積電分紅翻倍，約等於 8 個月薪水")
