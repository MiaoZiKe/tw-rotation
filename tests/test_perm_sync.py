"""權限／觀測平台同步守門（scripts/perm_sync_check.py）：全站功能鍵 ↔ features.js ↔ #admin/perm ↔ #pricing ↔ 觀測平台。
新增功能沒登記鍵、刪了功能沒刪鍵、方案值殘留、隱藏對照寫錯、觀測代號沒中文名 → 這裡紅燈（tests-on-push.yml）。"""
import importlib.util
import shutil
import shutil as _sh
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
pytestmark = pytest.mark.skipif(_sh.which("node") is None, reason="需要 node 載入 site/features.js")


def _mod(root: Path):
    spec = importlib.util.spec_from_file_location("perm_sync_check", ROOT / "scripts" / "perm_sync_check.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    m.ROOT, m.SITE = root, root / "site"
    return m


def test_現況全部同步(capsys):
    assert _mod(ROOT).main() == 0, capsys.readouterr().out


def test_新增未登記功能鍵會紅燈(tmp_path, capsys):
    site = tmp_path / "site"
    shutil.copytree(ROOT / "site", site, ignore=shutil.ignore_patterns("data", "articles", "anim", "vendor", "*.png", "*.webp", "*.mp4", "*.gif"))
    (tmp_path / "scripts").mkdir()
    shutil.copytree(ROOT / "scripts" / "uitest_sections", tmp_path / "scripts" / "uitest_sections")
    p = site / "etfpage.js"
    p.write_text(p.read_text(encoding="utf-8") + "\n;window.TwQuota && window.TwQuota.use('etf.notdeclared1202');\n;window.TwT && window.TwT('newcode_1202');\n", encoding="utf-8")
    assert _mod(tmp_path).main() == 1
    out = capsys.readouterr().out
    assert "etf.notdeclared1202" in out and "newcode_1202" in out
