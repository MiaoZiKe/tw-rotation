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
    """Andy 12-11 樣稿版：每家三行＝橘（分紅金額成長，年薪−N×14）／藍（非主管平均年薪）／分紅比例。"""
    top = K.page_title(pg, "AI 受惠公司：分紅、年薪漲多少？", "2023→2025（AI 爆發→AI Agent）・依分紅金額成長排序")
    x0, x1 = K.X0, K.X1
    ly = top + 6
    pg.d.rounded_rectangle((x0, ly - 12, x0 + 50, ly + 12), 8, fill=K.ORANGE)
    pg.reg("圖例橘", "page", (x0, ly - 12, x0 + 50, ly + 12))
    e = K.T(pg, (x0 + 62, ly), "分紅金額成長（年薪−N×14）", 30, 900, K.INK, "圖例橘字", "page", "lm", num=0)
    pg.d.rounded_rectangle((e[2] + 40, ly - 12, e[2] + 90, ly + 12), 8, fill=K.BLUE)
    pg.reg("圖例藍", "page", (e[2] + 40, ly - 12, e[2] + 90, ly + 12))
    K.T(pg, (e[2] + 102, ly), "非主管平均年薪", 30, 900, K.INK, "圖例藍字", "page", "lm", num=0)
    rows = D["rows"]
    y = top + 40
    bot = K.BODY_END - 104
    rh = (bot - y) / len(rows)
    bx0 = x0 + 210
    bmax = 330
    gmax = max(max(_g(r["bp"]), _g(r.get("s")) or 0) for r in rows)
    for i, r in enumerate(rows):
        ry = y + i * rh
        cb = (x0, ry + 8, x1, ry + rh - 8)
        cn = f"列{i}"
        pg.d.rounded_rectangle(cb, 18, fill=K.BLUE_L if i % 2 == 0 else K.WHITE)
        pg.reg(cn, "page", cb)
        cy = (cb[1] + cb[3]) / 2
        K.T(pg, (x0 + 20, cy - 19), r["name"], 36, 900, K.INK, f"{cn}名", cn, "lm", num=0)
        K.T(pg, (x0 + 20, cy + 21), r["m"], 30, 700, K.SUB if r["m"] != "月數不估" else GREY_T, f"{cn}月", cn, "lm", num=0)
        lines = (cy - 33, cy - 2, cy + 29)
        for k, (key, col, dcol) in enumerate((("bp", K.ORANGE, K.ORANGE_D), ("s", K.BLUE, K.BLUE_D))):
            yy = lines[k]
            p = r.get(key)
            if p is None:
                K.T(pg, (bx0, yy), r.get(f"{key}_note", "查無"), 30, 900, K.BLUE_D, f"{cn}{key}缺", cn, "lm", num=0)
                continue
            g = _g(p)
            w = max(30, bmax * g / gmax)
            bb = (bx0, yy - 12, bx0 + w, yy + 12)
            pg.d.rounded_rectangle(bb, 12, fill=col)
            pg.reg(f"{cn}{key}條", cn, bb)
            fmt = (lambda v: f"{v:.1f}") if key == "bp" else (lambda v: f"{v:,.0f}")
            K.T(pg, (bb[2] + 12, yy), f"{g * 100:+.0f}%  {fmt(p[0])}→{fmt(p[1])}萬", 30, 900, dcol, f"{cn}{key}值", cn, "lm")
        ra = [round(b / s * 100, 1) for b, s in zip(r["bp"], r["s_ratio"])]
        tail = f"　{r['ratio_note']}" if r.get("ratio_note") else ""
        K.T(pg, (bx0, lines[2]), f"比例 {ra[0]:.1f}%→{ra[1]:.1f}%（{ra[1] - ra[0]:+.1f}pp）{tail}", 30, 700, K.SUB, f"{cn}比例", cn, "lm")
    nb = (x0, bot + 8, x1, K.BODY_END)
    pg.d.rounded_rectangle(nb, 20, fill=K.BLUE_L)
    pg.reg("口徑框", "page", nb)
    K.T(pg, (x0 + 20, bot + 34), "分紅＝非主管平均年薪－N×14（N＝工程師月薪）；比例＝分紅÷年薪", 30, 700, K.SUB, "口徑1", "口徑框", "lm", num=0)
    K.T(pg, (x0 + 20, bot + 74), "＊緯穎申報範圍改變，用 2023→2024；殘差含加班與其他獎金", 30, 700, K.SUB, "口徑3", "口徑框", "lm", num=0)
    K.conclusion_bar(pg, "分紅漲得比年薪快", "技嘉分紅翻倍、占年薪過半")
