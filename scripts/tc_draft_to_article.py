"""科技透明圈：把 docs/marketing/channels/tc/drafts/*.md（私訊完整文章／文案草稿）轉成網站「文章」入口的 JSON。
用法：python scripts/tc_draft_to_article.py <草稿.md> <文章id> <類別 c1～c7> [日期 YYYY-MM-DD，預設 2099-12-31＝未發布、只有站主看得到]
輸出 site/articles/tech/<id>.json，並在 site/articles/tech/index.json 最前面加（或更新）一筆 kind:"article"。
只收讀者看的段落：輪播頁表、IG／Threads 文案、自查、本科生角度這些製作用段落不放。"""
import json, re, sys, pathlib
SKIP = re.compile(r'輪播|IG 說明文|Threads|自查|本科生角度')
def clean(t):
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'\1', t)
    return re.sub(r'\*\*|`', '', t).strip()
def main(md, aid, tcg, date='2099-12-31'):
    src = pathlib.Path(md).read_text(encoding='utf-8')
    fm = {}
    m = re.match(r'---\n(.*?)\n---\n', src, re.S)
    if m:
        for ln in m.group(1).splitlines():
            if ':' in ln: k, v = ln.split(':', 1); fm[k.strip()] = v.strip()
        src = src[m.end():]
    title = ''
    blocks, skip, para, tbl, ul = [], False, [], [], []
    def flush():
        nonlocal para, tbl, ul
        if para: blocks.append({'t': 'p', 'text': clean(' '.join(para))}); para = []
        if ul: blocks.append({'t': 'ul', 'items': [clean(x) for x in ul]}); ul = []
        if tbl:
            rows = [[clean(c) for c in r.strip().strip('|').split('|')] for r in tbl if not re.match(r'^\|[\s\-:|]+\|$', r.strip())]
            if rows: blocks.append({'t': 'table', 'head': rows[0], 'rows': rows[1:]})
            tbl = []
    for ln in src.splitlines():
        h = re.match(r'^(#{1,3})\s+(.*)', ln)
        if h:
            flush()
            if h.group(1) == '#': title = title or clean(h.group(2)); continue
            if h.group(1) == '##': skip = bool(SKIP.search(h.group(2)))
            if not skip: blocks.append({'t': 'h', 'text': re.sub(r'^[一二三四五六七八九十]+、', '', clean(h.group(2)))})
            continue
        if skip: continue
        s = ln.strip()
        if not s: flush(); continue
        if s.startswith('>'): continue   # 草稿抬頭（頻道、查證日、狀態）不給讀者看
        if s.startswith('|'): tbl.append(s); continue
        if re.match(r'^([-*]|\d+\.)\s+', s): ul.append(re.sub(r'^([-*]|\d+\.)\s+', '', s)); continue
        if ul: ul[-1] += s; continue
        para.append(s)
    flush()
    title = re.sub(r'^差多少\s*', '', fm.get('title', '') or title).strip()
    title = re.sub(r'（[^）]*文案[^）]*）$', '', re.sub(r'^\d+-\d+\s*', '', title)).strip()
    summ = next((b['text'] for b in blocks if b['t'] == 'p'), '')[:90]
    doc = {'id': aid, 'cat': 'tech', 'kind': 'article', 'tcg': tcg, 'title': title, 'subtitle': '科技透明圈・文章', 'date': date,
           'tags': ['科技透明圈', '文章'], 'summary': summ, 'reading_min': max(2, round(len(json.dumps(blocks, ensure_ascii=False)) / 900)),
           'blocks': blocks, 'sources': [], 'status': fm.get('status', 'draft'), 'draft_src': str(md)}
    out = pathlib.Path('site/articles/tech') / f'{aid}.json'
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    ip = pathlib.Path('site/articles/tech/index.json'); idx = json.loads(ip.read_text(encoding='utf-8'))
    item = {k: doc[k] for k in ('id', 'kind', 'tcg', 'title', 'date', 'subtitle', 'summary', 'tags', 'reading_min')}
    idx['articles'] = [item] + [a for a in idx['articles'] if a.get('id') != aid]
    ip.write_text(json.dumps(idx, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(out, title, len(blocks), '區塊')
if __name__ == '__main__':
    main(*sys.argv[1:])
