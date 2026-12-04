# 歷史數值與強化測試

## 怪物

全島狩獵區採用 `historical-monsters.json` 中有對應原圖編號的北美原版年代資料。Orc、Skeleton Archer、Zombie、Gnoll、Imp、Dwarf 套用備查的 HP、EXP，版本欄保留未知。毆吉的檔案已記錄 HP 500、EXP 785 等資料，但說話之島目前仍使用測試遭遇，等待原版出沒地點與完整戰鬥規則確認。MP、AC 和掉落例子只備查。怪物攻擊力、台版正式名稱、專屬掉落機率與金幣額度仍待考證。

## 裝備與交易

潘朵拉的小盾牌（60 天幣）是 [1999 年商店表](https://briel.net/lininfo1999/npc/npc.html) 的測試採用價格，尚無台版 1.82 價格。小盾牌可與皮夾克同時裝備。裝備 AC 使用 [衣甲](https://www.lineagecompendium.com/www.lineagecompendium.com/1~armor.html) 與[盾牌](https://www.lineagecompendium.com/www.lineagecompendium.com/7~armor.html) 歷史表，角色狀態欄只列裝備貢獻。Orcish Dagger 的大小怪基礎傷害 2/3 和命中 +2 採自[武器歷史表](https://www.lineagecompendium.com/www.lineagecompendium.com/weapons.html)。現有測試戰鬥只接入其小型傷害骰及武器強化加傷，完整怪物體型、命中與 AC 公式仍待確認。此武器可在獨立裝備測試取得，歷史掉落率待查。

## 強化操作

使用 `Equip-Test.html` 的獨立存檔。進場打開背包，選擇武器或防具強化卷軸，再點裝備。第一次進場取得各十張普通測試卷軸，重新載入不補發卷軸或已摧毀裝備。規則採 [2002-10-24 Lineage Compendium](https://www.lineagecompendium.com/www.lineagecompendium.com/587~addcomment.html)，匕首安定 +6，皮夾克及小盾牌 +4。已達安定值時需確認，武器測到 +9，防具過安定時按目前強化值倒數計算。失敗時消耗卷軸並摧毀該裝備。同一筆角色存檔同時更新卷軸與裝備，存檔失敗保留兩者。卷軸的正式供應、價格、祝福強化與更高階武器成功率尚未接入。

## 地圖、魔法與成長

沿用已驗收全島對位及通行表。手上的 Layer4／Layer8 報表缺乏能與分層底圖配對的獨立物件影像與深度錨點。其他城鎮仍待確認切片與通行資料配對。未有可核實的成長、死亡經驗懲罰及新增法術資料，既有角色規則與光箭流程沿用。
