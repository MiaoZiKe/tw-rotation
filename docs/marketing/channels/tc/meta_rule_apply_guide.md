# 科技透明圈：IG 留言私訊規則套用＋手動補私訊（逐格步驟）

> 2026-12-08 起草。起因：Andy 12-08 問「為什麼最新發的文章底下人留言，我卻沒有傳私訊給他」。
> 原因：IG 私訊自 11-23 改由 Meta Business Suite「留言以傳送訊息給」規則負責（`social/tc/dm_config.json` 的 `ig_dm.public_fallback: false`）；12-08 光阻第二篇發出後沒人去 Business Suite 套用「科技-顯影」，程式端（`scripts/tc_ig_dm.py`）因系統用戶權杖看不到 IG 連結的粉絲專頁，每次安靜跳過（run 48056797130），兩邊都沒接。
> 避免機制：`tc_comments.yml` 每次跑 `scripts/tc_meta_rules_check.py`，發文超過 1 小時沒在 `social/tc/meta_rules_applied.json` 登記套用 → 輸出 ⚠️ 並開 issue「⚠️ 頻道② IG 私訊規則未套用：<代號>」；`tc_ig_dm.py` 讀到含關鍵字卻沒人接的留言 → 黃燈寫明原因（只記則數）。lessons #154。
> 畫面我看不到（容器打不開 Meta 後台），按鈕名稱來自 repo 既有文件（`meta_rules_1203_1211.md`、`meta_rules_1231_0117.md`、`meta_autoreply_table.md`）與網路教學轉述；**實際以你畫面為準，對不上請截圖給我，我逐格改這份。**

## 第一節：把「科技-顯影」套到 12/8 光阻第二篇，並補私訊

### 1-1 套用規則

| 步驟 | 連結 | 點哪裡／填什麼 |
|---|---|---|
| 1 | <https://business.facebook.com/latest/home> | 用**電腦**開。左上確認帳號是「科技透明圈」（IG @tech_01010909）；不是就點左上帳號名切換。 |
| 2 | <https://business.facebook.com/latest/inbox/automations> | 左側「收件匣」→ 右上「自動化」（直連就是這個網址；打不開走步驟 1 那條路）。 |
| 3 | 同上 | 清單找規則名稱「**科技-顯影**」。**有**→點它的「編輯」，跳到步驟 5。**沒有**→步驟 4 新建。 |
| 4 | 同上 | 點「建立自動化／+ 新增」，範本選「**留言以傳送訊息給**」（英文畫面是 Comment to message）。沒看到這個範本就截圖給我，先別選別的。 |
| 5 | 同上 | 下表逐格填。 |

| 欄位 | 填什麼 |
|---|---|
| 規則名稱 | `科技-顯影` |
| 平台 | 只勾 **Instagram**（Facebook 不用勾） |
| 觸發 | 有人在你的貼文留言 |
| 套用貼文 | 「特定貼文」→ 只選 **12/8（二）18:05 發的「光阻-2，塗上去、洗出來的機器」影片**（<https://www.instagram.com/reel/Dgrv827B0g3/>）。**不要**選「所有貼文」 |
| 關鍵字 | `顯影`（一格一個） |
| 公開回覆留言 | `已經將「塗佈顯影機：塗上去、洗出來的機器」完整內容私訊您囉!~` |
| 私訊內容 | 下面整段貼上（`meta_rules_1203_1211.md` 的範本，已換好主題與連結） |
| 按鈕、延遲、其他選項 | 不用動 |

私訊內容（整段複製）：

```
Hi 您好～👋

歡迎來到「科技透明圈」🔍
這裡以科技產業鏈介紹為主，用直白的動畫把抽象的內容變得簡單明瞭 🎬
也會不定期分享科技業的待遇 💼

有想了解的主題，或想打聽的公司嗎？
歡迎你當圓圈開口的那個點 ⭕，一起打造科技透明圈 🙌

📘「塗佈顯影機：塗上去、洗出來的機器」完整圖解在這：
https://liguligu-puipui.com/#article/2026-12-08-tech-resist2
```

| 步驟 | 連結 | 點哪裡／填什麼 |
|---|---|---|
| 6 | 同上 | 按「儲存」，再把開關切到「**開啟**」。清單上「科技-顯影」狀態要顯示已啟用。 |
| 7 | <https://www.instagram.com/reel/Dgrv827B0g3/> | 用**另一個** IG 帳號在這支影片留言「顯影」；15 分鐘內收到私訊＝成功。回我「顯影 收到／沒收到」＋截圖。 |
| 8 | （告訴我就好） | 回我「顯影已套用＋幾點套的」，我把 `social/tc/meta_rules_applied.json` 這篇改 `applied: true`、填 `applied_at`，issue 會在下一輪自動關。你自己改也可以：GitHub 開 <https://github.com/MiaoZiKe/tw-rotation/edit/main/social/tc/meta_rules_applied.json>，`20261208_resist2` 那段 `"applied": false` 改 `true`、`"applied_at": null` 改 `"2026-12-08T21:30+08:00"`（換成實際時間）、`"by": null` 改 `"Andy"`，其他不用動，按 Commit。 |

### 1-2 手動補私訊給套用前已留言的人

規則**不會回頭處理**套用前的留言，所以套用前留「顯影」的人要手動補。

**名單：程式讀不到，要在 IG 上看**（原因：① 12-08 那幾輪 `tc_ig_dm.py` 在讀留言之前就安靜跳過，log 裡沒有任何這篇的留言資料；② 讀得到時 log 也只記則數、不記帳號（repo 公開、log 公開，帳號不能寫進去）；③ 容器裡沒有 IG 權杖，不能自己去讀）。這次修完後，程式每輪會在 log 寫「這篇有幾則含『顯影』的留言沒人接」，則數可以對照。
**12-08 22:07 試跑結果（run 48077692598）**：這篇平台計數 11 則、API 讀到 6 則，其中 **4 則含「顯影」、都沒人私訊**（API 讀不到的 5 則可能是回覆串或被隱藏的留言，請在 IG 上一起看）。

| 步驟 | 連結 | 點哪裡／填什麼 |
|---|---|---|
| 1 | <https://www.instagram.com/reel/Dgrv827B0g3/> | 打開影片留言區，找**有「顯影」兩個字**的留言，記下帳號（只要套用規則前留的；套用後留的規則會自己處理）。 |
| 2 | <https://business.facebook.com/latest/inbox/all> | 或用 Business Suite 收件匣：左側「收件匣」→ 上方「Instagram 留言」分頁，找這支影片的留言，可以直接對那則留言點「**私下回覆**」（Private reply；每則留言只能私回 1 次、限留言後 7 天內）。 |
| 3 | 同上 | 私訊內容貼 1-1 那段「私訊內容」整段。 |
| 4 | 同上 | 公開回覆那則留言（可選）：`已經將「塗佈顯影機：塗上去、洗出來的機器」完整內容私訊您囉!~` |
| 5 | （告訴我就好） | 回我「補了幾位」，我記進帳本。 |

### 1-3 接下來三篇（12/9 起）要套的規則

規則內容（主題、連結、私訊範本）都在 `docs/marketing/channels/tc/meta_rules_1203_1211.md` 第 7～9 條；登記檔 `social/tc/meta_rules_applied.json` 已先寫好「未套用」。**影片發出後才會出現在「套用貼文」清單**，發文當天發出後 1 小時內要套好，否則程式會亮 ⚠️ 並開 issue。

| 發文時間（台北） | 稿件 | 規則名稱 | 關鍵字 | 主題 | 連結 |
|---|---|---|---|---|---|
| 12/9（三）17:00 | `social/tc/queue/20261209_asml` | 科技-ASML | `ASML` | 曝光機：全世界只有一家做得出最先進的 | https://liguligu-puipui.com/#article/2026-12-09-tech-asml |
| 12/10（四）18:00 | `social/tc/queue/20261210_amat` | 科技-應材 | `應材` | 薄膜誰來鋪：應用材料的集群機台 | https://liguligu-puipui.com/#article/2026-12-10-tech-amat |
| 12/11（五）17:00 | `social/tc/queue/20261211_lam` | 科技-科林 | `科林` | 蝕刻機：怎麼把多的刻掉，又直又深 | https://liguligu-puipui.com/#article/2026-12-11-tech-lam |

注意：
- `meta_rules_1203_1211.md` 寫 12/9、12/11 是 18:00，但稿件 `post.md` 的 `scheduled_at` 是 **17:00**（lessons #124 單雙日輪替），以稿件為準。
- 關鍵字「ASML」是英文：第三方轉述 Meta 說明稱關鍵字分大小寫（信心中），建議同一條規則再加 `asml`、`Asml` 兩格（一條最多 5 個）。
- 下一篇之後（12/12 東京威力 `東京威力` 起）`meta_rules_1203_1211.md` 沒列，要另擬規則表。

## 第二節：讓程式自己能發 IG 私訊（⚠️ 屬授權，由 Andy 決定）

> 這節只是評估與步驟，**不會自動做**。涉及 Meta 後台授權與權杖，照規則要 Andy 拍板。
> 好處：不用每篇手動去 Business Suite 套規則，也不會再漏；程式本來就寫好兩段式私訊（`scripts/tc_ig_dm.py`，權杖一看得到連結的粉絲專頁就自動改走私訊）。
> 代價：接通後要先關掉 Business Suite 的規則（或把程式關掉），否則同一則留言會收到兩則私訊；一般網友要收得到，App 還要過 Advanced Access（App Review，資料在 `docs/marketing/channels/tc/app_review/`），開發模式只對 App 有角色的帳號有效（信心：中）。

### 2-1 需要的授權（查 repo 既有文件＋Meta 官方文件確認）

| 路 | 需要什麼 | 依據 |
|---|---|---|
| A. 粉絲專頁＋專頁權杖（沿用現在的 EAA 系統用戶權杖這條） | IG 專業帳號 @tech_01010909 **連結**到 Facebook 粉絲專頁；系統用戶「指派資產」加該粉專（要有「訊息」任務）；權限 `pages_show_list`、`pages_read_engagement`、`pages_manage_metadata`、`pages_messaging`、`instagram_manage_messages`、`instagram_manage_comments`、`instagram_basic` | `docs/marketing/channels/tc/autopost.md`「IG 私訊要接通還差什麼」A 路；Meta 官方：Private Replies 走 Facebook 登入要 `instagram_manage_comments`＋`pages_messaging`，用連結 IG 的粉專權杖、由有 MESSAGING 任務的人產生 |
| B. Instagram 登入版權杖（IGAA 開頭，不需要粉專） | App 的 Instagram 使用案例用 @tech_01010909 產生權杖，勾 `instagram_business_basic`、`instagram_business_manage_messages`、`instagram_business_manage_comments` | `autopost.md` B 路；Meta 官方：Instagram 登入版私訊用 `instagram_business_basic`＋`instagram_business_manage_messages` |

**目前狀況**：頻道② 已經有 Facebook 粉專在發 Reels（`social/tc/fb.json`，權杖在 Secret `TECH_FB_PAGE_TOKEN`），所以 A 路的「建粉專」可能已完成，剩下要確認 IG 是否已連結到這個粉專、系統用戶是否有該粉專資產與上面權限。**建議走 A 路**（現有權杖與程式都不用換）。

### 2-2 A 路逐格步驟

| 步驟 | 連結 | 點哪裡／填什麼 | 擋不擋工作 |
|---|---|---|---|
| 1 | <https://business.facebook.com/latest/settings/instagram_account> | 企業管理平台設定 →「帳號」→「Instagram 帳號」→ 點 @tech_01010909 → 看「已連結的粉絲專頁」。**已連結**：記下粉專名稱，跳步驟 3。**沒有**：步驟 2。 | 不擋（只是查） |
| 2 | <https://business.facebook.com/latest/settings/instagram_account> | 同頁點「連結粉絲專頁」→ 選頻道② 發 Reels 的那個粉專 → 確認。（也可在 IG App：設定 → 帳號中心 → 已連結帳號。）其他欄位不用動。 | 不擋 |
| 3 | <https://business.facebook.com/latest/settings/system_users> | 「使用者」→「系統用戶」→ 點現在產 `TECH_IG_ACCESS_TOKEN` 那個系統用戶 →「指派資產」→ 類型選「粉絲專頁」→ 勾那個粉專 → 權限開「**訊息**」（或「完整控制」）→ 儲存。其他資產不用動。 | 不擋 |
| 4 | 同上 | 同一個系統用戶 →「產生新權杖」→ App 選現在用的那個 → 權杖到期選「永不」→ 權限勾：`pages_show_list`、`pages_read_engagement`、`pages_manage_metadata`、`pages_messaging`、`instagram_basic`、`instagram_manage_comments`、`instagram_manage_messages`，以及原本已勾的發文權限（`instagram_content_publish` 等，**原本勾的一個都不要取消**）→ 產生 → 複製權杖。 | **擋**：舊權杖在換掉前照常可用；新權杖貼錯會讓發文失敗，貼完我會跑自我測試確認 |
| 5 | <https://github.com/MiaoZiKe/tw-rotation/settings/secrets/actions> | 找 `TECH_IG_ACCESS_TOKEN` →「Update」→ 貼新權杖 → Update secret。權杖**只貼這裡**，不要貼到聊天室。其他 Secret 不用動。 | 同上 |
| 6 | （告訴我就好） | 回我「換好了」。我會：① 手動跑 `tc_selftest.yml` 看「IG 私訊（Messenger Platform）」那格是否通過；② 通過後問你要關 Business Suite 規則還是關程式（兩邊同時開會重複私訊）。 | — |
| 7（之後） | <https://developers.facebook.com/apps/> | 若一般網友收不到（只有 App 管理員收得到），就要送 Advanced Access（App Review）；送審資料在 `docs/marketing/channels/tc/app_review/`，到時再給逐格步驟。 | 不擋（Business Suite 規則照常可用） |

權限名稱依 Meta 文件整理（信心：中），實際勾選以你當下後台畫面為準；畫面跟上面對不上就截圖給我。

參考來源：
- [Meta：Private Replies（Messenger Platform／Instagram Messaging）](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/features/private-replies)
- [Meta：Send a Private Reply to a Commenter（Instagram Platform）](https://developers.facebook.com/documentation/instagram-platform/private-replies.md)
- [Meta：Overview of Instagram Messaging API](https://developers.facebook.com/docs/instagram-messaging/overview)
