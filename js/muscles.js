/**
 * Simplified Muscle Length Model (Teaching Illustration)
 *
 * Each muscle computes a normalized length `norm` in [0, 1]:
 *   0.0 = fully shortened (~72% resting length)
 *   0.5 = mid / resting length (~100%)
 *   1.0 = fully lengthened (~128%)
 *
 * Shoulder-crossing muscles use a simplified 3D origin–insertion distance in the trunk frame
 * (so horizontal adduction/abduction and frontal abduction change length correctly), plus
 * moment-arm terms for the elbow on biarticular biceps / triceps. Ranges are normalized by
 * sampling the shoulder/elbow pose space once at start-up.
 * Lower-body and trunk muscles use sagittal moment-arm style formulas.
 */

import { armFrame, v3, add3, scale3, dist3 } from './kinematics3d.js?v=31';

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const RAD = Math.PI / 180;

// ---------------------------------------------------------------------------
// Upper-limb 3D models (cm, trunk frame, shoulder joint at origin)
//   raw(pose, F) -> model length (arbitrary units)
//   vis(pose, F) -> { o, i } 3D points used to draw the muscle belly in the views
// ---------------------------------------------------------------------------
const UPPER = {
  chest: {
    raw: (a, F) => dist3(v3(7, -8, -16), scale3(F.d, 7)),
    vis: (a, F) => ({ o: v3(9, -12, -14), i: add3(scale3(F.d, 10), scale3(F.b0, 1.5)) }),
  },
  lats: {
    raw: (a, F) => dist3(v3(-12, -30, -6), scale3(F.d, 6)),
    vis: (a, F) => ({ o: v3(-11, -27, -6), i: add3(scale3(F.d, 8), scale3(F.b0, -1.5)) }),
  },
  upper_back: {
    raw: (a, F) => 20 + 0.25 * F.elbow.x - 4 * (a.scapRetract || 0) + 0.05 * (a.spine || 0),
    vis: (a, F) => ({
      o: v3(-10, -15, -14),
      i: v3(-6 + 0.1 * F.elbow.x - 1.5 * (a.scapRetract || 0), 2, -4),
    }),
  },
  front_delt: {
    raw: (a, F) => dist3(v3(4, 2, -2), scale3(F.d, 12)),
    vis: (a, F) => ({ o: v3(4, 2, -2), i: add3(scale3(F.d, 13), scale3(F.b0, 2.5)) }),
  },
  side_delt: {
    raw: (a, F) => dist3(v3(0, 4, 3), scale3(F.d, 12)),
    vis: (a, F) => ({ o: v3(0, 4, 2), i: scale3(F.d, 13) }),
  },
  rear_delt: {
    raw: (a, F) => dist3(v3(-5, 2, 3), scale3(F.d, 12)),
    vis: (a, F) => ({ o: v3(-5, 2, 3), i: add3(scale3(F.d, 13), scale3(F.b0, -2.5)) }),
  },
  biceps: {
    raw: (a, F) =>
      dist3(v3(2.5, 1.5, 0), add3(scale3(F.d, 10), scale3(F.b0, 2.5))) - 3.5 * (a.elbow || 0) * RAD,
    vis: (a, F) => ({ o: v3(2.5, 1.5, 0), i: add3(F.elbow, scale3(F.f, 6)) }),
  },
  triceps: {
    raw: (a, F) =>
      dist3(v3(-2, -1.5, 0), add3(scale3(F.d, 10), scale3(F.b0, -2.5))) + 2.2 * (a.elbow || 0) * RAD,
    vis: (a, F) => ({ o: v3(-2, -1.5, 0), i: add3(F.elbow, scale3(F.b, -2.5)) }),
  },
};

// Sample pose space once to normalize each upper-limb model to [0, 1]
function computeUpperRanges() {
  const ranges = {};
  for (const id of Object.keys(UPPER)) ranges[id] = { min: Infinity, max: -Infinity };
  for (let E = -50; E <= 180; E += 10) {
    const planes = E < 0 ? [0] : [-30, -15, 0, 15, 30, 45, 60, 75, 90, 105, 120];
    for (const P of planes) {
      for (let el = 0; el <= 150; el += 30) {
        for (const s of [-1, 0, 1]) {
          const pose = { shoulder: E, plane: P, rot: 0, elbow: el, scapRetract: s, spine: 0 };
          const F = armFrame(pose);
          for (const id of Object.keys(UPPER)) {
            const r = UPPER[id].raw(pose, F);
            if (r < ranges[id].min) ranges[id].min = r;
            if (r > ranges[id].max) ranges[id].max = r;
          }
        }
      }
    }
  }
  return ranges;
}
const UPPER_RANGES = computeUpperRanges();

function upperNorm(id) {
  return (a, F = armFrame(a)) => {
    const { min, max } = UPPER_RANGES[id];
    return clamp((UPPER[id].raw(a, F) - min) / (max - min || 1), 0, 1);
  };
}

export const MUSCLES = [
  {
    id: 'chest',
    region: 'upper',
    name: { zh: '胸肌', en: 'Chest' },
    anatomical: { zh: '胸大肌 Pectoralis Major', en: 'Pectoralis Major' },
    joints: ['shoulder'],
    computeNorm: upperNorm('chest'),
    vis3d: UPPER.chest.vis,
    renderSpec: { bulgeSide: 1, baseWidth: 16 },
  },
  {
    id: 'lats',
    region: 'upper',
    name: { zh: '背闊肌', en: 'Lats' },
    anatomical: { zh: '背闊肌 Latissimus Dorsi', en: 'Latissimus Dorsi' },
    joints: ['shoulder'],
    computeNorm: upperNorm('lats'),
    vis3d: UPPER.lats.vis,
    renderSpec: { bulgeSide: -1, baseWidth: 17 },
  },
  {
    id: 'upper_back',
    region: 'upper',
    name: { zh: '斜方／上背', en: 'Traps / Upper Back' },
    anatomical: { zh: '斜方肌中下束／菱形肌', en: 'Mid Traps & Rhomboids' },
    joints: ['shoulder', 'spine'],
    computeNorm: upperNorm('upper_back'),
    vis3d: UPPER.upper_back.vis,
    renderSpec: { bulgeSide: -1, baseWidth: 14 },
  },
  {
    id: 'front_delt',
    region: 'upper',
    name: { zh: '前三角', en: 'Front Delt' },
    anatomical: { zh: '三角肌前束 Anterior Deltoid', en: 'Anterior Deltoid' },
    joints: ['shoulder'],
    computeNorm: upperNorm('front_delt'),
    vis3d: UPPER.front_delt.vis,
    renderSpec: { bulgeSide: 1, baseWidth: 11 },
  },
  {
    id: 'side_delt',
    region: 'upper',
    name: { zh: '中三角', en: 'Side Delt' },
    anatomical: { zh: '三角肌中束 Lateral Deltoid', en: 'Lateral Deltoid' },
    joints: ['shoulder'],
    computeNorm: upperNorm('side_delt'),
    vis3d: UPPER.side_delt.vis,
    renderSpec: { bulgeSide: 0.4, baseWidth: 12 },
  },
  {
    id: 'rear_delt',
    region: 'upper',
    name: { zh: '後三角', en: 'Rear Delt' },
    anatomical: { zh: '三角肌後束 Posterior Deltoid', en: 'Posterior Deltoid' },
    joints: ['shoulder'],
    computeNorm: upperNorm('rear_delt'),
    vis3d: UPPER.rear_delt.vis,
    renderSpec: { bulgeSide: -1, baseWidth: 11 },
  },
  {
    id: 'biceps',
    region: 'upper',
    name: { zh: '二頭肌', en: 'Biceps' },
    anatomical: { zh: '肱二頭肌 Biceps Brachii', en: 'Biceps Brachii' },
    joints: ['elbow', 'shoulder'],
    computeNorm: upperNorm('biceps'),
    vis3d: UPPER.biceps.vis,
    renderSpec: { bulgeSide: 1, baseWidth: 13 },
  },
  {
    id: 'triceps',
    region: 'upper',
    name: { zh: '三頭肌', en: 'Triceps' },
    anatomical: { zh: '肱三頭肌（含長頭）', en: 'Triceps Brachii (Long Head)' },
    joints: ['elbow', 'shoulder'],
    computeNorm: upperNorm('triceps'),
    vis3d: UPPER.triceps.vis,
    renderSpec: { bulgeSide: -1, baseWidth: 13 },
  },
  {
    id: 'quads',
    region: 'lower',
    name: { zh: '股四頭肌', en: 'Quads' },
    anatomical: { zh: '股四頭肌 Quadriceps', en: 'Quadriceps Femoris' },
    joints: ['knee', 'hip'],
    computeNorm: (a) => {
      const kneeComp = clamp(a.knee / 135, 0, 1);
      const hipComp = 1 - clamp((a.hip + 25) / 145, 0, 1);
      return clamp(kneeComp * 0.78 + hipComp * 0.22, 0, 1);
    },
    renderSpec: { origin: 'hipFront', insertion: 'kneeFront', bulgeSide: 1, baseWidth: 17 },
  },
  {
    id: 'glutes',
    region: 'lower',
    name: { zh: '臀肌', en: 'Glutes' },
    anatomical: { zh: '臀大肌 Gluteus Maximus', en: 'Gluteus Maximus' },
    joints: ['hip'],
    computeNorm: (a) => clamp((a.hip + 20) / 140, 0, 1),
    renderSpec: { origin: 'pelvisBack', insertion: 'femurUpperBack', bulgeSide: -1, baseWidth: 18 },
  },
  {
    id: 'hamstrings',
    region: 'lower',
    name: { zh: '膕繩肌', en: 'Hamstrings' },
    anatomical: { zh: '膕繩肌 Hamstrings', en: 'Hamstrings' },
    joints: ['hip', 'knee'],
    computeNorm: (a) => {
      const hipComp = clamp((a.hip + 20) / 130, 0, 1);
      const kneeComp = 1 - clamp(a.knee / 135, 0, 1);
      return clamp(hipComp * 0.56 + kneeComp * 0.44, 0, 1);
    },
    renderSpec: { origin: 'ischium', insertion: 'shinProximalBack', bulgeSide: -1, baseWidth: 14 },
  },
  {
    id: 'calves',
    region: 'lower',
    name: { zh: '小腿', en: 'Calves' },
    anatomical: { zh: '腓腸肌／比目魚肌', en: 'Gastrocnemius & Soleus' },
    joints: ['ankle', 'knee'],
    computeNorm: (a) => {
      const ankleComp = clamp((a.ankle + 45) / 75, 0, 1);
      if (a.soleus) return ankleComp; // Soleus does not cross the knee.
      const kneeComp = 1 - clamp(a.knee / 115, 0, 1);
      return clamp(ankleComp * 0.72 + kneeComp * 0.28, 0, 1);
    },
    renderSpec: { origin: 'kneeBack', insertion: 'heel', bulgeSide: -1, baseWidth: 13 },
  },
  {
    id: 'abs',
    region: 'core',
    name: { zh: '腹肌', en: 'Abs' },
    anatomical: { zh: '腹直肌 Rectus Abdominis', en: 'Rectus Abdominis' },
    joints: ['spine', 'hip'],
    computeNorm: (a) => {
      const spineComp = 1 - clamp((a.spine + 20) / 70, 0, 1);
      const hipPelvicComp = 1 - clamp(Math.max(0, a.hip - 50) / 90, 0, 1);
      return clamp(spineComp * 0.74 + hipPelvicComp * 0.26, 0, 1);
    },
    renderSpec: { origin: 'ribFront', insertion: 'pubis', bulgeSide: 1, baseWidth: 12 },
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
  const F = armFrame(angles);
  const results = {};
  for (const m of MUSCLES) {
    const norm = m.computeNorm(angles, F);
    const pct = normToPercent(norm);
    const zone = classifyPosition(norm);
    let state = 'isometric';
    let delta = 0;
    if (prevNorms && typeof prevNorms[m.id] === 'number') {
      delta = norm - prevNorms[m.id];
      if (delta > velocityThreshold) state = 'lengthening';
      else if (delta < -velocityThreshold) state = 'shortening';
    }
    results[m.id] = { id: m.id, norm, pct, zone, state, delta };
  }
  return results;
}
