"""產生四篇私訊完整文章 dm_article.html（lessons #125：每段配圖、公司附個股連結＋LOGO、數字進圖表、附出處與口徑）。
圖＝同篇輪播的圖表頁（series_render.py 產出），另加 KPI 區塊與個股卡。
執行：python3 social/tc/queue/20261209_talent_series/dm_build.py
"""
from __future__ import annotations

import base64
import html
import io
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
SITE = "https://liguligu-puipui.com/"
NAMES = {"3034": "聯詠", "2454": "聯發科", "2330": "台積電", "2354": "鴻準", "3006": "晶豪科", "2603": "長榮",
         "3592": "瑞鼎", "2317": "鴻海", "2379": "瑞昱", "5269": "祥碩", "8299": "群聯", "6669": "緯穎", "2344": "華邦電",
         "2404": "漢唐", "7769": "鴻勁", "3131": "弘塑", "6223": "旺矽", "2385": "群光", "2308": "台達電", "6191": "精成科",
         "2382": "廣達", "2357": "華碩", "2377": "微星", "2303": "聯電", "2324": "仁寶", "3231": "緯創", "4938": "和碩",
         "2356": "英業達", "6526": "達發", "3711": "日月光投控", "6239": "力成", "2449": "京元電子", "3017": "奇鋐"}
NO_LOGO = {"6191", "2385"}
CAL = "口徑：證交所／櫃買中心「非擔任主管職務之全時員工薪資」中位數，萬元／年；年度＝薪資所屬年度。"


def img(p, w=720):
    im = Image.open(p)
    im = im.resize((w, int(w * im.height / im.width)), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, "JPEG", quality=80)
    return base64.b64encode(b.getvalue()).decode()


def logo64(code):
    p = HERE / "logo_src" / f"{code}.png"
    if not p.exists():
        p = REPO / "data" / "logos" / f"{code}.png"
    if code in NO_LOGO or not p.exists():
        return None
    return base64.b64encode(p.read_bytes()).decode()


SEEN: set = set()


def stocks(codes):
    codes = [c for c in codes if c not in SEEN]
    SEEN.update(codes)
    if not codes:
        return ""
    out = []
    for c in codes:
        lg = logo64(c)
        li = f'<img src="data:image/png;base64,{lg}" alt="{NAMES[c]} LOGO">' if lg else f'<span class="ph">{NAMES[c][:2]}</span>'
        out.append(f'<a class="stock" href="{SITE}#stock/{c}" target="_blank" rel="noopener">{li}<b>{NAMES[c]}</b><i>{c}</i></a>')
    return '<p class="sub"><b>相關公司（查資料用，非投資建議）</b></p><div class="stocks">' + "".join(out) + "</div>"


def kpis(items):
    return '<div class="kpis">' + "".join(f'<div class="kpi"><div class="v">{html.escape(v)}</div><div class="l">{html.escape(l)}</div></div>' for v, l in items) + "</div>"


def table(head, rows):
    h = "".join(f"<th>{html.escape(x)}</th>" for x in head)
    b = "".join("<tr>" + "".join(f"<td>{html.escape(str(x))}</td>" for x in r) + "</tr>" for r in rows)
    return f'<div class="tw"><table><tr>{h}</tr>{b}</table></div>'


CSS = """:root{--bg:#f4f7fc;--card:#fff;--ink:#0f172a;--sub:#475569;--line:#e2e8f0;--blue:#1f6feb;--or:#d97706}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0b1220;--card:#111a2e;--ink:#e2e8f0;--sub:#94a3b8;--line:#1e293b;--blue:#60a5fa;--or:#fbbf24}}
:root[data-theme="dark"]{--bg:#0b1220;--card:#111a2e;--ink:#e2e8f0;--sub:#94a3b8;--line:#1e293b;--blue:#60a5fa;--or:#fbbf24}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;line-height:1.8}
main{max-width:760px;margin:0 auto;padding:24px 16px 80px}h1{font-size:26px;line-height:1.4}h2{font-size:21px;margin:34px 0 10px;border-left:6px solid var(--blue);padding-left:10px}
p{margin:8px 0}.sub{color:var(--sub);font-size:14px}figure{margin:12px 0}figure img{width:100%;border-radius:12px;border:1px solid var(--line);display:block}
figcaption{font-size:13px;color:var(--sub)}.stocks{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.stock{display:flex;align-items:center;gap:8px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:6px 12px;color:var(--ink);text-decoration:none}
.stock img{height:32px;max-width:90px;object-fit:contain;background:#fff;border-radius:6px}.stock i{color:var(--sub);font-style:normal;font-size:13px}
.ph{display:inline-block;width:32px;height:32px;border-radius:6px;background:#fff;border:1px solid #cbd5e1;color:#0f172a;font-weight:900;font-size:11px;line-height:30px;text-align:center}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:10px 0}.kpi{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px}
.kpi .v{font-size:24px;font-weight:900;color:var(--or)}.kpi .l{font-size:13px;color:var(--sub)}.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px;background:var(--card)}
td,th{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}.note{background:var(--card);border:1px dashed var(--line);border-radius:12px;padding:10px 14px;font-size:14px;color:var(--sub)}"""


def build(folder, title, intro, sections, sources):
    SEEN.clear()
    d = HERE / folder
    o = [f'<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
         f'<title>{html.escape(title.split("：")[0])}</title><style>{CSS}</style></head><body><main>',
         f"<h1>{html.escape(title)}</h1><p class=\"sub\">科技透明圈・私訊完整文章（草稿，未發出）｜{html.escape(CAL)}</p>"]
    o += [f"<p>{html.escape(x)}</p>" for x in intro]
    for s in sections:
        o.append(f"<h2>{html.escape(s['h'])}</h2>")
        o += [f"<p>{html.escape(x)}</p>" for x in s.get("p", [])]
        if s.get("kpi"):
            o.append(kpis(s["kpi"]))
        if s.get("img"):
            o.append(f'<figure><img loading="lazy" alt="{html.escape(s["h"])}" src="data:image/jpeg;base64,{img(d / s["img"])}"><figcaption>{html.escape(s.get("cap") or "圖：" + s["h"] + "（同篇輪播圖卡，數字出處見文末）")}</figcaption></figure>')
        if s.get("table"):
            o.append(table(*s["table"]))
        if s.get("codes"):
            o.append(stocks(s["codes"]))
        if s.get("note"):
            o.append(f'<div class="note">{html.escape(s["note"])}</div>')
    o.append("<h2>出處與口徑</h2>")
    o.append(table(["內容", "出處", "信心"], sources))
    o.append('<p class="sub">本文整理證交所／櫃買中心公布的員工薪資與人數資料，說明的是「公司付給員工的薪水」，不是公司的經營或股價評價；不構成任何投資建議，也不推薦買賣任何股票。個股連結只連到本站個股頁供查資料。LOGO 商標屬各公司所有，僅作辨識。</p></main></body></html>')
    (d / "dm_article.html").write_text("".join(o), encoding="utf-8")
    return d / "dm_article.html"


S19 = ("2019 年度非主管中位數", "證交所 2020-06-30 公布；科技新報 https://technews.tw/?p=618925 、數位時代 https://www.bnext.com.tw/article/58298/tse-median-annual-salary", "中偏高")
S21 = ("2021 年度", "104 職場力整理證交所 https://blog.104.com.tw/2022-median-salary-listed-company/", "中偏高")
S22 = ("2022 年度", "https://blog.104.com.tw/2023-median-salary-listed-company/", "中偏高")
S23 = ("2023 年度", "https://blog.104.com.tw/?p=168003", "中偏高")
S24 = ("2024 年度", "https://blog.104.com.tw/2025-median-salary-listed-company/", "中偏高")
S25 = ("2025 年度（含人數、上市上櫃 TOP30）", "https://blog.104.com.tw/?p=236785", "中偏高")
STSMC = ("台積電年底全球員工數", "台積電永續報告書，經科技新報、中央社、遠見轉述（2023 起為搜尋摘要）", "高／中")

EP = {}
EP["ep1_trade"] = ("科技人才變化-1　貿易戰（2018～2019）：疫情前，台積電跟 IC 設計差不多？", [
    "常聽到一個說法：疫情前，台積電的薪水跟 IC 設計差不多，而且比較不操。我們把 2019 年證交所第一次公布的「非主管薪資中位數」拿出來，從 IC 設計一路看到晶圓代工、封測、設備材料、零組件供應商和系統廠。",
    "先講結論：2019 年台積電 159.6 萬，只有聯發科的 68%；整條供應鏈裡，查得到 2019 數字的只有三個環節。"], [
    dict(h="為什麼從 2019 年開始", p=["2018 年起美方陸續加徵關稅，供應鏈開始調整。2020 年 6 月 30 日，證交所第一次公布上市櫃公司「非擔任主管職務之全時員工」薪資中位數，資料年度是 2019。在那之前沒有同口徑的公司薪資中位數，所以本集只有 2019 一個時間點，不畫趨勢線。",
                                    "怎麼運作：每家公司把非主管、全時員工的年薪排隊，站在正中間那位的薪水就是中位數；經理人與部分工時人員不算。"],
         img="2_timeline.jpg", cap="時間軸：2018 關稅 → 2019 前三季電子獲利第一 → 2020-06-30 首度公布"),
    dict(h="2019 年，誰給最多", p=["聯詠 239.8 萬是 2019 年榜單居首，鴻準 238.8 萬、聯發科 233.9 萬緊接在後；台積電 159.6 萬，比聯詠少 80.2 萬。"],
         kpi=[("239.8 萬", "聯詠，2019 年榜單居首"), ("159.6 萬", "台積電"), ("80.2 萬", "兩者差距，本站計算")],
         img="3_rank2019.jpg", cap="排行長條", codes=["3034", "2354", "2454", "2330"]),
    dict(h="「差不多」對嗎？同口徑一比少約三成", p=["台積電 159.6 ÷ 聯發科 233.9 ＝ 68%，相差 74.3 萬。比喻：一樣跑一百公尺，一個人停在 68 公尺。台積電非主管人數遠多於聯發科（2025 年約 7.5 萬對 1.2 萬），中位數代表的人群不同，這是比較時要記得的事。"],
         img="4_ratio.jpg", cap="環形比例", codes=["2330", "2454"]),
    dict(h="那一年誰最賺", p=["2019 年前三季類股獲利：電子 6,290 億、金融保險 3,466 億、半導體 2,996 億（台灣經濟新報）。這是前三季口徑，不能跟其他年度的全年數字並排。賺得多不等於薪水高，下一段看各環節。"],
         img="5_profit.jpg", cap="類股獲利長條"),
    dict(h="六個環節，2019 只查到三格", p=["IC 設計（聯詠 239.8）、晶圓代工（台積電 159.6）、零組件供應商（鴻準 238.8）查得到；封測（日月光投控、力成、京元電子）、設備材料（漢唐、弘塑、家登等）、系統廠（鴻海、廣達、緯創等）2019 年中位數本次查無。",
                                       "原因：首年公開整理只列前段班，各家完整數字在公開資訊觀測站的彙總表，本次未能取得。查無不是零。"],
         img="7_chain2019.jpg", cap="六環節拼圖", codes=["3034", "2330", "2354"],
         table=(["環節", "2019 查到", "查無的公司"], [["IC 設計", "聯詠 239.8、聯發科 233.9", "—"], ["晶圓代工", "台積電 159.6", "聯電、世界先進"],
                                                     ["封測", "—", "日月光投控、力成、京元電子"], ["設備材料", "—", "漢唐、弘塑、家登、中砂、環球晶"],
                                                     ["供應商", "鴻準 238.8", "台達電、奇鋐、雙鴻、欣興、南電、國巨、嘉澤"], ["系統廠", "—", "鴻海、廣達、緯創、英業達、仁寶、技嘉、華碩、微星"]])),
    dict(h="2019 前段班的供應商，後來呢", p=["鴻準 2019 年 238.8 萬，2021 年衝到 339.0 萬（其他電子業第一），2022 年掉到 163.4 萬，2023 年 155.3 萬，2025 年 166.3 萬。同一家公司，不同年可以差很多，所以看薪水要看多年。"],
         img="8_foxconntech.jpg", cap="鴻準 2019～2025 折線（2020、2024 查無）", codes=["2354"]),
    dict(h="看懂口徑，再比薪水", p=["中位數和平均數分開看：平均會被少數高薪拉高。全體員工平均（每年 6 月初公布）含經理人，跟非主管中位數不能直接比。"],
         img="6_howto.jpg", cap="口徑圖解"),
    dict(h="對你代表什麼", p=["一、比薪水先問：中位還是平均、含不含主管。二、看同一環節、同一年度。三、看多年，不看單一年。下一集：疫情那幾年，誰的薪水衝最快？"],
         img="9_next.jpg", cap="台積電 2019 年底 51,297 人，後面六年下兩集揭曉"),
], [S19, ("2019 前三季類股獲利", "台灣經濟新報，遠見轉述", "中"), ("鴻準 2021～2025", "A21～A25（見 chain_data.md）", "中偏高"), STSMC,
    ("68%、74.3 萬、80.2 萬", "本站計算", "—")])

EP["ep2_covid"] = ("科技人才變化-2　疫情（2020～2022）：疫情那幾年，誰的薪水衝最快？", [
    "疫情那兩年，2021 年全體上市公司稅前淨利 5.02 兆、年增 74.03%。薪水跟著動了嗎？我們看 IC 設計之外，再加上代工、設備材料、供應商、系統廠。"], [
    dict(h="2021 年前三名全是 IC 設計", p=["晶豪科 433.3、聯詠 401.8、聯發科 399.2 萬；台積電 185.1 萬，不到晶豪科的一半。"],
         img="2_rank2021.jpg", codes=["3006", "3034", "2454", "2330"], kpi=[("433.3 萬", "晶豪科，2021 上市第一"), ("42.7%", "台積電÷晶豪科，本站計算")]),
    dict(h="晶豪科：2021 上市第一之後", p=["晶豪科 2021 年 433.3 萬、上市第一；2022 年未進上市前 30，2023 年 197.0 萬（第 16），2025 年 193.8 萬（第 19）。2020 年的數字只有單一報導且與同年榜單門檻矛盾，本文不採用。"],
         img="3_esmt.jpg", cap="晶豪科 2021～2025 柱狀（2022 未進前 30、2024 查無）", codes=["3006"]),
    dict(h="「2022 年瑞鼎最高」？同口徑是第 3", p=["2022 年：長榮 421.3、聯發科 374.7、瑞鼎 371.9 萬。只看 IC 設計，瑞鼎第 2、輸聯發科 2.8 萬。上櫃公司那年的排名本次查無。"],
         img="4_rank2022.jpg", codes=["2603", "2454", "3592"]),
    dict(h="高點不一定延續", p=["瑞鼎 2021 年未進上市前 30，2022 年 371.9，2023 年 213.9，2024 年 261.2，2025 年 228.8 萬。"],
         img="5_raydium.jpg", codes=["3592"]),
    dict(h="其他環節：2021 年誰最高", p=["把查得到的公司放一起：IC 設計晶豪科 433.3、供應商鴻準 339.0、系統廠微星 193.5、晶圓代工台積電 185.1、系統廠鴻海 182.9、供應商精成科（印刷電路板）178.7、設備材料漢唐 119.0 萬。封測 2021 年中位數本次查無。"],
         img="7_chain2021.jpg", codes=["3006", "2354", "2377", "2330", "2317", "6191", "2404"]),
    dict(h="誰的中位數降最多（2021→2022）", p=["2021→2022：鴻準 339.0→163.4（-52%）、微星 193.5→147.8（-24%）、聯發科 399.2→374.7（-6%）、鴻海 182.9→176.8（-3%）；同一年台積電 185.1→243.5（+32%）、漢唐 119.0→127.7（+7%）。只寫數字變化，不推論原因。"],
         img="8_after.jpg", codes=["2354", "2377", "2454", "2317", "2330", "2404"]),
    dict(h="系統廠五家差多少", p=["這頁是「非主管平均數」，不是中位數：2022 年廣達 150.1、仁寶 135.2、緯創 131.8、和碩 129.9、英業達 102.4 萬（經濟日報整理）。同是代工組裝，最高跟最低差 47.7 萬。同表技嘉 140.9、華碩 161.7、微星 171.2 萬。"],
         img="9_five.jpg", codes=["2382", "2324", "3231", "4938", "2356"]),
    dict(h="台積電還在追", p=["台積電 2019 年 159.6、2021 年 185.1、2022 年 243.5 萬；對聯發科的比例 68%→46%→65%。"],
         img="6_chase.jpg", codes=["2330", "2454"]),
    dict(h="公司更賺，人也更多；對你代表什麼", p=["台積電全球員工 2019 年底 51,297 → 2020 年 56,831 → 2021 年 65,152 人，兩年多 1.4 萬人。2021 年前三名都是 IC 設計，但高點不一定延續；換工作時看多年。下一集：AI 來了，誰追上來？"],
         img="10_scale.jpg", kpi=[("5.02 兆", "2021 上市公司稅前淨利"), ("+74.03%", "年增"), ("65,152 人", "台積電 2021 年底")]),
], [S21, S22, S23, S25,
    ("2022 非主管平均數（五哥）", "經濟日報 2023-11-21，104 轉載 https://blog.104.com.tw/quanta-raises-salary-by-6-for-all-employees/", "中"),
    ("2021 稅前淨利 5.02 兆", "證交所", "高"), STSMC, ("漲跌幅、比例", "本站計算", "—")])

EP["ep3_ai"] = ("科技人才變化-3　AI 爆發（2023～2025）：AI 來了，誰追上 IC 設計的薪水？", [
    "2022 年底生成式 AI 問世後，雲端資本支出、AI 伺服器、先進封裝需求上升。這一集看 AI 三年，各環節的薪水與人數怎麼變。"], [
    dict(h="台積電 6 年約翻倍", p=["159.6（2019）→185.1→243.5→224.8→264.5→316.2 萬（2025），2025 年上市第 4。"],
         img="2_tsmc.jpg", codes=["2330"], kpi=[("316.2 萬", "台積電 2025"), ("+98%", "2019→2025，本站計算")]),
    dict(h="跟聯發科的距離", p=["台積電÷聯發科：2019 年 68%、2021 年 46%、2022 年 65%、2023 年 73%、2024 年 77%、2025 年 89%。"],
         img="3_ratio.jpg", codes=["2330", "2454"]),
    dict(h="IC 設計回落，台積電上來", p=["2021→2025：聯詠 -34%、聯發科 -11%、瑞昱 -2%、台積電 +71%。"],
         img="4_shift.jpg", codes=["3034", "2454", "2379", "2330"]),
    dict(h="2025 年六個環節一張看（上市為主）", p=["IC 設計 265.2～355.2；晶圓代工台積電 316.2；設備材料旺矽 150.1～鴻勁 266.7；供應商鴻準 166.3～群光 192.0；系統廠華碩 153.9～緯穎 227.0 萬。封測：日月光投控、力成、京元電子都沒進上市前 30（該榜第 30 名為 171.3 萬）；若有申報，本站依名次推論低於此數，不是公司公布的數字，確切數字本次查無。IC 設計區間只含上市公司，未含上櫃（上櫃榜第 30 名為 145.6 萬）；旺矽、弘塑為上櫃。",
                                     "聯電 2025 年同樣未進上市前 30；聯電最近查得到的是 2022 年 165.6 萬（上市第 27）。"],
         img="8_range2025.jpg", codes=["2454", "3034", "2330", "7769", "6223", "2385", "2354", "2357", "6669", "3711", "6239", "2449", "2303"]),
    dict(h="IC 設計以外的上升者", p=["漢唐（本站歸類為設備材料；104 職場力列其他電子業）119.0→202.4（2021→2025，+70%，四次都上升年上升）；群光 148.2→192.0（+30%）；廣達 149.0→171.6（2024→2025，+15%）；鴻海 182.9→202.8（+11%）；台達電 154.3→166.5（2024→2025，+8%）。起訖年不同，只比方向。"],
         img="9_risers.jpg", codes=["2404", "2385", "2382", "2317", "2308"]),
    dict(h="人數和薪資，有沒有關係？", p=["從圖上 9 家看不出「人多就給得少」：台積電人多、中位數也高。樣本是本站挑選，不是完整名單。圖上 9 家的 2025 年非主管人數：台積電 74,988、台達電 13,046、聯發科 11,823、廣達 10,886、鴻海 4,096、緯穎 1,296、漢唐 838、鴻勁 602、弘塑 219 人；另有華碩 7,237、群聯 3,917、旺矽 1,955 人未畫在圖上。人數是上市公司本身申報，不是集團全球人數。"],
         img="10_scatter.jpg", codes=["2330", "2308", "2454", "2382", "2357", "2317", "8299", "6223", "6669", "2404", "7769", "3131"]),
    dict(h="AI 這三年中位數上升的公司與記憶體廠", p=["祥碩 188.2→337.4（2022→2025，+79%）；群聯 213.7→246.9（+15.5%，上櫃第 7）。華邦電 2022～2024 年都沒進上市前 30。記憶體需求上升，TrendForce 歸因於 AI 推論與資料中心；「文字轉影片帶動記憶體廠」查無資料，不寫因果。",
                                    "另一個口徑（全體員工平均薪資，含主管）：奇鋐 2025 年 391.0 萬、641 人，電腦及週邊設備業第一；它的非主管中位數未進上市前 30。兩個口徑不能並排比。"],
         img="6_darkhorse.jpg", codes=["5269", "8299", "2344", "3017"]),
    dict(h="2025 年一覽與人數變化", p=["台積電全球員工 51,297（2019）→91,487（2025），+78%；緯穎 4,725（2021）→10,635（2024），+125%。"],
         img="5_rank2025.jpg", codes=["2454", "5269", "2379", "2330", "3034", "8299", "6669", "2317"]),
    dict(h="人數圖", img="7_headcount.jpg", codes=["2330", "6669"]),
    dict(h="缺人在哪；對你代表什麼", p=["104《2026 年科技業人才報告書》：半導體每月徵才約 2.7 萬（2024 下半年）→約 4.1 萬（2026），軟體網路約 8 萬→6.3 萬，人才缺口 19.3 萬。這是徵才數，不是在職人數。2025 年上市前 30 裡，IC 設計以外的科技公司有鴻勁、緯穎、鴻海、漢唐、群光、廣達。"],
         img="11_demand.jpg"),
], [S22, S23, S24, S25, ("2025 全體員工平均（奇鋐）", "https://blog.104.com.tw/salary-rankings-of-listed-companies-in-2025/", "中"),
    ("台積電、緯穎員工數", "永續報告書（搜尋摘要）", "中"), ("104 徵才", "104《2026 年科技業人才報告書》（未重驗原文）", "中"),
    ("記憶體需求歸因", "TrendForce，科技新報 https://technews.tw/2026/07/30/2027-dram-nand-flash-market/", "中")])

EP["ep4_summary"] = ("科技人才變化-4　總結：三波浪潮下，科技人才怎麼變？", [
    "四集看下來：在查得到的上市公司數字裡，IC 設計三個時期都在前段；晶圓代工到 AI 時期才接近；設備材料與系統廠在 AI 時期出現連年上升的公司；封測的中位數三期都查不到，2025 年三大封測都沒進上市前 30。"], [
    dict(h="各時期的榜首與躍升者", img="2_darkhorses.jpg", p=["2019 聯詠 239.8（榜單居首）、2021 晶豪科 433.3（第 1）、2022 瑞鼎 371.9（第 3）、2025 祥碩 337.4（第 2）。"],
         codes=["3034", "3006", "3592", "5269"]),
    dict(h="六環節 × 三時期", img="6_matrix.jpg", p=["每格是本站查到的上市公司中、該環節最高者，不是完整排名；查無＝本站沒查到，不是低。封測 2025 年三家未進上市前 30，若有申報，本站推論低於 171.3 萬。"],
         table=(["時期", "IC 設計", "晶圓代工", "封測", "設備材料", "供應商", "系統廠"],
                [["貿易戰 2019", "聯詠 239.8", "台積電 159.6", "查無", "查無", "鴻準 238.8", "查無"],
                 ["疫情 2021", "晶豪科 433.3", "台積電 185.1", "查無", "漢唐 119.0", "鴻準 339.0", "微星 193.5"],
                 ["AI 2025", "聯發科 355.2", "台積電 316.2", "未進上市前 30（本站推論低於 171.3）", "鴻勁 266.7", "群光 192.0", "緯穎 227.0"]]),
         codes=["2454", "2330", "7769", "2385", "6669", "2377"]),
    dict(h="中位數漲跌對照（2021→2025）", img="7_lists.jpg", p=["同一個窗口比：上升較多的是台積電 +71%、漢唐 +70%、群光 +30%、鴻海 +11%；下降較多的是晶豪科 -55%、鴻準 -51%、聯詠 -34%、聯發科 -11%、精成科 -6%、瑞昱 -2%。只比方向，不是對公司的評價；祥碩 2021 查無，未列入。"],
         codes=["3006", "2330", "5269", "2404", "2354", "2385", "3592", "3034", "2454", "2317", "6191", "2379"]),
    dict(h="七年走勢與誰漲誰降", img="3_lines.jpg", p=["台積電、聯發科、聯詠 2019～2025；四象限見下圖。"], codes=["2330", "2454", "3034"]),
    dict(h="四象限", img="4_quadrant.jpg", codes=["2330", "2317", "2379", "2454", "3034"]),
    dict(h="三期對照表", img="5_table.jpg", p=["讀法：每列是一個時期的代表公司與台積電當年的薪資、人數；台積電七年薪資約翻倍、人數多 78%，是三期都查得到的唯一一家。"]),
    dict(h="下一個人才缺口：看產業預測", img="8_forecast.jpg", p=["TrendForce（2026-11）：2027 年九大雲端業者資本支出預期再成長 60%、AI 伺服器市場成長率可達 36%、晶圓代工約成長 3 成；人型機器人 2027 年是商業價值驗證關鍵年。風險：現金流與資料中心成本可能讓訂單遞延。這是預測，不是事實，也不是投資建議。"]),
    dict(h="對應哪些人才；給你的三件事", img="9_talent.jpg", p=["方向對應職能是本站推論：雲端與伺服器→組裝、系統整合、散熱、電源；代工與先進封裝→製程、設備、封裝測試；記憶體→DRAM 偏緊、NAND 2027 下半年恐轉寬鬆；機器人→嵌入式、控制、感測。三件事：先對口徑、看多年、預測每季回頭核對。"]),
], [S19, S21, S22, S23, S24, S25, ("TrendForce 預測", "https://technews.tw/2026/11/06/trendforce-2027-annual-forecast-ar-mlcc-ai-server-robot/", "中"),
    ("漲跌幅", "本站計算", "—")])

if __name__ == "__main__":
    for k, (t, intro, secs, src) in EP.items():
        print(build(k, t, intro, secs, src))
