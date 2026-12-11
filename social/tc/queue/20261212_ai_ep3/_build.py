from pathlib import Path
H=Path(__file__).parent
m=(H/'_main.txt').read_text().strip(); n=(H/'_news.txt').read_text().strip()
co="創意 祥碩 義隆 M31 智原 聯詠 瑞昱 聯發科 日月光 聯電 京元電 台積電 世界先進 辛耘 旺矽 京鼎 萬潤 弘塑 緯創 廣達 台達電 英業達 緯穎".split()
kw="半導體 科技業 ChatGPT AI 科技業薪資 IC設計".split()
ig=" ".join("#"+t for t in kw+co); assert len(kw+co)<=30
(H/'ig.txt').write_text(f"{m}\n\n{n}\n\n{ig}\n")
th=" ".join("#"+t for t in ["科技業","ChatGPT"]+co)
(H/'threads.txt').write_text(f"【主文】\n{m} #半導體\n\n【第 1 則留言】\n{n}\n\n{th}\n")
