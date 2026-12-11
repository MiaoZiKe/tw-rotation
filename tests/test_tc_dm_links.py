"""頻道② 私訊連結防呆（2026-12-11）：dm_config.json 裡已啟用（不在 legal_pending）的 #article/<id> 連結，
<id> 一定要對得到 site/articles/<頻道>/<id>.json。站上只認完整 id（例 2027-02-02-tech-ic-mass），
短寫法（tech-ic-mass）會讓留言者點開看到「這篇文章暫時讀不到」。"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG = ROOT / "social" / "tc" / "dm_config.json"
LINK = re.compile(r"#article/([A-Za-z0-9._-]+)")


def _walk(o, key, out):
    if isinstance(o, dict):
        for k, v in o.items():
            _walk(v, k, out)
    elif isinstance(o, list):
        for v in o:
            _walk(v, key, out)
    elif isinstance(o, str):
        for m in LINK.finditer(o):
            out.append((key, m.group(1)))


def test_live_dm_links_resolve():
    cfg = json.loads(CFG.read_text(encoding="utf-8"))
    pending = set(cfg.get("legal_pending", []))
    links = []
    _walk(cfg, "", links)
    bad = []
    for key, aid in links:
        if key in pending or key.endswith("_note"):
            continue
        if not list((ROOT / "site" / "articles").glob(f"*/{aid}.json")):
            bad.append(f"{key} → #article/{aid}")
    assert not bad, "私訊連結對不到文章檔（請用完整 id，或先把代號放回 legal_pending）：\n" + "\n".join(bad)
