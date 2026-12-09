"""輪播 B 草稿預覽：9 張 1080x1350 線框圖（非最終設計，未生圖）。"""
import pathlib
L=pathlib.Path(__file__).parent
def bars(rows,mx,unit='%'):
    h=''
    for name,tag,vals in rows:
        h+=f'<div class=row><div class=nm>{name}<small>{tag}</small></div><div class=bx>'
        for v,c,lab in vals:
            h+=f'<div class=b><i style="width:{v/mx*100:.1f}%;background:{c}"></i><span style="color:{"#13233d" if (c=="#9db7e0" or v/mx<0.45) else "#fff"};text-shadow:none;{f"left:calc({v/mx*100:.1f}% + 16px)" if (v/mx<0.45 and c!="#9db7e0") else ""}">{lab}</span></div>'
        h+='</div></div>'
    return h
cards=[]
cards.append(('cover',f'''<div class=tag>2019→2025｜公司財報 vs 非主管平均年薪</div>
<h1 class=big>台積電 6 年<br>多賺 <em>5 倍</em>，<br>員工薪水<br>翻了幾倍？</h1>
<div class=sub>物價・房價・薪水・4 家科技廠對帳</div><img class=logo src="../../../../site/articles/logos/2330.svg">'''))
pts=[98.30,98.07,100,102.95,105.51,107.81,109.60]
xs=[80+i*140 for i in range(7)]; ys=[560-(p-96)*32 for p in pts]
poly=' '.join(f'{x},{y:.0f}' for x,y in zip(xs,ys))
dots=''.join(f'<circle cx={x} cy={y:.0f} r=10 fill="#1f5fbf"/><text x={x} y={y-24:.0f} text-anchor=middle font-size=30>{p}</text><text x={x} y=640 text-anchor=middle font-size=30 fill="#667">{2019+i}</text>' for i,(x,y,p) in enumerate(zip(xs,ys,pts)))
cards.append(('cpi',f'''<h2>6 年，物價漲了 <em>11.5%</em></h2><svg viewBox="0 0 1000 680" class=chart><polyline points="{poly}" fill=none stroke="#1f5fbf" stroke-width="8"/>{dots}</svg>
<p class=note>消費者物價指數年平均（2021＝100）。2022 年起連 3 年漲超過 2%</p>'''))
cards.append(('wage',f'''<h2>薪水漲 14%，<br>扣掉物價只剩 <em>2.5%</em></h2>'''+bars([('名目','每月經常性薪資',[(41883,'#9db7e0','2019　41,883 元'),(47884,'#1f5fbf','2025　47,884 元　+14.3%')]),('實質','扣掉物價後',[(42600,'#9db7e0','2019　約 42,600 元'),(43690,'#1f5fbf','2025　43,690 元　+2.5%')])],50000)+'<p class=note>全體受僱員工（非科技業口徑，當對照）</p>'))
cards.append(('house',f'''<h2>買房要<br>不吃不喝幾年？</h2>'''+bars([('全國','',[(8.79,'#9db7e0','2019　8.79 年'),(9.89,'#c0392b','2025　9.89 年')]),('台北市','',[(14.45,'#9db7e0','2019　14.45 年'),(15.41,'#c0392b','2025　15.41 年')]),('新北市','',[(11.85,'#9db7e0','2019　11.85 年'),(13.03,'#c0392b','2025　13.03 年')])],16)+'<p class=note>房價所得比，兩年都取第 2 季</p>'))
cards.append(('rev',f'''<h2>同一段時間，<br>科技廠長大了幾倍？</h2>'''+bars([('台積電','晶圓代工',[(256,'#1f5fbf','營收 +256%')]),('聯發科','IC 設計',[(142,'#1f5fbf','營收 +142%')]),('廣達','系統廠（伺服器）',[(106,'#1f5fbf','營收 +106%')]),('日月光投控','封測',[(56,'#1f5fbf','營收 +56%')])],280)+'<p class=note>2019→2025 合併營收</p>'))
cards.append(('key',f'''<h2>公司賺的錢 <em>vs</em> 員工的薪水</h2>'''+bars([('台積電','晶圓代工',[(397,'#c0392b','每股盈餘 +397%'),(106,'#1f5fbf','非主管平均年薪 +106%')]),('廣達','系統廠',[(370,'#c0392b','每股盈餘 +370%'),(47,'#1f5fbf','年薪 +47%')]),('聯發科','IC 設計',[(350,'#c0392b','每股盈餘 +350%'),(69,'#1f5fbf','年薪 +69%')]),('日月光投控','封測',[(137,'#c0392b','每股盈餘 +137%'),(34,'#1f5fbf','年薪 +34%')])],420)+'<p class=note>薪水都跑贏物價（+11.5%），但公司跑得更快</p>'))
cards.append(('pay',f'''<h2>同樣在科技業，年薪差 <em>4 倍</em></h2>'''+bars([('聯發科','IC 設計',[(265,'#9db7e0','2019　265 萬'),(447,'#1f5fbf','2025　447 萬')]),('台積電','晶圓代工',[(198,'#9db7e0','2019　198 萬'),(407,'#1f5fbf','2025　407 萬')]),('廣達','系統廠',[(135,'#9db7e0','2019　135 萬'),(198,'#1f5fbf','2025　198 萬')]),('日月光投控','封測',[(76,'#9db7e0','2019　76 萬'),(102,'#1f5fbf','2025　102 萬')])],480)+'<p class=note style="bottom:90px">非主管全時員工平均年薪</p>'))
mp=[(2019,265),(2021,515),(2023,375),(2025,447)]
xs=[120+i*250 for i in range(4)]; ys=[600-v for _,v in mp]
poly=' '.join(f'{x},{y}' for x,y in zip(xs,ys))
dots=''.join(f'<circle cx={x} cy={y} r=12 fill="#1f5fbf"/><text x={x} y={y-28} text-anchor=middle font-size=34>{v} 萬</text><text x={x} y=660 text-anchor=middle font-size=30 fill="#667">{yr}</text>' for (yr,v),x,y in zip(mp,xs,ys))
cards.append(('down',f'''<h2>獎金跟著景氣走，<br>薪水也會<em>往下</em></h2><svg viewBox="0 0 1000 700" class=chart><polyline points="{poly}" fill=none stroke="#1f5fbf" stroke-width="8"/>{dots}<text x=470 y=420 font-size=40 fill="#c0392b">2021→2023　-27%</text></svg>
<p class=note>聯發科非主管平均年薪。年薪有一大塊是員工酬勞，公司少賺就少發</p>'''))
cards.append(('end',f'''<h2>看 offer，<br>先看兩個數字</h2><ol class=list><li>非主管<b>中位數</b><small>不被少數高薪拉高</small></li><li>近 3 年有沒有<b>大起大落</b><small>獎金占比越高，波動越大</small></li></ol>
<p class=sum>6 年下來，科技業薪水跑贏物價，<br>但沒有跑贏公司。</p><div class=cta>留言「對帳」拿 4 家完整數字</div>'''))
css='''*{box-sizing:border-box}body{margin:0;background:#ddd;font-family:"Noto Sans CJK TC","Noto Sans TC",sans-serif}
.card{width:1080px;height:1350px;background:#f7f9fc;margin:20px auto;padding:90px 80px;position:relative;color:#13233d;overflow:hidden}
.pg{position:absolute;right:60px;bottom:40px;font-size:28px;color:#889}.draft{position:absolute;left:60px;bottom:40px;font-size:26px;color:#c0392b}
h1.big{font-size:118px;line-height:1.22;margin:80px 0 50px;font-weight:900}h2{font-size:72px;line-height:1.22;margin:0 0 44px;font-weight:900}
em{font-style:normal;color:#c0392b}.tag{font-size:34px;color:#1f5fbf;font-weight:700}.sub{font-size:44px;color:#456}
.logo{position:absolute;right:80px;bottom:200px;height:110px}
.row{margin:0 0 30px}.nm{font-size:44px;font-weight:800;margin-bottom:14px}.nm small{font-size:30px;color:#667;font-weight:500;margin-left:18px}
.b{position:relative;height:58px;margin:8px 0;background:#e6ebf3;border-radius:8px}.b i{display:block;height:100%;border-radius:8px}.b span{position:absolute;left:20px;top:9px;font-size:34px;font-weight:700;color:#13233d;text-shadow:0 0 6px #fff}
.note{font-size:34px;color:#556;position:absolute;left:80px;right:80px;bottom:110px}.chart{width:100%}
.list{font-size:54px;padding-left:60px}.list li{margin:0 0 40px}.list small{display:block;font-size:34px;color:#667}
.sum{font-size:50px;font-weight:800;line-height:1.4}.cta{position:absolute;left:80px;right:80px;bottom:120px;background:#1f5fbf;color:#fff;font-size:46px;text-align:center;padding:28px;border-radius:16px}'''
html='<!doctype html><meta charset=utf-8><title>輪播 B 草稿預覽</title><style>'+css+'</style>'
for i,(k,c) in enumerate(cards,1):
    html+=f'<div class=card id=p{i}>{c}<div class=draft>草稿線框，非定稿</div><div class=pg>{i}/9</div></div>'
(L/'preview.html').write_text(html,encoding='utf-8')
print(len(cards))
