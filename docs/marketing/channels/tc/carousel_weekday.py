# 題材庫依星期分欄：python3 carousel_weekday.py <計畫檔> <節關鍵字> <輸出.md> <輸出.html>
import sys,re,html
src,key,omd,oh=sys.argv[1:5]
L=open(src,encoding='utf-8').read().split('\n')
st=next(i for i,l in enumerate(L) if l.startswith('## ') and key in l)
en=next((i for i in range(st+1,len(L)) if L[i].startswith('## ')),len(L))
DAYS=[('週一','求職攻略','談薪、面試、入行門檻：104 週一投履歷最多'),('週二','差多少','各群薪資軌跡比較題：輪播最佳日'),('週三','薪資排行榜','公司公開薪資數字：自家與外部互動最高日'),('週四','Andy 手寫','不從題材庫排'),('週五','職場真相','離職、調薪、加班、留任'),('週六','學生與入行','選科系、哪裡缺人'),('週日','長期規劃','薪資曲線、天花板、轉換')]
GMAP={'6':'週一','2':'週一','3':'週三','5':'週五','4':'週六','1':'週六','7':'週日'}
pool={d[0]:[] for d in DAYS};g=None;sub=''
for l in L[st+1:en]:
    if l.startswith('### '): g=l[4:5] if l[4:5].isdigit() else None; gname=l[4:]; continue
    if l.startswith('【'): sub=l; continue
    m=re.match(r'- (\d+-\d+) (.*)（(.*?)）$',l)
    if g and m:
        day='週二' if '薪資軌跡' in sub else GMAP[g]
        pool[day].append((m.group(1),m.group(2),gname.split('（')[0]))
md=['# 科技透明圈職涯輪播：題材庫依星期分欄（第十版）','','規則：薪資軌跡小系列全部放週二；其餘依主群放對應星期。Andy 在各欄勾選要發的題目，未勾的留在庫裡。依據見計畫檔「每週發布安排（重新評估）」。','']
for d,n,why in DAYS:
    md.append(f'## {d}｜{n}（{len(pool[d])} 題）'); md.append(f'{why}'); md.append('')
    md+= [f'- [ ] {a} {b}（{c}）' for a,b,c in pool[d]] or ['- 不從題材庫排']; md.append('')
open(omd,'w',encoding='utf-8').write('\n'.join(md))
E=html.escape
h=[f'''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>職涯輪播星期分欄</title><style>
:root{{--bg:#f4f5f7;--card:#fff;--ink:#1f2937;--sub:#6b7280;--line:#e5e7eb;--acc:#2563eb}}*{{box-sizing:border-box}}
body{{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 -apple-system,"PingFang TC","Noto Sans TC",sans-serif}}
.wrap{{max-width:1180px;margin:auto;padding:20px 16px 40px}}h1{{font-size:22px;margin:0 0 4px}}.meta{{color:var(--sub);font-size:13px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px;margin-top:14px}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px}}.card.off{{opacity:.6}}
.card h3{{margin:0;font-size:18px;display:flex;justify-content:space-between;gap:8px}}.card h3 small{{white-space:nowrap;color:var(--sub);font-weight:normal;font-size:13px}}
.why{{color:var(--sub);font-size:13px;margin:2px 0 8px;padding-bottom:8px;border-bottom:1px dashed var(--line)}}
label{{display:flex;gap:8px;padding:4px 0;cursor:pointer}}label .no{{font-weight:bold;min-width:38px}}label .gp{{color:var(--sub);font-size:12px;white-space:nowrap}}
label:has(input:checked){{background:#eff6ff;border-radius:6px}}
#out{{position:sticky;bottom:0;background:#111827;color:#fff;padding:10px 16px;border-radius:12px;margin-top:16px;font-size:14px}}
@media(max-width:640px){{.grid{{grid-template-columns:1fr}}}}
</style><div class="wrap"><h1>題材庫依星期分欄（第十版，118 題）</h1><div class="meta">薪資軌跡小系列放週二，其餘依主群放對應星期；勾選後最下方會列出編號，可直接複製回覆。</div><div class="grid">''']
for d,n,why in DAYS:
    it=pool[d]
    h.append(f'<div class="card{" off" if not it else ""}"><h3>{d}｜{E(n)}<small>{len(it)} 題</small></h3><div class="why">{E(why)}</div>')
    h+= [f'<label><input type="checkbox" data-d="{d}" value="{a}"><span class="no">{a}</span><span style="flex:1">{E(b)}</span><span class="gp">{E(c[2:])}</span></label>' for a,b,c in it] or ['<div class="meta">不從題材庫排</div>']
    h.append('</div>')
h.append('</div><div id="out">勾選的題目會顯示在這裡</div></div><script>document.addEventListener("change",()=>{const r={};document.querySelectorAll("input:checked").forEach(i=>(r[i.dataset.d]=r[i.dataset.d]||[]).push(i.value));const s=Object.entries(r).map(([d,v])=>d+"："+v.join(" ")).join("／");document.getElementById("out").textContent=s||"勾選的題目會顯示在這裡"})</script></html>')
open(oh,'w',encoding='utf-8').write(''.join(h))
print({d:len(v) for d,v in pool.items()})
