"""科技透明圈 W3／W12 六篇輪播內頁（1080×1350）：程式繪製，無 AI 生圖、無照片。
文字直接讀各篇稿件「精簡貼文」表（大標、內文一句、LOGO 欄），不另改寫；封面沿用 20261202_w3w12_covers。
LOGO 依 lessons #116／#121：同頁出現公司名就放該公司官方 LOGO（等比縮放、不重畫、不變形、不改色），
素材取 data/logos/hd（logo_hd.yml 從官網／Commons 抓的原圖），沒有才退回 data/logos/<代號>.png。
執行：python3 social/tc/queue/20261204_w3w12_pages/render.py → docs/marketing/channels/tc/drafts/pages/<篇>/pNN.jpg＋overlap_report.json
"""
from __future__ import annotations
import json, re, sys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
DRAFTS = ROOT / "docs/marketing/channels/tc/drafts"
OUT = DRAFTS / "pages"
sys.path.insert(0, str(HERE.parents[1]))
from carousel_kit import (BLUE, BLUE_L, F, INK, LINE, MUTE, ORANGE, ORANGE_D, ORANGE_L, SUB, WHITE, Page,  # noqa: E402
                          _ensure_fonts, check)

CODES = {"台積電": "2330", "智邦": "2345", "華泰": "2329", "瑞昱": "2379", "廣達": "2382", "聯發科": "2454",
         "聯電": "2303", "祥碩": "5269", "光聖": "6442", "漢唐": "2404"}
# 每家用哪一張（看過 data/logos/hd 後選定；None＝退回 64px 舊檔）
CHOICE: dict[str, str | None] = json.loads((HERE / "logo_choice.json").read_text()) if (HERE / "logo_choice.json").exists() else {}
JOBS = ["W3-1_5-6_raise_5yr", "W3-2_3-10_median_double", "W3-3_3-22_median_vs_starting",
        "W12-1_6-14_jobhop_raise", "W12-2_6-18_hops_10yr", "W12-3_7-13_hop_vs_stay"]
NOHEAD = set("，。、；：？！）」』%")


def rows(name):
    txt = (DRAFTS / f"{name}.md").read_text(encoding="utf-8")
    seg = txt.split("## 精簡貼文", 1)[1].split("###", 1)[0]
    out = []
    for ln in seg.splitlines():
        cells = [c.strip() for c in ln.strip().strip("|").split("|")]
        if len(cells) < 5 or not cells[0][:1].isdigit():
            continue
        out.append({"no": int(re.match(r"\d+", cells[0]).group()), "title": cells[1], "body": cells[2],
                    "logos": [] if cells[-1] in ("無", "") else [s.strip() for s in re.split("[、,，]", cells[-1])]})
    return out


TOKEN = re.compile(r"[-+]?\d[\d.,～~]*\s*(?:倍|%|萬|家|年|人)?|[A-Za-z]+|" + "|".join(CODES) + r"|.", re.S)


def wrap(pg, s, font, maxw):
    """數字連單位、英文字、公司名當一塊，不拆；標點不放行首"""
    lines, cur = [], []
    for tok in TOKEN.findall(s):
        if pg.d.textlength("".join(cur) + tok, font=font) > maxw and "".join(cur).strip():
            if tok[0] in NOHEAD and len(cur) > 1:  # 把前一塊（整塊）一起帶到下一行
                lines.append("".join(cur[:-1]).rstrip()); cur = [cur[-1], tok]
            else:
                lines.append("".join(cur).rstrip()); cur = [tok.lstrip()]
        else:
            cur.append(tok)
    if cur:
        lines.append("".join(cur))
    if len(lines) > 1 and len(lines[-1].strip("，。、；：？！")) <= 2:  # 最後一行只剩 1～2 字：從上一行拉一塊下來
        prev = TOKEN.findall(lines[-2])
        if len(prev) > 2:
            lines[-2] = "".join(prev[:-1]).rstrip(); lines[-1] = prev[-1].lstrip() + lines[-1]
    return lines


def hi_runs(s, font, base=INK, hi=ORANGE_D):
    """數字（含倍、%、萬、家）上橘色"""
    parts, last = [], 0
    for m in re.finditer(r"[-+]?\d[\d.,～~]*\s*(?:倍|%|萬|家)?", s):
        if m.start() > last:
            parts.append((s[last:m.start()], font, base))
        parts.append((m.group(), font, hi)); last = m.end()
    if last < len(s):
        parts.append((s[last:], font, base))
    return parts


def logo_img(code):
    pick = CHOICE.get(code)
    p = ROOT / "data/logos/hd" / pick if pick else ROOT / "data/logos" / f"{code}.png"
    if code == "2303" and not pick:
        p = ROOT / "data/logos/tc/umc.com.png"
    im = Image.open(p).convert("RGBA")
    bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    return (im.crop(bb) if bb else im), p


def draw_logos(pg, names, top=990, bot=1300):
    pg.card((40, top, 1040, bot), "LOGO區", fill=WHITE)
    n = len(names); gap = 24; inner = (40 + 32, 1040 - 32)
    tw = min(300, (inner[1] - inner[0] - gap * (n - 1)) // n)
    sx = (40 + 1040 - (tw * n + gap * (n - 1))) // 2  # 整排置中
    used = []
    for i, nm in enumerate(names):
        x0 = sx + i * (tw + gap); x1 = x0 + tw
        tile = (x0, top + 28, x1, bot - 28)
        pg.card(tile, f"LOGO格:{nm}", "LOGO區", fill=(248, 250, 252), r=18, outline=LINE)
        im, src = logo_img(CODES[nm])
        bw, bh = min(tw - 48, 240), min((tile[3] - tile[1]) - 110, 130)
        s = min(bw / im.width, bh / im.height)
        im2 = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
        lx = (x0 + x1 - im2.width) // 2; ly = tile[1] + 24 + (bh - im2.height) // 2
        pg.im.paste(im2, (lx, ly), im2)
        pg.reg(f"LOGO:{nm}", f"LOGO格:{nm}", (lx, ly, lx + im2.width, ly + im2.height))
        pg.text(((x0 + x1) / 2, tile[3] - 30), nm, F(34, 700), SUB, f"公司名:{nm}", f"LOGO格:{nm}", anchor="ms")
        used.append({"name": nm, "code": CODES[nm], "src": str(src.relative_to(ROOT)), "scale": round(s, 2),
                     "src_px": [im.width, im.height]})
    return used


def page(r, total, name, y0=280):
    pg = Page(r["no"], total)
    body = r["body"]; tag = None
    m = re.match(r"〔右上角標「(.+?)」〕", body)
    if m:
        tag = m.group(1); body = body[m.end():]
    has_logo = bool(r["logos"])
    card_bot = 950 if has_logo else 1300
    pg.card((40, 170, 1040, card_bot), "主卡")
    if tag:
        tf = F(30, 700); tw = pg.d.textlength(tag, font=tf)
        box = (1000 - tw - 40, 200, 1000, 252)
        pg.d.rounded_rectangle(box, 14, fill=ORANGE_L)
        pg.reg("試算標", "主卡", box)
        pg.text(((box[0] + box[2]) / 2, 226), tag, tf, ORANGE_D, "試算標字", "試算標", anchor="mm")
    # 大標
    tf = F(92, 900); y = y0
    tl = wrap(pg, r["title"], tf, 900)
    for i, ln in enumerate(tl):
        pg.runs((90, y + i * 120 + 80), hi_runs(ln, tf), f"大標{i}", "主卡")
    y += len(tl) * 120 + 44
    pg.d.rounded_rectangle((90, y, 170, y + 10), 5, fill=ORANGE)
    pg.reg("分隔條", "主卡", (90, y, 170, y + 10))
    y += 60
    # 內文（最後一頁：「留言」句拆成按鈕）
    cta = re.search(r"留言「(.+?)」", body)
    nxt = None
    if "下一篇：" in body:
        body, nxt = body.split("下一篇：", 1); body = body.rstrip("。 ")
    bf = F(54, 500)
    if cta:
        pre, post = body.split(cta.group(0), 1)
        body = (pre + post.lstrip("，,")).strip()
    for i, ln in enumerate(wrap(pg, body, bf, 900)):
        pg.runs((90, y + 60), hi_runs(ln, bf, base=SUB), f"內文{i}", "主卡"); y += 86
    if cta:
        y += 40
        pf = F(44, 900); s = f"留言「{cta.group(1)}」"
        w = pg.d.textlength(s, font=pf)
        box = (90, y, 90 + w + 80, y + 96)
        pg.d.rounded_rectangle(box, 48, fill=ORANGE)
        pg.reg("留言鈕", "主卡", box)
        pg.text(((box[0] + box[2]) / 2, y + 48), s, pf, WHITE, "留言鈕字", "留言鈕", anchor="mm")
        y += 96
    if nxt:
        y += 60
        nf = F(36, 700)
        pg.text((90, y + 40), "下一篇", nf, BLUE, "下一篇標", "主卡", anchor="ls")
        for i, ln in enumerate(wrap(pg, nxt, F(40, 700), 900)):
            pg.runs((90, y + 100 + i * 60), [(ln, F(40, 700), INK)], f"下一篇{i}", "主卡")
        y += 100 + 60
    if y0 and y > card_bot - 20:
        raise SystemExit(f"{name} 第 {r['no']} 頁內容超出主卡（y={y}）")
    used = draw_logos(pg, r["logos"]) if has_logo else []
    return pg, used, y


if __name__ == "__main__":
    _ensure_fonts()
    rep = {}
    for name in JOBS:
        rs = rows(name); total = max(r["no"] for r in rs)
        od = OUT / name; od.mkdir(parents=True, exist_ok=True)
        rep[name] = {}
        for r in rs:
            if r["no"] == 1:
                continue
            _, _, yend = page(r, total, name, 0)  # 先量高度，再在主卡內垂直置中
            bot = 950 if r["logos"] else 1300
            top = 290 if "〔右上角標" in r["body"] else 200
            y0 = max(top, 170 + (bot - 170 - yend) // 2 - 10)
            pg, used, _ = page(r, total, name, y0)
            pg.save(od / f"p{r['no']:02d}.jpg")
            rep[name][f"p{r['no']:02d}"] = {"elements": len(pg.boxes), "issues": check(pg), "logos": used,
                                             "names_in_text": [n for n in CODES if n in r["title"] + r["body"]]}
    (OUT / "overlap_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    bad = {f"{k}/{p}": v["issues"] for k, d in rep.items() for p, v in d.items() if v["issues"]}
    miss = {f"{k}/{p}": sorted(set(v["names_in_text"]) - {x["name"] for x in v["logos"]}) for k, d in rep.items()
            for p, v in d.items() if set(v["names_in_text"]) - {x["name"] for x in v["logos"]}}
    print("重疊問題：", bad or "0 筆"); print("公司名缺 LOGO：", miss or "0 筆")
