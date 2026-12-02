"""隱藏文章防直取（2026-12-02）：部署產物裡不能留下可被隱藏的文章清單與全文。"""
import json
import shutil
from pathlib import Path

from scripts.strip_hidden_articles import strip

ROOT = Path(__file__).resolve().parents[1]


def test_strip_real_site_copy(tmp_path):
    site = tmp_path / "site"
    shutil.copytree(ROOT / "site" / "articles", site / "articles")
    (site / "preview" / "x" / "articles" / "ligu").mkdir(parents=True)
    (site / "preview" / "x" / "articles" / "ligu" / "index.json").write_text("{}")
    (site / "preview" / "x" / "articles" / "ligu" / "a.json").write_text("{}")
    gone = strip(site)
    assert gone, "應該有東西被拿掉"
    left = [p.relative_to(site).as_posix() for p in site.rglob("*.json")]
    for p in left:
        assert p.endswith(("unlock.json", "topics.json")), f"部署產物還留著文章檔：{p}"
    # 頻道 LOGO 圖照留
    assert any(site.rglob("logo*")), "頻道 LOGO 不該被拿掉"
    # unlock.json 只有雜湊
    u = json.loads((site / "articles" / "unlock.json").read_text(encoding="utf-8"))
    assert all(set(v) <= {"sha256"} for k, v in u.items() if not k.startswith("_"))


def test_workflows_strip_before_upload():
    for wf in ("pages.yml", "daily.yml"):
        t = (ROOT / ".github" / "workflows" / wf).read_text(encoding="utf-8")
        i, j = t.find("strip_hidden_articles.py"), t.find("upload-pages-artifact")
        assert 0 <= i < j, f"{wf} 要在上傳網站前跑 strip_hidden_articles.py"
