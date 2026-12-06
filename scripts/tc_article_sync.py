"""頻道②「科技透明圈」影片 → 精選文章「科技透明圈」分頁（site/articles/tech/）自動補齊（2026-12-05）。

Andy 原話（2026-12-05）：「新增的頻道文章 影片記得在精選文章寫上」。
問題：每支影片的網站文章（site/articles/tech/<id>.json）是發文包一起手寫的，發出後 IG／Threads／FB 網址沒人回填，
      排程順延後文章日期也沒跟著改（文章依 date 自動露出：date 晚於台北今天＝未上架，只有站主看得到）。
這支程式（tc_post.py 發文、FB 補發成功後自動呼叫；也可手動跑）對 social/tc/queue/ 每個影片稿：
  1. 找對應文章：post.md 的 video: tech-<slug>.mp4 ↔ 文章 JSON 的 video 欄「tech-<slug>（…）」。
  2. 站上已有影片檔（site/media/tech/<日期>v_<代號>/video.mp4）但文章沒有影片區塊 → 補「看影片」＋mp4＋封面（放在「可以怎麼做」／「對你代表什麼」前）。
  3. status: posted → 文章寫 social 欄（ig、threads、fb、queue；格式同頻道④ healing_article.py），
     並在「延伸閱讀」前寫「發布紀錄」小節（發布時間＋公開網址連結）；重跑會覆蓋同一節，不會重複。
  4. 還沒發（approved／draft）→ 文章 date 對齊 scheduled_at 的日期（沿用「依日期自動露出」機制：到發文日才上架）。
不改文章內文、不新增文章；佇列有影片稿卻找不到文章 → 印警告（要人寫文章）。
用法：python scripts/tc_article_sync.py [--post <資料夾>] [--dry-run]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import ig_post as IG  # noqa: E402  只借用 post.md 檔頭解析

QUEUE = ROOT / "social" / "tc" / "queue"
ART = ROOT / "site" / "articles" / "tech"
MEDIA = ROOT / "site" / "media" / "tech"
VIDEO_NOTE = "影片 1080×1920；影片為示意動畫，非實際比例。"
REC_H = "發布紀錄"


def _dump(path: Path, d: dict) -> None:
    path.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def slug_of(video: str) -> str:
    m = re.match(r"^tech-([\w-]+)\.mp4$", (video or "").strip())
    return m.group(1) if m else ""


def articles(art_dir: Path) -> dict:
    """影片代號 → (路徑, 文章)。文章 video 欄格式「tech-<slug>（科技透明圈每日短影片）」。"""
    out = {}
    for f in sorted(art_dir.glob("*.json")):
        if f.name == "index.json":
            continue
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        m = re.match(r"^tech-([\w-]+?)(（|$)", str(d.get("video") or ""))
        if m:
            out[m.group(1)] = (f, d)
    return out


def _types(blocks: list) -> list:
    return [b.get("t") for b in blocks]


def ensure_video(d: dict, folder: str, media_dir: Path) -> bool:
    """站上有影片檔、文章卻沒有 mp4 區塊 → 補上（格式照既有文章）。"""
    blocks = d.setdefault("blocks", [])
    if "mp4" in _types(blocks):
        return False
    mf = f"{folder[:8]}v_{folder[9:]}"
    if not (media_dir / mf / "video.mp4").is_file():
        return False
    src = f"media/tech/{mf}"
    title = d.get("title") or folder
    add = [{"t": "h", "text": "看影片"},
           {"t": "mp4", "src": f"{src}/video.mp4", "title": title, "note": VIDEO_NOTE}]
    if (media_dir / mf / "cover.jpg").is_file():
        add[1]["poster"] = f"{src}/cover.jpg"
        add.append({"t": "cover", "src": f"{src}/cover.jpg", "alt": f"{title}：影片封面", "title": title,
                    "note": "影片封面原圖（1080×1920），可直接下載。"})
    ts = _types(blocks)
    at = ts.index("rel") if "rel" in ts else len(blocks)
    for i in range(at - 1, -1, -1):     # 「可以怎麼做」「對你代表什麼」那節之前（跟既有文章同位置）
        if blocks[i].get("t") == "h" and blocks[i].get("text") in ("可以怎麼做", "對你代表什麼"):
            at = i
            break
    blocks[at:at] = add
    return True


def record_blocks(meta: dict) -> tuple[list, dict]:
    ig = (meta.get("urls_ig") or "").strip()
    th = (meta.get("urls_threads") or "").strip()
    fb = (meta.get("urls_fb") or "").strip()
    ig, th, fb = (u if u.startswith("https://") else "" for u in (ig, th, fb))
    when = (meta.get("posted_at") or meta.get("scheduled_at") or "")[:16].replace("T", " ")
    where = "、".join(x for x, u in (("Instagram", ig), ("Threads", th), ("Facebook 粉專", fb)) if u)
    items = [{"label": lb, "url": u} for lb, u in (("Instagram", ig), ("Threads", th), ("Facebook", fb)) if u]
    blocks = [{"t": "h", "text": REC_H},
              {"t": "p", "text": f"這支影片已於台北時間 {when} 發布到 {where}（帳號 @tech_01010909）。"}]
    if items:
        blocks.append({"t": "links", "title": "影片公開網址", "items": items})
    return blocks, {"ig": ig or None, "threads": th or None, "fb": fb or None, "format": "video"}


def upsert_record(d: dict, meta: dict, folder: str) -> bool:
    new, social = record_blocks(meta)
    if not (social["ig"] or social["threads"]):
        return False
    social["queue"] = folder
    blocks = [b for b in d.get("blocks", [])]
    # 先拿掉舊的「發布紀錄」節（h＋後面的 p／links）
    out, skip = [], False
    for b in blocks:
        if b.get("t") == "h" and b.get("text") == REC_H:
            skip = True
            continue
        if skip and b.get("t") in ("p", "links"):
            continue
        skip = False
        out.append(b)
    ts = _types(out)
    at = ts.index("rel") if "rel" in ts else (len(out) - 1 if ts and ts[-1] == "callout" else len(out))
    out[at:at] = new
    changed = out != d.get("blocks") or d.get("social") != social
    d["blocks"] = out
    d["social"] = social
    return changed


def sync(queue: Path = QUEUE, art_dir: Path = ART, media_dir: Path = MEDIA, only: str = "", dry_run: bool = False) -> dict:
    res = {"changed": [], "missing": [], "dates": []}
    arts = articles(art_dir)
    idx_path = art_dir / "index.json"
    idx = json.loads(idx_path.read_text(encoding="utf-8")) if idx_path.is_file() else {"articles": []}
    idx_dirty = False
    for q in sorted(queue.glob("*/post.md")) if queue.is_dir() else []:
        folder = q.parent.name
        if only and folder != only:
            continue
        meta, _ = IG.parse(q.read_text(encoding="utf-8"))
        st = (meta.get("status") or "").strip()
        slug = slug_of(meta.get("video", ""))
        if (meta.get("media") or "").strip() != "video" or not slug or st not in ("posted", "approved", "draft", "error"):
            continue
        if slug not in arts:
            if st in ("posted", "approved"):
                res["missing"].append(f"{folder}（{st}）：找不到 video 欄為 tech-{slug} 的文章")
            continue
        path, d = arts[slug]
        before = json.dumps(d, ensure_ascii=False, sort_keys=True)
        ensure_video(d, folder, media_dir)
        if st in ("posted", "error") and (meta.get("urls_ig") or meta.get("urls_threads")):
            upsert_record(d, meta, folder)
        elif st in ("approved", "draft"):
            sd = (meta.get("scheduled_at") or "")[:10]
            if re.match(r"^\d{4}-\d{2}-\d{2}$", sd) and d.get("date") != sd:
                res["dates"].append(f"{d['id']}：{d.get('date')} → {sd}")
                d["date"] = sd
                for a in idx.get("articles", []):
                    if a.get("id") == d["id"] and a.get("date") != sd:
                        a["date"] = sd
                        idx_dirty = True
        if json.dumps(d, ensure_ascii=False, sort_keys=True) != before:
            res["changed"].append(d["id"])
            if not dry_run:
                _dump(path, d)
    if idx_dirty and not dry_run:
        _dump(idx_path, idx)
    return res


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="頻道② 影片 → 精選文章補齊（影片區塊、發布紀錄、上架日期）")
    ap.add_argument("--post", default="", help="只處理這個佇列資料夾")
    ap.add_argument("--dry-run", action="store_true", help="只列出會改什麼，不寫檔")
    a = ap.parse_args(argv)
    res = sync(only=a.post, dry_run=a.dry_run)
    for x in res["dates"]:
        print(f"日期對齊發文日：{x}")
    for x in res["changed"]:
        print(f"✓ 已更新 https://liguligu-puipui.com/#article/{x}")
    for x in res["missing"]:
        print(f"::warning::頻道② 影片沒有網站文章：{x}")
    if not res["changed"]:
        print("精選文章不用更新")
    return 0


if __name__ == "__main__":
    sys.exit(main())
