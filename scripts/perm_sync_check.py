"""權限／觀測平台同步守門（2026-12-02 Andy：「需要有個機制當有新增或隱藏或是刪除 會員權限 觀測平台 這類的資訊都會同步更新」）。

單一來源＝site/features.js（功能鍵、分類、permOrder、hideKey／hiddenByOwner）。
#admin/perm（admin.js paintCats）、#pricing 比較表（pricing.js compare）、觀測平台名稱（admin.js compName）都只讀它；
這支掃全站，對不上就非 0 結束（pytest tests/test_perm_sync.py 會呼叫，push 時 tests-on-push.yml 紅燈）。

檢查項目：
  A 程式呼叫的功能鍵（act/use/can/pick/limit…('鍵')）都要在 features.js 宣告 —— 新增功能沒登記鍵就擋。
  B features.js 每個鍵都要「接上」：有鎖頭選擇器／路由／次數設定，或全站程式有用到這個字串，或是管理者專用 —— 刪了功能沒刪鍵就擋。
  C plan_presets.js 四方案寫到的鍵都要在 features.js —— 刪了鍵沒清方案值就擋。
  D hideKey 必須是精選文章真的有的分頁 key（articles.js 分頁表）—— 隱藏對照寫錯就擋。
  E admin.js／pricing.js 必須讀 permOrder()＋hiddenByOwner()（單一來源，不准各自另寫順序或隱藏名單）。
  F 觀測平台：前端送出的統計事件（account.js EVENTS、twT/TwT/t2 字面代號）都要有中文名
    （admin.js EV_NAME／COMP_NAME／SUB_NAME／US_FE_NM，或 features.js 功能名）—— 新增統計沒補名稱就擋。

用法：python scripts/perm_sync_check.py [--json]
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"

# 不是功能鍵、但長得像的特例（理由寫在旁邊）
CALL_ALLOW = {
    "quota.all",  # 研究瀏覽全站共用次數鍵（pricing.js／acctm4.js lims），由 Worker 計，不是開關
}
WIRE_FIELDS = ("veil", "mark", "block", "gray", "route", "act", "qblock", "qunit", "metered", "sub", "note", "limBy", "opts")

NODE_DUMP = r"""
global.window = global; global.localStorage = { getItem() { return null; }, setItem() {} };
global.document = { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } };
require(process.argv[1]); const F = window.TwFeatures;
const has = (v) => Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== false && v !== '';
console.log(JSON.stringify({ cats: F.cats.map((c) => c.id), order: F.permOrder().map((x) => x.cat.id),
  list: F.list.map((f) => ({ id: f.id, name: f.name, cat: f.cat, hideKey: f.hideKey || '', admin: !!(f.adminOnly || f.ownerOnly),
    wired: %s.filter((k) => has(f[k])) })) }));
""" % json.dumps(list(WIRE_FIELDS))

CALL_RE = re.compile(r"\b(?:act|use|can|pick|pickBlock|limit|actOk|allow|lim|out|routeOk|byId|need|left|canK|outK|open)\(\s*['\"]([a-z][\w]*(?:\.[\w-]+)+)['\"]")
LIT_RE = re.compile(r"['\"`]([a-z][a-z0-9_]*(?:\.[a-z0-9_-]+)+)['\"`]")
TRK_RE = re.compile(r"\b(?:twT|TwT|t2|track|TwTrack)\(\s*['\"]([a-z][a-z0-9_.]*)['\"]")


def load_features() -> dict:
    out = subprocess.run(["node", "-e", NODE_DUMP, str(SITE / "features.js")], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def obj_keys(src: str, name: str) -> set[str]:
    m = re.search(r"const %s\s*=\s*\{(.*?)\};" % name, src, re.S)
    if not m:
        return set()
    return set(re.findall(r"(?:^|[,{\s])'?([A-Za-z_][\w.]*)'?\s*:", m.group(1)))


def main() -> int:
    feat = load_features()
    ids = {f["id"] for f in feat["list"]}
    js = {p.name: p.read_text(encoding="utf-8") for p in sorted(SITE.glob("*.js"))}
    body = {k: v for k, v in js.items() if k not in ("features.js", "plan_presets.js")}
    errs: dict[str, list[str]] = {k: [] for k in "ABCDEF"}

    # A 呼叫到但沒宣告
    called: dict[str, set[str]] = {}
    for fn, t in body.items():
        for m in CALL_RE.finditer(t):
            called.setdefault(m.group(1), set()).add(fn)
    for k, fs in sorted(called.items()):
        if k not in ids and k not in CALL_ALLOW and not k.startswith(("grp.", "share.")):
            # 呼叫處的字串若不是功能鍵（例 TwArticles.open('xxx.yyy') 開文章）只在它也不像 features 分類前綴時放過
            if k.split(".")[0] in {f["id"].split(".")[0] for f in feat["list"]}:
                errs["A"].append(f"{k}（{', '.join(sorted(fs))}）")

    # B 宣告但沒接上
    used = set()
    for t in body.values():
        used.update(m.group(1) for m in LIT_RE.finditer(t))
    uit = "\n".join(p.read_text(encoding="utf-8") for p in (ROOT / "scripts" / "uitest_sections").glob("*.py"))
    for f in feat["list"]:
        if f["admin"] or f["wired"] or f["id"] in used or f["cat"] == "grp":
            continue
        errs["B"].append(f"{f['id']}「{f['name']}」{'（只剩驗收段提到）' if f['id'] in uit else ''}")

    # C 方案值殘留
    pp = js.get("plan_presets.js", "")
    for k in sorted(set(re.findall(r'"([a-z][\w]*(?:\.[\w-]+)+)"\s*:', pp))):
        if k not in ids and k not in CALL_ALLOW:
            errs["C"].append(k)

    # D hideKey 對得到精選文章分頁
    art = js.get("articles.js", "")
    tabkeys = {"all"}   # TAB_KEYS＝['all']＋CATS＋NW＋PRIV（articles.js 頻道分頁設定表）
    for nm in ("CATS", "NW", "PRIV"):   # 只取「key: { … }」那層（排除 t／file 等內層欄位）
        mm = re.search(r"const %s\s*=\s*\{(.*?)\n\s*\};" % nm, art, re.S)
        if mm:
            tabkeys |= set(re.findall(r"([a-z][\w-]*):\s*\{", mm.group(1)))
    for f in feat["list"]:
        if f["hideKey"] and f["hideKey"] not in tabkeys:
            errs["D"].append(f"{f['id']} hideKey={f['hideKey']}（articles.js 分頁表找不到）")

    # E 單一來源
    for fn, need in (("admin.js", ("permOrder()", "hiddenByOwner")), ("pricing.js", ("permOrder", "hiddenByOwner"))):
        for n in need:
            if n not in js.get(fn, ""):
                errs["E"].append(f"{fn} 沒讀 TwFeatures.{n}")

    # F 觀測平台名稱
    adm = js.get("admin.js", "")
    names = set().union(*(obj_keys(adm, n) for n in ("EV_NAME", "COMP_NAME", "US_FE_NM"))) | ids
    acc = js.get("account.js", "")
    m = re.search(r"const EVENTS = \[(.*?)\];", acc, re.S)
    codes = set(re.findall(r"'([a-z_][\w.]*)'", m.group(1))) if m else set()
    for t in body.values():
        codes.update(c for c in (x.group(1) for x in TRK_RE.finditer(t)) if not c.endswith("."))
    for c in sorted(codes):
        if c not in names:
            errs["F"].append(c)

    title = {"A": "程式用到、features.js 沒宣告的功能鍵", "B": "features.js 宣告了、全站沒接上的功能鍵",
             "C": "plan_presets.js 殘留的已刪除鍵", "D": "隱藏對照（hideKey）對不到精選文章分頁",
             "E": "管理頁／方案頁沒讀單一來源", "F": "觀測平台沒有中文名稱的統計代號"}
    bad = sum(len(v) for v in errs.values())
    if "--json" in sys.argv:
        print(json.dumps({"keys": len(ids), "errors": errs}, ensure_ascii=False, indent=1))
    else:
        print(f"功能鍵 {len(ids)} 個、分類 {len(feat['cats'])} 類、permOrder {len(feat['order'])} 張卡；統計代號 {len(codes)} 個")
        for k, v in errs.items():
            print(f"{'✅' if not v else '❌'} {k} {title[k]}：{len(v)}" + ("".join(f"\n    · {x}" for x in v)))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
