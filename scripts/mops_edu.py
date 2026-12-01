#!/usr/bin/env python3
"""從 doc.twse.com.tw 取年報清單、下載 PDF、用 pdftotext 抓「學歷分布」表。

為什麼這樣寫：
- step=1 清單可用，但連打會被 WAF 擋（回 947 位元組「因安全性考量…」頁），所以每次請求間隔 >= 40 秒，被擋就等 90 秒重試。
- 2026-12-01 實測 step=9 的 PDF 下載對程式請求一律被擋（含 Referer、Cookie、/pdf/ 直連），
  本腳本不繞過；PDF 請人工下載後放進 --pdf-dir，再用 parse 子命令解析。
- 只碰 doc.twse.com.tw / mops，不碰 www.twse.com.tw/rwd。
用法：
  python3 -I scripts/mops_edu.py list 2330 113      # 列出股東會年度 113 的檔案（年報 F04）
  python3 -I scripts/mops_edu.py parse <pdf> [...]   # 解析已下載 PDF 的學歷比率
"""
import re, subprocess, sys, time, urllib.parse, urllib.request

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
URL = "https://doc.twse.com.tw/server-java/t57sb01"
MIN_GAP, last = 40, 0.0


def post(data):
    global last
    for _ in range(3):
        time.sleep(max(0, MIN_GAP - (time.time() - last)))
        req = urllib.request.Request(URL, urllib.parse.urlencode(data).encode(), {"User-Agent": UA})
        raw = urllib.request.urlopen(req, timeout=40).read()
        last = time.time()
        if len(raw) > 2000:
            return raw
        print("被 WAF 擋，前 200 字：", raw[:200].decode("utf8", "ignore"), file=sys.stderr)
        time.sleep(90)
    return b""


def list_annual(co_id, roc_year):
    """回傳 [(標籤, 檔名)]，只留中文「年報」。"""
    html = post({"step": 1, "colorchg": 1, "seamon": "", "mtype": "F", "co_id": co_id,
                 "year": roc_year, "dtype": ""}).decode("big5", "ignore")
    rows = re.findall(r"<td align='center'>([^<]*年報[^<]*)</td>.*?readfile2\(\"F\",\"\d+\",\"([^\"]+)\"", html)
    return [(a, b) for a, b in rows if "英文" not in a and "前十大" not in a]


PAT = re.compile(r"(博士|碩士|大學|學士|大專|專科|高中|國中)[^\n\d]{0,12}([\d.]+)\s*%")


def parse_pdf(path):
    txt = subprocess.run(["pdftotext", "-layout", path, "-"], capture_output=True, text=True).stdout
    for i, m in enumerate(re.finditer(r"學歷分[布佈]", txt)):
        seg = txt[m.start(): m.start() + 900]
        found = PAT.findall(seg)
        if len(found) >= 3:
            return seg[:400], found
    print("找不到學歷表；檔案前 200 字：", txt[:200], file=sys.stderr)
    return "", []


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "list":
        for a, b in list_annual(sys.argv[2], sys.argv[3]):
            print(a, b)
    elif cmd == "parse":
        for p in sys.argv[2:]:
            print(p, parse_pdf(p)[1])
    else:
        print(__doc__)
