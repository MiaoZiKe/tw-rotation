"""盤中／盤後貼文的「📰 新聞焦點」段（scripts/social_live_news.py）：全部用假資料，不連網、不開瀏覽器。
2026-10-29 Andy：「盤前、盤中、盤後……除了基本的盤面解讀之外，還需要搭配當下的一些新聞消息，三到五個主題」。"""
import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import social_live_news as LN
import social_snap as ss

TPE = ZoneInfo("Asia/Taipei")

# 公司簡稱固定成假名單：原本讀本機資料湖 company_info（要有 pyarrow＋data/），環境不齊時名單變空，
# 「台積電…」這類標題就判不出提到上市櫃公司（2026-11-30 修：測試不再依賴執行環境）。
# 名單＝真實 company_info 裡、會出現在本檔假資料的那幾個簡稱（含「聯發」「通訊」這類會被子字串比中的）。
FAKE_NAMES = sorted(["91APP", "全台", "創意", "力士", "台積電", "數字", "是方", "智原", "欣興", "穩懋", "聯發", "聯發科", "通訊"],
                    key=len, reverse=True)


# news_facts（新聞描述取數字時找主體）也是讀資料湖的代號→簡稱，一樣換成固定假名單
FAKE_CODE_NAMES = {"2330": "台積電", "2454": "聯發科", "3035": "智原", "3037": "欣興", "3105": "穩懋", "3443": "創意", "6561": "是方"}


@pytest.fixture(autouse=True)
def _fixed_company_names(monkeypatch):
    import news_facts as NF
    monkeypatch.setattr(LN, "_NAMES", FAKE_NAMES)
    monkeypatch.setattr(NF, "_NAMES", dict(FAKE_CODE_NAMES))
NOW_ID = datetime(2026, 10, 29, 12, 0, tzinfo=TPE)
NOW_CL = datetime(2026, 10, 29, 16, 30, tzinfo=TPE)


def _news(rows):
    return pd.DataFrame([{"news_id": f"n{i}", "published_at": t, "source": s, "category": c, "title": ti, "keywords": k,
                          "url": f"https://x/{i}", "summary": sm} for i, (t, s, c, ti, k, sm) in enumerate(rows)])


ROWS = [
    # 窗外（盤中窗 07:30 起；這則 06:00）
    ("2026-10-29T06:00:00+08:00", "cnyes", "科技", "清晨舊聞：美光財報亮眼", "美光", "美光公布財報，營收創高。"),
    # 盤中窗內
    ("2026-10-29T08:10:00+08:00", "cnyes", "科技", "輝達 GB300 出貨放量！供應鏈營收衝高", "輝達,gb300", "輝達 GB300 本季出貨放量，台廠組裝與散熱同步受惠。"),
    ("2026-10-29T08:40:00+08:00", "technews", "科技", "GB300 放量 散熱廠接單滿", "gb300,散熱", "散熱模組廠第四季訂單滿載，產能利用率拉高。"),
    ("2026-10-29T09:05:00+08:00", "cnyes", "總經", "美債殖利率急跌，Fed 降息預期升溫", "美債,fed", "根據外媒報導，十年期美債殖利率跌破 4%，市場押注年底再降息。"),
    ("2026-10-29T09:30:00+08:00", "udn", "台股", "外資連三賣，台股成交量萎縮", "", "外資連續三日賣超台股，成交量降到兩個月低點。"),
    ("2026-10-29T10:00:00+08:00", "cnyes", "事件", "川普宣布對墨西哥加徵關稅，汽車零組件股承壓", "關稅", "美方宣布加徵 25% 關稅，北美車用零組件供應鏈受衝擊。"),
    # 相似標題（同一件事，不同媒體）→ 只留一則
    ("2026-10-29T10:05:00+08:00", "udn", "事件", "川普宣布對墨西哥加徵關稅 汽車零組件股承壓", "", "同一件事的另一家報導。"),
    # 業配／活動 → 排除
    ("2026-10-29T10:10:00+08:00", "cnyes", "台股", "野村亞洲雙ETF 11/3起限時募集", "etf", "募集訊息。"),
    ("2026-10-29T10:20:00+08:00", "cnyes", "台股", "AI 投資講座開放報名", "", "講座。"),
    # 盤前已用過（同網址）→ 排除
    ("2026-10-29T08:00:00+08:00", "cnyes", "科技", "台積電法說會前夕，外資喊買", "台積電", "台積電明日法說。"),
    # 盤後窗內（11:30 起）
    ("2026-10-29T13:40:00+08:00", "cnyes", "新聞", "聯發科強彈逾6%！創意、智原漲停", "聯發科,asic", "ASIC 族群今天強彈，聯發科收高逾 6%。"),
    ("2026-10-29T14:10:00+08:00", "technews", "科技", "穩懋 Q3 淨利 19.3 億元，EPS 4.55 元", "穩懋", "穩懋公布第三季財報，光通訊產品帶動獲利。"),
    ("2026-10-29T15:00:00+08:00", "udn", "台股", "個人放款餘額達22.9兆元創新高", "", "央行統計，全台個人放款餘額創史上新高。"),
]


def _used(tmp_path):
    p = tmp_path / "premarket.json"
    p.write_text(json.dumps({"days": [{"date": "2026-10-29", "items": [{"title": "台積電法說會前夕，外資喊買", "url": "https://x/9"}]}]},
                            ensure_ascii=False), "utf-8")
    return p


def test_window_by_kind():
    assert LN.window("intraday", NOW_ID) == (datetime(2026, 10, 29, 7, 30, tzinfo=TPE), NOW_ID)
    assert LN.window("close", NOW_CL)[0] == datetime(2026, 10, 29, 11, 30, tzinfo=TPE)


def test_pick_window_skip_dedupe_and_premarket_used(tmp_path):
    s, e = LN.window("intraday", NOW_ID)
    got = LN.pick(_news(ROWS), s, e, LN.premarket_used("2026-10-29", _used(tmp_path)))
    titles = [g["title"] for g in got]
    assert "清晨舊聞：美光財報亮眼" not in titles                                   # 窗外
    assert not any("募集" in t or "講座" in t for t in titles)                      # 業配／活動
    assert not any("台積電法說" in t for t in titles)                               # 盤前已用過
    assert sum("墨西哥加徵關稅" in t for t in titles) == 1                           # 相似標題只留一則
    assert not any("聯發科" in t for t in titles)                                   # 盤後的新聞不進盤中
    assert 3 <= len(got)


def test_focus_lines_format():
    s, e = LN.window("intraday", NOW_ID)
    L = LN.lines(LN.pick(_news(ROWS), s, e, []))
    assert L[0] == "📰 新聞焦點：" and 3 <= len(L) - 1 <= 5
    assert all(x.startswith("・") and "https://" not in x and "…" not in x for x in L[1:])
    # 2026-11-02 法遵：描述只放新聞裡的數字（本站格式），不再取摘要第一句
    assert "・美債殖利率急跌：十年期美債殖利率跌破 4%" in L
    assert "・輝達 GB300 出貨放量" in L and not any("台廠組裝與散熱同步受惠" in x or "市場押注年底再降息" in x for x in L)


def test_short_title_does_not_split_mixed_language_space():
    assert LN.short_title("招聘工程師使 OpenAI 採購 GoogleTPU 進入實質階段，OpenAI 與輝達關係恐受影響", 30) == ""
    assert LN.short_title("SK海力士財報出爐！第三季營益衝83.3兆韓元超預期", 30) == "SK海力士財報出爐"
    assert LN.strip_attr("AI 模型商申請 IPO，據媒體統計。後段") == "AI 模型商申請 IPO。後段"


TEXT = "\n".join(["盤中3分鐘", "盤面分析：", "・族群漲多跌少", "🎡 強弱輪動：", "・領先 半導體、PCB；", "・落後 航運、鋼鐵",
                  ss.HASHTAGS["intraday"], "👉 更多詳細資料可以點擊以下連結：", "https://liguligu-puipui.com/?u=th-id-20261029"])


def test_merge_inserts_before_hashtag_and_link_stays_last(tmp_path):
    r = LN.for_post("intraday", TEXT, NOW_ID, ss.HASHTAGS["intraday"], ss.THREADS_MAX, news=_news(ROWS), used_path=_used(tmp_path), log=lambda *a: None)
    L = r["text"].splitlines()
    i, h = L.index("📰 新聞焦點："), L.index(ss.HASHTAGS["intraday"])
    assert L.index("・落後 航運、鋼鐵") < i < h and all(x.startswith("・") for x in L[i + 1:h])     # 盤面解讀之後、hashtag 之前
    assert L[-1].startswith("https://") and r["text"].count("https://") == 1                   # 網址只在最底一行
    assert r["reply"] == "" and r["alert"] == "" and 3 <= r["n"] <= 5 and len(r["text"]) <= ss.THREADS_MAX


def test_merge_moves_to_reply_when_main_too_long(tmp_path):
    long_ = TEXT.replace("・族群漲多跌少", "・" + "族群漲多跌少，" * 48)
    assert len(long_) < ss.THREADS_MAX
    r = LN.for_post("intraday", long_, NOW_ID, ss.HASHTAGS["intraday"], ss.THREADS_MAX, news=_news(ROWS), used_path=_used(tmp_path), log=lambda *a: None)
    assert r["text"] == long_ and r["reply"].startswith("📰 新聞焦點：") and "https://" not in r["reply"] and "#台股" not in r["reply"]
    assert len(r["reply"]) <= ss.THREADS_MAX and r["n"] >= 3


def test_too_few_news_still_posts_with_alert(tmp_path):
    few = _news([r for r in ROWS if r[0] >= "2026-10-29T13"][:1])
    r = LN.for_post("close", TEXT.replace("intraday", "close"), NOW_CL, ss.HASHTAGS["close"], ss.THREADS_MAX, news=few, used_path=_used(tmp_path), log=lambda *a: None)
    assert r["n"] == 1 and "📰 新聞焦點：" in r["text"] and "只有 1 則" in r["alert"]
    none_ = LN.for_post("close", TEXT, NOW_CL, ss.HASHTAGS["close"], ss.THREADS_MAX, news=_news([]), used_path=_used(tmp_path), log=lambda *a: None)
    assert none_["text"] == TEXT and none_["n"] == 0 and "不放新聞那段" in none_["alert"]


def test_errors_never_block(tmp_path):
    r = LN.for_post("intraday", TEXT, NOW_ID, ss.HASHTAGS["intraday"], ss.THREADS_MAX, news="壞掉的資料", used_path=_used(tmp_path), log=lambda *a: None)
    assert r["text"] == TEXT and r["reply"] == "" and r["alert"]
    assert LN.for_post("credit", TEXT, NOW_ID, "#x", 480, news=_news(ROWS))["text"] == TEXT       # 融資融券篇不加


LIFE = [  # 10-28 試產被選進前 5 的兩則反例：產品回顧、醫療照護
    ("2026-10-29T08:20:00+08:00", "technews", "科技", "MacBook 走過 20 年：蘋果每次大改款，PC 陣營都得跟著變", "macbook,蘋果",
     "蘋果（Apple）MacBook 迎來 20 週年，回顧這段歷程。"),
    ("2026-10-29T08:25:00+08:00", "udn", "台股", "高齡海嘯併發醫護荒！照護人才需求年增破5成 物理治療師新人月薪5.1萬起跳", "",
     "醫護缺工潮未解，復健與照護人才需求年增逾5成。"),
]


def test_relevance_tiers():
    assert LN.relevance(LIFE[0][3], LIFE[0][5]) == "C" and LN.relevance(LIFE[1][3], LIFE[1][5]) == "C"
    assert LN.relevance("欣興（3037）再加碼509億元預訂設備！擴產布局升溫") == "A"          # 台股公司＋代號
    assert LN.relevance("是方 Q3 毛利率衝上 51.5%") == "A"                                   # 財報
    assert LN.relevance("美債殖利率急跌，Fed 降息預期升溫") == "A"                           # 總經
    assert LN.relevance("台積電醫療照護 AI 平台上線") == "A"                                  # 生活字眼但提到上市櫃公司 → 不降級
    assert LN.relevance("以色列組閣前景添變數") == "B"


def test_life_news_only_fills_when_short(tmp_path):
    s, e = LN.window("intraday", NOW_ID)
    L = LN.lines(LN.pick(_news(ROWS + LIFE), s, e, []))
    assert 3 <= len(L) - 1 <= 5 and not any("MacBook" in x or "醫護" in x for x in L)       # 有財經新聞可用 → 兩則反例排不進來
    few = LN.lines(LN.pick(_news([ROWS[1]] + LIFE), s, e, []))      # 11-02：ROWS[2]「GB300 放量 散熱廠接單滿」看不出主體、沒數字，新版不收 → 改用 ROWS[1]
    assert len(few) - 1 >= 1 and "GB300" in few[1]          # A／B 級排前面；C 級（MacBook 回顧、醫護荒）11-02 起還要「主體＋事件動作」才收，這兩則都不收


def test_empty_summary_uses_rest_of_title():
    L = LN.lines([{"title": "SK海力士財報出爐！第三季營益衝83.3兆韓元超預期，記憶體漲價威力顯現", "summary": ""}])
    assert L == ["📰 新聞焦點：", "・SK海力士財報出爐：第三季營益 83.3 兆韓元"]          # 11-02：標題後半句不照貼，只取數字


def test_主文放不下描述就移到回覆串():
    # 2026-10-29 盤中：主文只剩光標題（沒有「：描述」）→ 應改放回覆串、保留描述
    import scripts.social_live_news as L
    items = [dict(title=f"公司{i}財報出爐！第三季營收大增{i}成創新高", summary=f"公司{i}今日公布第三季財報，營收年增{i}0%，毛利率創新高。", rel="A") for i in range(5)]
    text = "標題\n" + "・很長的盤面分析內容" * 40 + "\n#台股\n👉 連結\nhttps://x"
    body, reply, n = L.merge(text, items, "#台股", 480)
    assert n >= 3
    if not reply:
        assert all("：" in x for x in body.split("\n") if x.startswith("・公司"))
    else:
        assert all("：" in x for x in reply.split("\n")[1:])



def test_focus_line_never_copies_15_chars():
    # 2026-11-02 法遵：盤前 91APP 那條描述是原文句子 → 描述改數字；標題短句中文字 ≥15 改由主體組；仍照抄就換下一則
    import news_facts as NF
    n = {"title": "91APP 公布資安事件調查報告", "summary": "91APP*-KY 29 日召開記者會並公布資安事件的 25 天調查報告，影響範圍限於部分商家。"}
    x = LN.lines([n])
    assert all(not NF.verbatim_runs(l, [n["title"], n["summary"]]) for l in x)
    long_ = {"title": "與黃仁勳往來密切客戶高層被懷疑是共諜！輝達正式出面回應了", "summary": ""}
    assert LN.lines([long_]) == []                          # 標題短句 18 個中文字、又沒有數字 → 不收，由下一則遞補
    hook = {"title": "兩晚興奮到失眠！奧特曼曝新模型進展", "summary": ""}
    assert LN.lines([hook]) == []                           # 看不出主體的標題鉤子不收


def test_focus_line_needs_subject_action_and_meaningful_number():
    # 2026-11-02 CEO 退件（盤前卡 02「OpenAI奧特曼／使用率 5%」、05「Google／擬參與 1,850 億美元」看不懂發生什麼事）
    import news_facts as NF
    assert not NF.has_action("OpenAI奧特曼") and not NF.has_action("Google")
    assert NF.has_action("超微單日重挫11%") and NF.has_action("外資連三賣")
    assert not NF.meaningful_label("使用率") and not NF.meaningful_label("擬參與")
    assert NF.meaningful_label("英特爾崩") and NF.meaningful_label("三星營收")
    bad = [{"title": "OpenAI奧特曼：ChatGPT 使用率 5% 的人每天用", "summary": ""},
           {"title": "Google：擬參與 1,850 億美元計畫", "summary": ""}]
    assert LN.lines(bad) == []                                   # 只有主體名＋孤立數字 → 不收，由下一則遞補
    ok = LN.lines(bad + [{"title": "超微單日重挫11%", "summary": "英特爾PC晶片銷量年減45%。"}])
    assert ok == ["📰 新聞焦點：", "・超微單日重挫11%：英特爾PC晶片銷量年減 45%"]
