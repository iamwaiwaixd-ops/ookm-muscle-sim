# 動作選擇與生物力學審核（exercise-selection-audit）

> 範圍：只審核 / 出規格，**未改任何 app 程式碼、未部署**。之後由 Gemini 按本文件實作。
> 審核對象：`js/exercises.js`（33 個動作）、`js/app.js`、`js/skeleton.js`、`js/muscles.js`、`js/miniview.js`、`js/i18n.js`、`index.html`。
> 注意：審核環境冇 Node / Python，所以力矩數值係用手算（下面每個設計都附輸入同結果，方便 Gemini 用程式覆算，見 §4.5）。

---

## 0. 判準、慣例、符號

### 0.1 兩個一定要分開嘅概念
- **張力（tension / force）** = cable、槓鈴、重力嘅「力」大小。Cable 張力大小可以近乎不變，但**唔代表關節力矩不變**。
- **關節力矩（torque）** = `M = F × d`，`d` = 力作用線到關節中心嘅**垂直距離（力臂）**。向量寫法：`M = F · |r × u|`，`r` = 關節→受力點，`u` = 力嘅單位方向。
- 因此「峰值位置」要睇 `d` 隨關節角點變，而唔係睇張力。
  - 重力：`u` 永遠向下；肢段水平時 `d` 最大，肢段同重力平行時 `d≈0`。
  - Cable：`u` = 手→滑輪方向。力臂峰值喺「拉力線同肢段垂直」嗰刻。滑輪高度、同滑輪嘅橫向距離、企位決定峰值喺邊度。
  - Machine / cam：`d` 係機器設計決定，冇機器資料就只可以寫「machine-dependent」，唔好當成必然。
  - Band：張力隨伸長增加（隨位置變）＋力臂變化，兩者相乘；通常只係令曲線更平或略向後移。
  - 固定直線軌跡（例如垂直 cable 拉固定橫桿）：力矩 = `F ×` 手到關節嘅橫向距離，**同手肘位置無關**（因為負荷作用喺手，唔係手肘）。

### 0.2 App 內慣例（已核對程式碼）
- `exercises.js`：`t=0` = 目標肌**最長**，`t=1` = **最短**；`peakRange=[a,b]` 係 `t` 範圍；`startAt:1` 只係播放由頂端開始。
- `muscles.js`：`norm` 0 = 最短，1 = 最長；`classifyPosition`：`norm<0.34` shortened、`>0.66` lengthened、其餘 mid。
- 現有 position 值：`shortened` / `mid` / `lengthened` / `mid_lengthened`（只有 calves 用）。

### 0.3 位置標籤規則（新增，要寫入實作）
**動作嘅 `position` = 力矩峰值窗口中心點嗰刻，目標肌 `norm` 所屬區間。** 峰值係平台（plateau）時，用平台中心。實作時要寫一個驗證表（§4.5），標籤同 `classifyPosition(norm@peak)` 唔一致就要報告，唔好靜靜地改。

### 0.4 可信度標記（用喺表內）
- **[A]** 已用力臂／向量公式手算，峰值位置確認。
- **[B]** 峰值係平台或只係相對較高，唔係尖峰；教學要寫「平台／唔會跌到零」。
- **[C]** 取決於機器 cam／槓桿設計，只可附條件使用。
- **⚠** 解剖或器材限制，做唔到完全吻合，已標明最接近替代。

### 0.5 「13 個肌群」同 app 現有肌肉 ID 嘅對應
App 而家有 13 個 pill：chest, lats, upper_back, front_delt, side_delt, rear_delt, biceps, triceps, quads, glutes, hamstrings, calves, abs。同你嘅 13 組唔一樣。決定（改動最少）：

| 你嘅肌群 | App muscleId | 處理 |
|---|---|---|
| 胸 | `chest` | 不變 |
| 背闊 | `lats` | 不變 |
| 三角肌 | `side_delt`（主）＋ `front_delt`、`rear_delt`（保留做子 pill） | 三角肌 3 位置全部放喺 `side_delt`；前／後三角保留現有動作，只修標籤 |
| 斜方 | `upper_back`（現解剖名「斜方中下束／菱形肌」） | pill 改名「斜方／上背」；上斜方（聳肩）列為可選，見 §3.11 |
| 前臂 | **新增 `forearm`** | 要新增 wrist 關節 + 肌肉模型 |
| 內收肌 | **新增 `adductors`** | 要新增髖外展角 + 正視圖腿部渲染 |
| 其餘 9 組 | 同名 | 不變 |

結果：app 變 15 個 pill（13 組 + 前三角 + 後三角）。`README.md`、`i18n.js` 內「13 muscle groups / 33 exercises」字眼要同步更新。

---

## 1. 重點結論（先睇呢段）

**最重要嘅分類／幾何修正**
1. `one_arm_row`（單臂啞鈴划船）**唔係 lengthened lat**：t=0 上臂世界角約 14°（接近垂直）→ 力臂 ≈ 0.15 m；t=1 上臂向後近水平 → 力臂 ≈ 0.25 m；峰值喺**收縮端**。改標 `shortened`。Lengthened lat 改用 **單臂高位 cable 下拉（pulley 喺頭頂中線）**，見 §3.2。
2. **Cable 動作嘅峰值由滑輪位置決定，現有 prop 幾個擺錯位置**（手算）：
   - `cable_fly`：滑輪喺肩線／後方 → 峰值喺 25–60% 行程，收緊位反而跌到約 63%；要改成「滑輪喺前側方 + 企喺滑輪平面後」先有收縮端峰值。
   - `cable_lateral_raise`：滑輪喺地面近腳 → 起始時 cable 同垂臂近乎平行，力矩細，峰值反而喺頂（90°）；要改成 hip 高度 + 橫向 ≥0.9 m 先有拉長位峰值。
   - `cable_crunch`：滑輪喺前方 → 起始時 cable 有向前分力，**協助**屈曲；要改成滑輪喺頭頂正上方（垂直 cable）。
   - `straight_arm_pulldown`：滑輪過高 → 峰值喺約 40–60%，而且起始 cable 反而協助。要降到肩高、退後。
3. `lat_pulldown` 現有講法「上臂接近水平時力臂最大」**錯**：垂直 cable 拉固定橫桿，力矩 = F ×（手到肩橫向距離），同手肘位置無關，所以係**平台**，唔係中段尖峰。
4. `triceps_pushdown` 標 shortened **錯**：前臂水平（肘約 90–100°）時力矩最大，鎖定時前臂向下同 cable 近乎平行，只剩約 30%。改標 mid。
5. `concentration_curl` 標 shortened **錯**：重力力矩峰值喺前臂水平（肘 ≈ 90°），即行程約 60%。`incline_curl` 標 lengthened 亦**錯**（長度長但力矩峰值喺肘 90°），改標 mid。
6. `squat_glutes` 標 mid **錯**：髖力矩隨深度單調上升，峰值喺最底（臀最長）。已同 `squat_quads` 同一 keyframe，建議刪除；`rdl_glutes` 同 `rdl_hams` 完全重複，建議刪除（臀 lengthened 改用 Bulgarian split squat，見 §3.5）。
7. `face_pull_ub` 同 `face_pull_rd` 係**同一個動作、同一套 keyframe，但 peakRange 互相矛盾**（[0.68,1] vs [0.30,0.72]）。手算 face pull 力臂由約 0.02 m 增至約 0.11 m，峰值喺**收縮端**。兩者要用同一 peakRange，後三角標籤改 shortened。
8. `seated_calf_raise` 標 shortened **錯**：足趾槓桿隨腳跟升高而縮短（`cos`），恆定外力下踝力矩峰值喺**最低位**。小腿 shortened 解剖上做唔到，見 §3.9。
9. `seated_row` 峰值 30–72% 冇依據：cable 水平固定高度 → 肩到 cable 線垂直距離＝常數，係平台。`bent_over_row` 標 lengthened（peak 0–42%）亦冇依據：肩胛後縮阻力 ≈ 常數，肩伸展力矩反而隨肘向後上升。見 §3.11。
10. `lying_leg_curl` 現時 force arrow 永遠垂直小腿 ＝ 力矩恆定，冇理由峰值喺 65–100%；要指定 cable 滑輪位置或 cam，否則只可標 [C]。
11. `bulgarian_split_squat` 峰值喺底部 ✓，但同 `squat_quads` 曲線太似；股四頭 lengthened 改用 **Reverse Nordic**（力矩峰值只喺最後仰位），BSS 改配臀（加前傾軀幹）。

**換走**：`squat_glutes`、`rdl_glutes`（刪除）；`bulgarian_split_squat` 由股四頭轉臀；`incline_curl`、`concentration_curl`、`triceps_pushdown` 等改標籤並降級做「額外動作」。
**新增 15 個**：single-arm cable pulldown、Reverse Nordic、Nordic curl、45° back extension、lean-in lateral raise、high-pulley cable curl、Bayesian cable curl、DB kickback、ab wheel rollout、hanging DB wrist curl、seated wrist curl、cable wrist curl（滑輪喺後低位）、cable hip adduction、side-lying hip adduction、sumo goblet squat。
**做唔到**：小腿 shortened（⚠）、斜方 lengthened 冇真正力矩峰值（⚠，只有「拉長位開始、阻力唔跌」）。

---

## 2. 現有 33 個動作逐一審核

圖例：位置＝現標籤。「實際峰值」＝我嘅手算峰值位置（以現有 keyframe 嘅 t 表示）。判定：✅保留／🛠保留但改設定或文字／🏷改標籤／🔁更換或刪除。

### 胸 chest
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 1 | `cable_fly` | shortened / .68–1 | 滑輪喺肩線或後方（`cable_rear`：shoulder.x−46）：直臂 d 由 0（打開，cable 沿臂）升到 ≈0.60 m（φ=30–60°），收緊 ≈0.375 m → 峰值 25–60% [A]。標籤同幾何唔吻合 | 🛠 滑輪改去前側方（見 §3.1）；peakRange→[.55,1] |
| 2 | `barbell_bench_press` | mid / .28–.68 | 矢狀面 d＝槓鈴同肩嘅水平差：底部槓喺下胸骨 ≈0.15–0.20 m，鎖定 ≈0 → 峰值在底段，單調下降 [A]。胸肌長度中段偏長 | 🛠 保留 mid；peakRange→[.05,.55]；文字講明「平台後段交俾三頭」 |
| 3 | `dumbbell_fly` | lengthened / 0–.38 | 重力 d＝DB 到肩橫向距離：打開最大，合攏只剩肩半寬 ≈0.2 m（約峰值 1/3）[A] | ✅ |

### 背闊 lats
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 4 | `straight_arm_pulldown` | shortened / .65–1 | 滑輪 y=34px（約肩上 0.55 m）、x=326（前方約 1 m）：峰值角 θ≈滑輪仰角 ≈49° → 約 40–60%；θ>120° 時 cable 反而協助 [A]。要峰值喺收縮端 → 滑輪降到肩高、退後 ≥1.2 m（θ≈23–37°，鎖定端仍 ≈85% 峰值） | 🛠 改滑輪；起始肩角≤100°；peak→[.50,1] |
| 5 | `lat_pulldown` | mid / .30–.68 | 垂直 cable：d＝手到肩橫向距離＝握距決定（例：握距 0.8 m、肩寬 0.4 m → 0.2 m 常數）[A]。現文字「上臂水平時力臂最大」錯 | 🛠 保留 mid；改文字；peak→[.10,.90]（平台） |
| 6 | `one_arm_row` | **lengthened** / 0–.40 | t=0 上臂世界角 ≈14°（shoulder 72−躯幹 58），d≈0.15 m；t=1 上臂向後近水平 d≈0.25 m [A]。峰值喺收縮端 | 🏷 改 `shortened`，peak→[.55,1]，當額外動作；**唔再用作 lengthened** |

### 上背／斜方 upper_back
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 7 | `face_pull_ub` | shortened / .68–1 | 水平 cable 於肩高，起始手臂沿 cable 線 d≈0.02 m，終點手到耳側、肘向外 d≈0.11 m [A]（肩胛後縮方向阻力 ≈ 常數） | ✅ |
| 8 | `seated_row` | mid / .30–.72 | 水平 cable、固定高度 → 肩到 cable 垂直距離＝常數 ≈ 軀幹長，平台 [B]；肩胛後縮阻力≈F常數 | 🛠 保留 mid＝平台；peak→[.15,.90]；改文字（唔好再寫「均勻高張力」當峰值） |
| 9 | `bent_over_row` | lengthened / 0–.42 | 肩胛後縮阻力≈常數；肩伸展力矩由 t=0（上臂近垂直）向 t=1 上升 [A] → 冇「底部峰值」 | 🏷 見 §3.11：保留作「拉長位開始、阻力唔跌」⚠；peak→[0,.6] 平台；文字改 |

### 三角肌
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 10 | `front_raise` | shortened / .68–1 | 重力 d＝臂長×sinθ，θ=90° 最大；前三角約 90° 最短 [A] | ✅ |
| 11 | `overhead_press` (front_delt) | mid / .25–.65 | hand 水平偏移：t0 ≈0.20 m、t.5 ≈0.28 m、t1 ≈0.03 m → 峰值 35–55% [A]；但該點前三角已近最短（肩屈≈100°，norm≈0.25）| 🏷 峰值對 ✅，但長度判為 shortened（用 §0.3 規則覆算）；若 HUD 顯示 <34% 就改 `shortened` |
| 12 | `cable_lateral_raise` (side) | lengthened / 0–.42 | 滑輪喺對側地面近腳：起始 cable 近乎沿垂臂向下，d≈0.18 m；90° 時 ≈0.57 m → 峰值喺**頂** [A] ✗ | 🛠 滑輪改去 hip 高度、橫向 ≥0.9 m：d 0.60→0.46→0.27，峰值 0–35% [A]（見 §3.6） |
| 13 | `dumbbell_lateral_raise` | mid / .45–.88 | 重力 d∝sinθ，峰值＝90°（t≈.9）；側三角 90° norm≈0.15 shortened [A] | 🏷 改 `shortened`，peak→[.65,1] |
| 14 | `reverse_fly` (rear) | shortened / .68–1 | 上臂起始接近垂直（世界角≈10°）d≈0；水平外展到 90° d 最大 [A] | ✅ |
| 15 | `face_pull_rd` (rear) | mid / .30–.72 | 同 #7，同一 keyframe | 🏷 改 `shortened`，peak→[.65,1]（同 #7 一致） |

### 二頭 biceps
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 16 | `concentration_curl` | **shortened** / .62–1 | 上臂世界角≈4°（垂直），前臂水平於肘≈90°（t≈.61）→ 峰值 40–80% [A] | 🏷 改 `mid`，peak→[.40,.80]；額外動作 |
| 17 | `barbell_curl` | mid / .32–.68 | 同上，肘≈90°（t≈.55）；肩中立，app 二頭 norm 於肘 90° 約 0.32（邊界）| 🛠 保留 mid，額外動作；§0.3 覆算，<34% 就改 shortened |
| 18 | `incline_curl` | **lengthened** / 0–.42 | 上臂垂直（世界），d＝前臂水平偏移，肘≈90° 最大（t≈.5）[A]；長度（肩伸展）整段偏長，peak 點 norm≈0.5 | 🏷 改 `mid`（做 M），peak→[.30,.70] |

### 三頭 triceps
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 19 | `triceps_pushdown` | **shortened** / .64–1 | 前臂水平（肘≈98°，t≈.22）最大；鎖定時 cable（−72°）同前臂夾角≈18° → d 只餘 ≈30% [A] | 🏷 改 `mid`，peak→[0,.5] |
| 20 | `close_grip_bench` | mid / .28–.70 | 同臥推，底段偏高 | 🛠 保留 mid（額外），peak→[.05,.55] |
| 21 | `overhead_extension` | lengthened / 0–.42 | 前臂 d∝sin：肘≈90°（t≈.36）最大；長頭全程長 [A] | ✅ peak→[.10,.55] |

### 股四頭 quads
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 22 | `leg_extension` | shortened / .65–1 | 自由重量類比（踝負重）：d∝cos(小腿離水平角)→ 鎖定最大 [A]；機器：**[C]**，plate-loaded 槓桿喺鎖定位水平先成立；一般 selectorized 圓輪＝近常數 | 🛠 保留；文字改成「槓桿／cam 設計令阻力臂喺鎖定位最大」，唔好寫「cam 保持高負荷」（line 793 註解） |
| 23 | `squat_quads` | mid / .18–.56 | 膝力矩隨膝屈單調上升至約 90–110° 後持平 [A]；90° 時股四頭 norm≈0.57 mid | ✅ peak→[.12,.55] |
| 24 | `bulgarian_split_squat` | lengthened / 0–.42 | 底部峰值 ✓，同 squat 曲線太似 | 🔁 搬去 `glutes`（加前傾 25–35°），見 §3.5；股四頭 lengthened 改 Reverse Nordic |

### 臀 glutes
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 25 | `hip_thrust` | shortened / .68–1 | 槓喺髖摺，直接力臂≈0；髖力矩來自地面反力×(腳−髖水平距)：頂 ≈0.23W vs 底 ≈0.20W（兩點支撐靜力學）→ **平台、頂部略高，唔會跌到零** [B] | 🛠 保留 S；peak→[.55,1]；文字寫「頂部阻力唔掉」，唔好寫「尖峰」 |
| 26 | `squat_glutes` | mid / .18–.56 | 髖力矩隨深度單調升；峰值喺底（臀 norm≈1）[A] | 🔁 刪除（同 #23 重複、標籤錯） |
| 27 | `rdl_glutes` | lengthened / 0–.38 | 峰值喺底 ✓，但與 #31 同動作 | 🔁 刪除（保留 #31 作膕繩） |

### 膕繩 hamstrings
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 28 | `lying_leg_curl` | shortened / .65–1 | force arrow 永遠垂直小腿 → 力矩常數 ✗；cable 低滑輪喺頭端前下方 45°：0.71→0.71→0.97 [A] | 🛠 保留 S；改力學模型（§3.4）；peak→[.50,1]；machine 版標 [C] |
| 31 | `rdl_hams` | lengthened / 0–.38 | 髖力矩∝躯幹傾斜，底最大；膕繩 norm 最長 [A] | ✅ |

### 小腿 calves
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 29 | `standing_calf_raise` | mid_lengthened / 0–.55 | 地面反力×(球−踝水平距)：腳跟升高距離縮短（cos），底最大 [A]；膝直 → 腓腸肌最長 | 🏷 改 `lengthened`，peak→[0,.45] |
| 30 | `seated_calf_raise` | **shortened** / .58–1 | 同樣足趾槓桿→峰值喺**底**；膝 90° 腓腸肌鬆弛、比目魚為主 | 🏷 改 `mid`（⚠），peak→[0,.5]；見 §3.9 |

### 腹 abs
| # | id | 現標籤 / peakRange | 實際峰值與理由 | 判定 |
|---|---|---|---|---|
| 32 | `cable_crunch` | shortened / .65–1 | 滑輪喺前方（knee.x+56）：起始 cable 向前分力**協助**屈曲，末段力臂細 ✗；滑輪喺頭頂正上方（垂直）時 d＝手到腰軸水平距離，隨屈曲增加 [A] | 🛠 滑輪改去頭頂；peak→[.5,1] |
| 33 | `hanging_leg_raise` | mid / .35–.78 | 腿重力 d∝sin(腿離垂直角)，腿水平（t≈.5）最大；骨盆後傾等長收縮對應 | ✅（註明腹肌係抗骨盆前傾，髂腰肌做主動） |

（# 序號跟 `exercises.js` 出現次序。）

**審核統計**：保留 11、改設定或文字 10、改標籤 8、更換或刪除 4（`squat_glutes`、`rdl_glutes`、`bulgarian_split_squat` 搬走、`one_arm_row` 由 lengthened 改 shortened）。

---

## 3. 最終 13 × 3 選擇

每格欄位：位置｜動作（中／英）＋ id｜器械｜肌肉長度理由｜阻力峰值理由（力臂／拉力線／cam）｜教學一句｜動畫幾何需求。
「沿用」＝用現有 render；「新增」＝要寫新 geometry，詳見 §4。

### 3.1 胸 chest
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值（力臂） | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | 纜繩夾胸 Cable Fly `cable_fly`（改設定）[A] | 雙滑輪，肩高 | 水平內收至雙手相遇＝胸大肌最短 | 滑輪設喺**前側方**：橫向 ±0.9 m、肩線前 0.7 m；企喺滑輪平面後面。起始手由側軸 ~50° 開始（避免 cable 協助、亦唔追求深拉伸）。直臂 0.6 m 力臂：50°→0.08，75°→0.54，收緊→0.59 m，峰值喺最後 | 「滑輪喺前側方，cable 喺你雙手相遇時同手臂成直角，所以最後最吃力」 | 沿用 `planeView:'top'`；新增 prop `cable_front_side`（滑輪前側方）；miniview 加 cable 線 |
| M | 槓鈴臥推 Barbell Bench Press `barbell_bench_press` [A/B] | 槓鈴、平凳 | 中段偏長 | 矢狀力臂＝槓同肩水平差：底 0.15–0.20 m → 鎖定 ≈0，故底段至中段高、鎖定後交俾三頭 | 「離胸最吃力，愈推愈輕，最後幾度主要靠三頭」 | 沿用 |
| L | 啞鈴飛鳥 Dumbbell Fly `dumbbell_fly` [A] | 啞鈴、平凳 | 水平外展最大＝最長 | 重力臂＝DB 到肩橫向距離，打開 ≈0.6 m 最大、合攏 ≈0.2 m（約 1/3） | 「底部拉伸位置力臂最大；上面幾乎無負荷，唔好硬碰啞鈴」 | 沿用 |

### 3.2 背闊 lats
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | 直臂下壓 Straight-Arm Pulldown `straight_arm_pulldown`（改滑輪）[A] | 高位 cable，**滑輪約肩高**，退後 ≥1.2 m | 肩伸展至髖後＝背闊最短 | 峰值角 θ = 滑輪仰角（≈23–37°）：d 0（θ=90°）→0.45（60°）→0.60（30°）→0.51（−10°）m；起始 ≤100° 以免 cable 協助 | 「滑輪同肩高、站遠啲，手臂向下到身側時 cable 同手臂垂直」 | 沿用 `cable_high_front`，新增 `pulley:{x,y}` 覆寫（見 §4.1） |
| M | 高位下拉 Lat Pulldown `lat_pulldown`（改文字）[A/B] | 高位下拉機、橫桿 | 全程由最長到中短 | **平台**：d＝(握距−肩寬)/2 ＝常數（0.8 m 握距 → 0.2 m），同手肘位置無關 | 「垂直 cable 拉橫桿：力臂由握距決定，全程大致一樣，唔係喺手肘平肩先最大」 | 沿用 |
| L | **單臂高位 cable 下拉 Single-Arm Cable Pulldown** `single_arm_cable_pulldown`（新增，取代 one_arm_row）[A] | 高位 cable、D-handle | 肩高舉外展 150–165° ＝背闊最長 | 見下方 §3.2.1 設計；d 0.61→0.54→0.42→0.23→0.06 m（肩外展 150°→120°→90°→60°→30°），**峰值 0–35%** | 「企喺滑輪正下方，手高舉向頭頂中線方向；一開始 cable 橫向拉直手臂，力臂最大」 | 沿用 3D arm（plane≈40）＋新增 prop `cable_overhead_single`；miniview 加 cable 線（見 §4.1） |

**3.2.1 單臂 cable 下拉：點企、點拉、點解成立**
- **站位**：企喺高滑輪（約 2.2 m）正下方、頭頂中線（左右偏差 ≤10 cm），面向前或略側身；半跪或弓步都得（防止後仰借力）。
- **起始**：工作手高舉外展約 150–160°（肩屈曲／外展偏肩胛面 plane≈40°），肘微屈；cable 拉緊，方向係「向內、略向上」去頭頂中線，同手臂夾角 ≥60°。
- **拉動**：想像用手肘去夾向身側肋骨，肘朝下、唔好後仰、唔好令手過身體中線。
- **數值（肩原點，frontal，臂長 L=0.62 m 直臂→肘屈縮短至 0.35；滑輪 P=(−0.20, +0.75) m，即頭頂中線上方）**

| 外展角 θ | 手位置 (x,y) m | cable 方向 u | 力臂 d = |r×u| (m) |
|---|---|---|---|
| 150° | (0.31, 0.54) | (−0.92, 0.39) | **0.61** |
| 120° | (0.54, 0.31) | (−0.86, 0.51) | 0.54 |
| 90° | (0.62, 0.00) | (−0.74, 0.68) | 0.42 |
| 60°（肘屈，L=0.5） | (0.43, −0.25) | (−0.53, 0.85) | 0.23 |
| 30°（肘屈，L=0.35） | (0.18, −0.30) | (−0.34, 0.94) | 0.06 |

- **同 lat pulldown 嘅分別**：雙邊下拉手被橫桿固定喺握距（平台）；單臂 cable 往頭頂中線，手愈低、cable 愈接近垂直，力臂快速縮小 → 峰值落喺拉長位。
- **若 cable 垂直落喺手正上方**（企歪咗）：d 只係手橫向偏移 ≈0.3 m 常數，唔再係 lengthened-peak。教學文字要點出「滑輪要喺頭頂中線，唔係手正上方」。
- **後備**：Dumbbell Pullover（仰臥，手臂過頭水平時重力臂最大，直接同背闊最長位重合）；但要新增仰臥過頭 geometry，列為 P3 備選。

### 3.3 股四頭 quads
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | 腿部伸展機 Leg Extension `leg_extension` [A/C] | 槓桿機（plate-loaded 或 cam 於鎖定位阻力臂最大） | 膝伸直＝最短 | 自由重量類比：小腿水平時 d＝小腿長（最大），垂直時 0。機器要「槓桿臂喺鎖定位水平」先成立；一般 selectorized 圓輪＝常數 | 「呢部機要睇槓桿：鎖定位力臂最大先會頂端最吃力」 | 沿用 |
| M | 深蹲 Squat `squat_quads` [A/B] | 槓鈴 | 膝 60–110° ＝中段 | 膝力臂＝膝到槓線（中足）水平距，隨深度增加至膝 90–110° 後持平 | 「蹲到平行最吃力；站起尾段膝力矩跌」 | 沿用 |
| L | **反向北歐彎腰 Reverse Nordic** `reverse_nordic`（新增）[A] | 徒手＋跪墊 | 膝屈 130°＋髖伸展＝股直肌、股四頭最長 | 重力臂＝膝到身體重心水平距＝d_COM·sinγ（γ＝後仰角 0→40°）→ **只在最後仰位最大**，起始 ≈0 | 「身體成一直線向後倒，膝蓋前面嘅大腿愈拉長愈要出力」 | 新增 `forceOrigin:'com'`、`kneeling` anchor＋bodyTilt 負值：knee=90+γ、hip≈0、shin 水平（見 §4.2）|

### 3.4 膕繩 hamstrings
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | 俯臥腿彎舉 Lying Leg Curl `lying_leg_curl`（改設定）[B/C] | **Cable 低滑輪（頭端前下方）** 或 cam 機 | 髖伸展＋膝屈 130°＝最短 | cable 滑輪低、喺頭端前方約 45° 下：小腿 d 起始 0.71 → 中 0.71 → 終 0.97（相對）。机器版標 [C]：只有「cam 令終段阻力臂最大」先成立 | 「滑輪位置決定峰值；呢個設定令膕繩收到最短時 cable 同小腿成直角」 | 沿用 `prone_curl_bench`；force 改為指向滑輪（`pulley:{...}`） |
| M | **北歐腿彎 Nordic Curl** `nordic_curl`（新增）[A] | 徒手＋固定腳踝 | 髖伸展、膝由 90°→10°：norm 0.23→0.5＝由短走到中 | 重力臂＝d_COM·sinλ（λ＝躯幹離垂直角）→ 最後近水平最大 | 「愈接近水平愈難，膕繩要用離心力撐住」 | 與 reverse nordic 共用 `kneeling`＋COM；knee = 90−bodyTilt |
| L | 羅馬尼亞硬拉 RDL `rdl_hams` [A] | 槓鈴 | 髖屈 75°＋膝微屈＝最長 | 髖臂＝髖到槓線水平距，隨躯幹前傾增加，底最大 | 「底部拉伸位置最吃力」 | 沿用 |

### 3.5 臀 glutes
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | 臀推 Hip Thrust `hip_thrust` [B] | 槓鈴、凳 | 髖伸展 0°＝最短 | 兩點支撐靜力學：髖力矩＝地面反力×(腳−髖水平距)，頂 ≈0.23W、底 ≈0.20W → **平台，頂部略高、唔會跌到零**（對比深蹲／RDL 頂部→0） | 「臀推最大優勢係頂部阻力唔會消失」 | 沿用 |
| M | **45° 背伸展 45° Back Extension** `back_extension_45`（新增）[A] | 45° 羅馬椅、可持啞鈴／片 | 髖屈 20–70°＝中段（norm≈0.3–0.65） | 重力臂＝d_COM·sin(躯幹離垂直角)：垂吊（躯幹垂直）=0→躯幹水平最大→回到 45° 線＝0.71。峰值喺**中段（髖 ≈45°）** | 「躯幹水平時最吃力，兩頭較輕」 | 新增 anchor `hyper_45`＋prop `back_ext_bench`（見 §4.2） |
| L | 保加利亞分腿蹲（臀向）Bulgarian Split Squat `bulgarian_split_squat`（由 quads 搬過嚟、軀幹前傾）[A] | 啞鈴、凳 | 前腿髖屈 >100°＝臀長 | 髖臂＝髖到 DB 線（中足）水平距，前傾令髖後移、底部最大 | 「前傾 25–35°，底部拉伸位置臀最吃力」 | 沿用 `rearLeg`，keyframe 加 bodyTilt 28→35；`muscleId:'glutes'` |

### 3.6 三角肌 deltoid（主＝`side_delt`；`front_delt`、`rear_delt` 保留）
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | 啞鈴側平舉 Dumbbell Lateral Raise `dumbbell_lateral_raise` [A] | 啞鈴 | 外展 90°，側三角 norm≈0.15＝最短 | 重力臂＝臂長×sinθ，θ=90° 最大 | 「手臂平行地面時最吃力；放低時幾乎無負荷」 | 沿用（`planeView:'front'`） |
| M | **側傾側平舉 Lean-in Lateral Raise** `lean_in_lateral_raise`（新增）[B] | 單臂啞鈴，手抓架／柱，軀幹向工作側傾 30–35° | 外展 25–70°（相對軀幹）＝中段 | 世界角＝θ軀幹+傾角，峰值喺世界水平＝軀幹外展約 55–60°（行程中段），之後平台（sin 120°=0.87） | 「身體傾向工作側，令峰值移去行程中間」 | miniview 加 `pose.lean`（正視圖軀幹側傾角）；側視圖無法表現，只靠 mini front |
| L | 纜繩側平舉 Cable Lateral Raise `cable_lateral_raise`（改滑輪）[A] | 單臂 cable，滑輪**hip 高度**、對側橫向 ≥0.9 m | 手臂垂落／輕微過身＝最長 | 手→滑輪近乎水平：d 0.60（起始）→0.46（45°）→0.27（90°）m，**峰值 0–35%** | 「滑輪同髖同高，起初 cable 橫向拉垂臂，所以最低位最吃力」 | 沿用，`cable_low_hip` 改 `cable_hip_far`：pulley (ankle.x+90, hip.y) |

附：`front_delt` 保留 `front_raise`（S）、`overhead_press`（用 §0.3 規則覆算；預期 shortened）。`rear_delt` 保留 `reverse_fly`（S）、`face_pull_rd`（改 S）。呢兩個子 pill 唔要求三位置齊。

### 3.7 二頭 biceps
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | **高滑輪 cable 彎舉（面向滑輪、上臂平舉）High-Pulley Cable Curl** `high_pulley_curl`（新增）[A] | 單臂 cable，滑輪高過頭 | 肩屈 90°＋肘 100–140° ＝最短 | 前臂同 cable 夾角：肘 30°→sin 0.19，90°→0.96，140°→0.83 → 峰值肘 90–120°（t≈.6–.85）；起始前臂沿 cable 線＝輕 | 「上臂平舉、手向頭部收，cable 喺手靠近頭先同前臂垂直」 | 沿用 `cable_high_front`＋ `pulley` 覆寫；shoulder 90、elbow 15→140 |
| M | 上斜啞鈴彎舉 Incline DB Curl `incline_curl`（改標 mid）[A] | 啞鈴、上斜凳 60° | 肩伸展約 −35° ＝起始長，峰值點 norm≈0.5 | 上臂垂直，d＝前臂水平偏移，肘 ≈90°（t≈.5）最大 | 「彎到前臂水平時最吃力，因為肩喺後面，二頭仍然偏長」 | 沿用 |
| L | **Bayesian Cable Curl（背向滑輪、手臂喺身後）** `bayesian_curl`（新增）[A] | 低滑輪、背向 | 肩伸展 −25°＋肘直＝最長 | cable 向後近水平，前臂垂下＝垂直：d 0.96（肘 0°）→0.89（70°）→0.53（100°）→≈0（130°） | 「手臂喺身後起始，cable 同垂下前臂成直角，所以拉長位最吃力」 | 新增 prop `cable_low_behind`（滑輪喺 hip.x−80，貼地）；shoulder −25 |

額外保留：`barbell_curl`（M 邊界）、`concentration_curl`（改 mid）。

### 3.8 三頭 triceps
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | **啞鈴後踢 DB Kickback** `db_kickback`（新增）[A] | 單臂啞鈴、躯幹前傾，上臂貼身向後 | 肩伸展（長頭縮短）＋肘伸直＝最短 | 重力臂＝前臂長×sin(前臂離垂直角)：肘 90° 時前臂垂直＝0，鎖定時前臂水平最大 | 「手臂伸直到水平時最吃力；做唔重，要控制」 | 沿用 `hinge_db`；shoulder −45~−55（相對躯幹向後）、elbow 90→5 |
| M | 繩索下壓 Triceps Pushdown `triceps_pushdown`（改標 mid）[A] | 高位 cable | 肩中立、肘 60–125°＝中段 | 前臂水平（肘≈98°）最大，鎖定前臂向下同 cable 夾角≈18° → d≈30% | 「前臂水平最吃力；鎖定時 cable 幾乎沿前臂，力矩細」 | 沿用 |
| L | 過頭三頭伸展 Overhead Extension `overhead_extension` [A] | 啞鈴 | 肩屈 168°＋肘屈＝長頭最長 | 前臂偏離垂直，肘≈90°（t≈.36）最大 | 「手肘高舉，三頭長頭被拉長，肘 90° 最吃力」 | 沿用 |

### 3.9 小腿 calves
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | **⚠ 解剖／器材上做唔到真正「峰值喺縮短位」** | — | — | 恒定外力下，踝力矩＝反力×(球−踝水平距)，腳跟升高時此距離按 cos 減小（0°→60° ≈ 1→0.5）→ **峰值必喺最低位**。Band／鏈子會令張力隨高度升，但伸長比例細（<1.7×），難抵消 0.5 縮短，淨結果只係變平 | 「小腿頂端比底部易做，唔係做錯，係腳掌槓桿變短」 | **最接近替代**：保留 `seated_calf_raise` 作 shortened 長度示範（膝 90°、腓腸肌鬆弛），UI 加 ⚠ 說明「長度短但力矩峰值喺底」（數據：position 維持 `shortened`，`peakRange:[0,.5]`，加 `torqueNote`） |
| M | 坐姿提踵 Seated Calf Raise `seated_calf_raise`（改標 mid）[A] | 坐姿提踵機 | 比目魚中段 | 同上，峰值底→中 | 「膝彎 90° 專攻比目魚」 | 沿用 |
| L | 站姿提踵（踏階）Standing Calf Raise `standing_calf_raise`（改 lengthened）[A] | 踏階、啞鈴／機 | 膝直、踝背屈 26°＝腓腸肌最長 | 底部腳掌槓桿最長，峰值 0–45% 同長度吻合 | 「腳跟低過台階，腓腸肌最拉長、最吃力」 | 沿用 `ground_step` |

> 小腿 S 同 M 其實用同一個動作 `seated_calf_raise`，唔好兩個重複卡片：實作時 S 位置顯示一張「限制說明卡」（無動畫），唔好新增動作。

### 3.10 腹 abs
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | 跪姿 cable 捲腹 Cable Crunch `cable_crunch`（改滑輪）[A] | 高滑輪喺**頭頂正上方** | 脊柱屈曲＝腹直肌最短 | 垂直 cable：d＝手到腰軸水平距，由 ≈0.05–0.1 m（直身）→ ≈0.35 m（屈曲），峰值喺末段 | 「cable 垂直向上拉，身體愈捲，手離腰愈遠，力矩愈大」 | 沿用 `cable_crunch_rig`，滑輪由 knee.x+56 改 hip.x±10 |
| M | 懸垂舉腿 Hanging Leg Raise `hanging_leg_raise` [A] | 單槓 | 脊柱半屈＝中段 | 腿重力臂∝sin(離垂直角)，腿水平（t≈.5）最大 | 「腿水平時最吃力，腹肌要穩住骨盆」 | 沿用 |
| L | **腹輪滾出 Ab Wheel Rollout** `ab_wheel_rollout`（新增）[A] | 腹輪、跪墊 | 脊柱伸展＋髖伸展＋手臂過頭＝腹直肌最長 | 重力臂＝d_COM·sin(躯幹離垂直角)，完全滾出時身體近水平最大；起始≈0 | 「滾得愈遠愈長，最後位置最吃力，腰唔好塌」 | 新增 prop `ab_wheel`，`kneeling` anchor＋ COM 力（見 §4.2） |

### 3.11 斜方 trapezius（`upper_back`，中下束＋菱形肌）
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | 面拉 Face Pull `face_pull_ub` [A] | 繩索，滑輪眼高 | 肩胛後縮最大＝最短 | 肩水平外展力臂：手起始沿 cable 線 d≈0.02 m → 終點手近耳、肘外 d≈0.11 m；肩胛後縮方向阻力＝F 常數 | 「手臂一開始同 cable 同線，拉到耳邊先垂直，所以最後最吃力」 | 沿用 |
| M | 坐姿划船 Seated Cable Row `seated_row`（改文字）[B] | 低位 cable | 中段 | **平台**：水平 cable 固定高度，肩到 cable 垂直距離＝軀幹長（常數）；後縮阻力 F | 「全程阻力相近，唔好以為中間先係峰值」 | 沿用 |
| L | **⚠ 解剖上無真正峰值喺拉長位**；最接近：俯身槓鈴划船 `bent_over_row`（改文字、peak 平台）[B] | 槓鈴 | 肩胛前引＝拉長 | 肩胛移動係平移，阻力＝負荷沿後縮方向分量（躯幹固定 → 常數）；肩伸展力矩由 t=0 上升至 t=1。故只可講「拉長位一開始就有全負荷，之後唔會跌」 | 「呢個動作喺最拉長位已經有完整負荷」 | 沿用；peakRange→[0,.6]；position 保留 `lengthened`，加 `torqueNote` |

可選（未計入 39）：DB 聳肩（上斜方）——負荷沿升降方向＝F 常數，**無力臂峰值**，只可講長度。Band 聳肩可令頂端張力升。

### 3.12 前臂 forearm（wrist flexors；新增 `forearm`）
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | **站姿垂臂啞鈴腕彎舉（掌心向前）Hanging DB Wrist Curl** `hanging_wrist_curl`（新增）[A] | 啞鈴 | 腕屈 50–80°＝腕屈肌最短 | 前臂垂直，手同前臂成一線時 d≈0；腕屈使手偏離垂直，d＝手長×sin(腕屈角) → 峰值喺**腕屈末段** | 「手同前臂成一線時無負荷，愈卷愈吃力」 | 新增 `pose.wrist`（見 §4.3） |
| M | 坐姿腕彎舉 Seated Wrist Curl `seated_wrist_curl`（新增）[A] | 啞鈴，前臂平放大腿 | 腕中立＝中段 | 手水平時 d＝手長×cos(手離水平角) 最大（中立）；兩端細 | 「手同地面平行時最吃力」 | 同上 |
| L | **Cable 腕彎舉（滑輪喺背後低位）Cable Wrist Curl, Pulley Behind** `cable_wrist_curl_rear`（新增）[A] | cable，滑輪喺背後 | 腕伸 30–60°＝最長 | cable 向後下，下垂嘅手（腕伸）同 cable 成直角：d 1.0（腕伸 60°）→0.44（中立）→0.34（腕屈 45°） | 「手向下垂、cable 喺後面拉，最拉長位最吃力」 | 用 `cable_low_behind` + `pose.wrist` |

肌肉模型（建議，Gemini 可微調）：`norm = clamp(0.5 − wrist/150 + 0.08·(0.5−elbow/150), 0, 1)`（wrist：+屈／−伸）。

### 3.13 內收肌 adductors（新增 `adductors`）
| 位置 | 動作 / id | 器械 | 肌肉長度 | 阻力峰值 | 教學一句 | 動畫幾何 |
|---|---|---|---|---|---|---|
| S | **Cable 站姿髖內收 Cable Hip Adduction** `cable_hip_adduction`（新增）[A] | 低滑輪＋踝帶；企喺 20–30 cm 踏階；滑輪橫向 60–80 cm、低過踝約 25–30° | 內收到越過中線＝最短 | `d = L(−0.45 sinθ + 0.89 cosθ)`：外展 40° → 0.39；中立 → 0.89；越中線 −20° → 0.99（相對）→ 峰值喺內收端 | 「滑輪低過腳踝，腿愈靠攏愈同 cable 成直角」 | 新增 `legFront`（§4.3）：正視圖骨盆＋雙腿＋滑輪 |
| M | **側臥髖內收 Side-Lying Hip Adduction（下面腿上抬）** `side_lying_adduction`（新增）[A] | 徒手／踝負重 | 中立（外展 0）＝中段 | 重力臂∝cos(腿離水平角)：起始水平＝最大，抬到 35° 仍 0.82 | 「腿平行地面時最吃力」 | `legFront` + `bodyRoll:90`（躺側） |
| L | **相撲高腳杯深蹲 Sumo Goblet Squat** `sumo_goblet_squat`（新增）[B] | 啞鈴／壺鈴 | 髖外展 ~40°＋髖屈 >100°＝內收大肌最長 | 矢狀面髖伸展力矩隨深度升，底最大（同 §3.3 深蹲邏輯，軀幹較直所以細啲） | 「蹲到底，大腿內側拉長，最後站起尾段先解放」 | `legFront`，hip 高度降、大腿外展角升（腳固定） |

肌肉模型（建議）：`norm = clamp(0.42 + 0.0105·abd + 0.0018·hip, 0, 1)`（abd：+外展／−內收，單位°；hip：髖屈）。預期：中立 0.42、外展 45° 約 0.89、越過中線 −20° 約 0.21、相撲底（abd 40、hip 110）→ 1。

---

## 4. 俾 Gemini 嘅實作清單

### 4.1 P0／P1：只改資料同文字，或沿用現有 prop（最先做）
**A. 逐個現有動作（`js/exercises.js`）**
- 改 `position`：`one_arm_row`→shortened；`dumbbell_lateral_raise`→shortened；`face_pull_rd`→shortened；`concentration_curl`→mid；`incline_curl`→mid；`triceps_pushdown`→mid；`standing_calf_raise`→lengthened；`seated_calf_raise`→mid（⚠）；`overhead_press`→按 §0.3 覆算。
- 改 `peakRange`（見 §2 表內「→」）。
- 刪除 `squat_glutes`、`rdl_glutes`。
- 搬 `bulgarian_split_squat`：`muscleId:'glutes'`，synergists 改 `['quads','hamstrings']`；t0→t1 keyframe `bodyTilt` 28→32（或視乎 solver 結果），teaching text 改為「前傾、臀向」。
- `face_pull_ub` / `face_pull_rd`：共用 `SHARED_KEYFRAMES.face_pull`，同一 `peakRange:[0.65,1]`，兩邊 `notes.peak` 同步。
- 新增通用欄位：`pulley:{dx,dy}`（相對關節或絕對 px），`torqueNote:{zh,en}`（⚠ 說明）。`renderProps` 內 `cable_*` 優先採用 `exercise.pulley`；`renderForceVector` 已沿 cable 線畫箭咀（有 `joints.pulleyPt`）。
- 修改滑輪（px 為 360×360 畫布，1 m ≈ 190 px，shoulder 約 y=120）：
  - `cable_fly`：新 prop `cable_front_side`＝ 滑輪 x=shoulder.x+60（前）、y=shoulder.y；`planeView:'top'` 時 miniview 加 cable 線。
  - `straight_arm_pulldown`：`pulley:{x:340,y:shoulder.y}`；起始 keyframe shoulder 116→100。
  - `cable_lateral_raise`：`pulley:{x:ankle.x+90,y:hip.y}`（對側 hip 高）。
  - `cable_crunch`：`pulley:{x:hip.x+8,y:22}`。
  - `lying_leg_curl`：改 `forceType:'cable'`＋`pulley:{x:shoulder.x+20, y:groundY-10}`，力線用 pulleyPt 而唔係 perpendicular-to-shin。
- 文字修正（zh＋en 兩邊）：
  - `lat_pulldown`（約 line 207–220）：刪「手臂接近水平力臂最大」；改「垂直 cable 拉橫桿，力矩＝張力×手到肩橫向距離，由握距決定，全程大致相同」。
  - `seated_row`（約 line 308）：刪「均勻高張力」；改「水平 cable，力矩接近常數」。
  - `face_pull_ub`（約 line 274）：「水平纜繩仍維持拉力」→「手臂起始同 cable 同線，力臂近零，拉到耳邊力臂最大」。
  - `leg_extension` line 793 註解「machine cam maintains high load」→「由槓桿／cam 設計決定；講明條件」。
  - 所有 cable 動作 summary：**唔好再寫「全程恒定張力所以峰值喺…」**；一律寫「張力大小可近乎不變，但力矩＝張力×力臂，力臂由滑輪高度／站位／拉力角度決定」。
- 新增全域文字（`i18n.js`，zh＋en）：`torqueVsTensionNote`；喺 `index.html` info modal `disclaimerModalBody2` 之後加一段，並喺 teaching card 對 `forceType:'cable'` 動作加一行（可選）。
  - zh：「纜繩張力大小可以近乎不變，但關節力矩＝張力×力臂；力臂（拉力線到關節嘅垂直距離）會隨角度變，所以峰值位置由滑輪高度、企位同拉力角度決定。」
  - en：“Cable tension can stay roughly constant, but joint torque = tension × moment arm. The arm (perpendicular distance from the line of pull to the joint) changes with angle, so the peak depends on pulley height, stance and pull direction.”
- `README.md`：「13 muscle groups / 33 exercises」改為最終數字。

**B. 新動作，沿用現有 prop／anchor（P1）**
| id | 肌肉 | 沿用 | 新增點 |
|---|---|---|---|
| `single_arm_cable_pulldown` | lats | `anchor:'ground'`、3D arm、`cable_high_front` | `pulley:{x:shoulder.x−10, y:18}`（頭頂中線）；keyframe：t0 shoulder 160/plane 40/rot 10/elbow 12；t.5 shoulder 95/plane 45/elbow 55；t1 shoulder 28/plane 40/elbow 120；`planeView:'front'`；miniview 畫 cable 線（見 §4.3）|
| `high_pulley_curl` | biceps | `cable_high_front` | `pulley` 覆寫（x≈326,y≈34）；shoulder 90，elbow 15→140，bodyTilt 0 |
| `db_kickback` | triceps | `hinge_db` | bodyTilt 60、shoulder −45→−50、elbow 90→5；`forceType:'gravity'` |
| `cable_hip_adduction`、`side_lying_adduction`、`sumo_goblet_squat` | adductors | — | 全部要 §4.3 |
> P1 內 `lean_in_lateral_raise` 需要 miniview 加 `pose.lean`，歸入 P2。

### 4.2 P2：新 prop／anchor／力源
1. **`forceOrigin:'com'`**（重心重力箭頭）：`renderForceVector` 加分支 `origin = lerpPt(joints.hip, joints.shoulder, 0.45)`；用於 Nordic、Reverse Nordic、Ab wheel、Back extension。
2. **`kneeling` 無支撐跪姿動作**（Nordic 系／ab wheel）：現有 `kneeling` anchor 以膝為地面；keyframe 條件
   - Nordic：`knee = 90 − bodyTilt`，hip 0，bodyTilt 80→0（t0 最長＝水平；t1＝直跪）；顯示固定腳踝 prop（`ankle_hold`）。
   - Reverse Nordic：bodyTilt `−γ`（0→−40），hip 0，`knee = 90 + γ`，shin 水平；手臂 shoulder 90 平衡。
   - Ab wheel：bodyTilt 15→80、hip 20→0、spine +25→−10、shoulder 約 150–170 相對躯幹；prop `ab_wheel`（手端細輪）。
   - solver 方向符號未驗證（`vecFromDownCCW`），要用畫面確認 shin 向後水平，若反咗就調符號，唔好靠調 keyframe 硬湊。
3. **`cable_low_behind`**（Bayesian curl、cable wrist curl）：`pulley = {x: hip.x − 80, y: groundY − 8}`；人面向 +x。
4. **`back_extension_45`**：anchor `hyper_45`（髖放墊上緣、腳固定喺 45° 腳板）；prop 畫 45° 斜墊同腳板。keyframe：躯幹由垂吊（bodyTilt≈45+45 向下）升至 45° 線（hip 0）；`hip` 90→0，`knee` 5。
5. **`ground`/`front` mini-view 疊加 cable 線**：`renderMiniView` 目前只畫手臂，唔畫 cable。加 `opts.cable={pulley3d}`：喺 top／front 視圖畫手→滑輪嘅線（單位 cm，同 `K=0.6`）。

### 4.3 P3：全新 render 能力
**A. Wrist（前臂）**
- `sampleExercisePose` / `clonePose` 加 `wrist`（°，+屈／−伸）。
- `solveKinematics`：`hand` 方向＝前臂方向繞 wrist 轉 `wrist°`（螢幕平面）；DB prop 附手端。
- `app.js` `JOINT_CONFIGS` 加 `{key:'wrist', labelKey:'jointWrist', min:-80,max:80}`；`i18n.js` 加 `jointWrist`。
- `muscles.js` 加 `forearm`（公式見 §3.12），`renderSpec` 以前臂下端起、手腕上端止畫肌腹。

**B. Adductors／腿正視圖**
- 新 render：`legFront`——正面視圖骨盆（寬 0.2 m 半寬）＋兩腿＋地面；每腿 `abd`（°，+外展）、可選 `bodyRoll:90`（側臥）、可選 `step`（踏階）、可選滑輪＋cable 線＋踝帶。
- `solveKinematics` 唔改；`legFront` 獨立檔案 `js/legfront.js`，由 `renderFrame` 在 `planeView:'legFront'` 時取代主舞台或放大 mini view（建議做 main stage 替代，因為腿動作本質係正視）。
- 姿勢加 `abd`（+外展）、`hipFlex`（沿用 `hip`）；`muscles.js` 加 `adductors`（公式見 §3.13）。
- Free mode 加 `abd` slider（−40…60）。

**C. UI**
- `index.html` 無需改；`renderMusclePills` 自動見到新 `MUSCLES`。新 pill 需要 `name`、`anatomical`、`region`（forearm='upper'、adductors='lower'）、`computeNorm`、`renderSpec`。
- `⚠ torqueNote`：teaching card 加一行（`note.torqueNote` 有值先顯示）。

### 4.4 優先次序（建議）
1. **P0**：§4.1-A 全部（標籤、peakRange、刪除、文字、全域 torque-vs-tension 文字）。可以一次 commit，零幾何風險。
2. **P1**：`single_arm_cable_pulldown`、`high_pulley_curl`、`db_kickback`、滑輪位置修正（`cable_fly`、`straight_arm_pulldown`、`cable_lateral_raise`、`cable_crunch`、`lying_leg_curl`）。
3. **P2**：`forceOrigin:'com'` ＋ Nordic／Reverse Nordic／Ab wheel／Back extension／Bayesian／lean-in lateral raise。
4. **P3**：wrist（前臂 3 個）、adductors（3 個＋`legFront`）。

### 4.5 驗證方法（一定要做；回報結果表，唔好靜靜地改數據）
1. **力矩計算器（開發用 script，唔入 production）**：對每個動作每個 `t∈{0,.1,…,1}`：
   - 重力：`u=(0,1)`（螢幕向下）；受力點同 `renderForceVector` 一致（hand、槓鈴 lerp(wrist,hand,.25)、COM 等）。
   - Cable：`u = normalize(pulleyPt − origin)`。
   - 目標關節：chest/lats/delts/traps→shoulder；biceps/triceps/forearm→elbow（或 wrist）；quads/hams(膝)→knee；glutes/hams(髖)→hip；calves→ankle；abs→`lerp(hip, midSpine, .5)` 腰軸。
   - `d = |r × u|`（螢幕 px → 除以 `SEG.upperArm/ARM_CM.upper` 轉 cm）。3D 手臂動作（fly、lateral raise、單臂下拉）用 `armFrame(pose)` 嘅 trunk-frame 向量（x 前、y 上、z 外側），`u` 亦轉到 trunk frame。
   - 輸出：`argmax_t d`、`d(t)/d_max`、峰值窗口（`d≥0.85·d_max`）。
2. **驗收**：
   - `peakRange` 必須覆蓋窗口主體；若係平台，窗口跨度 ≥50% ROM 並於 notes 寫明「平台」。
   - `position` = `classifyPosition(norm@窗口中心)`（§0.3）；不一致列報告表（動作、position、norm、zone、建議），等用戶決定。
   - 對照 §3 嘅預期數值（容許 ±20%）：單臂下拉（150°→30°：0.61→0.06 m）、cable fly（0.08→0.59 m）、cable 側平舉（0.60→0.27 m）、face pull（0.02→0.11 m）、高滑輪彎舉（0.19→0.96→0.83）、Bayesian（0.96→0.53→≈0）、cable 內收（0.39→0.99）。
3. **畫面檢查（瀏覽器）**：每個改動／新增動作，用 rep slider 跳 0／50／100%；HUD 長度％同 zone、`★ 最受力段` pill 時間點、力箭頭（cable 沿畫出嘅 cable 線）都要同 §3 一致；zh／en 切換無缺字；`planeView` mini view 正確；free mode 新 slider 運作。
4. **回歸**：未改動動作（如 `dumbbell_fly`、`front_raise`、`reverse_fly`、`rdl_hams`、`hanging_leg_raise`）截圖／數值同改前一致。
5. **離線**：`sw.js` 快取清單如有檔案列表，新增 `js/legfront.js` 要加入。

### 4.6 實作時唔好做嘅事
- 唔好為咗標籤好睇而調 `peakRange`；一定先跑力矩計算器。
- 唔好用「cable 張力恒定」作為峰值理由。
- 唔好把 machine 動作寫成必然（`leg_extension`、`lying_leg_curl` 機器版）；教學文字要寫條件。
- 側視圖無法表現嘅平面（fly、側平舉、內收）要靠 mini view／`legFront`，唔好喺側視圖畫誤導性嘅力箭頭；如要畫，加註「投影」。

---

## 5. 附錄：39 格總表（快速對照）

| 肌群 | shortened | mid / overall | lengthened |
|---|---|---|---|
| 胸 | Cable Fly（滑輪前側方） | Barbell Bench Press | Dumbbell Fly |
| 背闊 | Straight-Arm Pulldown（肩高滑輪） | Lat Pulldown（平台） | **Single-Arm Cable Pulldown** |
| 股四頭 | Leg Extension（槓桿條件） | Squat | **Reverse Nordic** |
| 膕繩 | Lying Leg Curl（cable／cam） | **Nordic Curl** | RDL |
| 臀 | Hip Thrust（平台） | **45° Back Extension** | Bulgarian Split Squat（臀向） |
| 三角肌 | DB Lateral Raise | **Lean-in Lateral Raise** | Cable Lateral Raise（hip 高滑輪） |
| 二頭 | **High-Pulley Cable Curl** | Incline DB Curl | **Bayesian Cable Curl** |
| 三頭 | **DB Kickback** | Pushdown | Overhead Extension |
| 小腿 | ⚠ 做唔到 | Seated Calf Raise（⚠） | Standing Calf Raise（踏階） |
| 腹 | Cable Crunch（頭頂滑輪） | Hanging Leg Raise | **Ab Wheel Rollout** |
| 斜方 | Face Pull | Seated Row（平台） | ⚠ Bent-Over Row（只有長度，無力矩峰值） |
| 前臂 | **Hanging DB Wrist Curl** | **Seated Wrist Curl** | **Cable Wrist Curl（後低滑輪）** |
| 內收肌 | **Cable Hip Adduction** | **Side-Lying Hip Adduction** | **Sumo Goblet Squat** |

粗體＝新增。實際可用格：36／39 吻合（其中數格係 [B] 平台型，非尖峰）＋3 格 ⚠（小腿 S 做唔到、小腿 M 只係部分吻合、斜方 L 只有長度）。


---

## 5. 方案 A 最終 13 × 3 雙分類表與 Training Log 映射（實作基準）

> 依 Ma 批准之方案 A：保留現有 13 個肌群 pill（不加前臂、內收肌），每組正正 3 個動作，共 **39 個動作**。
> 雙分類：`tension_position`（`lengthened` 拉長位 / `overall` 整體位 / `shortened` 縮短位）＋ `resistance_profile`（`descending` 下降型 / `overall` 整體型 / `ascending` 上升型），優先對照 `wger-947-classification.csv`，並盡量組成 `(lengthened+descending, overall+overall, shortened+ascending)` 三元組。

| 肌群 (pill) | # | 動作 ID | 動作名（中 / 英） | `wger_id` | 張力位置 | 阻力曲線 | 備註 / 三元組狀態 |
|---|---|---|---|---|---|---|---|
| 胸 `chest` | 1 | `barbell_bench_press` | 槓鈴平胸臥推 / Barbell Bench Press | `wger-73` | `lengthened` | `descending` | ✅ 完整三元組；硬性規定 |
| 胸 `chest` | 2 | `pec_deck` | 蝴蝶機夾胸 / Pec Deck | `wger-1904` | `overall` | `overall` | ✅ 硬性規定 |
| 胸 `chest` | 3 | `cable_fly` | 高滑輪纜繩夾胸 / High-to-Low Cable Fly | `wger-1690` | `shortened` | `ascending` | ✅ 高滑輪斜向下拉，雙手於下腹前交叉時力臂最大 |
| 背闊 `lats` | 4 | `single_arm_cable_pulldown` | 單臂高位纜繩下拉 / Single-Arm Cable Pulldown | `wger-1972` | `lengthened` | `descending` | ✅ 頭頂中線滑輪；取代 `one_arm_row` |
| 背闊 `lats` | 5 | `lat_pulldown` | 高位下拉 / Lat Pulldown | `wger-1510` | `overall` | `overall` | ✅ 垂直纜繩橫桿力臂平台 |
| 背闊 `lats` | 6 | `straight_arm_pulldown` | 直臂下壓 / Straight-Arm Pulldown | `wger-1727` | `shortened` | `ascending` | ✅ 肩高遠距滑輪 |
| 斜方／上背 `upper_back` | 7 | `bent_over_row` | 俯身槓鈴划船 / Bent-Over Barbell Row | `wger-1698` | `lengthened` | `ascending` | ⚠ 無法構成 `lengthened+descending`：肩胛後縮無拉長位力矩峰值 |
| 斜方／上背 `upper_back` | 8 | `seated_row` | 坐姿纜繩划船 / Seated Cable Row | `wger-1928` | `overall` | `overall` | 水平纜繩力臂近常數 |
| 斜方／上背 `upper_back` | 9 | `face_pull_ub` | 面拉 / Face Pull | `wger-222` | `shortened` | `ascending` | 與 `face_pull_rd` 統一 `peakRange:[0.65,1]` |
| 前三角 `front_delt` | 10 | `incline_bench_press_fd` | 上斜啞鈴推舉 / Incline DB Press | `wger-537` | `lengthened` | `descending` | 垂直推舉類無真正 `overall+overall` |
| 前三角 `front_delt` | 11 | `overhead_press` | 過頭肩推 / Overhead Press | `wger-687` | `overall` | `descending` | 中段至底段力矩較高 |
| 前三角 `front_delt` | 12 | `front_raise` | 啞鈴前平舉 / Dumbbell Front Raise | `wger-256` | `shortened` | `ascending` | 水平位峰值 |
| 中三角 `side_delt` | 13 | `cable_lateral_raise` | 纜繩側平舉 / Cable Lateral Raise | `wger-1378` | `lengthened` | `descending` | ✅ 完整三元組；髖高遠距滑輪 |
| 中三角 `side_delt` | 14 | `lean_in_lateral_raise` | 側傾側平舉 / Lean-In Lateral Raise | `wger-1654` | `overall` | `overall` | ✅ 側傾令峰值移至中段平台 |
| 中三角 `side_delt` | 15 | `dumbbell_lateral_raise` | 啞鈴側平舉 / Dumbbell Lateral Raise | `wger-348` | `shortened` | `ascending` | ✅ 90° 水平位峰值 |
| 後三角 `rear_delt` | 16 | `cable_rear_delt_fly` | 滑輪後束飛鳥 / Cable Rear Delt Fly | `wger-822` | `lengthened` | `overall` | ⚠ 後束難有真正 `lengthened+descending`；交叉滑輪於拉長位即受載 |
| 後三角 `rear_delt` | 17 | `face_pull_rd` | 面拉（後束）/ Face Pull (Rear Delt) | `wger-222` | `shortened` | `ascending` | 與 `face_pull_ub` 統一 `peakRange:[0.65,1]` |
| 後三角 `rear_delt` | 18 | `reverse_fly` | 俯身啞鈴反向飛鳥 / Bent-Over Reverse Fly | `wger-82` | `shortened` | `ascending` | 90° 水平外展峰值 |
| 二頭 `biceps` | 19 | `bayesian_curl` | 貝葉斯滑輪彎舉 / Bayesian Cable Curl | `wger-1493` | `lengthened` | `descending` | ✅ 完整三元組；身後低滑輪 |
| 二頭 `biceps` | 20 | `incline_curl` | 上斜啞鈴彎舉 / Incline DB Curl | `wger-204` | `overall` | `overall` | ✅ 肘 90° 中段峰值 |
| 二頭 `biceps` | 21 | `high_pulley_curl` | 高滑輪彎舉 / High-Pulley Cable Curl | `wger-1109` | `shortened` | `ascending` | ✅ 屈肘收縮端垂直拉力線 |
| 三頭 `triceps` | 22 | `overhead_extension` | 過頭三頭伸展 / Overhead Triceps Extension | `wger-1519` | `lengthened` | `descending` | ✅ 完整三元組 |
| 三頭 `triceps` | 23 | `triceps_pushdown` | 繩索下壓 / Triceps Pushdown | `wger-1185` | `overall` | `overall` | ✅ 前臂水平中段力臂最大 |
| 三頭 `triceps` | 24 | `db_kickback` | 啞鈴三頭後踢 / Dumbbell Kickback | `wger-655` | `shortened` | `ascending` | ✅ 鎖定水平位峰值 |
| 股四頭 `quads` | 25 | `reverse_nordic` | 反向北歐腿屈伸 / Reverse Nordic Curl | `wger-909` | `lengthened` | `descending` | 深蹲屬 `overall+descending` |
| 股四頭 `quads` | 26 | `squat_quads` | 槓鈴深蹲 / Barbell Squat | `wger-1801` | `overall` | `descending` | 膝力矩於 90–110° 達峰 |
| 股四頭 `quads` | 27 | `leg_extension` | 坐姿腿伸展機 / Leg Extension | `wger-369` | `shortened` | `ascending` | 槓桿／cam 鎖定位峰值 |
| 臀 `glutes` | 28 | `bulgarian_split_squat` | 保加利亞分腿蹲（臀向）/ Bulgarian Split Squat | `wger-1706` | `lengthened` | `descending` | ✅ 完整三元組；軀幹前傾 |
| 臀 `glutes` | 29 | `back_extension_45` | 45° 背伸展 / 45° Back Extension | `wger-301` | `overall` | `overall` | ✅ 軀幹水平中段峰值 |
| 臀 `glutes` | 30 | `hip_thrust` | 槓鈴臀推 / Barbell Hip Thrust | `wger-294` | `shortened` | `ascending` | ✅ 頂部阻力維持最高 |
| 膕繩 `hamstrings` | 31 | `rdl_hams` | 羅馬尼亞硬舉 / Romanian Deadlift | `wger-1700` | `lengthened` | `descending` | 北歐彎舉屬 `overall+descending` |
| 膕繩 `hamstrings` | 32 | `nordic_curl` | 北歐腿彎舉 / Nordic Curl | `wger-910` | `overall` | `descending` | 身體近水平時離心力矩最大 |
| 膕繩 `hamstrings` | 33 | `lying_leg_curl` | 俯臥腿彎舉 / Lying Leg Curl | `wger-365` | `shortened` | `ascending` | 頭端低滑輪令收縮端力臂最大 |
| 小腿 `calves` | 34 | `standing_calf_raise` | 站姿提踵 / Standing Calf Raise | `wger-622` | `lengthened` | `descending` | ⚠ 解剖限制：腳掌槓桿隨抬跟縮短，全組皆為 `descending` |
| 小腿 `calves` | 35 | `seated_calf_raise` | 坐姿提踵 / Seated Calf Raise | `wger-590` | `overall` | `descending` | ⚠ 膝屈 90° 偏比目魚中段，峰值仍在底 |
| 小腿 `calves` | 36 | `leg_press_calf_raise` | 腿推機提踵 / Leg Press Calf Raise | `wger-146` | `shortened` | `descending` | ⚠ 示範縮短位擠壓，但解剖力矩仍在底部最大 |
| 腹 `abs` | 37 | `ab_wheel_rollout` | 健腹輪滾出 / Ab Wheel Rollout | `wger-1573` | `lengthened` | `descending` | 懸垂舉腿屬 `overall+ascending` |
| 腹 `abs` | 38 | `hanging_leg_raise` | 懸垂舉腿 / Hanging Leg Raise | `wger-283` | `overall` | `ascending` | 腿水平時力矩最大 |
| 腹 `abs` | 39 | `cable_crunch` | 跪姿纜繩捲腹 / Cable Crunch | `wger-173` | `shortened` | `ascending` | 頭頂正上方滑輪令脊柱屈曲端力臂最大 |
