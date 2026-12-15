/**
 * Complete catalog of 33 exercises across 13 muscle groups.
 *
 * Convention for every exercise:
 *   t = 0.0 -> Lengthened / stretched end of ROM for the target muscle
 *   t = 0.5 -> Mid-range of ROM
 *   t = 1.0 -> Shortened / contracted end of ROM for the target muscle
 *
 * Pose object fields:
 *   bodyTilt  (deg): 0 upright, +45 leaning forward, +90 prone, -90 supine, -35 incline back
 *   spine     (deg): 0 neutral, +45 flexed forward (crunch), -15 arched/extended
 *   shoulder  (deg): 0 down along torso, +90 forward, +180 overhead, -45 behind torso
 *   elbow     (deg): 0 straight, +140 fully flexed
 *   hip       (deg): 0 straight with torso, +90 flexed forward, -20 hyperextended
 *   knee      (deg): 0 straight, +135 flexed backward
 *   ankle     (deg): 0 neutral 90deg to shin, +25 dorsiflexed, -40 plantarflexed
 *   horizBias (num): optional -1..+1 horizontal/cross-body bias for 2D projection of chest/delt
 *   scapRetract(num): optional -1..+1 scapular protraction/retraction bias for upper back/rear delt
 *   rearLeg   (obj): optional { hip, knee, ankle } for split stance (Bulgarian split squat)
 */

// Shared keyframe definitions ensure 100% identical kinematics across multi-muscle views of the same lift
const SHARED_KEYFRAMES = {
  face_pull: [
    { t: 0, bodyTilt: -4, spine: 0, neck: 0, shoulder: 90, plane: 4, rot: 80, elbow: 6, hip: 4, knee: 10, ankle: 2, scapRetract: -0.85 },
    { t: 0.5, bodyTilt: -5, spine: 0, neck: 0, shoulder: 89, plane: 50, rot: 45, elbow: 68, hip: 3, knee: 10, ankle: 2, scapRetract: 0.1 },
    { t: 1, bodyTilt: -6, spine: 0, neck: 0, shoulder: 88, plane: 96, rot: 10, elbow: 120, hip: 2, knee: 10, ankle: 2, scapRetract: 0.95 },
  ],
  squat: [
    { t: 0, bodyTilt: 33, spine: 0, neck: 0, shoulder: 18, plane: 95, rot: 15, elbow: 122, hip: 128, knee: 125, ankle: 30 },
    { t: 0.5, bodyTilt: 22, spine: 0, neck: 0, shoulder: 18, plane: 95, rot: 15, elbow: 122, hip: 68, knee: 66, ankle: 20 },
    { t: 1, bodyTilt: 4, spine: 0, neck: 0, shoulder: 18, plane: 95, rot: 15, elbow: 122, hip: 8, knee: 6, ankle: 2 },
  ],
  rdl: [
    { t: 0, bodyTilt: 52, spine: 0, neck: 0, shoulder: 38, elbow: 4, hip: 75, knee: 18, ankle: -5 },
    { t: 0.5, bodyTilt: 28, spine: 0, neck: 0, shoulder: 21, elbow: 4, hip: 41, knee: 12, ankle: -1 },
    { t: 1, bodyTilt: 2, spine: 0, neck: 0, shoulder: 11, elbow: 4, hip: 5, knee: 6, ankle: 3 },
  ],
};

export const EXERCISES = [
  // =========================================================================
  // 1. CHEST 胸
  // =========================================================================
  {
    id: 'cable_fly',
    muscleId: 'chest',
    synergists: ['front_delt'],
    position: 'shortened',
    name: { zh: '纜繩夾胸', en: 'Cable Fly' },
    planeNote: 'planeNoteHorizontal',
    anchor: 'ground',
    prop: 'cable_rear',
    forceType: 'cable',
    forceAngleDeg: 180, // side pulleys pull the hands back out laterally (horizontal abduction direction)
    planeView: 'top',
    peakRange: [0.68, 1.0],
    keyframes: [
      { t: 0, bodyTilt: 10, spine: 0, shoulder: 86, plane: 100, rot: 90, elbow: 22, hip: 12, knee: 12, ankle: 10 },
      { t: 0.5, bodyTilt: 10, spine: 0, shoulder: 86, plane: 52, rot: 90, elbow: 22, hip: 12, knee: 12, ankle: 10 },
      { t: 1, bodyTilt: 10, spine: 0, shoulder: 86, plane: 8, rot: 90, elbow: 20, hip: 12, knee: 12, ankle: 10 },
    ],
    notes: {
      zh: {
        summary: '雙臂全程維持約肩／胸高度，在水平面由身體兩側向前「抱樹」（水平內收）。兩側滑輪把雙手拉回外側，雙手合攜到身前（最短位）時阻力仍然充足。',
        peak: '雙手合攏夾緊於胸前（行程 70–100%）',
        longest: '雙臂向兩側打開、略後於肩線（水平外展，行程 0%）',
        shortest: '雙手於胸前收緊（行程 100%）',
        cue: '微屈手肘並保持固定角度，想像用上臂內側向胸前擠壓。',
      },
      en: {
        summary: 'Arms stay at roughly shoulder/chest height and sweep from the sides to the front in the horizontal plane (horizontal adduction). Side pulleys keep pulling the hands back outward, so tension stays high as the hands meet in front (shortened position).',
        peak: 'Hands meeting / slightly crossing in front (70–100% ROM)',
        longest: 'Arms open out to the sides, slightly behind the shoulder line (horizontal abduction, 0% ROM)',
        shortest: 'Hands together in front of the chest (horizontal adduction, 100% ROM)',
        cue: 'Keep a soft, fixed elbow bend and focus on driving your upper arms across your chest.',
      },
    },
  },
  {
    id: 'barbell_bench_press',
    muscleId: 'chest',
    synergists: ['front_delt', 'triceps'],
    position: 'mid',
    name: { zh: '槓鈴臥推', en: 'Barbell Bench Press' },
    anchor: 'bench_supine',
    prop: 'flat_bench_bar',
    forceType: 'gravity',
    forceAngleDeg: 90,
    planeView: 'top',
    startAt: 1,
    peakRange: [0.28, 0.68],
    keyframes: [
      { t: 0, bodyTilt: -90, spine: -6, shoulder: 62, plane: 120, rot: 104, elbow: 115, hip: -15, knee: 75, ankle: 0 },
      { t: 0.5, bodyTilt: -90, spine: -6, shoulder: 76, plane: 66, rot: 96, elbow: 62, hip: -15, knee: 75, ankle: 0 },
      { t: 1, bodyTilt: -90, spine: -6, shoulder: 88, plane: 24, rot: 90, elbow: 5, hip: -15, knee: 75, ankle: 0 },
    ],
    notes: {
      zh: {
        summary: '底位上臂與軀幹約成 45–75°（非 90° 外展），前臂垂直，槓鈴觸及下胸骨；推起時結合水平內收與伸肘，槓鈴向肩部上方稍微弧形移動。重力力矩在離胸至中段最大，主打胸肌中段。',
        peak: '槓鈴離開胸口至半程推起（行程 30–70%）',
        longest: '槓鈴觸及下胸骨、上臂外展約 65°、手肘略低於軀幹（行程 0%）',
        shortest: '雙臂伸直鎖定於胸上方（行程 100%）',
        cue: '肩胛下沉後收，前臂保持垂直地面，穩定推起。',
      },
      en: {
        summary: 'At the bottom the upper arms sit about 45–75° from the torso (not flared to 90°), forearms vertical, bar touching the lower sternum. The press combines horizontal adduction with elbow extension as the bar drifts slightly toward the shoulders. Gravity torque peaks off the chest through the midrange.',
        peak: 'Off the chest through midrange drive (30–70% ROM)',
        longest: 'Bar on lower sternum, upper arms ~65° from torso, elbows slightly below torso (0% ROM)',
        shortest: 'Arms locked out above shoulders (100% ROM)',
        cue: 'Keep scapulae retracted, forearms stacked vertically under the bar, and press smoothly.',
      },
    },
  },
  {
    id: 'dumbbell_fly',
    muscleId: 'chest',
    synergists: ['front_delt'],
    position: 'lengthened',
    name: { zh: '啞鈴飛鳥', en: 'Dumbbell Fly' },
    planeNote: 'planeNoteHorizontal',
    anchor: 'bench_supine',
    prop: 'flat_bench_db',
    forceType: 'gravity',
    forceAngleDeg: 90,
    planeView: 'top',
    startAt: 1,
    peakRange: [0.0, 0.38],
    keyframes: [
      { t: 0, bodyTilt: -90, spine: -6, shoulder: 88, plane: 82, rot: 90, elbow: 26, hip: -15, knee: 75, ankle: 0 },
      { t: 0.5, bodyTilt: -90, spine: -6, shoulder: 89, plane: 46, rot: 90, elbow: 22, hip: -15, knee: 75, ankle: 0 },
      { t: 1, bodyTilt: -90, spine: -6, shoulder: 90, plane: 14, rot: 90, elbow: 18, hip: -15, knee: 75, ankle: 0 },
    ],
    notes: {
      zh: {
        summary: '肩關節全程維持約 90°（相對軀幹），雙臂只在水平面由兩側打開（水平外展）合攜到胸口正上方（水平內收），雙手保持在胸口上方。底部打開時重力力臂最長、張力最大；合攜到頂時力臂接近零。',
        peak: '底部大幅展開伸展段（行程 0–38%）',
        longest: '雙臂向兩側水平外展打開、手維持胸口上方（行程 0%）',
        shortest: '雙手水平內收合攏於胸正上方（行程 100%）',
        cue: '下放有控制地感受胸肌拉伸，無需將啞鈴在頂端硬碰。',
      },
      en: {
        summary: 'The shoulder stays at about 90° relative to the trunk; the arms only open out to the sides (horizontal abduction) and close back over the chest (horizontal adduction), with the hands staying above the chest. The gravity lever arm is longest in the open bottom position and near zero at the top.',
        peak: 'Deep bottom stretched range (0–38% ROM)',
        longest: 'Arms opened wide in horizontal abduction, hands above chest level (0% ROM)',
        shortest: 'Dumbbells horizontally adducted over chest (100% ROM)',
        cue: 'Control the eccentric into a deep stretch without over-dropping the shoulders.',
      },
    },
  },

  // =========================================================================
  // 2. LATS 背闊肌
  // =========================================================================
  {
    id: 'straight_arm_pulldown',
    muscleId: 'lats',
    synergists: ['triceps', 'rear_delt'],
    position: 'shortened',
    name: { zh: '直臂下壓', en: 'Straight-Arm Pulldown' },
    anchor: 'ground',
    prop: 'cable_high_front',
    forceType: 'cable',
    forceAngleDeg: -38, // cable pulls up and forward
    peakRange: [0.65, 1.0],
    keyframes: [
      { t: 0, bodyTilt: 22, spine: 0, shoulder: 116, elbow: 12, hip: 30, knee: 16, ankle: 8 },
      { t: 0.5, bodyTilt: 22, spine: 0, shoulder: 52, elbow: 12, hip: 30, knee: 16, ankle: 8 },
      { t: 1, bodyTilt: 22, spine: 0, shoulder: -10, elbow: 10, hip: 30, knee: 16, ankle: 8 },
    ],
    notes: {
      zh: {
        summary: '上身微前傾並將纜繩由高處壓向髖部後方，手臂進入肩伸展末端（最短位）時與纜繩接近垂直，給予背闊肌最強烈的末端收縮張力。',
        peak: '雙手壓至大腿旁並向後延伸（行程 65–100%）',
        longest: '雙臂向前上方伸展（行程 0%）',
        shortest: '肩關節完全後伸、背闊肌夾緊（行程 100%）',
        cue: '固定微屈手肘，想像把橫桿壓向褲袋後方同時挺胸。',
      },
      en: {
        summary: 'With a slight torso hinge and high front cable, the line of pull meets the arm near 90° as you sweep past the hips, delivering peak resistance in the fully shortened position.',
        peak: 'Sweeping past hips into shoulder extension (65–100% ROM)',
        longest: 'Arms extended forward-upward (0% ROM)',
        shortest: 'Arms pulled behind torso line (100% ROM)',
        cue: 'Keep elbows softly locked and drive arms down toward your pockets while keeping chest tall.',
      },
    },
  },
  {
    id: 'lat_pulldown',
    muscleId: 'lats',
    synergists: ['biceps', 'upper_back'],
    position: 'mid',
    name: { zh: '高位下拉', en: 'Lat Pulldown' },
    anchor: 'seated',
    prop: 'pulldown_machine',
    forceType: 'cable',
    forceAngleDeg: -90, // vertical cable upward
    planeView: 'front',
    peakRange: [0.30, 0.68],
    keyframes: [
      { t: 0, bodyTilt: -6, spine: -2, shoulder: 166, plane: 60, rot: 20, elbow: 8, hip: 84, knee: 90, ankle: 0 },
      { t: 0.5, bodyTilt: -10, spine: -3, shoulder: 92, plane: 65, rot: 12, elbow: 74, hip: 80, knee: 90, ankle: 0 },
      { t: 1, bodyTilt: -12, spine: -4, shoulder: 24, plane: 55, rot: 5, elbow: 124, hip: 78, knee: 90, ankle: 0 },
    ],
    notes: {
      zh: {
        summary: '垂直向上的纜繩阻力在手臂拉至頭側至胸前中段時力臂最大，提供平滑且集中的背闊肌中段張力。',
        peak: '下拉中段，上臂接近水平（行程 30–68%）',
        longest: '雙臂完全高舉過頭（行程 0%）',
        shortest: '手肘下拉收緊至體側（行程 100%）',
        cue: '先下壓肩胛，再將手肘垂直拉向身體兩側，避免過度後仰借力。',
      },
      en: {
        summary: 'Vertical cable resistance creates peak shoulder moment arm through the middle of the pull as the upper arms travel from overhead down toward horizontal.',
        peak: 'Mid-pull as upper arms pass horizontal (30–68% ROM)',
        longest: 'Arms fully stretched overhead (0% ROM)',
        shortest: 'Elbows pulled down beside ribs (100% ROM)',
        cue: 'Depress your shoulders first and drive elbows down toward your hips.',
      },
    },
  },
  {
    id: 'one_arm_row',
    muscleId: 'lats',
    synergists: ['upper_back', 'biceps', 'rear_delt'],
    position: 'lengthened',
    name: { zh: '單臂啞鈴划船', en: 'One-Arm Row' },
    anchor: 'ground',
    prop: 'hinge_db',
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.0, 0.40],
    keyframes: [
      { t: 0, bodyTilt: 58, spine: 0, shoulder: 72, elbow: 8, hip: 72, knee: 22, ankle: 8, scapRetract: -0.65 },
      { t: 0.5, bodyTilt: 58, spine: 0, shoulder: 24, elbow: 54, hip: 72, knee: 22, ankle: 8, scapRetract: 0.1 },
      { t: 1, bodyTilt: 58, spine: 0, shoulder: -24, elbow: 92, hip: 72, knee: 22, ankle: 8, scapRetract: 0.8 },
    ],
    notes: {
      zh: {
        summary: '俯身單臂划船啟動時，手臂前伸下方讓背闊肌充分拉長，且重力在啟動至前段即形成高張力，適合強化背闊肌的長位發力。',
        peak: '底部前伸啟動至前半程（行程 0–40%）',
        longest: '手臂自然垂下微前探（行程 0%）',
        shortest: '手肘沿弧線拉向髖部後方（行程 100%）',
        cue: '把啞鈴沿弧線拉向髖關節而非直拉向胸口，底部容許背闊肌充分伸展。',
      },
      en: {
        summary: 'Reaching slightly forward at the bottom stretches the lat fibers under gravity, loading the lengthened initiation phase as you sweep the dumbbell back toward your hip.',
        peak: 'Bottom reach & early pull (0–40% ROM)',
        longest: 'Arm hanging slightly forward under torso (0% ROM)',
        shortest: 'Elbow rowed back toward hip (100% ROM)',
        cue: 'Sweep the dumbbell in an arc toward your hip rather than pulling straight up to your chest.',
      },
    },
  },

  // =========================================================================
  // 3. UPPER BACK 上背
  // =========================================================================
  {
    id: 'face_pull_ub',
    muscleId: 'upper_back',
    synergists: ['rear_delt', 'biceps'],
    position: 'shortened',
    name: { zh: '面拉', en: 'Face Pull' },
    anchor: 'ground',
    prop: 'cable_mid_front',
    forceType: 'cable',
    forceAngleDeg: -6, // pulls straight forward horizontally
    planeView: 'top',
    peakRange: [0.68, 1.0],
    keyframes: SHARED_KEYFRAMES.face_pull,
    notes: {
      zh: {
        summary: '手肘全程維持肩高，雙臂由前方向兩側水平外展，配合肩外旋把雙手拉到耳側，同時肩胛大幅後收；水平纜繩在收縮終點（最短位）仍維持拉力，精準訓練中下斜方肌與菱形肌。',
        peak: '雙手拉至耳側、肩胛夾緊（行程 68–100%）',
        longest: '雙臂向前完全伸出、肩胛前引（行程 0%）',
        shortest: '雙肘向後展開、上背收緊（行程 100%）',
        cue: '保持手肘高於或平齊肩膀，拉到末端停頓 1 秒感受上背擠壓。',
      },
      en: {
        summary: 'Elbows stay at shoulder height while the arms open from the front out to the sides (horizontal abduction) and the shoulders externally rotate to bring the hands beside the ears, with full scapular retraction. Horizontal cable tension stays high at that shortened end position for the mid-traps and rhomboids.',
        peak: 'Full scapular squeeze beside ears (68–100% ROM)',
        longest: 'Arms protracted straight forward (0% ROM)',
        shortest: 'Elbows pulled back with scapulae pinched (100% ROM)',
        cue: 'Pull toward your forehead/ears and pause briefly at peak retraction.',
      },
    },
  },
  {
    id: 'seated_row',
    muscleId: 'upper_back',
    synergists: ['lats', 'rear_delt', 'biceps'],
    position: 'mid',
    name: { zh: '坐姿划船', en: 'Seated Row' },
    anchor: 'seated',
    prop: 'seated_cable_row',
    feetFree: true,
    forceType: 'cable',
    forceAngleDeg: 0, // horizontal front cable
    peakRange: [0.30, 0.72],
    keyframes: [
      { t: 0, bodyTilt: 10, spine: 4, shoulder: 86, elbow: 8, hip: 102, knee: 22, ankle: 0, scapRetract: -0.85 },
      { t: 0.5, bodyTilt: 3, spine: 0, shoulder: 26, elbow: 62, hip: 95, knee: 22, ankle: 0, scapRetract: 0.05 },
      { t: 1, bodyTilt: -4, spine: -2, shoulder: -34, elbow: 112, hip: 88, knee: 22, ankle: 0, scapRetract: 0.9 },
    ],
    notes: {
      zh: {
        summary: '水平拉動阻力在整個划船中段保持均勻高張力，兼顧肩胛前引伸展與後收收縮，是上背中段張力的經典動作。',
        peak: '手肘經過身體中段向後拉（行程 30–72%）',
        longest: '雙臂前伸、肩胛打開（行程 0%）',
        shortest: '握把貼近上腹、肩胛收緊（行程 100%）',
        cue: '保持軀幹穩定，不要大幅前後搖晃，專注用上背帶動肩胛後收。',
      },
      en: {
        summary: 'Horizontal cable pull delivers smooth, balanced resistance across the middle of the row as the elbows travel back and scapulae glide into retraction.',
        peak: 'Mid-stroke pull as elbows pass torso (30–72% ROM)',
        longest: 'Arms reached forward with protracted scapulae (0% ROM)',
        shortest: 'Handle pulled to lower chest/ribs (100% ROM)',
        cue: 'Keep torso upright and drive elbows straight back without swinging.',
      },
    },
  },
  {
    id: 'bent_over_row',
    muscleId: 'upper_back',
    synergists: ['lats', 'rear_delt', 'biceps', 'glutes'],
    position: 'lengthened',
    name: { zh: '俯身槓鈴划船', en: 'Bent-Over Row' },
    anchor: 'ground',
    prop: 'hinge_barbell',
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.0, 0.42],
    keyframes: [
      { t: 0, bodyTilt: 54, spine: 0, shoulder: 45, elbow: 6, hip: 80, knee: 22, ankle: -4, scapRetract: -0.8 },
      { t: 0.5, bodyTilt: 54, spine: 0, shoulder: 6, elbow: 60, hip: 80, knee: 22, ankle: -4, scapRetract: 0.1 },
      { t: 1, bodyTilt: 54, spine: 0, shoulder: -36, elbow: 110, hip: 80, knee: 22, ankle: -4, scapRetract: 0.9 },
    ],
    notes: {
      zh: {
        summary: '俯身姿態下槓鈴受重力垂直向下拉扯肩胛，在底部伸展啟動段即承受極高負荷，非常適合刺激上背在拉長位的力量。',
        peak: '底部伸展啟動至前半程（行程 0–42%）',
        longest: '槓鈴懸垂下方、肩胛前伸拉長（行程 0%）',
        shortest: '槓鈴拉至下胸／上腹（行程 100%）',
        cue: '保持核心收緊與穩定俯身角度，有控制地放低至底部伸展。',
      },
      en: {
        summary: 'Hinged over a barbell, gravity pulls straight down against the protracted upper back right from the stretched bottom position, heavily loading the lengthened range.',
        peak: 'Stretched bottom initiation (0–42% ROM)',
        longest: 'Bar hanging below shoulders, scapulae protracted (0% ROM)',
        shortest: 'Bar rowed into lower chest/upper abs (100% ROM)',
        cue: 'Brace your core to lock torso angle and control the lower into a full stretch.',
      },
    },
  },

  // =========================================================================
  // 4. FRONT DELT 前三角
  // =========================================================================
  {
    id: 'front_raise',
    muscleId: 'front_delt',
    synergists: ['side_delt', 'chest'],
    position: 'shortened',
    name: { zh: '前平舉', en: 'Front Raise' },
    anchor: 'ground',
    prop: 'standing_db',
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.68, 1.0],
    keyframes: [
      { t: 0, bodyTilt: 0, spine: 0, shoulder: 6, elbow: 14, hip: 4, knee: 8, ankle: 4 },
      { t: 0.5, bodyTilt: 0, spine: 0, shoulder: 50, elbow: 14, hip: 4, knee: 8, ankle: 4 },
      { t: 1, bodyTilt: 0, spine: 0, shoulder: 95, elbow: 14, hip: 4, knee: 8, ankle: 4 },
    ],
    notes: {
      zh: {
        summary: '啞鈴直臂前舉時，手臂舉至水平與肩齊高（前三角大幅縮短位）力臂最長、重力矩達到頂峰；垂下時張力接近零。',
        peak: '手臂平舉至肩高附近（行程 68–100%）',
        longest: '手臂垂於大腿前方（行程 0%）',
        shortest: '手臂舉至略高於肩水平（行程 100%）',
        cue: '保持身體穩定不借力後仰，緩慢下放維持控制。',
      },
      en: {
        summary: 'With gravity pulling vertically, the shoulder moment arm reaches its maximum right as the arm approaches horizontal (shortened front delt position), while tension is minimal at the bottom.',
        peak: 'Arm raised near shoulder height (68–100% ROM)',
        longest: 'Arm resting down in front of thighs (0% ROM)',
        shortest: 'Arm lifted slightly above horizontal (100% ROM)',
        cue: 'Avoid leaning back; raise smoothly to eye/shoulder level and control the descent.',
      },
    },
  },
  {
    id: 'overhead_press',
    muscleId: 'front_delt',
    synergists: ['side_delt', 'triceps'],
    position: 'mid',
    name: { zh: '過頭推舉', en: 'Overhead Press' },
    anchor: 'ground',
    prop: 'standing_barbell',
    forceType: 'gravity',
    forceAngleDeg: 90,
    planeView: 'front',
    peakRange: [0.25, 0.65],
    keyframes: [
      { t: 0, bodyTilt: -3, spine: -2, shoulder: 38, plane: 35, rot: 10, elbow: 138, hip: 1, knee: 6, ankle: 2 },
      { t: 0.5, bodyTilt: -2, spine: -2, shoulder: 104, plane: 35, rot: 12, elbow: 78, hip: 2, knee: 6, ankle: 2 },
      { t: 1, bodyTilt: 0, spine: 0, shoulder: 174, plane: 25, rot: 0, elbow: 6, hip: 4, knee: 6, ankle: 2 },
    ],
    notes: {
      zh: {
        summary: '從鎖骨推舉至頭頂，前三角在肩部起推至額頭高度的中段行程受力最大；推至完全鎖定時重量由關節骨架垂直承托。',
        peak: '由下巴推過額頭的中段行程（行程 25–65%）',
        longest: '槓鈴置於上胸鎖骨位（行程 0%）',
        shortest: '雙臂完全伸直舉過頭頂（行程 100%）',
        cue: '收緊核心與臀部，槓鈴垂直向上推過頭頂，避免腰椎過度反弓。',
      },
      en: {
        summary: 'Pressing from the clavicle overhead challenges the anterior deltoid hardest through the lower-to-mid press before skeletal stacking takes over at lockout.',
        peak: 'Chin-to-forehead midrange drive (25–65% ROM)',
        longest: 'Bar racked at collarbone/upper chest (0% ROM)',
        shortest: 'Arms locked vertically overhead (100% ROM)',
        cue: 'Brace abs and glutes tightly to keep the lower back neutral as you press straight up.',
      },
    },
  },

  // =========================================================================
  // 5. SIDE DELT 中三角
  // =========================================================================
  {
    id: 'cable_lateral_raise',
    muscleId: 'side_delt',
    synergists: ['front_delt'],
    position: 'lengthened',
    name: { zh: '纜繩側平舉', en: 'Cable Lateral Raise' },
    planeNote: 'planeNoteFrontal',
    anchor: 'ground',
    prop: 'cable_low_hip',
    forceType: 'cable',
    forceAngleDeg: 95, // pulls down-and-inward toward opposite low pulley in frontal plane
    planeView: 'front',
    peakRange: [0.0, 0.42],
    keyframes: [
      { t: 0, bodyTilt: 0, spine: 0, shoulder: -16, plane: 90, rot: 90, elbow: 16, hip: 4, knee: 8, ankle: 4 },
      { t: 0.5, bodyTilt: 0, spine: 0, shoulder: 40, plane: 90, rot: 90, elbow: 16, hip: 4, knee: 8, ankle: 4 },
      { t: 1, bodyTilt: 0, spine: 0, shoulder: 92, plane: 90, rot: 90, elbow: 16, hip: 4, knee: 8, ankle: 4 },
    ],
    notes: {
      zh: {
        summary: '將滑輪設於手腕／髖部高度，纜繩橫向拉扯讓中三角在手臂垂於身前／跨過中線（最長位）就承受最大力矩，彌補啞鈴底部無張力的缺點。',
        peak: '底部跨體啟動至前半程（行程 0–42%）',
        longest: '手臂垂下微跨身體中線（行程 0%）',
        shortest: '手臂外展至略高於肩平（行程 100%）',
        cue: '將滑輪調至約髖部高度，感受起始位中三角即被明顯拉緊。',
      },
      en: {
        summary: 'Setting the cable pulley near hip height directs resistance sideways right at the bottom cross-body stretch, overloading the side delt where dumbbells lose tension.',
        peak: 'Stretched bottom initiation (0–42% ROM)',
        longest: 'Arm across hip/midline at start (0% ROM)',
        shortest: 'Arm abducted to shoulder height (100% ROM)',
        cue: 'Set the pulley around wrist/hip height and lift smoothly out to the side without shrugging.',
      },
    },
  },
  {
    id: 'dumbbell_lateral_raise',
    muscleId: 'side_delt',
    synergists: ['front_delt'],
    position: 'mid',
    name: { zh: '啞鈴側平舉', en: 'Dumbbell Lateral Raise' },
    planeNote: 'planeNoteFrontal',
    anchor: 'ground',
    prop: 'standing_db',
    forceType: 'gravity',
    forceAngleDeg: 90,
    planeView: 'front',
    peakRange: [0.45, 0.88],
    keyframes: [
      { t: 0, bodyTilt: 4, spine: 0, shoulder: 4, plane: 82, rot: 90, elbow: 18, hip: 6, knee: 8, ankle: 6 },
      { t: 0.5, bodyTilt: 4, spine: 0, shoulder: 48, plane: 82, rot: 90, elbow: 18, hip: 6, knee: 8, ankle: 6 },
      { t: 1, bodyTilt: 4, spine: 0, shoulder: 92, plane: 82, rot: 90, elbow: 18, hip: 6, knee: 8, ankle: 6 },
    ],
    notes: {
      zh: {
        summary: '啞鈴受重力垂直向下，手臂垂下時張力極低，隨手臂舉起至中上段接近肩水平時張力急升，主要刺激中三角的中至偏短段。',
        peak: '手臂外展中上段至肩水平（行程 45–88%）',
        longest: '手臂自然垂於體側（行程 0%）',
        shortest: '手臂平舉至肩高（行程 100%）',
        cue: '向兩側「推遠」而非向上聳肩，手臂可略微前傾約 20–30° 順應肩胛平面。',
      },
      en: {
        summary: 'Gravity produces near-zero torque at your sides and ramps up sharply through the middle toward shoulder height, focusing tension on the mid-to-upper lateral raise.',
        peak: 'Mid-to-upper arc approaching horizontal (45–88% ROM)',
        longest: 'Arms hanging at sides (0% ROM)',
        shortest: 'Arms raised to shoulder height (100% ROM)',
        cue: 'Reach outward rather than shrugging up, slightly angled forward in the scapular plane.',
      },
    },
  },

  // =========================================================================
  // 6. REAR DELT 後三角
  // =========================================================================
  {
    id: 'reverse_fly',
    muscleId: 'rear_delt',
    synergists: ['upper_back'],
    position: 'shortened',
    name: { zh: '反向飛鳥', en: 'Reverse Fly' },
    planeNote: 'planeNoteHorizontal',
    anchor: 'ground',
    prop: 'hinge_db',
    forceType: 'gravity',
    forceAngleDeg: 90,
    planeView: 'top',
    peakRange: [0.68, 1.0],
    keyframes: [
      { t: 0, bodyTilt: 62, spine: 0, shoulder: 72, plane: 6, rot: 90, elbow: 20, hip: 80, knee: 24, ankle: 6, scapRetract: -0.6 },
      { t: 0.5, bodyTilt: 62, spine: 0, shoulder: 82, plane: 55, rot: 90, elbow: 20, hip: 80, knee: 24, ankle: 6, scapRetract: 0.1 },
      { t: 1, bodyTilt: 62, spine: 0, shoulder: 88, plane: 102, rot: 90, elbow: 20, hip: 80, knee: 24, ankle: 6, scapRetract: 0.85 },
    ],
    notes: {
      zh: {
        summary: '俯身反向飛鳥是水平外展：雙臂由胸前下方向兩側展開至與肩線平齊／略後方（並非向後伸肩）。手臂展開到頂時重力力矩最高，重點鍛鍊後三角的最短收縮位。',
        peak: '雙臂向兩側水平外展至最高點（行程 68–100%）',
        longest: '雙手自然垂於胸前下方（行程 0%）',
        shortest: '手臂向兩側水平外展至肩線略後（行程 100%）',
        cue: '把重量「向兩側掃開」而非猛力夾緊肩胛骨，讓張力留在後三角肌上。',
      },
      en: {
        summary: 'A reverse fly is pure horizontal abduction: the arms stay near ~90° to the torso and sweep from beneath the chest out to the sides (not sagittal shoulder extension). Gravitational torque peaks at the wide top position, loading the shortened rear delt.',
        peak: 'Top horizontal-abduction sweep out to the sides (68–100% ROM)',
        longest: 'Arms hanging under chest (0% ROM)',
        shortest: 'Arms horizontally abducted out to shoulder line (100% ROM)',
        cue: 'Sweep the weights wide out to the sides rather than overly pinching the shoulder blades.',
      },
    },
  },
  {
    id: 'face_pull_rd',
    muscleId: 'rear_delt',
    synergists: ['upper_back', 'biceps'],
    position: 'mid',
    name: { zh: '面拉（後三角）', en: 'Face Pull' },
    anchor: 'ground',
    prop: 'cable_mid_front',
    forceType: 'cable',
    forceAngleDeg: -6,
    planeView: 'top',
    peakRange: [0.30, 0.72],
    keyframes: SHARED_KEYFRAMES.face_pull,
    notes: {
      zh: {
        summary: '手肘保持肩高，由前方向外水平外展，再加上肩外旋把雙手帶到耳側。後三角在水平外展的中段行程維持穩定高張力，同時強化肩外旋穩定。',
        peak: '手肘向後拉過軀幹中段（行程 30–72%）',
        longest: '雙臂向前伸直（行程 0%）',
        shortest: '手肘拉至肩後並配合肩外旋（行程 100%）',
        cue: '拉到接近臉部時稍微把手背轉向後方（外旋），減少上斜方代償。',
      },
      en: {
        summary: 'Elbows stay at shoulder height as the arms horizontally abduct from the front out to the sides, then the shoulders externally rotate to bring the hands beside the ears. The rear delts stay loaded through the middle of that horizontal-abduction arc.',
        peak: 'Mid-pull as elbows drive past torso (30–72% ROM)',
        longest: 'Arms extended straight forward (0% ROM)',
        shortest: 'Elbows pulled back with external rotation (100% ROM)',
        cue: 'Lead with your wrists/thumbs rotating back at the end without shrugging.',
      },
    },
  },

  // =========================================================================
  // 7. BICEPS 二頭
  // =========================================================================
  {
    id: 'concentration_curl',
    muscleId: 'biceps',
    synergists: [],
    position: 'shortened',
    name: { zh: '集中彎舉', en: 'Concentration Curl' },
    anchor: 'seated',
    prop: 'seated_conc_db',
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.62, 1.0],
    keyframes: [
      { t: 0, bodyTilt: 28, spine: 4, shoulder: 32, elbow: 14, hip: 118, knee: 90, ankle: 0 },
      { t: 0.5, bodyTilt: 28, spine: 4, shoulder: 32, elbow: 76, hip: 118, knee: 90, ankle: 0 },
      { t: 1, bodyTilt: 28, spine: 4, shoulder: 32, elbow: 138, hip: 118, knee: 90, ankle: 0 },
    ],
    notes: {
      zh: {
        summary: '坐姿前傾令上臂固定於肩屈曲位（雙關節二頭肌在肩端已預先縮短），加上上臂斜向前方，使手肘深度屈曲時依然維持張力，主打二頭肌最短位收縮。',
        peak: '手肘彎舉至頂峰擠壓段（行程 62–100%）',
        longest: '手肘向下接近伸直（因肩前屈，並未達極限拉長）',
        shortest: '肩前屈＋肘完全屈曲（雙端最短收縮）',
        cue: '上臂緊貼大腿內側固定不動，頂點刻意旋轉小指向上加強頂峰收縮。',
      },
      en: {
        summary: 'Leaning forward places the shoulder in flexion (pre-shortening the biarticular biceps at the shoulder) while keeping gravity tension high into peak elbow flexion.',
        peak: 'Upper half into full elbow squeeze (62–100% ROM)',
        longest: 'Elbow extended downward (moderate stretch due to shoulder flexion)',
        shortest: 'Flexed shoulder + fully flexed elbow (100% ROM)',
        cue: 'Pin your upper arm against your inner thigh and supinate hard at the top.',
      },
    },
  },
  {
    id: 'barbell_curl',
    muscleId: 'biceps',
    synergists: ['front_delt'],
    position: 'mid',
    name: { zh: '槓鈴彎舉', en: 'Barbell Curl' },
    anchor: 'ground',
    prop: 'standing_barbell',
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.32, 0.68],
    keyframes: [
      { t: 0, bodyTilt: 0, spine: 0, shoulder: 2, elbow: 8, hip: 4, knee: 8, ankle: 4 },
      { t: 0.5, bodyTilt: 0, spine: 0, shoulder: 6, elbow: 84, hip: 4, knee: 8, ankle: 4 },
      { t: 1, bodyTilt: 0, spine: 0, shoulder: 10, elbow: 136, hip: 4, knee: 8, ankle: 4 },
    ],
    notes: {
      zh: {
        summary: '站姿槓鈴彎舉在手臂屈曲至約 90°（前臂水平）時，重力與前臂垂直，力矩達到最大值，是最具代表性的二頭肌中段張力動作。',
        peak: '前臂接近水平（肘關節約 75–105°，行程 32–68%）',
        longest: '雙臂垂直下放至大腿前（行程 0%）',
        shortest: '槓鈴彎舉至胸前（行程 100%）',
        cue: '手肘固定於身體兩側，避免擺盪腰部借力。',
      },
      en: {
        summary: 'With the upper arms vertical, gravity creates maximum elbow torque right at ~90° of elbow flexion (horizontal forearm), making barbell curls the classic midrange biceps builder.',
        peak: 'Forearm horizontal around 90° elbow angle (32–68% ROM)',
        longest: 'Arms straight at thighs (0% ROM)',
        shortest: 'Bar curled toward upper chest (100% ROM)',
        cue: 'Keep elbows quiet at your sides and resist swinging your torso.',
      },
    },
  },
  {
    id: 'incline_curl',
    muscleId: 'biceps',
    synergists: [],
    position: 'lengthened',
    name: { zh: '上斜啞鈴彎舉', en: 'Incline Curl' },
    anchor: 'bench_incline',
    prop: 'incline_bench_db',
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.0, 0.42],
    keyframes: [
      { t: 0, bodyTilt: -36, spine: 0, shoulder: -36, elbow: 8, hip: 54, knee: 90, ankle: 0 },
      { t: 0.5, bodyTilt: -36, spine: 0, shoulder: -34, elbow: 74, hip: 54, knee: 90, ankle: 0 },
      { t: 1, bodyTilt: -36, spine: 0, shoulder: -28, elbow: 132, hip: 54, knee: 90, ankle: 0 },
    ],
    notes: {
      zh: {
        summary: '靠在上斜椅令肩關節向後伸展（手臂落在軀幹後方），使跨肩的二頭肌長頭被大幅預先拉長，啟動彎舉時即在最長位承受顯著張力。',
        peak: '肩後伸狀態下的底段至前半程（行程 0–42%）',
        longest: '手臂垂於椅背後方且手肘伸直（雙關節極限拉長！）',
        shortest: '手肘彎舉至最高點（肩仍微後伸）',
        cue: '全程保持手肘留在身體後方，不要在彎舉時把手肘向前抬起。',
      },
      en: {
        summary: 'Reclining on an incline bench extends the shoulder behind the torso, pre-stretching the biarticular biceps long head so the muscle works hard from a deeply lengthened position.',
        peak: 'Bottom stretched initiation through early curl (0–42% ROM)',
        longest: 'Shoulder extended behind torso + straight elbow (0% ROM)',
        shortest: 'Fully flexed elbow while keeping elbow behind torso (100% ROM)',
        cue: 'Keep your elbows pinned back behind your ribs throughout the entire rep.',
      },
    },
  },

  // =========================================================================
  // 8. TRICEPS 三頭
  // =========================================================================
  {
    id: 'triceps_pushdown',
    muscleId: 'triceps',
    synergists: [],
    position: 'shortened',
    name: { zh: '繩索下壓', en: 'Pushdown' },
    anchor: 'ground',
    prop: 'cable_pushdown',
    forceType: 'cable',
    forceAngleDeg: -72, // cable pulls upward/slightly forward
    peakRange: [0.64, 1.0],
    keyframes: [
      { t: 0, bodyTilt: 8, spine: 0, shoulder: 8, elbow: 124, hip: 12, knee: 12, ankle: 8 },
      { t: 0.5, bodyTilt: 8, spine: 0, shoulder: 4, elbow: 64, hip: 12, knee: 12, ankle: 8 },
      { t: 1, bodyTilt: 8, spine: 0, shoulder: -4, elbow: 4, hip: 12, knee: 12, ankle: 8 },
    ],
    notes: {
      zh: {
        summary: '手臂貼近體側並向下鎖死手肘（甚至微肩後伸），三頭肌長頭與外側頭同時縮短，配合繩索向上的拉扯角度，在鎖定末端（最短位）張力鮮明。',
        peak: '手肘完全伸直下壓鎖定段（行程 64–100%）',
        longest: '前臂向上屈曲（但肩部垂下，長頭未達極限拉長）',
        shortest: '肘關節完全伸直＋肩微後伸（行程 100%）',
        cue: '手肘緊夾身體兩側，下壓末端完全鎖緊三頭肌並停頓半秒。',
      },
      en: {
        summary: 'With arms at your sides and slightly extended back at lockout, the triceps reach full shortening while the upward cable angle maintains crisp tension right into lockout.',
        peak: 'Lower half into full elbow lockout (64–100% ROM)',
        longest: 'Elbows bent at top (shoulder neutral, moderate length)',
        shortest: 'Elbows locked straight with slight shoulder extension (100% ROM)',
        cue: 'Pin elbows to your ribs and push all the way into a crisp lockout.',
      },
    },
  },
  {
    id: 'close_grip_bench',
    muscleId: 'triceps',
    synergists: ['chest', 'front_delt'],
    position: 'mid',
    name: { zh: '窄距臥推', en: 'Close-Grip Bench Press' },
    anchor: 'bench_supine',
    prop: 'flat_bench_bar',
    forceType: 'gravity',
    forceAngleDeg: 90,
    planeView: 'top',
    startAt: 1,
    peakRange: [0.28, 0.70],
    keyframes: [
      { t: 0, bodyTilt: -90, spine: -6, shoulder: 34, plane: 128, rot: 126, elbow: 120, hip: -15, knee: 75, ankle: 0 },
      { t: 0.5, bodyTilt: -90, spine: -6, shoulder: 62, plane: 42, rot: 98, elbow: 64, hip: -15, knee: 75, ankle: 0 },
      { t: 1, bodyTilt: -90, spine: -6, shoulder: 86, plane: 16, rot: 90, elbow: 5, hip: -15, knee: 75, ankle: 0 },
    ],
    notes: {
      zh: {
        summary: '窄距臥推增加了手肘屈伸幅度，使三頭肌在推起中段承擔極大複合負荷，同時胸肌與前三角協同出力。',
        peak: '離胸後的中段加速推起（行程 28–70%）',
        longest: '槓鈴觸及下胸、肘關節深度屈曲（行程 0%）',
        shortest: '雙臂垂直推直鎖定（行程 100%）',
        cue: '握距約與肩同寬即可（不必過窄壓迫手腕），手肘貼近身體軌跡上推。',
      },
      en: {
        summary: 'Bringing the grip to shoulder-width increases elbow flexion/extension demand, placing heavy compound overload on the triceps through the midrange of the press.',
        peak: 'Midrange press off the chest (28–70% ROM)',
        longest: 'Bar at lower chest with deeply flexed elbows (0% ROM)',
        shortest: 'Full elbow extension overhead/above chest (100% ROM)',
        cue: 'Use about a shoulder-width grip and keep elbows tucked close to your torso.',
      },
    },
  },
  {
    id: 'overhead_extension',
    muscleId: 'triceps',
    synergists: [],
    position: 'lengthened',
    name: { zh: '過頭三頭伸展', en: 'Overhead Extension' },
    anchor: 'ground',
    prop: 'overhead_db',
    forceType: 'gravity',
    forceAngleDeg: 90,
    startAt: 1,
    peakRange: [0.0, 0.42],
    keyframes: [
      { t: 0, bodyTilt: 0, spine: 0, shoulder: 168, elbow: 136, hip: 4, knee: 8, ankle: 4 },
      { t: 0.5, bodyTilt: 0, spine: 0, shoulder: 168, elbow: 72, hip: 4, knee: 8, ankle: 4 },
      { t: 1, bodyTilt: 0, spine: 0, shoulder: 168, elbow: 8, hip: 4, knee: 8, ankle: 4 },
    ],
    notes: {
      zh: {
        summary: '手臂高舉過頭令肩關節完全前屈，直接把跨肩的三頭肌長頭拉至極限長度；在腦後深度彎肘的底段（最長位）重力矩最大，刺激極佳。',
        peak: '重量落於腦後深伸展段（行程 0–42%）',
        longest: '肩高舉過頭＋肘完全屈曲（長頭最大拉長！）',
        shortest: '手臂於頭頂伸直（行程 100%）',
        cue: '上臂盡量貼近耳側保持穩定，下放至充分拉扯後再向上伸直手肘。',
      },
      en: {
        summary: 'Raising the shoulder fully overhead stretches the biarticular triceps long head across the shoulder joint; folding the forearm behind the head maximizes length right where gravity torque peaks.',
        peak: 'Deep stretch behind the head (0–42% ROM)',
        longest: 'Shoulder overhead + fully flexed elbow (0% ROM)',
        shortest: 'Elbow extended overhead (100% ROM)',
        cue: 'Keep upper arms close to your ears and lower smoothly into a deep triceps stretch.',
      },
    },
  },

  // =========================================================================
  // 9. QUADS 股四頭
  // =========================================================================
  {
    id: 'leg_extension',
    muscleId: 'quads',
    synergists: [],
    position: 'shortened',
    name: { zh: '腿部伸展機', en: 'Leg Extension' },
    anchor: 'seated',
    prop: 'leg_ext_machine',
    feetFree: true,
    forceType: 'cable',
    forceAngleDeg: 95, // machine cam maintains high load into top lockout
    peakRange: [0.65, 1.0],
    keyframes: [
      { t: 0, bodyTilt: -6, spine: 0, shoulder: 20, elbow: 40, hip: 84, knee: 102, ankle: 5 },
      { t: 0.5, bodyTilt: -6, spine: 0, shoulder: 20, elbow: 40, hip: 84, knee: 54, ankle: 5 },
      { t: 1, bodyTilt: -6, spine: 0, shoulder: 20, elbow: 40, hip: 84, knee: 4, ankle: 5 },
    ],
    notes: {
      zh: {
        summary: '坐姿屈髖加上器械凸輪阻力，當小腿踢直鎖定膝蓋（股四頭最短位）時重力矩與張力最高，亦是唯一能直接高張力訓練股直肌收縮位的動作。',
        peak: '小腿完全踢直鎖定（行程 65–100%）',
        longest: '小腿垂下屈膝約 100°（行程 0%）',
        shortest: '膝蓋完全伸直、股四頭收緊（行程 100%）',
        cue: '把臀部穩坐椅墊不抬起，頂點刻意停頓 1 秒擠壓大腿前側。',
      },
      en: {
        summary: 'Seated hip flexion paired with machine/pad torque peaks right at full knee extension, overloading the quads — especially rectus femoris — in their fully shortened position.',
        peak: 'Top range into full knee extension (65–100% ROM)',
        longest: 'Knees bent around 100° at bottom (0% ROM)',
        shortest: 'Knees fully locked straight (100% ROM)',
        cue: 'Pull yourself down into the seat and pause briefly at full knee lockout.',
      },
    },
  },
  {
    id: 'squat_quads',
    muscleId: 'quads',
    synergists: ['glutes', 'calves'],
    position: 'mid',
    name: { zh: '深蹲', en: 'Squat' },
    anchor: 'ground',
    prop: 'squat_barbell',
    forceType: 'gravity',
    forceAngleDeg: 90,
    startAt: 1,
    displayJoints: ['hip', 'knee', 'ankle'],
    peakRange: [0.18, 0.56],
    keyframes: SHARED_KEYFRAMES.squat,
    notes: {
      zh: {
        summary: '深蹲從蹲底起立至大腿平行附近時膝關節力矩最大，股四頭肌承受強大中至偏長段張力；站直鎖定時負荷轉由骨骼承托。',
        peak: '蹲底起立至大腿平行中段（行程 20–58%）',
        longest: '深蹲底部、膝蓋前移充分屈膝（行程 0%）',
        shortest: '完全站立伸膝（行程 100%）',
        cue: '重心穩落腳掌中段，容許膝蓋自然向前超過腳尖以增加股四頭受力。',
      },
      en: {
        summary: 'Knee torque peaks coming out of the hole through parallel, making squats a powerful mid-to-long range quad builder before tension drops near standing lockout.',
        peak: 'Out of the bottom through parallel midrange (20–58% ROM)',
        longest: 'Deep squat bottom with maximal knee flexion (0% ROM)',
        shortest: 'Standing upright at top lockout (100% ROM)',
        cue: 'Stay balanced over mid-foot and allow natural forward knee travel to load the quads.',
      },
    },
  },
  {
    id: 'bulgarian_split_squat',
    muscleId: 'quads',
    synergists: ['glutes'],
    position: 'lengthened',
    name: { zh: '保加利亞分腿蹲', en: 'Bulgarian Split Squat' },
    anchor: 'ground',
    prop: 'bss_bench_db',
    forceType: 'gravity',
    forceAngleDeg: 90,
    startAt: 1,
    peakRange: [0.0, 0.42],
    keyframes: [
      {
        t: 0, bodyTilt: 18, spine: 0, shoulder: 18, elbow: 8, hip: 108, knee: 122, ankle: 32,
        rearLeg: { hip: -18, knee: 92, ankle: -35 },
      },
      {
        t: 0.5, bodyTilt: 13, spine: 0, shoulder: 13, elbow: 8, hip: 63, knee: 68, ankle: 18,
        rearLeg: { hip: -16, knee: 72, ankle: -35 },
      },
      {
        t: 1, bodyTilt: 8, spine: 0, shoulder: 8, elbow: 8, hip: 22, knee: 18, ankle: 4,
        rearLeg: { hip: -14, knee: 52, ankle: -35 },
      },
    ],
    notes: {
      zh: {
        summary: '單腳承重配合深屈膝與較直立上身，前腿股四頭在最深底位承受極高拉長張力，同時後腿股直肌也處於伸展位，是高效的最長位股四頭動作。',
        peak: '深蹲底段最大屈膝伸展位（行程 0–42%）',
        longest: '前膝深度屈曲且上身偏直立（行程 0%）',
        shortest: '前腿蹬起站直（行程 100%）',
        cue: '略微縮短步距並保持上身偏直立，讓前膝充分前移以最大化股四頭拉伸。',
      },
      en: {
        summary: 'Single-leg depth with an upright torso drives extreme knee flexion under load at the bottom, heavily overloading the lengthened position of the front-leg quads.',
        peak: 'Deep bottom lunge stretch (0–42% ROM)',
        longest: 'Deeply flexed front knee at bottom (0% ROM)',
        shortest: 'Front leg driven to standing (100% ROM)',
        cue: 'Keep torso relatively upright and let the front knee travel forward over the toes.',
      },
    },
  },

  // =========================================================================
  // 10. GLUTES 臀肌
  // =========================================================================
  {
    id: 'hip_thrust',
    muscleId: 'glutes',
    synergists: ['quads', 'hamstrings'],
    position: 'shortened',
    name: { zh: '臀推', en: 'Hip Thrust' },
    anchor: 'hip_thrust',
    prop: 'hip_thrust_bench',
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.68, 1.0],
    keyframes: [
      { t: 0, bodyTilt: -50, spine: 0, neck: 6, shoulder: 18, elbow: 35, hip: 83, knee: 107, ankle: -26 },
      { t: 0.5, bodyTilt: -66, spine: 0, neck: 12, shoulder: 12, elbow: 30, hip: 52, knee: 106, ankle: -12 },
      { t: 1, bodyTilt: -90, spine: 0, neck: 18, shoulder: 6, elbow: 25, hip: -2, knee: 88, ankle: 0 },
    ],
    notes: {
      zh: {
        summary: '頂起至骨盆水平鎖定（臀肌最短位）時，大腿與軀幹平放地面，垂直重力對髖關節產生最大力矩，因此臀推是負荷臀肌縮短位的王者動作。',
        peak: '頂點完全伸髖、骨盆水平鎖定（行程 68–100%）',
        longest: '臀部下放接近地面（屈髖約 75–80°）',
        shortest: '完全伸髖並微微骨盆後傾（行程 100%）',
        cue: '頂點時小腿保持垂直地面，下巴微收、專注夾緊臀部而非反弓下背。',
      },
      en: {
        summary: 'At full hip extension lockout, the femur is horizontal and perpendicular to gravity, producing maximum hip extension torque right where the glutes are fully shortened.',
        peak: 'Top horizontal bridge lockout (68–100% ROM)',
        longest: 'Hips lowered toward floor (0% ROM)',
        shortest: 'Full hip extension with slight posterior pelvic tilt (100% ROM)',
        cue: 'Keep shins vertical at the top, tuck ribs down, and squeeze glutes instead of arching your lower back.',
      },
    },
  },
  {
    id: 'squat_glutes',
    muscleId: 'glutes',
    synergists: ['quads'],
    position: 'mid',
    name: { zh: '深蹲（臀肌）', en: 'Squat' },
    anchor: 'ground',
    prop: 'squat_barbell',
    forceType: 'gravity',
    forceAngleDeg: 90,
    startAt: 1,
    displayJoints: ['hip', 'knee', 'ankle'],
    peakRange: [0.18, 0.56],
    keyframes: SHARED_KEYFRAMES.squat,
    notes: {
      zh: {
        summary: '深蹲時髖關節大幅屈曲，起立經過平行位置的中下段對臀大肌產生強大張力；越接近完全站立，臀肌水平力臂越小。',
        peak: '蹲底向上推起至中段（行程 18–55%）',
        longest: '深蹲最低點、髖關節深度屈曲（行程 0%）',
        shortest: '站立伸髖（行程 100%）',
        cue: '蹲至大腿低於平行可顯著提升臀肌參與，起立時想像把雙腳向外擰開地面。',
      },
      en: {
        summary: 'Deep hip flexion in the squat loads the glutes strongly out of the bottom through midrange, while hip torque tapers off near full standing.',
        peak: 'Out of the hole through midrange ascent (18–55% ROM)',
        longest: 'Deep squat bottom with high hip flexion (0% ROM)',
        shortest: 'Upright standing lockout (100% ROM)',
        cue: 'Squat to at least parallel and drive evenly through full foot to engage the glutes.',
      },
    },
  },
  {
    id: 'rdl_glutes',
    muscleId: 'glutes',
    synergists: ['hamstrings'],
    position: 'lengthened',
    name: { zh: '羅馬尼亞硬拉（臀肌）', en: 'Romanian Deadlift' },
    anchor: 'ground',
    prop: 'rdl_barbell',
    forceType: 'gravity',
    forceAngleDeg: 90,
    startAt: 1,
    displayJoints: ['hip', 'knee'],
    peakRange: [0.0, 0.38],
    keyframes: SHARED_KEYFRAMES.rdl,
    notes: {
      zh: {
        summary: '由站立頂部啟動髖鉸鏈向後推臀，保持骨盆與脊柱／頸椎中立（不圓背、不骨盆後傾），槓鈴全程貼近大腿滑至膝蓋附近、雙肩略在槓鈴前方，於底段（臀肌最長區）承受最大水平力矩。',
        peak: '髖部後推至底段最大力臂區（行程 0–38%）',
        longest: '骨盆中立屈髖約 75°、槓鈴貼近膝前（此動作最長位，絕對最長區）',
        shortest: '站立伸髖鎖定（此動作最短位，絕對中段區）',
        cue: '微屈膝保持穩定，闊背肌輕收把槓鈴貼近腿部滑動，臀部無法再後推即回起。',
      },
      en: {
        summary: 'Starting from standing tall, hinge the hips back with a neutral pelvis, spine, and neck while lats keep the bar sliding close along the thighs/knees (shoulders slightly ahead of the bar). Horizontal hip torque peaks in the lengthened bottom range.',
        peak: 'Bottom hip-hinge stretch (0–38% ROM)',
        longest: 'Neutral-pelvis ~75° hip hinge, bar close to knees (longest in lift; Lengthened absolute zone)',
        shortest: 'Tall standing lockout (shortest in lift; Mid absolute zone)',
        cue: 'Keep a soft knee bend, sweep the bar close to your legs with your lats, and stop lowering once hips finish traveling back.',
      },
    },
  },

  // =========================================================================
  // 11. HAMSTRINGS 膕繩肌
  // =========================================================================
  {
    id: 'lying_leg_curl',
    muscleId: 'hamstrings',
    synergists: ['calves', 'glutes'],
    position: 'shortened',
    name: { zh: '俯臥腿彎舉', en: 'Lying Leg Curl' },
    anchor: 'bench_prone',
    prop: 'prone_curl_bench',
    forceType: 'cable',
    forceAngleDeg: 100, // machine pad resists curling heel up toward glutes
    peakRange: [0.65, 1.0],
    keyframes: [
      { t: 0, bodyTilt: 90, spine: 0, shoulder: 65, elbow: 45, hip: 0, knee: 10, ankle: -15 },
      { t: 0.5, bodyTilt: 90, spine: 0, shoulder: 65, elbow: 45, hip: 0, knee: 70, ankle: -15 },
      { t: 1, bodyTilt: 90, spine: 0, shoulder: 65, elbow: 45, hip: 0, knee: 128, ankle: -15 },
    ],
    notes: {
      zh: {
        summary: '俯臥時髖關節保持伸展（膕繩肌於髖端已縮短），再屈膝將腳跟勾向臀部，使膕繩肌達到雙端最短的極致收縮位。',
        peak: '腳跟勾近臀部的末端收縮段（行程 65–100%）',
        longest: '雙腿伸直於墊上（行程 0%）',
        shortest: '伸髖＋完全屈膝（雙關節最短收縮！）',
        cue: '全程把骨盆壓緊在軟墊上，勾腿時不要翹起屁股或反弓腰。',
      },
      en: {
        summary: 'Lying prone keeps the hips extended (shortening the biarticular hamstrings at the hip) while curling the heels to the glutes drives peak tension in the fully shortened position.',
        peak: 'Upper half into peak knee flexion (65–100% ROM)',
        longest: 'Legs straight along pad (0% ROM)',
        shortest: 'Extended hip + fully flexed knee (100% ROM)',
        cue: 'Press your hips firmly down into the bench so your lower back does not arch as you curl.',
      },
    },
  },
  {
    id: 'rdl_hams',
    muscleId: 'hamstrings',
    synergists: ['glutes'],
    position: 'lengthened',
    name: { zh: '羅馬尼亞硬拉（膕繩肌）', en: 'Romanian Deadlift' },
    anchor: 'ground',
    prop: 'rdl_barbell',
    forceType: 'gravity',
    forceAngleDeg: 90,
    startAt: 1,
    displayJoints: ['hip', 'knee'],
    peakRange: [0.0, 0.38],
    keyframes: SHARED_KEYFRAMES.rdl,
    notes: {
      zh: {
        summary: '由站立位啟動髖鉸鏈下放，微屈膝（約 18°）配合骨盆與脊柱／頸椎全程中立，槓鈴貼近大腿滑至膝蓋位置，令雙關節的膕繩肌在底段達至絕對最長區並承受最大力矩。',
        peak: '底段髖鉸鏈最大拉伸區（行程 0–38%）',
        longest: '微屈膝＋骨盆中立屈髖約 75°（此動作最長位，絕對最長區）',
        shortest: '站立伸髖（此動作最短位，因膝伸直仍處於絕對中段區）',
        cue: '槓鈴全程貼腿、雙肩略在槓前；感覺大腿後側拉緊且骨盆無法再後推即回起，避免圓背或骨盆後傾。',
      },
      en: {
        summary: 'Starting from the top, hinge the hips back with ~18° soft knees and a neutral pelvis, spine, and neck while keeping the bar close to the thighs/shins. The biarticular hamstrings reach their lengthened zone right where hip torque peaks.',
        peak: 'Stretched hip-hinge bottom (0–38% ROM)',
        longest: 'Neutral-pelvis ~75° hip flexion + soft knees (longest in lift; Lengthened absolute zone)',
        shortest: 'Upright standing (shortest in lift; remains in Mid absolute zone because knees are straight)',
        cue: 'Keep the bar grazing your legs with shoulders slightly ahead of the bar; stop once hips stop moving back so the pelvis stays neutral.',
      },
    },
  },

  // =========================================================================
  // 12. CALVES 小腿
  // =========================================================================
  {
    id: 'standing_calf_raise',
    muscleId: 'calves',
    synergists: [],
    position: 'mid_lengthened',
    name: { zh: '站姿提踵', en: 'Standing Calf Raise' },
    anchor: 'ground_step',
    prop: 'calf_step',
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.0, 0.55],
    keyframes: [
      { t: 0, bodyTilt: 2, spine: 0, shoulder: 0, elbow: 10, hip: 4, knee: 4, ankle: 26 },
      { t: 0.5, bodyTilt: 2, spine: 0, shoulder: 0, elbow: 10, hip: 4, knee: 4, ankle: -6 },
      { t: 1, bodyTilt: 2, spine: 0, shoulder: 0, elbow: 10, hip: 4, knee: 4, ankle: -38 },
    ],
    notes: {
      zh: {
        summary: '膝蓋伸直令跨膝的腓腸肌於上端保持拉緊；在踏板底部腳跟下沉（背屈）至中段蹬起期間，腓腸肌在拉長至中段位置獲得極佳刺激。',
        peak: '底部深背屈拉伸至中段發力（行程 0–55%）',
        longest: '直膝＋腳跟充分下沉背屈（行程 0%）',
        shortest: '踮起腳尖至最高蹠屈位（行程 100%）',
        cue: '在底部深伸展位刻意停頓 1–2 秒消除跟腱彈性反彈，再穩步踮高。',
      },
      en: {
        summary: 'Keeping the knee straight tensions the biarticular gastrocnemius from above; dropping the heel into deep dorsiflexion loads the lengthened-to-mid calf strongly.',
        peak: 'Deep stretched bottom through midrange rise (0–55% ROM)',
        longest: 'Straight knee + deep ankle dorsiflexion (0% ROM)',
        shortest: 'High plantarflexion on tiptoes (100% ROM)',
        cue: 'Pause 1–2 seconds in the bottom stretch to remove Achilles bounce before driving up.',
      },
    },
  },
  {
    id: 'seated_calf_raise',
    muscleId: 'calves',
    synergists: [],
    position: 'shortened',
    name: { zh: '坐姿提踵', en: 'Seated Calf Raise' },
    anchor: 'seated',
    prop: 'seated_calf_machine',
    feetFree: true,
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.58, 1.0],
    keyframes: [
      { t: 0, bodyTilt: 0, spine: 0, shoulder: 26, elbow: 48, hip: 90, knee: 90, ankle: 22 },
      { t: 0.5, bodyTilt: 0, spine: 0, shoulder: 26, elbow: 48, hip: 90, knee: 90, ankle: -8 },
      { t: 1, bodyTilt: 0, spine: 0, shoulder: 26, elbow: 48, hip: 90, knee: 90, ankle: -38 },
    ],
    notes: {
      zh: {
        summary: '坐姿屈膝約 90° 會讓跨膝的腓腸肌處於主動不足（預先縮短放鬆），負荷轉移至單關節的比目魚肌，且在頂部踮高時呈現小腿完全縮短位。',
        peak: '屈膝狀態下踮高至頂端收縮（行程 58–100%）',
        longest: '屈膝＋腳跟下沉（腓腸肌仍較站姿短）',
        shortest: '屈膝＋極限踮腳蹠屈（行程 100%）',
        cue: '全程緩慢控制，頂點停頓感受小腿深層（比目魚肌）發力。',
      },
      en: {
        summary: 'Bending the knee ~90° slackens and shortens the biarticular gastrocnemius, shifting emphasis to the soleus and highlighting the shortened calf position at peak plantarflexion.',
        peak: 'Mid-to-top plantarflexion squeeze (58–100% ROM)',
        longest: 'Bent knee + ankle dorsiflexion (gastroc remains shorter than standing)',
        shortest: 'Bent knee + full ankle plantarflexion (100% ROM)',
        cue: 'Move slowly without bouncing and hold the peak squeeze at the top.',
      },
    },
  },

  // =========================================================================
  // 13. ABS 腹肌
  // =========================================================================
  {
    id: 'cable_crunch',
    muscleId: 'abs',
    synergists: [],
    position: 'shortened',
    name: { zh: '跪姿繩索捲腹', en: 'Cable Crunch' },
    anchor: 'kneeling',
    prop: 'cable_crunch_rig',
    forceType: 'cable',
    forceAngleDeg: -108, // cable pulls up and slightly back behind head
    peakRange: [0.65, 1.0],
    keyframes: [
      { t: 0, bodyTilt: 16, spine: -6, neck: 0, shoulder: 82, elbow: 148, hip: 12, knee: 86, ankle: -82 },
      { t: 0.5, bodyTilt: 21, spine: 18, neck: 4, shoulder: 80, elbow: 148, hip: 17, knee: 86, ankle: -82 },
      { t: 1, bodyTilt: 26, spine: 46, neck: 8, shoulder: 78, elbow: 148, hip: 22, knee: 86, ankle: -82 },
    ],
    notes: {
      zh: {
        summary: '纜繩持續向上拉扯，迫使腹直肌對抗張力將胸廓捲向骨盆（脊柱深度屈曲），在捲至最底（腹肌最短位）時阻力依然充沛。',
        peak: '胸廓捲向骨盆的深度屈曲收縮（行程 65–100%）',
        longest: '脊柱微伸展拉長腹壁（行程 0%）',
        shortest: '脊柱完全彎曲捲腹（行程 100%）',
        cue: '固定髖部不坐向腳跟，專注「捲曲脊柱」把肋骨拉向恥骨。',
      },
      en: {
        summary: 'Continuous upward cable tension loads spinal flexion all the way down as you curl your ribcage toward your pelvis, emphasizing peak contraction in the shortened abs position.',
        peak: 'Deep spinal flexion curl (65–100% ROM)',
        longest: 'Slight thoracic/lumbar extension at top (0% ROM)',
        shortest: 'Fully flexed spine curling ribs to pelvis (100% ROM)',
        cue: 'Keep your hips still — round your spine downward rather than hinging at the hips.',
      },
    },
  },
  {
    id: 'hanging_leg_raise',
    muscleId: 'abs',
    synergists: ['quads'],
    position: 'mid',
    name: { zh: '懸垂舉腿', en: 'Hanging Leg Raise' },
    anchor: 'hanging',
    prop: 'pullup_bar',
    forceType: 'gravity',
    forceAngleDeg: 90,
    peakRange: [0.35, 0.78],
    keyframes: [
      { t: 0, bodyTilt: 0, spine: 0, neck: 0, shoulder: 178, elbow: 2, hip: 0, knee: 8, ankle: -10 },
      { t: 0.5, bodyTilt: -10, spine: 14, neck: 4, shoulder: 176, elbow: 4, hip: 86, knee: 18, ankle: -10 },
      { t: 1, bodyTilt: -22, spine: 36, neck: 6, shoulder: 168, elbow: 6, hip: 122, knee: 24, ankle: -10 },
    ],
    notes: {
      zh: {
        summary: '懸垂舉腿在雙腿抬至水平（90°）並開始捲動骨盆後傾的中段行程時，腿部重力臂最長，腹肌承受極高張力；需加入骨盆捲動才能真正縮短腹直肌。',
        peak: '雙腿抬至水平並捲動骨盆中段（行程 35–78%）',
        longest: '身體垂直懸垂微伸展（行程 0%）',
        shortest: '骨盆向上捲起、下背微圓（行程 100%）',
        cue: '避免身體擺盪，抬過水平後刻意「向上捲起尾椎／骨盆」而非只動髖關節。',
      },
      en: {
        summary: 'Gravitational lever arm from the legs peaks around horizontal (~90°) as you initiate posterior pelvic tilt, heavily loading the abs through the mid-to-upper raise.',
        peak: 'Legs passing horizontal into pelvic curl (35–78% ROM)',
        longest: 'Dead hang with slight extension (0% ROM)',
        shortest: 'Pelvis curled upward with flexed lumbar spine (100% ROM)',
        cue: 'Avoid swinging and actively curl your pelvis upward once thighs reach horizontal.',
      },
    },
  },
];

export const EXERCISE_MAP = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function getExercisesByMuscle(muscleId) {
  return EXERCISES.filter((e) => e.muscleId === muscleId);
}

/**
 * Smooth piecewise linear interpolation of an exercise's keyframes at t in [0, 1].
 */
export function sampleExercisePose(exercise, tRaw) {
  const t = Math.max(0, Math.min(1, tRaw));
  const kfs = exercise.keyframes;
  if (t <= kfs[0].t) return clonePose(kfs[0]);
  if (t >= kfs[kfs.length - 1].t) return clonePose(kfs[kfs.length - 1]);

  let i = 0;
  while (i < kfs.length - 2 && t > kfs[i + 1].t) i++;
  const a = kfs[i];
  const b = kfs[i + 1];
  const localT = (t - a.t) / (b.t - a.t || 1);

  const lerp = (x, y) => x + (y - x) * localT;
  const pose = {
    bodyTilt: lerp(a.bodyTilt, b.bodyTilt),
    spine: lerp(a.spine, b.spine),
    neck: lerp(a.neck || 0, b.neck || 0),
    shoulder: lerp(a.shoulder, b.shoulder),
    plane: lerp(a.plane || 0, b.plane || 0),
    rot: lerp(a.rot || 0, b.rot || 0),
    elbow: lerp(a.elbow, b.elbow),
    hip: lerp(a.hip, b.hip),
    knee: lerp(a.knee, b.knee),
    ankle: lerp(a.ankle, b.ankle),
    horizBias: lerp(a.horizBias || 0, b.horizBias || 0),
    scapRetract: lerp(a.scapRetract || 0, b.scapRetract || 0),
  };

  if (a.rearLeg && b.rearLeg) {
    pose.rearLeg = {
      hip: lerp(a.rearLeg.hip, b.rearLeg.hip),
      knee: lerp(a.rearLeg.knee, b.rearLeg.knee),
      ankle: lerp(a.rearLeg.ankle, b.rearLeg.ankle),
    };
  }
  return pose;
}

function clonePose(kf) {
  const out = {
    bodyTilt: kf.bodyTilt,
    spine: kf.spine,
    neck: kf.neck || 0,
    shoulder: kf.shoulder,
    plane: kf.plane || 0,
    rot: kf.rot || 0,
    elbow: kf.elbow,
    hip: kf.hip,
    knee: kf.knee,
    ankle: kf.ankle,
    horizBias: kf.horizBias || 0,
    scapRetract: kf.scapRetract || 0,
  };
  if (kf.rearLeg) {
    out.rearLeg = { ...kf.rearLeg };
  }
  return out;
}
