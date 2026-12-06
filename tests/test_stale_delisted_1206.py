"""2026-12-06 3068 事件：下市股沒名稱、被當活股進選股。"""
import pandas as pd

from pipeline import build_payload as bp


def test_fill_names_下市名單與價量後備():
    names = {"2330": "台積電"}
    delisted = pd.DataFrame({"code": ["3068", "2330"], "delist_date": ["2018-06-20", "2000-01-01"],
                             "name": ["美磊科技股份有限公司", "錯的名字"]})
    price = pd.DataFrame({"code": ["1234", "1234", "9999"], "name": [None, "某公司", None]})
    out = bp._fill_names(names, delisted, price)
    assert out["3068"] == "美磊科技"
    assert out["2330"] == "台積電"          # 現役名稱不被下市名單蓋掉
    assert out["1234"] == "某公司"
    assert "9999" not in out                # 都沒有就不硬塞代號


def test_fill_names_空表不壞():
    assert bp._fill_names({"1": "a"}, pd.DataFrame(), None) == {"1": "a"}


def test_shortlist_排除下市():
    rows = [{"code": "3068", "grade": "A", "score_all": 99, "stale": True},
            {"code": "2330", "grade": "A", "score_all": 50}]
    assert [r["code"] for r in bp.shortlist(rows)] == ["2330"]
