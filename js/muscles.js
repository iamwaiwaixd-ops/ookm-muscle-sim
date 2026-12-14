/**
 * Simplified 2D Biomechanical Muscle Length Model (Teaching Illustration)
 *
 * Each muscle computes a normalized length `norm` in [0, 1]:
 *   0.0 = fully shortened (~72% resting length)
 *   0.5 = mid / resting length (~100% resting length)
 *   1.0 = fully lengthened (~128% resting length)
 *
 * Formulas intentionally reflect key mono-articular and bi-articular mechanics
 * (e.g., biceps & triceps crossing shoulder + elbow, hamstrings crossing hip + knee,
 * gastrocnemius crossing knee + ankle) for clear educational demonstration.
 */

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const MUSCLES = [
  {
    id: 'chest',
    region: 'upper',
    name: { zh: '胸肌', en: 'Chest' },
    anatomical: { zh: '胸大肌 Pectoralis Major', en: 'Pectoralis Major' },
    joints: ['shoulder'],
    // Lengthens with shoulder extension / horizontal abduction behind chest; shortens with forward flexion/adduction
    computeNorm: (a) => {
      // shoulder: -50 (max stretch) -> +95 (shortened across chest); overhead > 110 slightly re-lengthens lower fibers
      const effShoulder = a.shoulder <= 105 ? a.shoulder : 105 - (a.shoulder - 105) * 0.45;
      const horizOffset = (a.horizBias || 0); // positive = wider stretch, negative = tighter squeeze
      return clamp(0.60 - (effShoulder / 155) * 0.68 + horizOffset * 0.22, 0, 1);
    },
    renderSpec: {
      origin: 'sternum',
      insertion: 'humerusUpperFront',
      bulgeSide: 1,
      baseWidth: 16,
      layers: 2,
    },
  },
  {
    id: 'lats',
    region: 'upper',
    name: { zh: '背闊肌', en: 'Lats' },
    anatomical: { zh: '背闊肌 Latissimus Dorsi', en: 'Latissimus Dorsi' },
    joints: ['shoulder', 'spine'],
    // Lengthens strongly overhead (shoulder -> 180°); shortens when arm pulls back/down (shoulder -> -45°)
    computeNorm: (a) => {
      const s = clamp((a.shoulder + 45) / 225, 0, 1);
      const sp = clamp(a.spine / 60, -0.2, 0.5) * 0.1;
      return clamp(s * 0.92 + sp + 0.04, 0, 1);
    },
    renderSpec: {
      origin: 'lowerBack',
      insertion: 'humerusUpperBack',
      bulgeSide: -1,
      baseWidth: 17,
      layers: 2,
    },
  },
  {
    id: 'upper_back',
    region: 'upper',
    name: { zh: '上背', en: 'Upper Back' },
    anatomical: { zh: '斜方肌中下束／菱形肌', en: 'Mid Traps & Rhomboids' },
    joints: ['shoulder', 'spine'],
    // Lengthens when arms reach forward (protraction, shoulder ~90-110°); shortens when pulling back (shoulder < 0° / retraction)
    computeNorm: (a) => {
      const sh = clamp((a.shoulder + 50) / 160, 0, 1);
      const retract = (a.scapRetract || 0); // +1 = retracted (shorter), -1 = protracted (longer)
      const sp = clamp(a.spine / 50, -0.2, 0.6) * 0.12;
      return clamp(sh * 0.78 - retract * 0.24 + sp + 0.08, 0, 1);
    },
    renderSpec: {
      origin: 'upperSpine',
      insertion: 'scapula',
      bulgeSide: -1,
      baseWidth: 14,
      layers: 1,
    },
  },
  {
    id: 'front_delt',
    region: 'upper',
    name: { zh: '前三角', en: 'Front Delt' },
    anatomical: { zh: '三角肌前束 Anterior Deltoid', en: 'Anterior Deltoid' },
    joints: ['shoulder'],
    // Lengthens behind torso (-50°); shortens raising forward & overhead (+100°..+175°)
    computeNorm: (a) => {
      return clamp(0.76 - ((a.shoulder + 45) / 215) * 0.80, 0, 1);
    },
    renderSpec: {
      origin: 'clavicle',
      insertion: 'deltoidTuberosityFront',
      bulgeSide: 1,
      baseWidth: 11,
      layers: 1,
    },
  },
  {
    id: 'side_delt',
    region: 'upper',
    name: { zh: '中三角', en: 'Side Delt' },
    anatomical: { zh: '三角肌中束 Lateral Deltoid', en: 'Lateral Deltoid' },
    joints: ['shoulder'],
    // Lengthened when arm is down / across body (0° or slightly negative); shortens elevating up to 90-115°
    computeNorm: (a) => {
      // Elevation peaks shortening near 100°
      const elev = clamp(a.shoulder, -20, 125);
      const norm = 0.86 - ((elev + 20) / 135) * 0.84;
      const crossBias = (a.horizBias || 0) * 0.12;
      return clamp(norm + crossBias, 0, 1);
    },
    renderSpec: {
      origin: 'acromion',
      insertion: 'deltoidTuberosityMid',
      bulgeSide: 0.4,
      baseWidth: 12,
      layers: 1,
    },
  },
  {
    id: 'rear_delt',
    region: 'upper',
    name: { zh: '後三角', en: 'Rear Delt' },
    anatomical: { zh: '三角肌後束 Posterior Deltoid', en: 'Posterior Deltoid' },
    joints: ['shoulder'],
    // Lengthens reaching forward (+90-110°); shortens pulling behind body (-50°)
    computeNorm: (a) => {
      const sh = clamp((a.shoulder + 55) / 165, 0, 1);
      const retract = (a.scapRetract || 0) * 0.18;
      return clamp(sh * 0.90 - retract + 0.05, 0, 1);
    },
    renderSpec: {
      origin: 'scapulaSpine',
      insertion: 'deltoidTuberosityBack',
      bulgeSide: -1,
      baseWidth: 11,
      layers: 1,
    },
  },
  {
    id: 'biceps',
    region: 'upper',
    name: { zh: '二頭肌', en: 'Biceps' },
    anatomical: { zh: '肱二頭肌 Biceps Brachii', en: 'Biceps Brachii' },
    joints: ['elbow', 'shoulder'],
    // Biarticular! Lengthens with elbow straight (0°) + shoulder extended behind torso (-40° incline curl)
    // Shortens with elbow flexed (140°) + shoulder flexed forward (+45° concentration curl)
    computeNorm: (a) => {
      const elbowComp = 1 - clamp(a.elbow / 145, 0, 1); // 1 when straight, 0 when curled
      const shoulderComp = 1 - clamp((a.shoulder + 45) / 145, 0, 1); // 1 when extended behind (-45), 0 when flexed (+100)
      return clamp(elbowComp * 0.72 + shoulderComp * 0.28, 0, 1);
    },
    renderSpec: {
      origin: 'shoulderFront',
      insertion: 'forearmProximalFront',
      bulgeSide: 1,
      baseWidth: 13,
      layers: 1,
    },
  },
  {
    id: 'triceps',
    region: 'upper',
    name: { zh: '三頭肌', en: 'Triceps' },
    anatomical: { zh: '肱三頭肌（含長頭）', en: 'Triceps Brachii (Long Head)' },
    joints: ['elbow', 'shoulder'],
    // Biarticular long head! Lengthens with elbow flexed (135°) + shoulder overhead (+175°)
    // Shortens with elbow straight (0°) + shoulder neutral/extended (-15° pushdown)
    computeNorm: (a) => {
      const elbowComp = clamp(a.elbow / 140, 0, 1); // 0 straight, 1 bent
      const shoulderComp = clamp((a.shoulder + 30) / 210, 0, 1); // 0 behind, 1 overhead
      return clamp(elbowComp * 0.66 + shoulderComp * 0.34, 0, 1);
    },
    renderSpec: {
      origin: 'shoulderBack',
      insertion: 'elbowBack',
      bulgeSide: -1,
      baseWidth: 13,
      layers: 1,
    },
  },
  {
    id: 'quads',
    region: 'lower',
    name: { zh: '股四頭肌', en: 'Quads' },
    anatomical: { zh: '股四頭肌 Quadriceps', en: 'Quadriceps Femoris' },
    joints: ['knee', 'hip'],
    // Knee flexion strongly lengthens quads; hip extension also lengthens rectus femoris
    computeNorm: (a) => {
      const kneeComp = clamp(a.knee / 135, 0, 1); // 0 straight, 1 deeply flexed
      const hipComp = 1 - clamp((a.hip + 25) / 145, 0, 1); // rectus femoris stretches when hip extends
      return clamp(kneeComp * 0.78 + hipComp * 0.22, 0, 1);
    },
    renderSpec: {
      origin: 'hipFront',
      insertion: 'kneeFront',
      bulgeSide: 1,
      baseWidth: 17,
      layers: 2,
    },
  },
  {
    id: 'glutes',
    region: 'lower',
    name: { zh: '臀肌', en: 'Glutes' },
    anatomical: { zh: '臀大肌 Gluteus Maximus', en: 'Gluteus Maximus' },
    joints: ['hip'],
    // Lengthens strongly with hip flexion (+115° squat/RDL); shortens with hip extension (-20° hip thrust)
    computeNorm: (a) => {
      return clamp((a.hip + 20) / 140, 0, 1);
    },
    renderSpec: {
      origin: 'pelvisBack',
      insertion: 'femurUpperBack',
      bulgeSide: -1,
      baseWidth: 18,
      layers: 2,
    },
  },
  {
    id: 'hamstrings',
    region: 'lower',
    name: { zh: '膕繩肌', en: 'Hamstrings' },
    anatomical: { zh: '膕繩肌 Hamstrings', en: 'Hamstrings' },
    joints: ['hip', 'knee'],
    // Biarticular! Lengthens with hip flexion (+100°) + straight knee (0°) -> RDL
    // Shortens with hip extension (-10°) + flexed knee (130°) -> Lying leg curl
    computeNorm: (a) => {
      const hipComp = clamp((a.hip + 20) / 130, 0, 1);
      const kneeComp = 1 - clamp(a.knee / 135, 0, 1);
      return clamp(hipComp * 0.56 + kneeComp * 0.44, 0, 1);
    },
    renderSpec: {
      origin: 'ischium',
      insertion: 'shinProximalBack',
      bulgeSide: -1,
      baseWidth: 14,
      layers: 1,
    },
  },
  {
    id: 'calves',
    region: 'lower',
    name: { zh: '小腿', en: 'Calves' },
    anatomical: { zh: '腓腸肌／比目魚肌', en: 'Gastrocnemius & Soleus' },
    joints: ['ankle', 'knee'],
    // Biarticular gastroc: lengthens with dorsiflexion (+30°) + straight knee (0°)
    // Shortens with plantarflexion (-45°) + bent knee (+90° seated calf raise)
    computeNorm: (a) => {
      const ankleComp = clamp((a.ankle + 45) / 75, 0, 1); // 0 plantarflexed, 1 dorsiflexed
      const kneeComp = 1 - clamp(a.knee / 115, 0, 1); // 1 straight knee, 0 bent knee
      return clamp(ankleComp * 0.72 + kneeComp * 0.28, 0, 1);
    },
    renderSpec: {
      origin: 'kneeBack',
      insertion: 'heel',
      bulgeSide: -1,
      baseWidth: 13,
      layers: 1,
    },
  },
  {
    id: 'abs',
    region: 'core',
    name: { zh: '腹肌', en: 'Abs' },
    anatomical: { zh: '腹直肌 Rectus Abdominis', en: 'Rectus Abdominis' },
    joints: ['spine', 'hip'],
    // Shortens with spinal flexion (spine -> +45°, cable crunch) and posterior pelvic tilt / high leg raise
    computeNorm: (a) => {
      const spineComp = 1 - clamp((a.spine + 20) / 70, 0, 1); // 1 extended (-20°), 0 crunched (+50°)
      const hipPelvicComp = 1 - clamp(Math.max(0, a.hip - 50) / 90, 0, 1); // hip > 50° curls pelvis up
      return clamp(spineComp * 0.74 + hipPelvicComp * 0.26, 0, 1);
    },
    renderSpec: {
      origin: 'ribFront',
      insertion: 'pubis',
      bulgeSide: 1,
      baseWidth: 12,
      layers: 1,
    },
  },
];

export const MUSCLE_MAP = Object.fromEntries(MUSCLES.map((m) => [m.id, m]));

/** Convert normalized 0..1 muscle length to relative % (72%..128%) */
export function normToPercent(norm) {
  return Math.round(72 + clamp(norm, 0, 1) * 56);
}

/** Classify current static length position */
export function classifyPosition(norm) {
  if (norm < 0.34) return 'shortened';
  if (norm > 0.66) return 'lengthened';
  return 'mid';
}

/**
 * Evaluate all muscles for a given joint state and previous lengths
 * to determine length, zone, and active state ('lengthening' | 'shortening' | 'isometric').
 */
export function evaluateAllMuscles(angles, prevNorms = null, velocityThreshold = 0.0018) {
  const results = {};
  for (const m of MUSCLES) {
    const norm = m.computeNorm(angles);
    const pct = normToPercent(norm);
    const zone = classifyPosition(norm);
    let state = 'isometric';
    let delta = 0;
    if (prevNorms && typeof prevNorms[m.id] === 'number') {
      delta = norm - prevNorms[m.id];
      if (delta > velocityThreshold) {
        state = 'lengthening';
      } else if (delta < -velocityThreshold) {
        state = 'shortening';
      }
    }
    results[m.id] = {
      id: m.id,
      norm,
      pct,
      zone,
      state,
      delta,
    };
  }
  return results;
}
