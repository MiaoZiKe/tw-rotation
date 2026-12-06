# P-1205-D3「點詞即懂」前置盤點（2026-12-06）

說明：提案原文 `docs/feature_proposals/weekly_2026-12-05_design.md` 在 repo 內找不到（目錄只有 W45 與 1107 檔），本盤點依任務敘述撰寫，採用前請對一次原文。

## 一、既有術語說明機制

| 檔案:行號 | 機制 | 涵蓋 | 全站共用？ |
|---|---|---|---|
| site/app.js:10526 `const HOW = {…}` | 標題旁「?」鈕（`.howbtn.pop`＋`data-how`），點開 `#howPop` 浮層（app.js:10796 `howPop`）；內容是整張圖的「怎麼看」 | 約 20 個鍵：bump、rot、rotm、ovflow、mkt、heat、mktdist、ovs-*、watch、themeov、m3、cand、breadth、inst、trust、theme、sankey、conc | 資金流向／總覽共用 |
| site/industry.js:6603 `hq(key,title)`、8487 `how=[key,問句,條列]` | 同一顆「?」＋ `howtxt` 盒；個股頁法人、資券表、當沖率（7133–7140）等 | 以「圖」為單位，詞散在條列句裡 | 否（industry.js 內部，但沿用 app.js 的 howPop） |
| site/futpages.js:213 `HOW`、site/bigsmall.js:136 `HOW`、digest.js:193 `HOWTXT`、eventstudy.js:73 `HOW_FINE` | 各頁自帶「怎麼看」文字 | 各頁自己的圖 | 否 |
| site/explore.js:146 `how:` 等 | 選股卡的「i」浮層，只寫篩選條件（Andy 10-05 要求精簡） | 殖利率、各策略條件 | 否 |
| site/app.js:390、earnings.js:444 等 `srcinfo` ⓘ | 出處小圖示，滑過顯示出處，與術語無關 | 出處 | 全站共用，但不是術語 |
| site/app.js:15731 `data-tip` 小走勢提示框、admin.js:959 `tp()` | 資料點提示／後台提示 | 數值，不是名詞 | 否 |
| site/articles.js:2321 `case 'term'` | 文章內「名詞解釋」框（`.aterm`，`{k,v}` 清單） | 每篇文章自帶，內容寫在文章資料裡 | 只在文章頁 |
| site/legal.js:321 `TERMS_REV` | 「使用條款」版本號，**不是術語字典** | 無 | 不相關 |

`grep -n "TERMS\|glossary" site/*.js`：沒有任何名詞字典。法務用語與術語無關。

## 二、結論與建議

1. **站上沒有可合併的術語字典**。現有說明都是「以圖為單位的怎麼看」，沒有「以詞為單位」的資料，也沒有可重用的字典。articles.js 的 `term` 框是文章內嵌，資料量小且各篇不同，不適合當全站來源。
2. **建議新建 `site/glossary.js`**：匯出 `{id, term, aliases, plain, onsite, page}` 陣列（直接用 `d3_terms.json`），元件負責掃描與小卡。資料可日後再擴，建議維持純資料檔、與元件邏輯分開，方便檢核。
3. **既有「?」全部保留**。分工：「?」講整張圖怎麼讀；小卡只補單一名詞。小卡可在「?」浮層與文章內文裡也生效（`#howPop` 內文最適合，因為術語最密）。
4. **重用現成的浮層慣例**：小卡跟 `howPop` 同一套 Esc／點背景關閉與焦點規則（app.js:1314–1333 已有「浮層開著時 Esc 只關浮層」判斷），不要另做一套。
5. **掃描範圍要排除**：表頭按鈕、輸入框、圖表 canvas／SVG 文字、已經是連結或按鈕的字、`.howbtn` 本身；否則會破壞點擊與排序。建議只掃 `.howtxt`、`#howPop`、`.note`、`.hint`、文章 `.artbody`，其餘表頭／欄位名稱改用明確的 `data-term="pe"` 標註。
6. **發現的名稱不一致**：站上圖寫「掃蕩」、燈號寫「假跌破」（同一件事），小卡以「掃蕩（假跌破）」一詞兩別名收錄，避免再次分叉。另外殖利率有兩種口徑：個股頁「近四次現金股利 ÷ 股價」（industry.js:7062、peerval.js:69）、選股頁「近 12 個月現金股利 ÷ 目前股價」（explore.js:146）、ETF 頁「年配息 ÷ 最新收盤」（etfpage.js:1622），小卡 `onsite` 已寫明，建議之後統一或在小卡明列。

## 三、詞表

共 55 詞，見 `d3_terms.json`。已逐詞 grep 確認畫面或程式文字真的出現；初稿的「ETF 折溢價」「ETF 內扣」整站 0 筆，已刪除。「融資使用率」「配息率」「ATR」「週轉率」「營業利益率」整站 0 筆，故未收錄，等畫面真的出現再補。

## 四、待核對

- `onsite` 的「哪一頁哪張圖」是依程式碼文字寫的，沒有開網頁截圖比對；frontend-ui 接手前請逐條對畫面。
- 「千張大戶／散戶 ≤10 張」口徑取自程式註解；「布林通道」「MA」疊加位置是依 chart.js 判斷，沒查證預設是否顯示。
- VIX：fearcard.js 註明畫面主名稱刻意不用「VIX」，但有一行「美股 VIX」；小卡是否要對外標示 VIX 請留意商標註記。
- 詞義白話句只涉及定義與看法，無買賣建議；指標算法（KD 9,3,3、RSI Wilder、DIF/MACD/OSC）依站上口徑，算法有疑問請問 smc-technical。
