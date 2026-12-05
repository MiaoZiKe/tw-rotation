"""頻道② 影片 → 精選文章補齊（scripts/tc_article_sync.py，2026-12-05 Andy「新增的頻道文章 影片記得在精選文章寫上」）。"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import tc_article_sync as tas  # noqa: E402

POSTED = """---
channel: tc
status: posted
scheduled_at: 2026-12-05T17:00+08:00
media: video
video: tech-mask1.mp4
urls_ig: https://www.instagram.com/reel/AAA/
urls_threads: https://www.threads.com/@tech_01010909/post/BBB
urls_fb: https://www.facebook.com/reel/123/
posted_at: 2026-12-05T17:05+08:00
---
"""
APPROVED = """---
channel: tc
status: approved
scheduled_at: 2027-01-01T18:00+08:00
media: video
video: tech-dicing.mp4
---
"""


def _art(aid, slug, date):
    return {"id": aid, "cat": "tech", "title": "t" + slug, "date": date, "video": f"tech-{slug}（科技透明圈每日短影片）",
            "blocks": [{"t": "lead", "text": "x"}, {"t": "h", "text": "可以怎麼做"}, {"t": "steps", "items": []},
                       {"t": "rel", "items": []}, {"t": "callout", "text": "c"}]}


def _setup(tmp):
    q, art, media = tmp / "q", tmp / "art", tmp / "media"
    for name, body in (("20261205_mask1", POSTED), ("20270101_dicing", APPROVED)):
        (q / name).mkdir(parents=True)
        (q / name / "post.md").write_text(body, encoding="utf-8")
    art.mkdir()
    a1, a2 = _art("2026-12-05-tech-mask1", "mask1", "2026-12-05"), _art("2026-12-31-tech-dicing", "dicing", "2026-12-31")
    for a in (a1, a2):
        (art / f"{a['id']}.json").write_text(json.dumps(a, ensure_ascii=False), encoding="utf-8")
    (art / "index.json").write_text(json.dumps({"updated": "x", "articles": [
        {"id": a2["id"], "date": a2["date"]}, {"id": a1["id"], "date": a1["date"]}]}), encoding="utf-8")
    (media / "20261205v_mask1").mkdir(parents=True)
    (media / "20261205v_mask1" / "video.mp4").write_bytes(b"0")
    (media / "20261205v_mask1" / "cover.jpg").write_bytes(b"0")
    return q, art, media


def test_posted_gets_links_video_and_is_idempotent(tmp_path):
    q, art, media = _setup(tmp_path)
    res = tas.sync(q, art, media)
    assert "2026-12-05-tech-mask1" in res["changed"]
    d = json.loads((art / "2026-12-05-tech-mask1.json").read_text(encoding="utf-8"))
    assert d["social"]["ig"] == "https://www.instagram.com/reel/AAA/" and d["social"]["queue"] == "20261205_mask1"
    ts = [b["t"] for b in d["blocks"]]
    assert ts.index("mp4") < ts.index("steps")                       # 影片放在「可以怎麼做」前
    rec = ts.index("links")
    assert d["blocks"][rec - 2]["text"] == tas.REC_H and ts[rec + 1] == "rel"   # 發布紀錄在延伸閱讀前
    assert [x["label"] for x in d["blocks"][rec]["items"]] == ["Instagram", "Threads", "Facebook"]
    again = tas.sync(q, art, media)
    assert "2026-12-05-tech-mask1" not in again["changed"]           # 重跑不重複
    assert [b["t"] for b in json.loads((art / "2026-12-05-tech-mask1.json").read_text(encoding="utf-8"))["blocks"]] == ts


def test_unposted_date_follows_schedule(tmp_path):
    q, art, media = _setup(tmp_path)
    tas.sync(q, art, media)
    d = json.loads((art / "2026-12-31-tech-dicing.json").read_text(encoding="utf-8"))
    assert d["date"] == "2027-01-01" and "social" not in d
    idx = json.loads((art / "index.json").read_text(encoding="utf-8"))
    assert {a["id"]: a["date"] for a in idx["articles"]}["2026-12-31-tech-dicing"] == "2027-01-01"


def test_missing_article_warned(tmp_path):
    q, art, media = _setup(tmp_path)
    (q / "20261231_downstream").mkdir()
    (q / "20261231_downstream" / "post.md").write_text(APPROVED.replace("dicing", "downstream"), encoding="utf-8")
    assert any("20261231_downstream" in x for x in tas.sync(q, art, media, dry_run=True)["missing"])
