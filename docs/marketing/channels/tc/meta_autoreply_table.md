# 科技透明圈：Meta 後台自動回覆提示詞表（IG 留言→私訊＋Threads）

> 2026-12-04 16:45（台北）製表。範圍：系統廠 S-01～S-07、IC 上游主線 1～9、IC 種類 T-1～T-8，共 24 個主題。
> 資料來源：origin/main 的 `social/tc/dm_config.json`、`site/articles/tech/`、`docs/marketing/channels/tc/topic_list_ic_upstream_system_20261204.md`；S-03～S-07 取自分支 `claude/tc-system-s03`～`s07` 的 `dm_config.json`（尚未合併 main）。

## 〇、開設前必讀（三件事）

| # | 事項 | 說明 |
|---|---|---|
| 1 | **⚠️ 會重複私訊** | 站上已經有自己的自動私訊程式（`tc_post.yml` 每 15 分鐘輪詢，讀 `dm_config.json`，含「先追蹤再回好了」門檻）。Meta 後台再開一份同關鍵字的「留言轉私訊」，同一位留言者可能**收到兩則**私訊。兩條路擇一：要用 Meta 後台，就請上級把 `dm_config.json` 的 `ig_dm.enabled` 改 `false`；要留程式，就不必在後台開。這點擋不擋工作：**擋**，開之前要先決定。 |
| 2 | **Threads 沒有官方自動回覆** | 查過的資料都說 Threads App 與 Meta 商務套件**沒有**「留言關鍵字自動回覆」，也不能私訊；現行做法是我們自己的 `scripts/tc_threads_replies.py` 公開回覆「請到 IG 私訊關鍵字」。所以下表 Threads 欄是**給程式用的文字**（已在 `dm_config.json`），後台沒有地方可填。 |
| 3 | **後台關鍵字要一字不差** | 第三方整理的 Meta 說明：關鍵字自動化**分大小寫、要完全相符**，一個自動化**最多 5 個關鍵字**、只能在**電腦版**設定、15 分鐘內你親自回了就不送。英文關鍵字（例 MCU）大小寫各列一次。（這幾點出自第三方轉述 Meta 說明，非 Meta 原頁，信心中） |

狀態符號：✅ 可開｜🕒 上線後才生效（文章還沒上 main，連結點了會找不到）｜⚖️ 法遵待審，先別開｜🆕 新訂（關鍵字、文章代號是照現有慣例新訂，還沒擬稿）。

## 一、IG 後台逐格設定（每個主題做一次）

> 畫面我沒辦法親眼看（容器打不開 Meta 後台），以下欄位名稱來自網路教學與 Meta 說明的轉述；**實際按鈕名稱以你畫面為準，第一次設定時請截圖給我，我逐格對照後改這份表。**

| 步驟 | 連結 | 點哪裡／填什麼 |
|---|---|---|
| 1 | <https://business.facebook.com/latest/inbox/automations> | 用電腦開，左上確認帳號是「科技透明圈」（IG @tech_01010909 那個商家）。 |
| 2 | 同上 | 點 **Create automation**（建立自動化）或 **+ 新增**；範本選 **Comment to message**（留言轉私訊）。若沒看到這個範本，截圖給我，先別選別的。 |
| 3 | 同上 | **平台／Platform**：只勾 **Instagram**（Facebook 不用勾）。 |
| 4 | 同上 | **貼文／Posts**：選「特定貼文」，挑該主題的影片；影片還沒發就**先不要建**（下表標 🕒 的）。 |
| 5 | 同上 | **關鍵字／Keywords**：填下表「留言關鍵字」欄，一格一個，最多 5 個。 |
| 6 | 同上 | **公開回覆留言**（若有這格）：填下表「IG 公開回覆」欄；沒有這格就不用動。 |
| 7 | 同上 | **私訊內容／Message**：整段貼上下表「私訊回覆內容」欄（含網址）。 |
| 8 | 同上 | **按鈕／Buttons、延遲、其他選項**：不用動。 |
| 9 | 同上 | 名稱：填「主題代號」欄（例 `system_overview`），方便之後找。按 **Save／儲存**，再按 **Turn on／開啟**。 |
| 10 | 用另一個帳號到該影片留言關鍵字 | 15 分鐘內收到私訊＝成功；回我「代號＋收到／沒收到」＋截圖。 |

## 二、提示詞表

固定格式（照 `dm_config.json` 已過法遵的措辭）：
- 私訊：`謝謝留言！「標題」完整解說放在這：網址`
- IG 公開回覆：`已經將「標題」完整內容私訊您囉!~`
- Threads（程式用）：`「標題」完整內容請到 IG @tech_01010909 私訊「第一個關鍵字」，馬上傳給您!~`

### 系統廠 S-01～S-07

| 集 | 主題代號 | 留言關鍵字 | 私訊回覆內容 | 狀態 |
|---|---|---|---|---|
| S-01 | system_overview | 系統廠 | 謝謝留言！「系統廠總覽：晶片做好後，誰把它組成手機和筆電」完整解說放在這：https://liguligu-puipui.com/#article/2027-01-16-tech-system-overview | ✅ 文章已上 main（註 1） |
| S-02 | system_refdesign | 參考設計 | 謝謝留言！「參考設計：AI 伺服器能自由設計嗎」完整解說放在這：https://liguligu-puipui.com/#article/2027-01-17-tech-system-refdesign | ✅ 文章已上 main（註 1） |
| S-03 | system_l6 | 準系統 | 謝謝留言！「準系統：AI 伺服器第一步，為什麼先不裝處理器」完整解說放在這：https://liguligu-puipui.com/#article/2027-01-18-tech-system-l6 | ⚖️🕒 |
| S-04 | system_l10 | 開機測試 | 謝謝留言！「開機測試：零件裝好能直接送機房嗎」完整解說放在這：https://liguligu-puipui.com/#article/2027-01-19-tech-system-l10 | ⚖️🕒 |
| S-05 | system_rack | 整櫃 | 謝謝留言！「整櫃：一台台都測過了，為什麼整櫃還要再測一次」完整解說放在這：https://liguligu-puipui.com/#article/2027-01-20-tech-system-rack | ⚖️🕒 |
| S-06 | system_sites | 組裝地點 | 謝謝留言！「組裝地點：AI 伺服器都在台灣組嗎」完整解說放在這：https://liguligu-puipui.com/#article/2027-01-21-tech-system-sites | ⚖️🕒 |
| S-07 | system_compare | 訂製西裝 | 謝謝留言！「組一台筆電和組一櫃 AI 伺服器，差在哪」完整解說放在這：https://liguligu-puipui.com/#article/2027-01-22-tech-system-compare | ⚖️🕒 |

註 1：已核對（12-04 16:50）：兩集念稿＋文案、私訊文章法遵都「有條件通過、必改已改」（各集 `post.md`「法遵」段＋`legal_article.md`），文章已上 main，`legal_pending_note` 已補一致。發文前仍待核：S-01 廣達早期業務原文。
註 2：S-03～S-07 文章只在各自分支，合併 main 前連結打不開；分支上的 `legal_pending` 仍列著（交接 `handoff_20261204d.md` 說四集法遵已過但要照精選文新標準重改），以清單為準標⚖️。

### IC 上游主線 1～9（全部🆕新訂、尚未擬稿、無文章）

文章代號不帶日期（例 `tech-ic-flow`），網址現在就固定，不必等排日期。

| 集 | 主題代號（新訂） | 留言關鍵字（新訂） | 私訊回覆內容 | 狀態 |
|---|---|---|---|---|
| 1 | ic_flow | 晶片流程 | 謝謝留言！「一顆晶片從想法到量產，要過哪幾關」完整解說放在這：https://liguligu-puipui.com/#article/tech-ic-flow | 🆕🕒⚖️ |
| 2 | ic_spec | 規格書 | 謝謝留言！「想清楚要做什麼：晶片的規格書」完整解說放在這：https://liguligu-puipui.com/#article/tech-ic-spec | 🆕🕒⚖️ |
| 3 | ic_arch | 電路藍圖 | 謝謝留言！「畫藍圖：先分區，再用文字寫出電路，常用的買現成」完整解說放在這：https://liguligu-puipui.com/#article/tech-ic-arch | 🆕🕒⚖️ |
| 4 | ic_verify | 晶片校對（保留「驗證」） | 謝謝留言！「反覆檢查：設計最花時間的一關」完整解說放在這：https://liguligu-puipui.com/#article/tech-ic-verify | 🆕🕒⚖️ |
| 5 | ic_layout | 晶片排線（保留「拉線」） | 謝謝留言！「把藍圖排成電路圖：擺位置、拉線」完整解說放在這：https://liguligu-puipui.com/#article/tech-ic-layout | 🆕🕒⚖️ |
| 6 | ic_signoff | 驗屋 | 謝謝留言！「交件前最後驗收：驗屋，順便預留體檢孔」完整解說放在這：https://liguligu-puipui.com/#article/tech-ic-signoff | 🆕🕒⚖️ |
| 7 | ic_tapeout | 投片 | 謝謝留言！「交件給晶圓廠：投片、做光罩，小公司怎麼拼團分攤」完整解說放在這：https://liguligu-puipui.com/#article/tech-ic-tapeout | 🆕🕒⚖️ |
| 8 | ic_bringup | 改版（保留「點亮」） | 謝謝留言！「第一批晶片回來，會直接量產嗎？點亮、除錯、改版」完整解說放在這：https://liguligu-puipui.com/#article/tech-ic-bringup | 🆕🕒⚖️ |
| 9 | ic_massprod | 統包（保留「量產」） | 謝謝留言！「過關之後，怎麼大量生產？放行量產與設計服務統包」完整解說放在這：https://liguligu-puipui.com/#article/tech-ic-mass | 🆕🕒⚖️ |

### IC 種類 T-1～T-8（全部🆕新訂、尚未擬稿、無文章）

| 集 | 主題代號（新訂） | 留言關鍵字（新訂） | 私訊回覆內容 | 狀態 |
|---|---|---|---|---|
| T-1 | ictype_soc | 手機晶片 | 謝謝留言！「手機的大腦：一顆晶片塞進整支手機」完整解說放在這：https://liguligu-puipui.com/#article/tech-ictype-soc | 🆕🕒⚖️ |
| T-2 | type_ai（原 ictype_gpu，12-11 隨佇列 20270204_type_ai 改名） | AI晶片 | 謝謝留言！「AI 為什麼用顯示卡晶片：同時做幾千件小事」完整解說放在這：https://liguligu-puipui.com/#article/tech-ictype-gpu | 🆕🕒⚖️ |
| T-3 | type_power（原 ictype_pmic，12-11 隨佇列 20270205_type_power 改名） | 電源晶片 | 謝謝留言！「把一路電分成各零件要的電壓」完整解說放在這：https://liguligu-puipui.com/#article/2027-02-05-tech-ictype-pmic | 🆕🕒⚖️ |
| T-4 | type_mcu（原 ictype_mcu，12-11 隨佇列 20270206_type_mcu 改名） | MCU、mcu、微控制器 | 謝謝留言！「家電裡的小電腦」完整解說放在這：https://liguligu-puipui.com/#article/2027-02-06-tech-ictype-mcu | 🆕🕒⚖️ |
| T-5 | ictype_ddi | 驅動晶片 | 謝謝留言！「螢幕背後的指揮」完整解說放在這：https://liguligu-puipui.com/#article/tech-ictype-ddi | 🆕🕒⚖️ |
| T-6 | ictype_net | 網通晶片 | 謝謝留言！「讓裝置互相講話：上網和傳輸用的晶片」完整解說放在這：https://liguligu-puipui.com/#article/tech-ictype-net | 🆕🕒⚖️ |
| T-7 | ictype_sensor | 感測晶片 | 謝謝留言！「讓機器看得到、摸得到：影像感測與觸控晶片」完整解說放在這：https://liguligu-puipui.com/#article/tech-ictype-sensor | 🆕🕒⚖️ |
| T-8 | ictype_ssd | 硬碟控制 | 謝謝留言！「固態硬碟裡的管理員」完整解說放在這：https://liguligu-puipui.com/#article/tech-ictype-ssd | 🆕🕒⚖️ |

新訂關鍵字原則：避開已用過的字（「流程」已給晶圓流程、「光罩」已給光罩-1、「設計公司」已給上游總覽、「代工」已給晶圓代工），取題名最白話的 2～4 字；程式端用「包含」比對，不能是別篇關鍵字的一部分（例：不用「晶片」單字）。標題取自選題清單第二版的白話題名（去掉括號術語），擬稿後以定稿標題替換。新訂 17 題都還沒有文案，自然也沒過法遵，所以一併標⚖️。

## 三、摘要

| 項目 | 數量 |
|---|---|
| 主題總數 | 24（系統廠 7＋IC 上游 9＋IC 種類 8） |
| 現在可開 | 2（S-01、S-02，法遵已核對通過） |
| 新訂（關鍵字＋代號照慣例新訂） | 17（IC 上游 1～9、T-1～T-8） |
| 法遵待審，先別開 | 22（S-03～S-07 這 5 集在 `legal_pending`；新訂 17 集尚未擬稿、未送審） |
| 上線後才生效 | 22（同上，文章不在 main） |

## 四、查過的資料（Meta 介面）

查了 5 組關鍵字（英文「Meta Business Suite Instagram automations comment keyword send DM」、中文「Meta Business Suite 自動化 Instagram 留言 關鍵字 自動私訊」、「Threads automatic reply comment keyword」、「comment to message automation」、「Instagram 自動化 留言 傳訊息 專業主控板」）。Meta 官方說明頁沒被搜到，以下都是第三方轉述，信心中：
- Planoly：<https://www.planoly.com/blog/free-instagram-comment-to-dm-meta-business-suite>（留言轉私訊範本、最多 5 關鍵字、分大小寫、15 分鐘、只限電腦版）
- Omnichat：<https://blog.omnichat.ai/tw/instagram-automation-tw/>（商務套件內建自訂關鍵字等基本自動回覆）
- respond.io：<https://respond.io/tw/blog/instagram-auto-reply>
- Wati：<https://support.wati.io/zh-TW/articles/14321671>（需專業帳號；多規則同時符合會重複送）
- elev8or：<https://www.elev8or.io/blog/engage/threads-auto-reply>（Threads 沒有內建自動回覆、沒有私訊端點）
