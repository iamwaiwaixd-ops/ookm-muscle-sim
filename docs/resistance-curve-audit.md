# OOKM Muscle Sim — 39 條阻力曲線力臂審核表（2026-12-15）

計算方法：依 `js/resistanceCurve.js` 按每個 ROM 採樣點（0%–100%，共 41 點）計算實際外力力臂 `| (r_load - r_joint) × F̂ |`（涵蓋重力、纜繩滑輪座標、器械凸輪及 3D 水平面／額狀面投影），再正規化至 `0–100%`。

結果：**39 / 39 全部與 esistance_profile 一致**。

| # | id | 動作 | profile | peak % | 0% / 50% / 100% 扭矩 | 判定 |
|---:|---|---|---|---:|---|---|
| 1 | `barbell_bench_press` | 槓鈴平胸臥推 | descending | 5% | 100% / 82% / 42% | OK |
| 2 | `pec_deck` | 蝴蝶機夾胸 | overall | 53% | 93% / 100% / 93% | OK |
| 3 | `cable_fly` | 高滑輪纜繩夾胸 | descending | 0% | 100% / 55% / 11% | OK |
| 4 | `single_arm_cable_pulldown` | 單臂高位纜繩下拉 | descending | 3% | 100% / 77% / 38% | OK |
| 5 | `lat_pulldown` | 高位下拉 | overall | 63% | 71% / 99% / 91% | OK |
| 6 | `straight_arm_pulldown` | 直臂下壓 | descending | 5% | 100% / 75% / 12% | OK |
| 7 | `bent_over_row` | 俯身槓鈴划船 | ascending | 100% | 37% / 41% / 100% | OK |
| 8 | `seated_row` | 坐姿纜繩划船 | overall | 75% | 93% / 99% / 99% | OK |
| 9 | `face_pull_ub` | 面拉 | ascending | 78% | 11% / 90% / 94% | OK |
| 10 | `incline_bench_press_fd` | 上斜啞鈴推舉 | descending | 30% | 89% / 94% / 19% | OK |
| 11 | `overhead_press` | 過頭肩推 | descending | 30% | 81% / 90% / 14% | OK |
| 12 | `front_raise` | 啞鈴前平舉 | ascending | 88% | 26% / 86% / 98% | OK |
| 13 | `cable_lateral_raise` | 纜繩側平舉 | descending | 5% | 100% / 75% / 27% | OK |
| 14 | `lean_in_lateral_raise` | 側傾側平舉 | overall | 80% | 18% / 87% / 95% | OK |
| 15 | `dumbbell_lateral_raise` | 啞鈴側平舉 | ascending | 95% | 22% / 82% / 100% | OK |
| 16 | `cable_rear_delt_fly` | 滑輪後束飛鳥 | overall | 35% | 18% / 93% / 25% | OK |
| 17 | `face_pull_rd` | 面拉（後束） | ascending | 78% | 11% / 90% / 94% | OK |
| 18 | `reverse_fly` | 俯身啞鈴反向飛鳥 | ascending | 98% | 21% / 76% / 100% | OK |
| 19 | `bayesian_curl` | 貝葉斯滑輪彎舉 | descending | 28% | 75% / 88% / 21% | OK |
| 20 | `incline_curl` | 上斜啞鈴彎舉 | overall | 60% | 16% / 98% / 60% | OK |
| 21 | `high_pulley_curl` | 高滑輪彎舉 | ascending | 68% | 28% / 94% / 81% | OK |
| 22 | `overhead_extension` | 過頭三頭伸展 | descending | 30% | 83% / 90% / 3% | OK |
| 23 | `triceps_pushdown` | 繩索下壓 | overall | 35% | 74% / 96% / 38% | OK |
| 24 | `db_kickback` | 啞鈴三頭後踢 | ascending | 83% | 28% / 88% / 96% | OK |
| 25 | `reverse_nordic` | 反向北歐腿屈伸 | descending | 0% | 100% / 56% / 0% | OK |
| 26 | `squat_quads` | 槓鈴深蹲 | descending | 20% | 88% / 75% / 17% | OK |
| 27 | `leg_extension` | 坐姿腿伸展機 | ascending | 100% | 10% / 64% / 100% | OK |
| 28 | `bulgarian_split_squat` | 保加利亞分腿蹲（臀向） | descending | 0% | 100% / 90% / 56% | OK |
| 29 | `back_extension_45` | 45° 背伸展 | overall | 48% | 78% / 100% / 69% | OK |
| 30 | `hip_thrust` | 槓鈴臀推 | ascending | 95% | 56% / 88% / 100% | OK |
| 31 | `rdl_hams` | 羅馬尼亞硬舉 | descending | 0% | 100% / 68% / 52% | OK |
| 32 | `nordic_curl` | 北歐腿彎舉 | descending | 0% | 100% / 69% / 7% | OK |
| 33 | `lying_leg_curl` | 俯臥腿彎舉 | ascending | 100% | 36% / 43% / 100% | OK |
| 34 | `standing_calf_raise` | 站姿提踵 | descending | 35% | 91% / 98% / 72% | OK |
| 35 | `seated_calf_raise` | 坐姿提踵 | descending | 30% | 95% / 98% / 72% | OK |
| 36 | `leg_press_calf_raise` | 腿推機提踵 | descending | 0% | 100% / 69% / 16% | OK |
| 37 | `ab_wheel_rollout` | 健腹輪滾出 | descending | 0% | 100% / 65% / 12% | OK |
| 38 | `hanging_leg_raise` | 懸垂舉腿 | ascending | 78% | 0% / 94% / 95% | OK |
| 39 | `cable_crunch` | 跪姿纜繩捲腹 | ascending | 68% | 24% / 95% / 90% | OK |
