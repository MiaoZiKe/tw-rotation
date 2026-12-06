"""事件週曆（pipeline/compute/weekcal.py）：民國日期解析、主旨分類、範圍過濾。"""
import pandas as pd

from pipeline.compute import weekcal as W


def test_股東會日期解析():
    assert W.parse_sh_date("1.董事會決議日期：115/11/06\r\n2.股東臨時會召開日期：115/12/29\r\n3.地點") == "2026-12-29"
    assert W.parse_sh_date("2.股東常會召開日期:116/01/28") == "2027-01-28"
    assert W.parse_sh_date("沒有日期") is None


def test_主旨分類():
    assert W.classify_subject("公告本公司召開民國115年第一次股東臨時會相關事項") == "sh"
    assert W.classify_subject("代重要子公司裕元工業公告召開股東臨時會") is None     # 外國子公司
    assert W.classify_subject("公告本公司股東常會重要決議事項") is None            # 已開完會
    assert W.classify_subject("召開法人說明會") is None


def test_週範圍以資料日為準():
    assert W.week_range("2026-12-04") == ("2026-11-30", "2026-12-20")   # 週五→該週週一起算三週
    assert W.week_range("2026-12-06")[0] == "2026-11-30"                # 週日仍屬同一週


def test_除權息合併與範圍過濾():
    div = pd.DataFrame({"code": ["2330", "2330", "1101"], "kind": ["cash", "stock", "cash"],
                        "amount": [7.0, 0.5, 1.0], "ex_date": ["2026-12-10", "2026-12-10", "2027-03-01"],
                        "payment_date": ["2027-01-07", "2027-01-07", None]})
    r = W.build("2026-12-04", {"2330": "台積電"}, div, None, None)
    evs = [e for e in r["events"] if e["k"] == "div"]
    assert len(evs) == 1 and evs[0]["cash"] == 7.0 and evs[0]["stock"] == 0.5 and evs[0]["name"] == "台積電"
