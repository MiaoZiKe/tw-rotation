# 交接：主機板私訊文章 2027-01-16-tech-mobo（2026-12-04 子聊天室）

| 項目 | 狀態 |
|---|---|
| 文章 | site/articles/tech/2027-01-16-tech-mobo.json 已上 main（92c949b9）；網址 https://liguligu-puipui.com/#article/2027-01-16-tech-mobo（dm_config 兩處指向此網址） |
| 三方審 | art-director 39、finance-content-editor 40、legal-compliance 複核通過；紀錄在 article_review.md |
| 截圖 | docs/marketing/channels/tc/shots/mobo_d.png（桌機 1280）、mobo_m.png（手機 390） |
| LOGO | 2368、4958 沿用站內個股頁官網圖示 64px（SOURCES.md 有記）；官網與共享資源本環境連不上，環境放行後可換高解析 |
| 待辦 | ① Meta 私訊規則照 meta_rules_1231_0117.md 第四節，文章已上線可啟用（需 Andy 在 Meta 後台設定）② Altium／JLCPCB 技術出處、念稿另列 TrendForce／工商時報／iConnect007 本環境連不上，未重新點開，環境放行後補核 ③ 美術小瑕疵：步驟圖圓圈數字與右上徽章重複（渲染器共通樣式，非本篇） |
| 驗收 | 本機 Playwright 截圖：9 個圖區塊、兩張 LOGO 載入、無橫向捲動、無頁面錯誤。`_uitest --only 文章` 在本容器所有文章段（含沒動到的）都逾時爆掉，屬環境問題，未通過、未當成驗收依據 |
