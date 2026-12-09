"""health_changed 的閘門斷言（2026-12-09）：健康狀態變動只能讓「回寫資料湖」跑。

為什麼要釘死：inst_new 的語意是「法人有新資料」，前向驗證、盤後消息都只看它。
若有人把 health_changed 加進那些 if，健康變動就會多產一次盤後消息文章、多跑帳本。
用純文字比對，不依賴 yaml 套件。
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
YML = (ROOT / ".github/workflows/daily.yml").read_text(encoding="utf-8")


def _step_block(name: str) -> str:
    i = YML.index(f"- name: {name}")
    j = YML.find("\n      - name:", i + 1)
    return YML[i:j if j != -1 else len(YML)]


def test_前向驗證與盤後消息不看_health_changed():
    for name in ("前向驗證紙上帳本", "盤後消息（精選文章分頁）"):
        blk = _step_block(name)
        assert "health_changed" not in blk, name
        assert re.search(r"if: steps\.fetch\.outputs\.inst_new != 'false'\n", blk), name


def test_回寫資料湖可由_health_changed_觸發():
    blk = _step_block("回寫資料湖")
    assert "steps.fetch.outputs.health_changed == 'true'" in blk
    assert "steps.fetch.outputs.inst_new != 'false'" in blk


def test_部署相關步驟不看_health_changed():
    for m in re.finditer(r"- name: (.+)\n", YML):
        name = m.group(1)
        if any(k in name for k in ("派盤後貼文", "整站重算", "上傳網站", "前端對齊", "給自家", "分支預覽")):
            assert "health_changed" not in _step_block(name), name
    assert "needs.collect.outputs.health_changed" not in YML


def test_run_daily_inst輪健康變動只輸出_health_changed不動_inst_new():
    src = (ROOT / "pipeline/run_daily.py").read_text(encoding="utf-8")
    i = src.index("def run_inst_with_tape")
    body = src[i:src.index("\ndef run_inst_phase", i)]
    assert '_set_gh_output("health_changed", "true")' in body
    assert 'inst_new", "true")' not in body.split("_persist_source_health(store")[1].split("if n_tape")[0]
