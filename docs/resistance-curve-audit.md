# OOKM Muscle Sim - 40 Resistance Curves Audit (2026-12-15, v19)

Computed from actual external moment arm `|(r_load - r_joint) x F_hat|` across 41 ROM samples (0%-100%) in `js/resistanceCurve.js`.

Result: **40 / 40 consistent with resistance_profile**.

| # | id | name | profile | peak % | peakRange | 0% / 50% / 100% | status |
|---:|---|---|---|---:|---|---|---|
| 0 | `incline_chest_press` | 上斜啞鈴臥推（上胸） | descending | 23% | [0, 0.25] | 95% / 89% / 37% | OK |
| 1 | `barbell_bench_press` | 槓鈴平胸臥推 | descending | 5% | [0, 0.2] | 100% / 85% / 47% | OK |
| 2 | `pec_deck` | 蝴蝶機夾胸 | overall | 53% | [0.1, 0.9] | 93% / 100% / 93% | OK |
| 3 | `cable_fly` | 高滑輪纜繩夾胸 | descending | 0% | [0, 0.38] | 100% / 55% / 11% | OK |
| 4 | `single_arm_cable_pulldown` | 單臂高位纜繩下拉 | overall | 57% | [0.35, 0.85] | 9% / 99% / 73% | OK |
| 5 | `lat_pulldown` | 高位下拉 | overall | 63% | [0.12, 0.88] | 71% / 99% / 91% | OK |
| 6 | `straight_arm_pulldown` | 直臂下壓 | descending | 5% | [0, 0.52] | 100% / 75% / 12% | OK |
| 7 | `bent_over_row` | 俯身槓鈴划船 | ascending | 100% | [0.6, 1] | 37% / 41% / 100% | OK |
| 8 | `seated_row` | 坐姿纜繩划船 | overall | 75% | [0.15, 0.9] | 93% / 99% / 99% | OK |
| 9 | `face_pull_ub` | 面拉 | ascending | 78% | [0.65, 1] | 11% / 90% / 94% | OK |
| 10 | `incline_bench_press_fd` | 上斜啞鈴推舉（前三角） | descending | 23% | [0, 0.25] | 95% / 89% / 37% | OK |
| 11 | `overhead_press` | 過頭肩推 | descending | 30% | [0.15, 0.58] | 81% / 90% / 14% | OK |
| 12 | `front_raise` | 啞鈴前平舉 | ascending | 88% | [0.8, 1] | 26% / 86% / 98% | OK |
| 13 | `cable_lateral_raise` | 纜繩側平舉 | descending | 25% | [0.15, 0.45] | 65% / 83% / 27% | OK |
| 14 | `lean_in_lateral_raise` | 側傾側平舉 | overall | 80% | [0.3, 0.78] | 18% / 87% / 95% | OK |
| 15 | `dumbbell_lateral_raise` | 啞鈴側平舉 | ascending | 95% | [0.85, 1] | 22% / 82% / 100% | OK |
| 16 | `cable_rear_delt_fly` | 滑輪後束飛鳥 | overall | 55% | [0.15, 0.78] | 71% / 100% / 61% | OK |
| 17 | `face_pull_rd` | 面拉（後束） | ascending | 78% | [0.65, 1] | 11% / 90% / 94% | OK |
| 18 | `reverse_fly` | 俯身啞鈴反向飛鳥 | ascending | 98% | [0.68, 1] | 21% / 76% / 100% | OK |
| 19 | `bayesian_curl` | 貝葉斯滑輪彎舉 | descending | 28% | [0, 0.42] | 75% / 88% / 21% | OK |
| 20 | `incline_curl` | 上斜啞鈴彎舉 | overall | 60% | [0.3, 0.7] | 16% / 98% / 60% | OK |
| 21 | `high_pulley_curl` | 高滑輪彎舉 | ascending | 68% | [0.58, 1] | 28% / 94% / 81% | OK |
| 22 | `overhead_extension` | 過頭三頭伸展 | descending | 30% | [0.05, 0.5] | 83% / 90% / 3% | OK |
| 23 | `triceps_pushdown` | 繩索下壓 | descending | 35% | [0, 0.4] | 74% / 96% / 38% | OK |
| 24 | `db_kickback` | 啞鈴三頭後踢 | ascending | 83% | [0.65, 1] | 28% / 88% / 96% | OK |
| 25 | `reverse_nordic` | 反向北歐腿屈伸 | descending | 0% | [0, 0.42] | 100% / 56% / 0% | OK |
| 26 | `squat_quads` | 槓鈴深蹲 | descending | 20% | [0.12, 0.55] | 88% / 75% / 17% | OK |
| 27 | `leg_extension` | 坐姿腿伸展機 | overall | 50% | [0.3, 0.7] | 92% / 100% / 92% | OK |
| 28 | `bulgarian_split_squat` | 保加利亞分腿蹲（臀向） | descending | 0% | [0, 0.42] | 100% / 90% / 56% | OK |
| 29 | `back_extension_45` | 45° 背伸展 | overall | 48% | [0.3, 0.72] | 78% / 100% / 69% | OK |
| 30 | `hip_thrust` | 槓鈴臀推 | ascending | 95% | [0.55, 1] | 56% / 88% / 100% | OK |
| 31 | `rdl_hams` | 羅馬尼亞硬舉 | descending | 0% | [0, 0.38] | 100% / 59% / 4% | OK |
| 32 | `nordic_curl` | 北歐腿彎舉 | descending | 0% | [0, 0.45] | 100% / 69% / 7% | OK |
| 33 | `lying_leg_curl` | 俯臥腿彎舉 | overall | 50% | [0.3, 0.7] | 92% / 100% / 92% | OK |
| 34 | `standing_calf_raise` | 站姿提踵 | descending | 35% | [0, 0.45] | 91% / 98% / 72% | OK |
| 35 | `seated_calf_raise` | 坐姿提踵 | descending | 30% | [0, 0.48] | 95% / 98% / 72% | OK |
| 36 | `leg_press_calf_raise` | 腿推機提踵 | descending | 0% | [0, 0.45] | 100% / 69% / 16% | OK |
| 37 | `ab_wheel_rollout` | 健腹輪滾出 | descending | 0% | [0, 0.42] | 100% / 65% / 12% | OK |
| 38 | `hanging_leg_raise` | 懸垂舉腿 | ascending | 78% | [0.38, 0.82] | 0% / 94% / 95% | OK |
| 39 | `cable_crunch` | 跪姿纜繩捲腹 | ascending | 68% | [0.52, 1] | 24% / 95% / 90% | OK |
