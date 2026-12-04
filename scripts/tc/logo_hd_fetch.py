"""抓輪播內頁用的高解析 LOGO（data/logos 只有 64px，放上 1080 輪播會糊）。
來源：① data/logos/_index.json 記的官方原始網址（原尺寸，不縮）；② Wikimedia Commons 搜尋「<英文名> logo」的 SVG／PNG，畫成寬 800。
只存原圖等比縮放，不重畫、不變形、不改色。輸出 data/logos/hd/<代號>_<來源>.png 與 _hd_index.json（網址、授權欄位）。
在 GitHub Actions 跑（容器網路擋官網）：.github/workflows/logo_hd.yml
"""
from __future__ import annotations
import io, json, os, sys
from pathlib import Path
import requests
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/logos/hd"
UA = {"User-Agent": "tw-rotation-logo-fetch/1.0 (github actions)"}
NAMES = {"2330": "TSMC", "2345": "Accton", "2329": "Orient Semiconductor Electronics", "2379": "Realtek",
         "2382": "Quanta Computer", "2454": "MediaTek", "2303": "United Microelectronics", "5269": "ASMedia",
         "6442": "EZconn", "2404": "United Integrated Services"}


def save(code, tag, raw, meta, rec):
    try:
        if raw[:5] == b"<?xml" or b"<svg" in raw[:400]:
            import cairosvg
            raw = cairosvg.svg2png(bytestring=raw, output_width=800)
        im = Image.open(io.BytesIO(raw))
        im.load()
        im = im.convert("RGBA")
    except Exception as e:  # noqa: BLE001
        rec.append({"code": code, "tag": tag, "error": str(e)[:120], **meta})
        return
    p = OUT / f"{code}_{tag}.png"
    im.save(p)
    rec.append({"code": code, "tag": tag, "file": p.name, "size": im.size, **meta})


def main():
    codes = [c for c in (sys.argv[1].split(",") if len(sys.argv) > 1 and sys.argv[1] else NAMES)]
    OUT.mkdir(parents=True, exist_ok=True)
    idx = json.loads((ROOT / "data/logos/_index.json").read_text())["items"]
    rec: list = []
    for c in codes:
        it = idx.get(c) or {}
        u = it.get("url", "")
        if u and "wikimedia" not in u:
            try:
                r = requests.get(u, headers={**UA, "User-Agent": "Mozilla/5.0"}, timeout=30)
                r.raise_for_status()
                save(c, "official", r.content, {"url": u, "license": "官方網站原圖"}, rec)
            except Exception as e:  # noqa: BLE001
                rec.append({"code": c, "tag": "official", "error": str(e)[:120], "url": u})
        q = NAMES.get(c)
        if not q:
            continue
        try:
            s = requests.get("https://commons.wikimedia.org/w/api.php", headers=UA, timeout=30, params={
                "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrlimit": 4,
                "gsrsearch": f'intitle:"{q}" logo', "prop": "imageinfo", "iiprop": "url|extmetadata|mime",
                "iiurlwidth": 800}).json()
            pages = sorted((s.get("query") or {}).get("pages", {}).values(), key=lambda x: x.get("index", 99))
            for k, pg in enumerate(pages[:3]):
                ii = (pg.get("imageinfo") or [{}])[0]
                lic = ((ii.get("extmetadata") or {}).get("LicenseShortName") or {}).get("value", "")
                tu = ii.get("thumburl") or ii.get("url")
                if not tu:
                    continue
                r = requests.get(tu, headers=UA, timeout=30)
                save(c, f"commons{k}", r.content, {"url": ii.get("descriptionurl"), "title": pg.get("title"),
                                                   "license": lic}, rec)
        except Exception as e:  # noqa: BLE001
            rec.append({"code": c, "tag": "commons", "error": str(e)[:120]})
    (OUT / "_hd_index.json").write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(rec, ensure_ascii=False)[:3000])


if __name__ == "__main__":
    main()
