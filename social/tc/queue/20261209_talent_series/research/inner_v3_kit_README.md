# inner_v3_kit 使用說明（給做第 2～4 篇內頁的人）

範例：`inner_v3_ep1.py`（第 1 篇，11 張）。成品：`../ep1_v3/`。先跑一次範例、看 `../ep1_v3/contact_sheet.jpg`，再動手。

## 一、最短流程

```python
import inner_v3_kit as K
pg = K.new_page(idx=2, total=11, ep=2)                 # 頁首自動帶 EP2 /4 膠囊＋「2020 疫情」階段標籤＋頁碼
top = K.page_title(pg, "頁標 ≤14 字", "副標一行，不折行", kicker="先看起因")
K.big_compare(pg, (K.X0, top, K.X1, K.BODY_END), left, right)   # 主體：top～1142
K.conclusion_bar(pg, "結論主句 ≤22 字", "補句 ≤26 字（可省略）")  # 固定 1166～1302
K.save(pg, OUT / "2_xxx.jpg")                           # 先 audit，不過就中止
```
- 封面：`shutil.copyfile(research/cover_v15/epN_cover.jpg, epN_v3/1_cover.jpg)`，不要重畫。
- 一頁一個主訊息：頁標 → 一個主體元件（可上下疊兩個）→ 結論條。
- 主體區要上下疊兩個元件時，自己切 box，中間留 24（例：`mid = top + 470`；上 `(X0, top, X1, mid)`、下 `(X0, mid + 24, X1, BODY_END)`）。

## 二、版面規則（save() 會自動檢查前 5 條）

| # | 規則 | 檢查方式 |
|---|---|---|
| 1 | 元素不可重疊；子元素在父框內；全在畫布內 | `carousel_kit.check` |
| 2 | 字級 ≥30（頁首「待遇透明圈」28 為頻道既有，豁免） | `T()` 斷言＋audit |
| 3 | 一頁數字 ≤6（年份、日期、Q2、第 N 波不算；要強制可在 `T(..., num=0)`） | `count_nums` |
| 4 | 內容在 x 40～1040、y 128～1302 | audit |
| 5 | 頂層區塊（父＝page）上下間距 ≥16 | audit |
| 6 | 只有兩個數字 → `big_compare`／`before_after`，不准畫長條；`bars` 少於 3 項會 raise | 函式內 |
| 7 | 時間軸水平，2～5 節點；超過請拆頁或只留里程碑 | 函式內 |
| 8 | 圖上不放出處框、信心度、免責字；口徑只用短字（推算、預估、單季、承諾） | 人工 |
| 9 | 公司名出現就放 LOGO：`logo_box` 自動找 `logo_src`／`data/logos`／`site/articles/logos` 的 PNG，找不到畫名字標（不重繪） | 函式內 |
| 10 | 不寫因果（用「同期」「之後」）；不評價個股、不給買賣建議 | 人工 |
| 11 | 人才頁放後段；最後一頁 `next_page` 接下一篇 | 人工 |
| 12 | 交件前逐頁看：跑完看 `contact_sheet.jpg`，再全尺寸看至少 3 張 | 人工 |

文字斷行：`wrap` 會自動斷，但中文常斷出單字孤兒；**用 `\n` 手動指定斷點**（例 `"第 3 波稅率\n升到 25%；\n華為列入\n實體清單"`）。超過 max_lines 會 raise，請改稿而不是縮字。

## 三、格線與字級

| 區 | 座標 |
|---|---|
| 頁首 | 0～128（色條、頻道 LOGO、EP 膠囊 x=424、階段標籤、頁碼） |
| 段落標 kicker | y 150～198（30/900 膠囊，可省略） |
| 頁標 64/900、副標 34/500 | 接在 kicker 下；`page_title` 回傳主體起點（有 kicker＋副標時約 362） |
| 主體 | page_title 回傳值 ～ 1142 |
| 結論條 | 1166～1302 |
| 左右邊界 | 40／1040，卡片間距 24，卡圓角 24 |

字級：頁標 64、英雄數字 140～150、主數字 96、次數字 48～56、標籤 36～40、內文 32～34、最小 30。

## 四、色票（RGB，與封面 v15 方案 A 相同）

| 名稱 | RGB | 用途 |
|---|---|---|
| BG | 244,247,252 | 畫布底 |
| WHITE | 255,255,255 | 卡片 |
| INK | 15,23,42 | 標題、主文字 |
| SUB | 71,85,105 | 副標、下降數字 |
| MUTE | 100,116,139 | 單位、註 |
| LINE | 226,232,240 | 框線、格線 |
| BLUE | 31,111,235 | 主色、上升、節點 |
| BLUE_D | 29,78,160 | 日期、階段字 |
| BLUE_L | 232,240,253 | 淺藍卡、結論條、上升卡底 |
| DOWN_L | 238,242,247 | 下降卡底、非當篇 |
| GREY | 148,163,184 | 對照系列、前值 |
| ORANGE | 255,159,28 | EP 膠囊、重點節點、下一篇框、CTA |
| ORANGE_D | 217,119,6 | 強調字（大字才用） |
| MARK | 255,222,173 | 關鍵字淡橘底線 |

不用紅綠；負值不用橘；不用漸層、陰影、發光。

## 五、元件清單

| 函式 | 用途 | 主要參數 |
|---|---|---|
| `new_page(idx, total, ep, era=None)` | 新頁＋頁首（EP 膠囊、階段標籤、頁碼） | ep 1～4 |
| `page_title(pg, title, sub, kicker)` | 頁標＋副標＋段落標，回傳主體 top | title ≤1000px 一行 |
| `conclusion_bar(pg, main, sub)` | 結論條 | main ≤22 字、sub ≤26 字 |
| `era_tag(pg, x, y, text, kind)` | 階段小標／膠囊 | kind：blue、orange、solid、grey、up、down、white；align='c' |
| `timeline_h(pg, box, events)` | 水平時間軸 2～5 節點，上下交錯，卡片同高 | events：date、title、num、logos=[(代號, 名字標)]、key |
| `big_compare(pg, box, left, right)` | 雙數字對比（VS） | dict(label, num, dir='up'/'down', sub) |
| `before_after(pg, box, label, v0, v1, t0, t1, delta)` | 同一對象前後＋箭頭 | v0 灰、v1 藍，delta 橘晶片 |
| `stat_cards(pg, box, cards, cols)` | 數字卡格 ≤6 張 | dict(num, label, note, dir, logo, hero) |
| `two_col(pg, box, left, right)` | 受惠／受害兩欄，每欄 ≤3 項 | dict(head, kind, items=[dict(name, num, note, logo)]) |
| `bars(pg, box, items, unit, highlight, logo)` | 直條（≥3 項） | items：label、value、text、tag |
| `line(pg, box, xlabels, series, ymax)` | 折線（只標點值，不畫 y 軸數字） | series：name、vals（None＝查無）、col、text、hollow、dashed、pos、logo |
| `flow_steps(pg, box, steps)` | 由上而下流程（清單＝同列並排） | dict(tag, title, body, kind) |
| `compare_rows(pg, box, rows, heads)` | 立場並列（美方／中方同色，不選邊） | rows：label、left、right（≤4 列） |
| `logo_row(pg, box, title, moves)` | LOGO＋箭頭＋去處（產線搬遷等） | moves：(代號, 名字標, 公司名, 去處) |
| `logo_box(pg, code, x, y, size, parent, name, label)` | 單一 LOGO／名字標 | 名字標寬度自動加寬 |
| `next_page(pg, ep, q1, q2, next_line, cta, hot)` | 懸念頁：兩行問句＋四階段圖塊＋下一篇 | ep＝本篇號；hot＝橘字片段 |
| `tri`／`arrow_r`／`arrow_d` | 漲跌三角、右箭頭、下箭頭（polygon） | — |
| `T`／`para`／`wrap`／`fit_size` | 文字（含字級斷言與數字計數） | num=0 表示不算數字 |
| `audit(pg)`／`save(pg, path)` | 檢查／檢查通過才存檔 | save 回傳（數字數, 最小字級） |
| `contact_sheet(paths, out)` | 縮圖拼圖 | 每張 360 寬 |

## 六、第 1 篇頁序（可照抄結構）

1 封面 → 2 起因（compare_rows）→ 3 時間軸（timeline_h）→ 4 為何台灣受惠（flow_steps）→ 5 受益最大（big_compare＋stat_cards）→ 6 受惠／受壓產業（two_col＋logo_row）→ 7～9 前後對比 1～3（line、line、stat_cards）→ 10 人才與薪資（bars＋stat_cards）→ 11 懸念（next_page）。

## 七、已知限制

- `site/articles/logos/*.svg` 本環境轉不了 PNG（沒有 cairosvg／rsvg），中芯、華為、中興等目前是名字標；若要官方 LOGO，請先把 PNG 放進 `../logo_src/<代號>.png`，`logo_box` 會自動優先使用。
- `data/logos` 的 PNG 原圖只有 64px，顯示建議 ≤72px。
- `next_page` 會 import `cover_v14_stage`（只讀它的圖示遮罩），請勿刪該檔。
