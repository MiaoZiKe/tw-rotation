# 系列 3 順延一天：草稿（2026-11-30 擬，**尚未套用**）

> 依據：Andy 11-30「照建議 1，下游總覽排 12/31」→ 12/31 插入下游總覽 tech-downstream，系列 3 整串往後一天（series_plan.md 最後一段、lessons 第 103 條③）。
> **只是草稿**：Andy 尚未確認下游總覽 v1 過關（已知問題：約 0:55 畫面晚 1.1 秒換到通路卡，另案修）。正式佇列 `social/tc/queue/` 與 `schedule_1203.md` 目前照舊，沒有改任何一篇的日期。
> 套用時機：Andy 說下游總覽過關（或核准 `20261231_downstream`）當下，照第三節一次做完、同一個 commit 推 main。
> 星期全部用 `TZ=Asia/Taipei date -d <日期> +%A` 算過。時間照 lessons 第 95 條固定 18:00。文章網址（文章 id）與留言關鍵字都不變。

## 一、順延前後對照（15 支，全部 status: approved）

| # | 題目 | 原日期 | 新日期 | 佇列資料夾 | post.md 要改的兩行 |
|---|---|---|---|---|---|
| 1 | 晶圓切割與薄化，一片晶圓怎麼切成一顆顆 | 12/31（四） | **1/1（五）** | `20261231_dicing` → `20270101_dicing` | `scheduled_at: 2027-01-01T18:00+08:00`、`weekday: 五` |
| 2 | 封裝打線，晶片切好了電怎麼接出來 | 1/1（五） | **1/2（六）** | `20270101_wirebond` → `20270102_wirebond` | `scheduled_at: 2027-01-02T18:00+08:00`、`weekday: 六` |
| 3 | 封裝材料，晶片還光著要怎麼保護 | 1/2（六） | **1/3（日）** | `20270102_pkgmat` → `20270103_pkgmat` | `scheduled_at: 2027-01-03T18:00+08:00`、`weekday: 日` |
| 4 | 覆晶，晶片翻過來電怎麼接出去 | 1/3（日） | **1/4（一）** | `20270103_flipchip` → `20270104_flipchip` | `scheduled_at: 2027-01-04T18:00+08:00`、`weekday: 一` |
| 5 | 扇出型封裝，不用載板線怎麼拉出去 | 1/4（一） | **1/5（二）** | `20270104_fanout` → `20270105_fanout` | `scheduled_at: 2027-01-05T18:00+08:00`、`weekday: 二` |
| 6 | 先進封裝設備，晶片怎麼精準疊在一起 | 1/5（二） | **1/6（三）** | `20270105_pkgequip` → `20270106_pkgequip` | `scheduled_at: 2027-01-06T18:00+08:00`、`weekday: 三` |
| 7 | ABF 膜，載板裡的絕緣膜到底在隔什麼 | 1/6（三） | **1/7（四）** | `20270106_abf` → `20270107_abf` | `scheduled_at: 2027-01-07T18:00+08:00`、`weekday: 四` |
| 8 | ABF 載板：整塊載板怎麼一層層蓋出來 | 1/7（四） | **1/8（五）** | `20270107_abfsub` → `20270108_abfsub` | `scheduled_at: 2027-01-08T18:00+08:00`、`weekday: 五` |
| 9 | BT 載板：便宜的載板，為什麼也缺料 | 1/8（五） | **1/9（六）** | `20270108_bt` → `20270109_bt` | `scheduled_at: 2027-01-09T18:00+08:00`、`weekday: 六` |
| 10 | 玻璃基板：載板的芯換成一片玻璃，好在哪 | 1/9（六） | **1/10（日）** | `20270109_glass` → `20270110_glass` | `scheduled_at: 2027-01-10T18:00+08:00`、`weekday: 日` |
| 11 | 測試的三種機器：晶片封好，誰來測 | 1/10（日） | **1/11（一）** | `20270110_tester` → `20270111_tester` | `scheduled_at: 2027-01-11T18:00+08:00`、`weekday: 一` |
| 12 | 最終測試：晶片出貨前的最後一關 | 1/11（一） | **1/12（二）** | `20270111_finaltest` → `20270112_finaltest` | `scheduled_at: 2027-01-12T18:00+08:00`、`weekday: 二` |
| 13 | IC 通路：晶片怎麼送到工廠 | 1/12（二） | **1/13（三）** | `20270112_icdist` → `20270113_icdist` | `scheduled_at: 2027-01-13T18:00+08:00`、`weekday: 三` |
| 14 | 銅箔基板：主機板是什麼做的 | 1/13（三） | **1/14（四）** | `20270113_ccl` → `20270114_ccl` | `scheduled_at: 2027-01-14T18:00+08:00`、`weekday: 四` |
| 15 | 銅箔與玻纖布：電路板的原料要多平 | 1/14（四） | **1/15（五）** | `20270114_cufoil` → `20270115_cufoil` | `scheduled_at: 2027-01-15T18:00+08:00`、`weekday: 五` |

插入與接續（不在上表，日期不變）：

| 日期 | 片 | 狀態 |
|---|---|---|
| 12/30（三） | M6 材料分析與故障分析 `20261230_fa` | 不動 |
| **12/31（四）** | **下游總覽 `20261231_downstream`（新）** | draft，等 Andy 看片 |
| 1/15（五） | 銅箔與玻纖布（順延後） | 見上表第 15 列 |
| 1/16（六） | 3-13 AI 伺服器主機板 `20270116_mobo`（新） | draft；不論是否順延都排 1/16 |
| 1/17（日） | 上游總覽 `20270117_upstream`（新） | draft |
| 1/18（一） | 系列 4-1 投片 | **尚未排、尚未製作**（上游總覽片尾已念「下一集看投片」） |

## 二、一起要改的地方

| 檔案 | 改什麼 | 為什麼 |
|---|---|---|
| `docs/marketing/channels/tc/schedule_1203.md` | 12/31～1/14 那 15 列日期與星期往後一天；12/31 列改成下游總覽（關鍵字「下游」、連結 `#article/2026-12-31-tech-downstream`）；補 1/15 銅箔與玻纖布、1/16 主機板、1/17 上游總覽三列 | Andy 用這張表新增 Meta 規則，日期要對得上 |
| `site/articles/tech/<id>.json` 的 `date`（15 篇） | 建議跟著往後一天；`id` 不動 | 文章顯示日期跟發文日一致；id 不動，私訊連結與 dm_config 不受影響 |
| `site/articles/tech/index.json` | 同上 15 篇的 `date` | 同上 |
| `social/tc/queue/20261230_fa/ig.txt`、`threads.txt` | 「下一支開新系列，看晶圓切割。」→「下一支開新系列，先看整個下游有幾關。」 | 下一支變成下游總覽（lessons 第 31、81 條）；影片本身不改（Andy 已 OK，總覽片開頭「前一集說要切晶圓…先看整個下游」接得上） |
| `social/tc/queue/20270101_dicing/ig.txt`、`threads.txt`（順延後的資料夾） | 第 3 行「上集說，中游講完了：晶圓做好、驗過，壞掉的也送去分析了。接下來，一片晶圓怎麼切成一顆顆？」→「上集看完下游四關，第一關就是切割。一片晶圓怎麼切成一顆顆？」 | 上一支變成下游總覽；影片開頭仍念「上集說，中游講完了」，不重渲（Andy 已 OK），文案先接上 |
| 不用改 | `dm_config.json`（關鍵字以代號為鍵，不含日期）、`site/media/tech/<日期>v_<代號>/`（只是檔案位置，文章 json 指得到就好）、Meta 規則（套用的是貼文本身） | — |

## 三、套用指令（照順序，從最後一支往前改，避免資料夾撞名）

```
git mv social/tc/queue/20270114_cufoil social/tc/queue/20270115_cufoil
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-15T18:00+08:00/' -e 's/^weekday: .*/weekday: 五/' social/tc/queue/20270115_cufoil/post.md
git mv social/tc/queue/20270113_ccl social/tc/queue/20270114_ccl
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-14T18:00+08:00/' -e 's/^weekday: .*/weekday: 四/' social/tc/queue/20270114_ccl/post.md
git mv social/tc/queue/20270112_icdist social/tc/queue/20270113_icdist
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-13T18:00+08:00/' -e 's/^weekday: .*/weekday: 三/' social/tc/queue/20270113_icdist/post.md
git mv social/tc/queue/20270111_finaltest social/tc/queue/20270112_finaltest
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-12T18:00+08:00/' -e 's/^weekday: .*/weekday: 二/' social/tc/queue/20270112_finaltest/post.md
git mv social/tc/queue/20270110_tester social/tc/queue/20270111_tester
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-11T18:00+08:00/' -e 's/^weekday: .*/weekday: 一/' social/tc/queue/20270111_tester/post.md
git mv social/tc/queue/20270109_glass social/tc/queue/20270110_glass
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-10T18:00+08:00/' -e 's/^weekday: .*/weekday: 日/' social/tc/queue/20270110_glass/post.md
git mv social/tc/queue/20270108_bt social/tc/queue/20270109_bt
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-09T18:00+08:00/' -e 's/^weekday: .*/weekday: 六/' social/tc/queue/20270109_bt/post.md
git mv social/tc/queue/20270107_abfsub social/tc/queue/20270108_abfsub
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-08T18:00+08:00/' -e 's/^weekday: .*/weekday: 五/' social/tc/queue/20270108_abfsub/post.md
git mv social/tc/queue/20270106_abf social/tc/queue/20270107_abf
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-07T18:00+08:00/' -e 's/^weekday: .*/weekday: 四/' social/tc/queue/20270107_abf/post.md
git mv social/tc/queue/20270105_pkgequip social/tc/queue/20270106_pkgequip
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-06T18:00+08:00/' -e 's/^weekday: .*/weekday: 三/' social/tc/queue/20270106_pkgequip/post.md
git mv social/tc/queue/20270104_fanout social/tc/queue/20270105_fanout
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-05T18:00+08:00/' -e 's/^weekday: .*/weekday: 二/' social/tc/queue/20270105_fanout/post.md
git mv social/tc/queue/20270103_flipchip social/tc/queue/20270104_flipchip
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-04T18:00+08:00/' -e 's/^weekday: .*/weekday: 一/' social/tc/queue/20270104_flipchip/post.md
git mv social/tc/queue/20270102_pkgmat social/tc/queue/20270103_pkgmat
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-03T18:00+08:00/' -e 's/^weekday: .*/weekday: 日/' social/tc/queue/20270103_pkgmat/post.md
git mv social/tc/queue/20270101_wirebond social/tc/queue/20270102_wirebond
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-02T18:00+08:00/' -e 's/^weekday: .*/weekday: 六/' social/tc/queue/20270102_wirebond/post.md
git mv social/tc/queue/20261231_dicing social/tc/queue/20270101_dicing
sed -i -e 's/^scheduled_at: .*/scheduled_at: 2027-01-01T18:00+08:00/' -e 's/^weekday: .*/weekday: 五/' social/tc/queue/20270101_dicing/post.md
pytest tests/test_tc_autopost.py -q -k "weekday or 關鍵字"
```

套用後：`python3 -c` 列出 `social/tc/queue/2026123*/post.md`、`2027*/post.md` 的 scheduled_at 與 weekday，確認 12/31～1/17 每天一篇、沒有同一天兩篇。
