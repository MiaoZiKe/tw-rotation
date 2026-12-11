"""EP4（AI Agent，2024→2025，系列最終篇）文案組裝：主文＋各家消息＋主題標籤（lessons #158～#160）。
IG 標籤 ≤30：產業關鍵詞優先，公司超出部分放 Threads 第 1 則留言；Threads 留言 ≤500 字。"""
from pathlib import Path
H = Path(__file__).parent
m = (H / '_main.txt').read_text().strip(); n = (H / '_news.txt').read_text().strip()
co = ("OpenAI 輝達 台積電 信驊 創意 穎崴 京元電 奇鋐 雙鴻 富世達 台達電 光寶科 "
      "台光電 金像電 台燿 聯亞 華星光 緯創 廣達 技嘉 鴻海 緯穎").split()
kw = "半導體 科技業 AI AIAgent 科技業薪資 液冷".split()
ig_tags = (kw + co)[:30]
over = (kw + co)[30:]          # IG 放不下的公司 → Threads 第 1 則留言
ig = " ".join("#" + t for t in ig_tags)
(H / 'ig.txt').write_text(f"{m}\n\n{n}\n\n{ig}\n")
th = " ".join("#" + t for t in ["科技業"] + co)
(H / 'threads.txt').write_text(f"【主文】\n{m} #半導體\n\n【第 1 則留言】\n{n}\n\n{th}\n")
c = f"{n}\n\n{th}"
print("IG 標籤", len(ig_tags), "；IG 放不下：", over, "；Threads 主文", len(m) + 5, "字；留言", len(c), "字")
assert len(ig_tags) <= 30 and len(m) + 5 <= 500 and len(c) <= 500, "超過上限"
