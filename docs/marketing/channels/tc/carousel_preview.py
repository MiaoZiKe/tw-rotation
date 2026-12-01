# 輪播主題庫卡片預覽：python3 carousel_preview.py <計畫檔> <節標題關鍵字，如 第九版> <輸出.html>
import sys,re,html
src,key,out=sys.argv[1:4]
L=open(src,encoding='utf-8').read().split('\n')
st=next(i for i,l in enumerate(L) if l.startswith('## ') and key in l)
en=next((i for i in range(st+1,len(L)) if L[i].startswith('## ')),len(L))
intro=[];ana=[];groups=[];mode='i'
for l in L[st+1:en]:
    if l.startswith('### ') and '分析' in l: mode='a'; continue
    if l.startswith('### '): mode='g'; groups.append([l[4:],[]]); continue
    if mode=='i' and l.strip(): intro.append(l)
    elif mode=='a' and l.startswith('- '): ana.append(l[2:])
    elif mode=='g':
        if l.startswith('【'): groups[-1][1].append(('s',l.strip('【】')))
        else:
            m=re.match(r'- (\d+-\d+) (.*)（(.*?)）$',l)
            if m: groups[-1][1].append(('t',)+m.groups())
            elif l.startswith('|') and '---' not in l: groups[-1][1].append(('r',[c.strip() for c in l.strip('|').split('|')]))
            elif l.strip() and not l.startswith('|'): groups[-1][1].append(('p',l))
def tag(t):
    if t=='新增': return 'new','新增・未查證'
    if '選定' in t: return 'keep','留・上版選定'
    if t=='合併': return 'merge','合併'
    return 'keep','留'
n=sum(1 for g in groups for x in g[1] if x[0]=='t')
cnt={'new':0,'keep':0,'merge':0}
for g in groups:
    for x in g[1]:
        if x[0]=='t': cnt[tag(x[3])[0]]+=1
E=html.escape
h=[f'''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>職涯輪播主題庫</title><style>
:root{{--bg:#f4f5f7;--card:#fff;--ink:#1f2937;--sub:#6b7280;--line:#e5e7eb;--keep:#2563eb;--merge:#7c3aed;--new:#ea580c}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 -apple-system,"PingFang TC","Noto Sans TC",sans-serif}}
.wrap{{max-width:1180px;margin:auto;padding:20px 16px 40px}}h1{{font-size:22px;margin:0 0 4px}}.meta{{color:var(--sub);font-size:13px}}
.legend{{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}}.pill{{display:inline-block;font-size:12px;line-height:1;padding:4px 8px;border-radius:999px;color:#fff;white-space:nowrap}}
.keep{{background:var(--keep)}}.merge{{background:var(--merge)}}.new{{background:var(--new)}}
.ana{{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--keep);border-radius:12px;padding:12px 16px;margin:12px 0 18px}}.ana h2{{font-size:16px;margin:0 0 6px}}.ana li{{margin:3px 0}}.sch{{border-left-color:var(--new);overflow-x:auto}}.sch table{{border-collapse:collapse;width:100%;font-size:14px;margin:6px 0 10px}}.sch th,.sch td{{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}}.sch th{{background:#f9fafb;white-space:nowrap}}.sch td:first-child{{white-space:nowrap;font-weight:bold}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;box-shadow:0 1px 2px rgba(0,0,0,.04)}}
.card h3{{margin:0 0 8px;font-size:17px;display:flex;justify-content:space-between;gap:8px}}.card h3 small{{white-space:nowrap;color:var(--sub);font-weight:normal;font-size:13px}}
.sub{{font-size:12px;font-weight:bold;color:var(--sub);margin:12px 0 4px;padding-top:8px;border-top:1px dashed var(--line)}}.sub:first-of-type{{border-top:0;padding-top:0}}
.sub.hl{{color:var(--new)}}.row{{display:flex;align-items:flex-start;gap:8px;padding:4px 0}}.no{{font-weight:bold;min-width:38px;color:var(--ink)}}.tt{{flex:1}}
.row.isnew{{background:#fff7ed;margin:0 -8px;padding:4px 8px;border-radius:6px}}
@media(max-width:640px){{.grid{{grid-template-columns:1fr}}}}
</style><div class="wrap"><h1>{E(L[st][3:])}</h1><div class="meta">共 {n} 篇：留 {cnt["keep"]}｜合併 {cnt["merge"]}｜新增 {cnt["new"]}</div>
<div class="legend"><span class="pill keep">留</span><span class="pill merge">合併</span><span class="pill new">新增・未查證</span></div>''']
if intro: h.append('<p class="meta">'+E(''.join(intro))+'</p>')
if ana: h.append('<div class="ana"><h2>為什麼這樣選（分析）</h2><ul>'+''.join(f'<li>{E(a)}</li>' for a in ana)+'</ul></div>')
h.append('<div class="grid">')
sched=[g for g in groups if not any(x[0]=='t' for x in g[1])]
groups=[g for g in groups if g not in sched]
for g,items in sched:
    h.append(f'<div class="ana sch"><h2>{E(g)}</h2>');tb=False
    for x in items:
        if x[0]=='r':
            if not tb: h.append('<table>'); tb=True; h.append('<tr>'+''.join(f'<th>{E(c)}</th>' for c in x[1])+'</tr>'); continue
            h.append('<tr>'+''.join(f'<td>{E(c)}</td>' for c in x[1])+'</tr>')
        else:
            if tb: h.append('</table>'); tb=False
            if x[0]=='p': h.append(f'<p>{E(x[1])}</p>')
    if tb: h.append('</table>')
    h.append('</div>')
for g,items in groups:
    k=sum(1 for x in items if x[0]=='t')
    h.append(f'<div class="card"><h3>{E(g)}<small>{k} 篇</small></h3>')
    for x in items:
        if x[0]=='s': h.append(f'<div class="sub{" hl" if "新增" in x[1] else ""}">【{E(x[1])}】</div>')
        else:
            c,lab=tag(x[3]); h.append(f'<div class="row{" isnew" if c=="new" else ""}"><span class="no">{x[1]}</span><span class="tt">{E(x[2])}</span><span class="pill {c}">{lab}</span></div>')
    h.append('</div>')
h.append('</div></div></html>')
open(out,'w',encoding='utf-8').write(''.join(h));print(n,cnt)
