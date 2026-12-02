"""部署前把「可被站主隱藏」的文章檔從網站產物拿掉（2026-12-02 隱藏文章防直取）。

站主在 #articles 用眼睛隱藏的分類／頻道，以前清單與全文是公開靜態檔，直接打網址、F12 都拿得到。
改法：這些檔一律不上網站，前端改向會員 Worker /v1/articles/file 要（伺服器依當下隱藏名單＋站主身分決定給不給）。
這支只負責「網站產物裡不能有」，不連網、不看隱藏名單（固定全拿掉，不會因為讀不到名單而漏放）。

拿掉的（每個 <根>/articles/ 都做，含 preview/<名稱>/articles/）：
  · index.json、premarket.json、postmarket.json（一般三類清單、盤前／盤後消息）
  · posts/*.json（舊版全文）
  · 任何「有 index.json 的子資料夾」裡的全部 .json（頻道清單＋全文：tech、ligu、caffaine、healing…）
留下：unlock.json（只有雜湊）、topics.json（站主出題用）、logos 與頻道 LOGO 圖檔。

用法：python scripts/strip_hidden_articles.py site
"""
from __future__ import annotations

import sys
from pathlib import Path

TOP = ("index.json", "premarket.json", "postmarket.json")


def strip_dir(art: Path) -> list[Path]:
    gone: list[Path] = []
    for n in TOP:
        f = art / n
        if f.is_file():
            gone.append(f)
    posts = art / "posts"
    if posts.is_dir():
        gone += sorted(posts.glob("*.json"))
    for sub in sorted(p for p in art.iterdir() if p.is_dir() and p.name != "posts"):
        if (sub / "index.json").is_file():
            gone += sorted(sub.glob("*.json"))
    for f in gone:
        f.unlink()
    return gone


def strip(root: Path) -> list[Path]:
    gone: list[Path] = []
    for art in sorted(root.glob("articles")) + sorted(root.glob("preview/*/articles")):
        if art.is_dir():
            gone += strip_dir(art)
    return gone


def main(argv: list[str]) -> int:
    roots = [Path(a) for a in argv[1:]] or [Path("site")]
    total = 0
    for r in roots:
        gone = strip(r)
        total += len(gone)
        print(f"{r}：拿掉 {len(gone)} 個可被隱藏的文章檔（改由會員 Worker 依隱藏名單給）")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
