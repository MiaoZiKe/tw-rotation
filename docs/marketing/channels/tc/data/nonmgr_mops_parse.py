"""把公開資訊觀測站 t100sb15「非擔任主管職務之全時員工薪資資訊」原始 HTML 整理成每公司每年一列。
用法：先用 POST https://mopsov.twse.com.tw/mops/web/ajax_t100sb15
  （encodeURIComponent=1&step=1&firstin=1&TYPEK=sii|otc&RYEAR=108..114&code=）存成 mops/sii114.html 這類檔名，
  再在上一層執行 python3 -I nonmgr_mops_parse.py > out.csv。
注意：107 年度表沒有中位數欄，不能放進 mops/；113 年度起表格多了「變動情形(%)」欄，欄位位置不同。
欄位單位：仟元／人；tech＝1 表示屬科技 8 類產業（W3、W12 輪播稿用，2026-12-02）。
"""
import re,csv,html,glob,os,sys
TECH={'半導體業','電腦及週邊設備業','光電業','通信網路業','電子零組件業','電子通路業','資訊服務業','其他電子業'}
rows={}
for f in sorted(glob.glob('mops/*.html')):
    t,y=re.match(r'(sii|otc)(\d+)',os.path.basename(f)).groups(); y=int(y)
    s=open(f,encoding='utf-8',errors='ignore').read()
    for tr in re.findall(r'<tr[^>]*>(.*?)</tr>',s,re.S):
        d=[html.unescape(re.sub(r'<[^>]+>','',x)).replace('\xa0','').replace(',','').strip() for x in re.findall(r'<td[^>]*>(.*?)</td>',tr,re.S)]
        if len(d)<10 or not re.fullmatch(r'\d{4}[A-Z]?',d[1] or ''): continue
        def f_(x):
            try: return float(x)
            except: return None
        if y>=113: avg,med=f_(d[5]),f_(d[8])
        else: avg,med=f_(d[5]),f_(d[7])
        rows[(d[1],y+1911)]=dict(mkt=t,ind=d[0],code=d[1],name=d[2],year=y+1911,n=f_(d[4]),avg=avg,med=med)
w=csv.DictWriter(sys.stdout,fieldnames=['mkt','ind','code','name','year','n','avg','med','tech'])
w.writeheader()
for r in rows.values(): r['tech']=int(r['ind'] in TECH); w.writerow(r)
