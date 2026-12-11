"""EP3（AI 新世代，2023→2024）文案組裝：主文＋各家消息＋主題標籤（lessons #158～#160）。
IG 標籤 ≤30：產業關鍵詞優先，公司超出部分放 Threads 第 1 則留言；Threads 留言 ≤500 字。"""
from pathlib import Path
H = Path(__file__).parent
m = (H / '_main.txt').read_text().strip(); n = (H / '_news.txt').read_text().strip()
co = ("OpenAI 輝達 信驊 瑞昱 祥碩 群聯 聯發科 創意 智原 M31 台積電 日月光 力成 京元電 "
      "旺矽 萬潤 京鼎 辛耘 弘塑 技嘉 廣達 鴻海 緯創 緯穎 聯電").split()
kw = "半導體 科技業 AI ChatGPT 科技業薪資 AI伺服器".split()
ig_tags = (kw + co)[:30]
over = (kw + co)[30:]          # IG 放不下的公司 → Threads 第 1 則留言
ig = " ".join("#" + t for t in ig_tags)
(H / 'ig.txt').write_text(f"{m}\n\n{n}\n\n{ig}\n")
th = " ".join("#" + t for t in ["科技業"] + co)
(H / 'threads.txt').write_text(f"【主文】\n{m} #半導體\n\n【第 1 則留言】\n{n}\n\n{th}\n")
c = f"{n}\n\n{th}"
print("IG 標籤", len(ig_tags), "；IG 放不下：", over, "；Threads 主文", len(m) + 5, "字；留言", len(c), "字")
assert len(ig_tags) <= 30 and len(m) + 5 <= 500 and len(c) <= 500, "超過上限"
