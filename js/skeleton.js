import { priorityTranslation, priorityFrame, drawPriorityEquipment, drawPriorityForce } from './priority1.js?v=31';
import { hand3, CM as SVG_CM, HALF_SHOULDERS, NECK, HEAD_RADIUS } from './constraints.js?v=31';
import { MUSCLES, MUSCLE_MAP } from './muscles.js?v=31';
import { armFrame } from './kinematics3d.js?v=31';

const DEG = Math.PI / 180;
const SVG_NS = 'http://www.w3.org/2000/svg';

// Anatomical segment lengths (in SVG viewBox units, 360x360)
// Pelvis (15) + Lumbar (21) + Thoracic (40) = 76 total trunk height
const SEG = {
  pelvis: 15,
  lumbar: 21,
  thoracic: 40,
  neck: NECK,
  headR: HEAD_RADIUS,
  upperArm: 50,
  forearm: 44,
  hand: 10,
  thigh: 62,
  shin: 58,
  foot: 22,
  heel: 8,
};

export const STATE_COLORS = {
  shortening: {
    fill: '#FF6A1A',
    stroke: '#FFB074',
    glow: 'rgba(255, 106, 26, 0.55)',
    fiber: 'rgba(255, 232, 214, 0.45)',
  },
  lengthening: {
    fill: '#0EA5E9',
    stroke: '#7DD3FC',
    glow: 'rgba(14, 165, 233, 0.55)',
    fiber: 'rgba(224, 242, 254, 0.48)',
  },
  isometric: {
    fill: '#14B8A6',
    stroke: '#5EEAD4',
    glow: 'rgba(20, 184, 166, 0.40)',
    fiber: 'rgba(204, 251, 241, 0.36)',
  },
  inactive: {
    fill: 'rgba(100, 116, 139, 0.24)',
    stroke: 'rgba(148, 163, 184, 0.35)',
    glow: 'none',
    fiber: 'rgba(203, 213, 225, 0.14)',
  },
};

function vecFromDownCCW(deg) {
  const r = deg * DEG;
  return { x: Math.sin(r), y: Math.cos(r) };
}

function add(p, v, scale = 1) {
  return { x: p.x + v.x * scale, y: p.y + v.y * scale };
}

function lerpPt(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function perp(v) {
  return { x: -v.y, y: v.x };
}

function normalize(v) {
  const len = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / len, y: v.y / len };
}

function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y };
}

/**
 * Forward kinematics solver for the 2D side-view skeleton.
 * Returns all anatomical joint coordinates and muscle landmark points anchored inside 360x360.
 */
export function solveKinematics(pose, anchor = 'ground', opts = {}) {
  const bodyTilt = pose.bodyTilt || 0; // Pelvis tilt (0 = upright neutral pelvis)
  const spine = pose.spine || 0;       // Spinal flexion (+) / extension (-) relative to pelvis
  const neckAng = pose.neck || 0;      // Cervical flexion (+) / extension (-) relative to upper thoracic (0 = neutral)
  const shoulderAng = pose.shoulder || 0;
  const elbowAng = pose.elbow || 0;
  const hipAng = pose.hip || 0;
  const kneeAng = pose.knee || 0;
  const ankleAng = pose.ankle || 0;

  const lumbarTilt = bodyTilt + spine * 0.45;
  const upperTilt = bodyTilt + spine;
  const neckTilt = upperTilt + neckAng;

  // Direction unit vectors (character faces +x when upright)
  const pelvisUp = { x: Math.sin(bodyTilt * DEG), y: -Math.cos(bodyTilt * DEG) };
  const pelvisAnt = { x: Math.cos(bodyTilt * DEG), y: Math.sin(bodyTilt * DEG) };

  const lumbarUp = { x: Math.sin(lumbarTilt * DEG), y: -Math.cos(lumbarTilt * DEG) };
  const lumbarAnt = { x: Math.cos(lumbarTilt * DEG), y: Math.sin(lumbarTilt * DEG) };

  const upperUp = { x: Math.sin(upperTilt * DEG), y: -Math.cos(upperTilt * DEG) };
  const upperAnt = { x: Math.cos(upperTilt * DEG), y: Math.sin(upperTilt * DEG) };

  const neckUp = { x: Math.sin(neckTilt * DEG), y: -Math.cos(neckTilt * DEG) };
  const neckAnt = { x: Math.cos(neckTilt * DEG), y: Math.sin(neckTilt * DEG) };

  // Start hip joint at origin (0, 0), build Pelvis -> Lumbar -> Thoracic -> Neck -> Head
  const hip = { x: 0, y: 0 };
  const pelvisTop = add(hip, pelvisUp, SEG.pelvis);
  const vertebrae = [pelvisTop];
  function spineSection(start, direction, length, from, to, count) {
    if (pose.scene !== 'cable_crunch') return add(start, direction, length);
    let p = start;
    for (let i = 1; i <= count; i++) {
      const a = (bodyTilt + spine * (from + (to - from) * i / count)) * DEG;
      p = add(p, { x: Math.sin(a), y: -Math.cos(a) }, length / count);
      vertebrae.push(p);
    }
    return p;
  }
  const midSpine = spineSection(pelvisTop, lumbarUp, SEG.lumbar, 0, 0.45, 3);
  const thorax = spineSection(midSpine, upperUp, SEG.thoracic, 0.45, 1, 5);
  const rowing = ['bent_over_row', 'seated_row'].includes(pose.scene);
  const shoulder = rowing ? add(thorax, upperAnt, -5 * pose.scapRetract) : thorax;
  const neckTop = add(thorax, neckUp, SEG.neck);
  const head = add(neckTop, neckUp, SEG.headR * 0.85);

  // Arm chain: 3D trunk-frame kinematics, orthographic side-view projection (foreshortening is automatic)
  const CM = SVG_CM; // screen units per cm
  const F = armFrame(pose);
  const projRaw = (p) => ({
    x: shoulder.x + (p.x * upperAnt.x + p.y * upperUp.x) * CM,
    y: shoulder.y + (p.x * upperAnt.y + p.y * upperUp.y) * CM,
  });
  const elbow = projRaw(F.elbow);
  const wrist = projRaw(F.wrist);
  const hand = projRaw(hand3(F));
  // Fraction of the upper arm / forearm pointing toward the viewer (0 = in picture plane, 1 = straight at viewer)
  const armDepth = Math.abs(F.d.z);
  const foreDepth = Math.abs(F.f.z);

  // Primary leg chain
  const thighA = hipAng - bodyTilt;
  const thighDir = vecFromDownCCW(thighA);
  const thighFront = { x: thighDir.y, y: -thighDir.x };
  const knee = add(hip, thighDir, SEG.thigh);

  const shinA = thighA - kneeAng;
  const shinDir = vecFromDownCCW(shinA);
  const shinFront = { x: shinDir.y, y: -shinDir.x };
  const ankle = add(knee, shinDir, SEG.shin);

  const footA = shinA + 90 + ankleAng;
  const footDir = vecFromDownCCW(footA);
  const toe = add(ankle, footDir, SEG.foot);
  const heel = add(ankle, footDir, -SEG.heel);

  // Optional rear leg (e.g. Bulgarian split squat)
  let rearLeg = null;
  if (pose.rearLeg) {
    const rThighA = pose.rearLeg.hip - bodyTilt;
    const rThighDir = vecFromDownCCW(rThighA);
    const rKnee = add(hip, rThighDir, SEG.thigh);
    const rShinA = rThighA - pose.rearLeg.knee;
    const rShinDir = vecFromDownCCW(rShinA);
    const rAnkle = add(rKnee, rShinDir, SEG.shin);
    const rFootA = rShinA + 90 + pose.rearLeg.ankle;
    const rFootDir = vecFromDownCCW(rFootA);
    const rToe = add(rAnkle, rFootDir, SEG.foot);
    const rHeel = add(rAnkle, rFootDir, -SEG.heel);
    rearLeg = { knee: rKnee, ankle: rAnkle, toe: rToe, heel: rHeel };
  }

  // Compute raw points list for bounding / anchoring
  const allPts = [hip, pelvisTop, midSpine, shoulder, neckTop, head, elbow, wrist, hand, knee, ankle, toe, heel];
  if (rearLeg) allPts.push(rearLeg.knee, rearLeg.ankle, rearLeg.toe, rearLeg.heel);

  const GROUND_Y = pose.rig === 'hanging_leg_raise' ? 344 : pose.scene === 'overhead_press' ? 330 : 312;
  let tx = 180;
  let ty = 190;

  const lowestFootY = Math.max(ankle.y + 4, toe.y + 3, heel.y + 3);
  // Bench / seat / hip-thrust poses keep the feet planted on the floor (no floating feet)
  const feetOnGround =
    ['seated', 'bench_supine', 'bench_incline', 'hip_thrust'].includes(anchor) && !opts.feetFree;

  if (pose.scene === 'seated_calf_raise') {
    tx = 140;
    ty = 211;
  } else if (pose.scene === 'reverse_nordic' || pose.scene === 'cable_crunch') {
    tx = 180 - knee.x;
    ty = GROUND_Y - 6 - knee.y;
  } else if (anchor === 'ground') {
    ty = GROUND_Y - lowestFootY;
    const lockX = opts.lockFeetX ?? pose.lockFeetX;
    if (typeof lockX === 'number') {
      tx = lockX - ankle.x;
    } else {
      const minX = Math.min(...allPts.map((p) => p.x));
      const maxX = Math.max(...allPts.map((p) => p.x));
      tx = 180 - (minX + maxX) * 0.5;
    }
  } else if (feetOnGround) {
    ty = GROUND_Y - lowestFootY;
    if (anchor === 'bench_supine') {
      const midTorso = lerpPt(hip, shoulder, 0.5);
      tx = 168 - midTorso.x;
    } else if (anchor === 'hip_thrust') {
      tx = 125 - shoulder.x;
    } else if (anchor === 'bench_incline') {
      tx = 192 - hip.x;
    } else {
      tx = 150 - hip.x;
    }
  } else if (anchor === 'ground_step') {
    // Forefoot rests on raised step at y = 288
    ty = 288 - (toe.y + 2);
    tx = 180 - hip.x;
  } else if (anchor === 'seated') {
    tx = 148 - hip.x;
    ty = 216 - hip.y;
  } else if (anchor === 'bench_supine') {
    const midTorso = lerpPt(hip, shoulder, 0.5);
    tx = 172 - midTorso.x;
    ty = 212 - midTorso.y;
  } else if (anchor === 'bench_incline') {
    tx = 160 - hip.x;
    ty = 228 - hip.y;
  } else if (anchor === 'bench_prone') {
    tx = 195 - hip.x;
    ty = 205 - hip.y;
  } else if (anchor === 'hip_thrust') {
    // Anchor upper back/shoulder onto bench edge at (122, 212)
    tx = 122 - shoulder.x;
    ty = 212 - shoulder.y;
  } else if (anchor === 'kneeling') {
    ty = GROUND_Y - (knee.y + 4);
    tx = 175 - hip.x;
  } else if (anchor === 'hanging') {
    tx = 176 - wrist.x;
    ty = 52 - wrist.y;
  }

  if (pose.scene && (anchor === 'ground' || feetOnGround) && pose.scene !== 'seated_calf_raise') {
    ty = GROUND_Y - 5 - Math.max(ankle.y, toe.y, heel.y);
  }

  // Gentle auto-fit safety clamp so nothing ever escapes the 360x360 frame (skipped when feet X is explicitly locked)
  const shiftedPts = allPts.map((p) => ({ x: p.x + tx, y: p.y + ty }));
  const sMinX = Math.min(...shiftedPts.map((p) => p.x));
  const sMaxX = Math.max(...shiftedPts.map((p) => p.x));
  const sMinY = Math.min(...shiftedPts.map((p) => p.y));
  const sMaxY = Math.max(...shiftedPts.map((p) => p.y));

  if (!pose.scene && typeof opts.lockFeetX !== 'number') {
    if (sMinX < 28) tx += 28 - sMinX;
    else if (sMaxX > 332) tx -= sMaxX - 332;
  }

  const groundLocked = anchor === 'ground' || anchor === 'ground_step' || feetOnGround || anchor === 'kneeling';
  if (!pose.scene && !groundLocked) {
    if (sMinY < 26) ty += 26 - sMinY;
    else if (sMaxY > 334) ty -= sMaxY - 334;
  }

  if (pose.rig) {
    const translation = priorityTranslation(pose.rig, { hip, shoulder, ankle, knee, hand });
    tx = translation.x;
    ty = translation.y;
  }
  const shift = (p) => ({ x: p.x + tx, y: p.y + ty });

  const joints = {
    hip: shift(hip),
    pelvisTop: shift(pelvisTop),
    midSpine: shift(midSpine),
    shoulder: shift(shoulder),
    thorax: shift(thorax),
    vertebrae: vertebrae.map(shift),
    neckTop: shift(neckTop),
    head: shift(head),
    elbow: shift(elbow),
    wrist: shift(wrist),
    hand: shift(hand),
    knee: shift(knee),
    ankle: shift(ankle),
    toe: shift(toe),
    heel: shift(heel),
    rearLeg: rearLeg
      ? {
          knee: shift(rearLeg.knee),
          ankle: shift(rearLeg.ankle),
          toe: shift(rearLeg.toe),
          heel: shift(rearLeg.heel),
        }
      : null,
    dirs: {
      lowerUp: pelvisUp,
      lowerAnt: pelvisAnt,
      pelvisUp,
      pelvisAnt,
      lumbarUp,
      lumbarAnt,
      upperUp,
      upperAnt,
      neckUp,
      neckAnt,
      thighDir,
      thighFront,
      shinDir,
      shinFront,
      footDir,
    },
    angles: { bodyTilt, lumbarTilt, upperTilt, neckTilt, thighA, shinA, footA },
    groundY: GROUND_Y,
    arm3d: F,
    armDepth,
    foreDepth,
    proj: (p) => shift(projRaw(p)),
  };

  // Compute exact anatomical muscle origin/insertion attachment landmarks
  const j = joints;
  const landmarks = {
    // (Upper-limb muscles are drawn from projected 3D attachment points, see muscle.vis3d)

    // Quads
    hipFront: add(j.hip, thighFront, 10),
    kneeFront: add(j.knee, thighFront, 8),

    // Glutes (origin on posterior iliac crest of pelvis -> posterior upper femur)
    pelvisBack: add(lerpPt(j.hip, j.pelvisTop, 0.72), pelvisAnt, -14),
    femurUpperBack: add(lerpPt(j.hip, j.knee, 0.46), thighFront, -9),

    // Hamstrings (ischial tuberosity -> proximal posterior tibia)
    ischium: add(j.hip, pelvisAnt, -11),
    shinProximalBack: add(lerpPt(j.knee, j.ankle, 0.26), shinFront, -7),

    // Calves
    kneeBack: add(pose.soleus ? lerpPt(j.knee, j.ankle, 0.25) : j.knee, shinFront, -7),
    heel: j.heel,

    // Abs (anterior lower ribcage -> pubic symphysis on anterior pelvis)
    ribFront: add(lerpPt(j.midSpine, j.shoulder, 0.36), upperAnt, 15),
    pubis: add(lerpPt(j.hip, j.pelvisTop, 0.25), pelvisAnt, 12),
  };

  return { joints, landmarks };
}

/**
 * Create a smooth fusiform muscle belly SVG path between two landmarks `a` and `b`.
 * Thickness scales inversely with `norm` (shortened = fuller bulge, lengthened = stretched/lean).
 */
function buildMuscleBellyPath(a, b, bulgeSide, baseWidth, norm) {
  const diff = sub(b, a);
  const len = Math.hypot(diff.x, diff.y);
  const widthScale = 1.38 - norm * 0.54;

  // Fallback contracted muscle pad when 2D projection temporarily foreshortens origin/insertion
  if (len < 10) {
    const cx = (a.x + b.x) * 0.5;
    const cy = (a.y + b.y) * 0.5;
    const r = Math.max(8, baseWidth * widthScale * 0.55);
    const path = `M ${(cx - r).toFixed(1)} ${cy.toFixed(1)} A ${r.toFixed(1)} ${(r * 0.85).toFixed(1)} 0 1 0 ${(cx + r).toFixed(1)} ${cy.toFixed(1)} A ${r.toFixed(1)} ${(r * 0.85).toFixed(1)} 0 1 0 ${(cx - r).toFixed(1)} ${cy.toFixed(1)} Z`;
    return { path, fibers: [], mid: { x: cx, y: cy } };
  }

  const dir = { x: diff.x / len, y: diff.y / len };
  // Normal pointing outward toward anterior/posterior side
  const normal = { x: dir.y, y: -dir.x };

  // Bulge factor: shorter muscle = thicker belly; longer muscle = leaner stretched belly
  const maxThick = Math.min(baseWidth * widthScale, Math.max(12, len * 0.58));
  const outerOffset = maxThick * (bulgeSide >= 0 ? 0.90 : -0.90);
  const innerOffset = maxThick * (bulgeSide >= 0 ? -0.34 : 0.34);

  const p1 = lerpPt(a, b, 0.28);
  const p2 = lerpPt(a, b, 0.72);

  const c1Outer = add(p1, normal, outerOffset);
  const c2Outer = add(p2, normal, outerOffset * 0.92);
  const c2Inner = add(p2, normal, innerOffset * 0.92);
  const c1Inner = add(p1, normal, innerOffset);

  const path =
    `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} ` +
    `C ${c1Outer.x.toFixed(1)} ${c1Outer.y.toFixed(1)}, ${c2Outer.x.toFixed(1)} ${c2Outer.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)} ` +
    `C ${c2Inner.x.toFixed(1)} ${c2Inner.y.toFixed(1)}, ${c1Inner.x.toFixed(1)} ${c1Inner.y.toFixed(1)}, ${a.x.toFixed(1)} ${a.y.toFixed(1)} Z`;

  // Generate 2 subtle internal striation fiber curves
  const fibers = [0.22, 0.56].map((frac) => {
    const off = innerOffset + (outerOffset - innerOffset) * frac;
    const f1 = add(p1, normal, off);
    const f2 = add(p2, normal, off * 0.94);
    const start = lerpPt(a, b, 0.08);
    const end = lerpPt(a, b, 0.92);
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${f1.x.toFixed(1)} ${f1.y.toFixed(1)}, ${f2.x.toFixed(1)} ${f2.y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  });

  return { path, fibers, mid: lerpPt(c1Outer, c2Outer, 0.5) };
}

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

/**
 * Render contextual studio props (bench, barbell, cable, step, pull-up bar) subtly behind skeleton.
 */
function renderProps(layer, prop, joints, exercise = null, customPulleyY = null, customPulleyX = null) {
  const pyOr = (defY) => (typeof customPulleyY === 'number' ? customPulleyY : defY);
  const pxOr = (defX) => (typeof customPulleyX === 'number' ? customPulleyX : defX);
  if (!prop) return;
  const gY = joints.groundY;
  const benchColor = '#1E293B';
  const benchStroke = '#334155';
  const metal = '#64748B';
  const cableColor = '#38BDF8';

  if (prop === 'flat_bench_bar' || prop === 'flat_bench_db') {
    const bx = Math.min(joints.shoulder.x, joints.hip.x) - 24;
    const bw = Math.abs(joints.hip.x - joints.shoulder.x) + 48;
    const by = Math.max(joints.shoulder.y, joints.hip.y) + 10;
    layer.appendChild(el('rect', { x: bx, y: by, width: bw, height: 12, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
    layer.appendChild(el('line', { x1: bx + 16, y1: by + 12, x2: bx + 16, y2: gY, stroke: benchStroke, 'stroke-width': 5, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: bx + bw - 16, y1: by + 12, x2: bx + bw - 16, y2: gY, stroke: benchStroke, 'stroke-width': 5, 'stroke-linecap': 'round' }));
  } else if (prop === 'incline_bench_db') {
    // Angled backrest strictly parallel to upper torso (e.g. exact 30° when bodyTilt = -60°) + angled seat pad
    const padBackOffset = -14;
    const backStart = add(add(joints.hip, joints.dirs.upperAnt, padBackOffset), joints.dirs.upperUp, -6);
    const backEnd = add(add(joints.shoulder, joints.dirs.upperAnt, padBackOffset), joints.dirs.upperUp, 26);
    const seatEnd = { x: backStart.x + 38, y: backStart.y + 7 };
    const midBack = lerpPt(backStart, backEnd, 0.62);
    layer.appendChild(el('line', { x1: backStart.x + 12, y1: backStart.y + 4, x2: backStart.x + 12, y2: gY, stroke: benchStroke, 'stroke-width': 4.5, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: midBack.x, y1: midBack.y + 2, x2: midBack.x - 10, y2: gY, stroke: benchStroke, 'stroke-width': 4.5, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: backStart.x, y1: backStart.y, x2: backEnd.x, y2: backEnd.y, stroke: benchStroke, 'stroke-width': 11, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: backStart.x, y1: backStart.y, x2: seatEnd.x, y2: seatEnd.y, stroke: benchStroke, 'stroke-width': 10, 'stroke-linecap': 'round' }));
  } else if (prop === 'prone_curl_bench') {
    const bx = joints.knee.x - 10;
    const bw = Math.abs(joints.shoulder.x - joints.knee.x) + 32;
    const by = joints.hip.y + 10;
    layer.appendChild(el('rect', { x: bx, y: by, width: bw, height: 11, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
    layer.appendChild(el('line', { x1: bx + 18, y1: by + 11, x2: bx + 18, y2: gY, stroke: benchStroke, 'stroke-width': 4.5 }));
    layer.appendChild(el('line', { x1: bx + bw - 18, y1: by + 11, x2: bx + bw - 18, y2: gY, stroke: benchStroke, 'stroke-width': 4.5 }));
    // Roller pad at ankle + low pulley at head end (cable line perpendicular at shortened flexion)
    const px = joints.shoulder.x + 22;
    const py = gY - 10;
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
    layer.appendChild(el('circle', { cx: joints.ankle.x, cy: joints.ankle.y - 6, r: 7, fill: '#FF6A1A', 'fill-opacity': 0.85, stroke: '#FED7AA', 'stroke-width': 1.5 }));
  } else if (prop === 'hip_thrust_bench') {
    const bx = joints.shoulder.x - 44;
    const by = joints.shoulder.y + 6;
    layer.appendChild(el('rect', { x: bx, y: by, width: 72, height: 14, rx: 5, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
    layer.appendChild(el('line', { x1: bx + 14, y1: by + 14, x2: bx + 14, y2: gY, stroke: benchStroke, 'stroke-width': 5 }));
    layer.appendChild(el('line', { x1: bx + 58, y1: by + 14, x2: bx + 58, y2: gY, stroke: benchStroke, 'stroke-width': 5 }));
    // Barbell plate over hips
    layer.appendChild(el('circle', { cx: joints.hip.x + 6, cy: joints.hip.y - 4, r: 16, fill: 'rgba(148,163,184,0.16)', stroke: metal, 'stroke-width': 2.5 }));
    layer.appendChild(el('circle', { cx: joints.hip.x + 6, cy: joints.hip.y - 4, r: 4, fill: '#E2E8F0' }));
  } else if (prop === 'seated_single_arm_pulldown' || prop === 'leg_ext_machine' || prop === 'seated_conc_db' || prop === 'pec_deck_machine' || prop === 'leg_press_calf') {
    const sx = joints.hip.x - 24;
    const sy = joints.hip.y + 10;
    layer.appendChild(el('rect', { x: sx, y: sy, width: 58, height: 11, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
    layer.appendChild(el('line', { x1: sx + 28, y1: sy + 11, x2: sx + 28, y2: gY, stroke: benchStroke, 'stroke-width': 5 }));
    if (prop === 'leg_ext_machine') {
      layer.appendChild(el('rect', { x: sx - 4, y: sy - 56, width: 10, height: 58, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
      // Machine pivot aligned with knee + lever arm + anterior lower-shin roller pad
      const shinPadCenter = lerpPt(joints.knee, joints.ankle, 0.82);
      const padPt = add(shinPadCenter, joints.dirs.shinFront, 7);
      layer.appendChild(el('line', { x1: joints.knee.x, y1: joints.knee.y, x2: padPt.x, y2: padPt.y, stroke: metal, 'stroke-width': 3.5, 'stroke-linecap': 'round', opacity: 0.75 }));
      layer.appendChild(el('circle', { cx: joints.knee.x, cy: joints.knee.y, r: 6.5, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
      layer.appendChild(el('circle', { cx: padPt.x, cy: padPt.y, r: 7, fill: '#FF6A1A', 'fill-opacity': 0.85, stroke: '#FED7AA', 'stroke-width': 1.5 }));
    }

    if (prop === 'seated_single_arm_pulldown') {
      // Overhead-front high pulley (ahead of head/body, matching overhead-front cable column)
      const px = joints.shoulder.x + 88;
      const py = pyOr(18);
      joints.pulleyPt = { x: px, y: py };
      layer.appendChild(el('rect', { x: px + 2, y: 12, width: 8, height: gY - 12, rx: 3, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5, opacity: 0.72 }));
      layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2.2, 'stroke-dasharray': '4 3', opacity: 0.85 }));
      layer.appendChild(el('circle', { cx: px, cy: py, r: 6.5, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
    }
    if (prop === 'pec_deck_machine') {
      layer.appendChild(el('rect', { x: sx - 4, y: sy - 58, width: 10, height: 60, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
      layer.appendChild(el('rect', { x: joints.hand.x - 4, y: joints.hand.y - 18, width: 8, height: 34, rx: 4, fill: '#FF6A1A', 'fill-opacity': 0.8, stroke: '#FED7AA', 'stroke-width': 1.5 }));
    }
    if (prop === 'leg_press_calf') {
      layer.appendChild(el('rect', { x: sx - 4, y: sy - 54, width: 10, height: 56, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
      layer.appendChild(el('line', { x1: joints.toe.x + 8, y1: joints.toe.y - 26, x2: joints.toe.x + 2, y2: joints.toe.y + 18, stroke: metal, 'stroke-width': 6, 'stroke-linecap': 'round' }));
    }
  } else if (prop === 'cable_high_rear') {
    // High-to-low cable fly pulley: high above & behind shoulder so cable pulls diagonally down-inward
    const px = Math.max(24, joints.shoulder.x - 58);
    const py = pyOr(26);
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('rect', { x: px - 6, y: 18, width: 10, height: gY - 18, rx: 3, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5, opacity: 0.75 }));
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2.2, 'stroke-dasharray': '4 3', opacity: 0.85 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6.5, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_rear' || prop === 'cable_front_side') {
    // Front-side pulley places peak moment arm at shortened horizontal adduction
    const px = prop === 'cable_front_side' ? joints.shoulder.x + 62 : joints.shoulder.x - 46;
    const py = pyOr(joints.shoulder.y - 2);
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_high_fly') {
    // High pulley slightly behind/above shoulder for high-to-low cable fly (peaks in shortened downward squeeze)
    const px = joints.shoulder.x - 22;
    const py = pyOr(26);
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_high_front') {
    let px = 326;
    let py = 34;
    if (exercise && exercise.pulley) {
      px = exercise.pulley.mode === 'overhead_mid' ? joints.shoulder.x - 8 : (exercise.pulley.x ?? px);
      py = exercise.pulley.mode === 'shoulder_y' ? joints.shoulder.y : (exercise.pulley.y ?? py);
    }
    py = pyOr(py);
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_pushdown') {
    const px = joints.shoulder.x + 40;
    const py = pyOr(26);
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_mid_front') {
    const px = pxOr(336);
    const py = pyOr(joints.shoulder.y - 4);
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_low_hip') {
    // Hip-height far pulley (frontal-plane cable lateral raise: peaks in lengthened position)
    const px = Math.min(342, joints.ankle.x + 92);
    const py = pyOr(joints.hip.y);
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_low_behind') {
    // Low pulley behind body (Bayesian curl: peaks in lengthened position)
    const px = Math.max(18, joints.hip.x - 86);
    const py = pyOr(gY - 12);
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_low_behind_far') {
    // Low pulley far behind body (stepped-forward cable overhead front raise:
    // horizontal cable component loads the lengthened early sweep, then tapers overhead)
    const px = Math.max(18, joints.hip.x - 128);
    const py = pyOr(gY - 12);
    joints.pulleyPt = { x: px, y: py };
    layer.appendChild(el('rect', { x: px - 6, y: 42, width: 10, height: gY - 42, rx: 3, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5, opacity: 0.72 }));
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2.2, 'stroke-dasharray': '4 3', opacity: 0.85 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6.5, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'ab_wheel') {
    layer.appendChild(el('circle', { cx: joints.hand.x, cy: Math.min(gY - 10, joints.hand.y + 4), r: 10, fill: 'rgba(148,163,184,0.2)', stroke: metal, 'stroke-width': 2.5 }));
    layer.appendChild(el('circle', { cx: joints.hand.x, cy: Math.min(gY - 10, joints.hand.y + 4), r: 3.5, fill: '#FF6A1A' }));
  } else if (prop === 'ankle_hold') {
    layer.appendChild(el('rect', { x: joints.ankle.x - 16, y: joints.ankle.y - 12, width: 24, height: 10, rx: 4, fill: '#FF6A1A', 'fill-opacity': 0.8, stroke: '#FED7AA', 'stroke-width': 1.5 }));
  } else if (prop === 'back_ext_bench') {
    // 45-degree Roman chair: base rail, angled 45° frame, ankle roller, anterior thigh/hip pad
    const footX = joints.ankle.x;
    const padX = joints.hip.x + 4;
    const padY = joints.hip.y + 8;
    layer.appendChild(el('line', { x1: footX - 20, y1: gY - 2, x2: padX + 26, y2: gY - 2, stroke: benchStroke, 'stroke-width': 5, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: footX - 6, y1: gY - 4, x2: padX, y2: padY + 6, stroke: metal, 'stroke-width': 5, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: padX, y1: padY + 6, x2: padX + 18, y2: gY - 2, stroke: benchStroke, 'stroke-width': 4.5, 'stroke-linecap': 'round' }));
    layer.appendChild(el('rect', { x: padX - 14, y: padY - 4, width: 28, height: 12, rx: 5, fill: benchColor, stroke: '#64748B', 'stroke-width': 1.5 }));
    layer.appendChild(el('circle', { cx: joints.ankle.x - 6, cy: joints.ankle.y - 6, r: 6.5, fill: '#FF6A1A', 'fill-opacity': 0.85, stroke: '#FED7AA', 'stroke-width': 1.5 }));
  } else if (prop === 'pullup_bar') {
    layer.appendChild(el('line', { x1: 90, y1: joints.wrist.y - 2, x2: 270, y2: joints.wrist.y - 2, stroke: metal, 'stroke-width': 5, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: 102, y1: 10, x2: 102, y2: joints.wrist.y - 2, stroke: benchStroke, 'stroke-width': 4 }));
    layer.appendChild(el('line', { x1: 258, y1: 10, x2: 258, y2: joints.wrist.y - 2, stroke: benchStroke, 'stroke-width': 4 }));
  } else if (prop === 'calf_step') {
    layer.appendChild(el('rect', { x: joints.toe.x - 16, y: 290, width: 36, height: gY - 290, rx: 3, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
  } else if (prop === 'bss_bench_db' && joints.rearLeg) {
    const rx = joints.rearLeg.toe.x - 18;
    const ry = Math.max(joints.rearLeg.ankle.y, joints.rearLeg.toe.y) + 4;
    layer.appendChild(el('rect', { x: rx, y: ry, width: 42, height: 12, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
    layer.appendChild(el('line', { x1: rx + 21, y1: ry + 12, x2: rx + 21, y2: gY, stroke: benchStroke, 'stroke-width': 5 }));
  }

  // Hand-held weight icons (barbell plate sits in the palm/wrist; dumbbell at grip)
  if (prop === 'flat_bench_bar' || prop === 'standing_barbell' || prop === 'hinge_barbell' || prop === 'rdl_barbell') {
    const grip = lerpPt(joints.wrist, joints.hand, 0.25);
    layer.appendChild(el('circle', { cx: grip.x, cy: grip.y, r: 15, fill: 'rgba(148,163,184,0.16)', stroke: metal, 'stroke-width': 2.5 }));
    layer.appendChild(el('circle', { cx: grip.x, cy: grip.y, r: 4, fill: '#E2E8F0' }));
  } else if (prop === 'squat_barbell') {
    const barPt = add(joints.shoulder, joints.dirs.upperAnt, -6);
    layer.appendChild(el('circle', { cx: barPt.x, cy: barPt.y - 4, r: 16, fill: 'rgba(148,163,184,0.18)', stroke: metal, 'stroke-width': 2.5 }));
    layer.appendChild(el('circle', { cx: barPt.x, cy: barPt.y - 4, r: 4, fill: '#E2E8F0' }));
  } else if (prop === 'flat_bench_db' || prop === 'standing_db' || prop === 'hinge_db' || prop === 'incline_bench_db' || prop === 'seated_conc_db' || prop === 'overhead_db' || prop === 'bss_bench_db') {
    layer.appendChild(el('circle', { cx: joints.hand.x, cy: joints.hand.y, r: 9, fill: 'rgba(255,106,26,0.22)', stroke: '#FB923C', 'stroke-width': 2 }));
    layer.appendChild(el('circle', { cx: joints.hand.x, cy: joints.hand.y, r: 3.5, fill: '#F8FAFC' }));
  }
}

/**
 * Render resistance vector arrow (gravity or cable pull) at load application point.
 */
function renderForceVector(layer, exercise, joints) {
  if (!exercise) return;
  let origin = joints.hand;
  if (exercise.forceOrigin === 'com') {
    origin = lerpPt(joints.hip, joints.shoulder, 0.45);
  } else if (exercise.prop === 'flat_bench_bar' || exercise.prop === 'standing_barbell' || exercise.prop === 'hinge_barbell' || exercise.prop === 'rdl_barbell') {
    origin = lerpPt(joints.wrist, joints.hand, 0.25);
  } else if (exercise.prop === 'squat_barbell' || exercise.prop === 'calf_step') {
    origin = add(joints.shoulder, joints.dirs.upperAnt, -6);
  } else if (exercise.prop === 'hip_thrust_bench') {
    origin = { x: joints.hip.x + 6, y: joints.hip.y - 4 };
  } else if (exercise.prop === 'leg_ext_machine' || exercise.prop === 'prone_curl_bench') {
    origin = joints.ankle;

  } else if (exercise.prop === 'pullup_bar') {
    origin = joints.ankle;
  }

  let rad = (exercise.forceAngleDeg ?? 90) * DEG;
  if (exercise.prop === 'prone_curl_bench') {
    // Lying leg curl: pad force is perpendicular to the shank every frame, pushing toward knee EXTENSION
    // (flexion tangent of the ankle = -shinFront, so extension direction = +shinFront).
    rad = Math.atan2(joints.dirs.shinFront.y, joints.dirs.shinFront.x);
  } else if (exercise.forceType === 'cable' && joints.pulleyPt) {
    // Aim cable resistance vector directly along the drawn cable line toward the pulley
    const dx = joints.pulleyPt.x - origin.x;
    const dy = joints.pulleyPt.y - origin.y;
    if (Math.hypot(dx, dy) > 4) {
      rad = Math.atan2(dy, dx);
    }
  } else if (exercise.prop === 'leg_ext_machine') {
    // Roller pad pushes posteriorly perpendicular to shin (-shinFront) opposing knee extension
    rad = Math.atan2(-joints.dirs.shinFront.y, -joints.dirs.shinFront.x);
  } else if (exercise.prop === 'prone_curl_bench') {
    // (handled above)
  }
  drawArrow2D(layer, origin, rad, 42, exercise.forceType === 'cable' ? '#38BDF8' : '#FB923C');
}

function drawArrow2D(layer, origin, rad, len, color) {
  const tip = { x: origin.x + Math.cos(rad) * len, y: origin.y + Math.sin(rad) * len };

  // Arrowhead
  const headLen = 8;
  const a1 = rad + Math.PI * 0.82;
  const a2 = rad - Math.PI * 0.82;
  const p1 = { x: tip.x + Math.cos(a1) * headLen, y: tip.y + Math.sin(a1) * headLen };
  const p2 = { x: tip.x + Math.cos(a2) * headLen, y: tip.y + Math.sin(a2) * headLen };

  layer.appendChild(el('line', {
    x1: origin.x.toFixed(1),
    y1: origin.y.toFixed(1),
    x2: tip.x.toFixed(1),
    y2: tip.y.toFixed(1),
    stroke: color,
    'stroke-width': 2.5,
    'stroke-linecap': 'round',
    opacity: 0.9,
  }));
  layer.appendChild(el('polygon', {
    points: `${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`,
    fill: color,
    opacity: 0.95,
  }));
}

/**
 * Dedicated full-size Frontal-Plane Skeleton renderer for lateral raises
 * (clear abduction trajectory, single-arm vs bilateral distinction, opposite-side cable pulley).
 */
function renderFrontalSkeletonScene(svgEl, options) {
  const { pose, muscleEval, exercise, targetMuscleId, showForceVector, showAngles, isPeakTension, customPulleyY = null } = options;
  const gY = 312;
  const benchColor = '#1E293B';
  const benchStroke = '#334155';
  const metal = '#64748B';
  const cableColor = '#38BDF8';
  const boneStroke = '#CBD5E1';
  const boneShadow = '#1E293B';

  svgEl.innerHTML = '';
  const defs = el('defs');
  const pattern = el('pattern', { id: 'ookmGrid', width: 24, height: 24, patternUnits: 'userSpaceOnUse' });
  pattern.appendChild(el('path', { d: 'M 24 0 L 0 0 0 24', fill: 'none', stroke: 'rgba(148, 163, 184, 0.08)', 'stroke-width': 1 }));
  defs.appendChild(pattern);
  svgEl.appendChild(defs);

  svgEl.appendChild(el('rect', { width: 360, height: 360, fill: 'url(#ookmGrid)' }));
  svgEl.appendChild(el('line', { x1: 16, y1: gY, x2: 344, y2: gY, stroke: 'rgba(148, 163, 184, 0.28)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));

  const leanDeg = exercise.leanDeg || 0; // +deg leans torso right (toward working side)
  const leanRad = leanDeg * DEG;
  const up = { x: Math.sin(leanRad), y: -Math.cos(leanRad) };
  const right = { x: Math.cos(leanRad), y: Math.sin(leanRad) };

  // Feet planted symmetrically on ground; pelvis center shifted by lean
  const baseX = exercise.prop === 'cable_low_hip' ? 198 : exercise.prop === 'rack_lean_db' ? 168 : 180;
  const footL = { x: baseX - 24, y: gY - 2 };
  const footR = { x: baseX + 24, y: gY - 2 };
  const ankleL = { x: footL.x, y: gY - 6 };
  const ankleR = { x: footR.x, y: gY - 6 };

  const hipMid = { x: baseX + Math.sin(leanRad) * 28, y: gY - 118 };
  const hipL = add(hipMid, right, -16);
  const hipR = add(hipMid, right, 16);
  const kneeL = lerpPt(hipL, ankleL, 0.5);
  const kneeR = lerpPt(hipR, ankleR, 0.5);

  const shoulderMid = add(hipMid, up, 74);
  const shL = add(shoulderMid, right, -25);
  const shR = add(shoulderMid, right, 25); // working side (right on screen)
  const neckTop = add(shoulderMid, up, 13);
  const head = add(neckTop, up, 13);

  const drawBone = (layer, a, b, w = 7, col = boneStroke) => {
    layer.appendChild(el('line', { x1: a.x.toFixed(1), y1: a.y.toFixed(1), x2: b.x.toFixed(1), y2: b.y.toFixed(1), stroke: boneShadow, 'stroke-width': w + 3, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: a.x.toFixed(1), y1: a.y.toFixed(1), x2: b.x.toFixed(1), y2: b.y.toFixed(1), stroke: col, 'stroke-width': w, 'stroke-linecap': 'round' }));
  };

  // Compute arm joints: angle 0 = hanging down along torso (-up), +90 = abducted out to side (+right)
  const armChain = (sh, sideSign, abdDeg, elbowDeg = 12) => {
    const aRad = abdDeg * DEG;
    const dUpper = {
      x: -up.x * Math.cos(aRad) + sideSign * right.x * Math.sin(aRad),
      y: -up.y * Math.cos(aRad) + sideSign * right.y * Math.sin(aRad),
    };
    const elPt = add(sh, dUpper, 48);
    // Slight soft elbow bend inward/upward
    const fRad = (abdDeg + elbowDeg * 0.35) * DEG;
    const dFore = {
      x: -up.x * Math.cos(fRad) + sideSign * right.x * Math.sin(fRad),
      y: -up.y * Math.cos(fRad) + sideSign * right.y * Math.sin(fRad),
    };
    const wrPt = add(elPt, dFore, 42);
    const haPt = add(wrPt, dFore, 9);
    return { sh, el: elPt, wr: wrPt, ha: haPt, dUpper };
  };

  const singleArm = !!exercise.singleArm;
  const workAbd = pose.shoulder || 0;
  const workArm = armChain(shR, 1, workAbd, pose.elbow || 14);
  let nonWorkArm;
  if (singleArm) {
    if (exercise.prop === 'rack_lean_db') {
      // Non-working left hand reaches out to grip vertical rack post
      const postX = baseX - 66;
      const gripPt = { x: postX, y: shL.y + 8 };
      const elL = lerpPt(shL, gripPt, 0.52);
      nonWorkArm = { sh: shL, el: elL, wr: gripPt, ha: gripPt };
    } else {
      // Non-working left arm hangs relaxed at the side (unhighlighted)
      nonWorkArm = armChain(shL, -1, 6, 8);
    }
  } else {
    nonWorkArm = armChain(shL, -1, workAbd, pose.elbow || 14);
  }

  // Layer 1: Props (cable stack / rack post)
  const propLayer = el('g', { class: 'layer-props' });
  let pulleyPt = null;
  if (exercise.prop === 'cable_low_hip') {
    // Opposite-side (left) cable column & hip-height pulley; cable crosses body to working right hand
    const colX = 48;
    const py = typeof customPulleyY === 'number' ? customPulleyY : (hipMid.y + 8);
    pulleyPt = { x: colX + 8, y: py };
    propLayer.appendChild(el('rect', { x: colX - 6, y: 42, width: 12, height: gY - 42, rx: 3, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
    propLayer.appendChild(el('circle', { cx: pulleyPt.x, cy: pulleyPt.y, r: 6.5, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (exercise.prop === 'rack_lean_db') {
    const postX = baseX - 66;
    propLayer.appendChild(el('rect', { x: postX - 4, y: 36, width: 8, height: gY - 36, rx: 2, fill: benchColor, stroke: metal, 'stroke-width': 1.5 }));
  }
  svgEl.appendChild(propLayer);

  // Layer 2: Front-view Body & Skeleton
  const bodyLayer = el('g', { class: 'layer-body' });

  // Torso trapezoid (shoulders -> waist -> pelvis)
  const wL = add(lerpPt(hipMid, shoulderMid, 0.25), right, -16);
  const wR = add(lerpPt(hipMid, shoulderMid, 0.25), right, 16);
  bodyLayer.appendChild(el('path', {
    d: `M ${shL.x.toFixed(1)} ${shL.y.toFixed(1)} L ${shR.x.toFixed(1)} ${shR.y.toFixed(1)} L ${wR.x.toFixed(1)} ${wR.y.toFixed(1)} L ${wL.x.toFixed(1)} ${wL.y.toFixed(1)} Z`,
    fill: 'rgba(30, 41, 59, 0.65)', stroke: 'rgba(148, 163, 184, 0.35)', 'stroke-width': 1.5, 'stroke-linejoin': 'round',
  }));
  // Pelvis
  bodyLayer.appendChild(el('path', {
    d: `M ${wL.x.toFixed(1)} ${wL.y.toFixed(1)} L ${wR.x.toFixed(1)} ${wR.y.toFixed(1)} L ${hipR.x.toFixed(1)} ${hipR.y.toFixed(1)} L ${hipL.x.toFixed(1)} ${hipL.y.toFixed(1)} Z`,
    fill: 'rgba(30, 58, 95, 0.65)', stroke: 'rgba(125, 211, 252, 0.42)', 'stroke-width': 1.5, 'stroke-linejoin': 'round',
  }));

  // Spine, shoulders, hips, legs
  drawBone(bodyLayer, hipMid, shoulderMid, 6.5);
  drawBone(bodyLayer, shL, shR, 6.5);
  drawBone(bodyLayer, hipL, hipR, 6.5, '#93C5FD');
  drawBone(bodyLayer, shoulderMid, neckTop, 5);
  drawBone(bodyLayer, hipL, kneeL, 7.5); drawBone(bodyLayer, kneeL, ankleL, 6.5); drawBone(bodyLayer, ankleL, { x: footL.x - 10, y: footL.y }, 5);
  drawBone(bodyLayer, hipR, kneeR, 7.5); drawBone(bodyLayer, kneeR, ankleR, 6.5); drawBone(bodyLayer, ankleR, { x: footR.x + 10, y: footR.y }, 5);

  // Head (front view)
  bodyLayer.appendChild(el('circle', { cx: head.x.toFixed(1), cy: head.y.toFixed(1), r: SEG.headR, fill: '#1E293B', stroke: boneStroke, 'stroke-width': 2.5 }));
  bodyLayer.appendChild(el('circle', { cx: (head.x - 4).toFixed(1), cy: (head.y - 2).toFixed(1), r: 1.5, fill: '#94A3B8' }));
  bodyLayer.appendChild(el('circle', { cx: (head.x + 4).toFixed(1), cy: (head.y - 2).toFixed(1), r: 1.5, fill: '#94A3B8' }));

  // Non-working arm (dimmer if singleArm so focus is unmistakably on working side)
  const nonWorkLayer = el('g', { opacity: singleArm ? 0.52 : 1 });
  drawBone(nonWorkLayer, nonWorkArm.sh, nonWorkArm.el, 6.5);
  drawBone(nonWorkLayer, nonWorkArm.el, nonWorkArm.wr, 5.5);
  drawBone(nonWorkLayer, nonWorkArm.wr, nonWorkArm.ha, 4.5);
  bodyLayer.appendChild(nonWorkLayer);

  // Working arm (drawn on top)
  drawBone(bodyLayer, workArm.sh, workArm.el, 6.8);
  drawBone(bodyLayer, workArm.el, workArm.wr, 5.8);
  drawBone(bodyLayer, workArm.wr, workArm.ha, 4.5);

  // Cable line drawn in front of torso/hips so cross-body pull is crystal clear
  if (pulleyPt) {
    bodyLayer.appendChild(el('line', {
      x1: pulleyPt.x.toFixed(1), y1: pulleyPt.y.toFixed(1),
      x2: workArm.ha.x.toFixed(1), y2: workArm.ha.y.toFixed(1),
      stroke: cableColor, 'stroke-width': 2.2, 'stroke-dasharray': '4 3', opacity: 0.9,
    }));
  }

  // Hand weights (dumbbells)
  if (exercise.prop === 'standing_db' || exercise.prop === 'rack_lean_db') {
    const drawDb = (pt) => {
      bodyLayer.appendChild(el('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 9, fill: 'rgba(255,106,26,0.22)', stroke: '#FB923C', 'stroke-width': 2 }));
      bodyLayer.appendChild(el('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 3.5, fill: '#F8FAFC' }));
    };
    drawDb(workArm.ha);
    if (!singleArm) drawDb(nonWorkArm.ha);
  }
  svgEl.appendChild(bodyLayer);

  // Layer 3: Highlighted Middle Deltoid muscle belly (ONLY working side if singleArm!)
  const muscleLayer = el('g', { class: 'layer-muscles' });
  const evalData = muscleEval[targetMuscleId || 'side_delt'];
  if (evalData) {
    const palette = STATE_COLORS[evalData.state] || STATE_COLORS.isometric;
    const drawSideDelt = (arm, sideSign) => {
      const origin = add(add(arm.sh, up, 5), right, -sideSign * 5);
      const insert = lerpPt(arm.sh, arm.el, 0.48);
      const { path, fibers } = buildMuscleBellyPath(origin, insert, sideSign, 13, evalData.norm);
      if (!path) return;
      const g = el('g', { class: 'muscle-shape', 'data-muscle': targetMuscleId || 'side_delt' });
      const belly = el('path', {
        d: path, fill: palette.fill, 'fill-opacity': 0.92,
        stroke: palette.stroke, 'stroke-width': isPeakTension ? 2.4 : 1.8,
      });
      if (palette.glow !== 'none') belly.style.filter = `drop-shadow(0 0 6px ${palette.glow})`;
      g.appendChild(belly);
      for (const fPath of fibers) {
        g.appendChild(el('path', { d: fPath, fill: 'none', stroke: palette.fiber, 'stroke-width': 1.2, 'stroke-linecap': 'round' }));
      }
      g.appendChild(el('circle', { cx: origin.x.toFixed(1), cy: origin.y.toFixed(1), r: 3, fill: '#F8FAFC', stroke: '#0F172A', 'stroke-width': 1.2 }));
      g.appendChild(el('circle', { cx: insert.x.toFixed(1), cy: insert.y.toFixed(1), r: 3, fill: '#F8FAFC', stroke: '#0F172A', 'stroke-width': 1.2 }));
      muscleLayer.appendChild(g);
    };
    drawSideDelt(workArm, 1);
    if (!singleArm) drawSideDelt(nonWorkArm, -1);
  }
  svgEl.appendChild(muscleLayer);

  // Layer 4: Joint dots + angle label
  const jointLayer = el('g', { class: 'layer-joints' });
  for (const pt of [shR, workArm.el, workArm.wr]) {
    jointLayer.appendChild(el('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 3.6, fill: '#0F172A', stroke: '#FF6A1A', 'stroke-width': 1.8 }));
  }
  if (showAngles) {
    const lbl = el('text', {
      x: (shR.x + 14).toFixed(1), y: (shR.y - 12).toFixed(1),
      fill: '#F8FAFC', 'font-size': '10.5', 'font-weight': '800',
      'font-family': 'system-ui, -apple-system, sans-serif',
      'paint-order': 'stroke', stroke: '#0B1324', 'stroke-width': 3,
    });
    lbl.textContent = `${Math.round(workAbd)}°`;
    jointLayer.appendChild(lbl);
  }
  svgEl.appendChild(jointLayer);

  // Layer 5: Resistance Force Vector
  if (showForceVector) {
    const forceLayer = el('g', { class: 'layer-force' });
    const drawArrow = (origin, rad, color) => {
      const len = 42;
      const tip = { x: origin.x + Math.cos(rad) * len, y: origin.y + Math.sin(rad) * len };
      const headLen = 8;
      const p1 = { x: tip.x + Math.cos(rad + Math.PI * 0.82) * headLen, y: tip.y + Math.sin(rad + Math.PI * 0.82) * headLen };
      const p2 = { x: tip.x + Math.cos(rad - Math.PI * 0.82) * headLen, y: tip.y + Math.sin(rad - Math.PI * 0.82) * headLen };
      forceLayer.appendChild(el('line', { x1: origin.x.toFixed(1), y1: origin.y.toFixed(1), x2: tip.x.toFixed(1), y2: tip.y.toFixed(1), stroke: color, 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
      forceLayer.appendChild(el('polygon', { points: `${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`, fill: color }));
    };
    if (exercise.forceType === 'cable' && pulleyPt) {
      const rad = Math.atan2(pulleyPt.y - workArm.ha.y, pulleyPt.x - workArm.ha.x);
      drawArrow(workArm.ha, rad, '#38BDF8');
    } else {
      drawArrow(workArm.ha, Math.PI / 2, '#FB923C');
      if (!singleArm) drawArrow(nonWorkArm.ha, Math.PI / 2, '#FB923C');
    }
    svgEl.appendChild(forceLayer);
  }
}

/**
 * Main render function: updates the entire 2D side-view (or frontal-view) SVG scene cleanly.
 */
export function renderSkeletonScene(svgEl, options) {
  if (options.mode === 'exercise' && options.exercise && options.exercise.mainView === 'front') {
    return renderFrontalSkeletonScene(svgEl, options);
  }
  const {
    pose,
    muscleEval,
    mode, // 'exercise' | 'free'
    exercise,
    targetMuscleId,
    spotlightMuscleId,
    freeFilter, // 'all' | 'upper' | 'lower' | 'core'
    showAllMuscles,
    showForceVector,
    showAngles,
    isPeakTension,
    onSelectMuscle,
    foreshortenLabel,
  } = options;

  const anchor = mode === 'exercise' && exercise ? exercise.anchor : 'ground';
  const frame = mode === 'exercise' && exercise?.constrained
    ? solveExerciseFrame(exercise, pose, options.customPulleyY) : null;
  const { joints, landmarks } = frame || solveKinematics(pose, anchor, exercise || {});
  if (frame && exercise.mainView === 'rear' && !options.sideInset) {
    return renderRearFly(svgEl, options, frame);
  }

  svgEl.innerHTML = '';

  // Defs for subtle background grid pattern (built via proper SVG DOM elements)
  const defs = el('defs');
  const gridId = options.sideInset ? 'ookmInsetGrid' : 'ookmGrid';
  const pattern = el('pattern', {
    id: gridId,
    width: 24,
    height: 24,
    patternUnits: 'userSpaceOnUse',
  });
  pattern.appendChild(el('path', {
    d: 'M 24 0 L 0 0 0 24',
    fill: 'none',
    stroke: 'rgba(148, 163, 184, 0.08)',
    'stroke-width': 1,
  }));
  defs.appendChild(pattern);
  svgEl.appendChild(defs);

  // Background grid + ground line
  svgEl.appendChild(el('rect', { width: 360, height: 360, fill: 'url(#' + gridId + ')' }));
  svgEl.appendChild(el('line', {
    x1: 16,
    y1: joints.groundY,
    x2: 344,
    y2: joints.groundY,
    stroke: 'rgba(148, 163, 184, 0.28)',
    'stroke-width': 1.5,
    'stroke-dasharray': '5 4',
  }));

  // Layer 1: Equipment props
  const rigFrame = mode === 'exercise' && exercise?.priority1 ? priorityFrame(exercise.id,joints) : null;
  const propLayer = el('g', { class: 'layer-props' });
  if (mode === 'exercise' && exercise) {
    if (rigFrame) drawPriorityEquipment(propLayer,rigFrame,el);
    else if (frame) drawEquipment(propLayer, frame);
    else renderProps(propLayer, exercise.prop, joints, exercise, options.customPulleyY ?? null, options.customPulleyX ?? null);
  }
  svgEl.appendChild(propLayer);

  // Layer 2: Rear leg (for split stance)
  if (joints.rearLeg) {
    const r = joints.rearLeg;
    const rearLayer = el('g', { opacity: 0.42 });
    rearLayer.appendChild(el('path', {
      d: `M ${joints.hip.x.toFixed(1)} ${joints.hip.y.toFixed(1)} L ${r.knee.x.toFixed(1)} ${r.knee.y.toFixed(1)} L ${r.ankle.x.toFixed(1)} ${r.ankle.y.toFixed(1)} L ${r.toe.x.toFixed(1)} ${r.toe.y.toFixed(1)}`,
      fill: 'none',
      stroke: '#94A3B8',
      'stroke-width': 8,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }));
    svgEl.appendChild(rearLayer);
  }

  // Layer 3: Distinct side-view Pelvis & Ribcage silhouettes for clear pelvic/spinal alignment
  const bodyLayer = el('g', { class: 'layer-body' });

  // Ribcage contour (attached to upper thoracic orientation)
  const ribTop = add(lerpPt(joints.midSpine, joints.shoulder, 0.88), joints.dirs.upperAnt, 6);
  const ribFront = add(lerpPt(joints.midSpine, joints.shoulder, 0.34), joints.dirs.upperAnt, 15);
  const ribBottomFront = add(joints.midSpine, joints.dirs.lumbarAnt, 11);
  const ribBottomBack = add(joints.midSpine, joints.dirs.lumbarAnt, -10);
  const ribBack = add(lerpPt(joints.midSpine, joints.shoulder, 0.55), joints.dirs.upperAnt, -12);

  bodyLayer.appendChild(el('path', {
    d: `M ${ribTop.x.toFixed(1)} ${ribTop.y.toFixed(1)} Q ${ribFront.x.toFixed(1)} ${ribFront.y.toFixed(1)} ${ribBottomFront.x.toFixed(1)} ${ribBottomFront.y.toFixed(1)} L ${ribBottomBack.x.toFixed(1)} ${ribBottomBack.y.toFixed(1)} Q ${ribBack.x.toFixed(1)} ${ribBack.y.toFixed(1)} ${ribTop.x.toFixed(1)} ${ribTop.y.toFixed(1)} Z`,
    fill: 'rgba(30, 41, 59, 0.62)',
    stroke: 'rgba(148, 163, 184, 0.30)',
    'stroke-width': 1.5,
  }));

  // Pelvis anatomical wedge (ASIS front, iliac crest top, PSIS/sacrum back, ischium bottom)
  const asis = add(lerpPt(joints.hip, joints.pelvisTop, 0.82), joints.dirs.pelvisAnt, 12);
  const pubisPt = add(joints.hip, joints.dirs.pelvisAnt, 10);
  const ischiumPt = add(joints.hip, joints.dirs.pelvisAnt, -11);
  const psis = add(joints.pelvisTop, joints.dirs.pelvisAnt, -12);

  bodyLayer.appendChild(el('path', {
    d: `M ${asis.x.toFixed(1)} ${asis.y.toFixed(1)} L ${pubisPt.x.toFixed(1)} ${pubisPt.y.toFixed(1)} L ${ischiumPt.x.toFixed(1)} ${ischiumPt.y.toFixed(1)} L ${psis.x.toFixed(1)} ${psis.y.toFixed(1)} Z`,
    fill: 'rgba(30, 58, 95, 0.65)',
    stroke: 'rgba(125, 211, 252, 0.42)',
    'stroke-width': 1.5,
    'stroke-linejoin': 'round',
  }));

  // Spine & bone segments
  const boneStroke = '#CBD5E1';
  const pelvisBoneStroke = '#93C5FD';
  const boneShadow = '#1E293B';

  const drawBone = (a, b, width = 7, strokeColor = boneStroke) => {
    bodyLayer.appendChild(el('line', {
      x1: a.x.toFixed(1), y1: a.y.toFixed(1),
      x2: b.x.toFixed(1), y2: b.y.toFixed(1),
      stroke: boneShadow, 'stroke-width': width + 3, 'stroke-linecap': 'round',
    }));
    bodyLayer.appendChild(el('line', {
      x1: a.x.toFixed(1), y1: a.y.toFixed(1),
      x2: b.x.toFixed(1), y2: b.y.toFixed(1),
      stroke: strokeColor, 'stroke-width': width, 'stroke-linecap': 'round',
    }));
  };

  // Pelvis -> Lumbar -> Thoracic -> Neck
  drawBone(joints.hip, joints.pelvisTop, 7, pelvisBoneStroke);
  if (joints.vertebrae.length > 1) {
    const chain = joints.vertebrae;
    for (let i = 1; i < chain.length; i++) {
      drawBone(chain[i-1], chain[i], 6, i % 2 ? '#93C5FD' : boneStroke);
    }
  } else {
    drawBone(joints.pelvisTop, joints.midSpine, 6.2);
    drawBone(joints.midSpine, joints.thorax, 6.5);
  }
  drawBone(joints.thorax, joints.neckTop, 5);
  if (pose.scene === 'bent_over_row' || pose.scene === 'seated_row') {
    const blade = add(add(joints.shoulder, joints.dirs.upperUp, -18), joints.dirs.upperAnt, -8);
    drawBone(blade, joints.shoulder, 4, '#7DD3FC');
  }

  // Head with side-view face direction indicator (aligned with neck)
  bodyLayer.appendChild(el('circle', {
    cx: joints.head.x.toFixed(1),
    cy: joints.head.y.toFixed(1),
    r: SEG.headR,
    fill: '#1E293B',
    stroke: boneStroke,
    'stroke-width': 2.5,
  }));
  const noseTip = add(joints.head, joints.dirs.neckAnt, SEG.headR + 3.5);
  const noseBase = add(joints.head, joints.dirs.neckAnt, SEG.headR - 1);
  bodyLayer.appendChild(el('circle', {
    cx: noseBase.x.toFixed(1),
    cy: noseBase.y.toFixed(1),
    r: 2.2,
    fill: '#38BDF8',
  }));
  bodyLayer.appendChild(el('line', {
    x1: noseBase.x.toFixed(1),
    y1: noseBase.y.toFixed(1),
    x2: noseTip.x.toFixed(1),
    y2: noseTip.y.toFixed(1),
    stroke: '#CBD5E1',
    'stroke-width': 2,
    'stroke-linecap': 'round',
  }));

  // Leg bones
  drawBone(joints.hip, joints.knee, 8);
  drawBone(joints.knee, joints.ankle, 7);
  drawBone(joints.heel, joints.toe, 5.5);

  // Arm bones (foreshortened when pointing toward viewer; end-on bullseye cue on the foreshortened distal joint)
  drawBone(joints.shoulder, joints.elbow, 6.5 + joints.armDepth * 1.5);
  drawBone(joints.elbow, joints.wrist, 5.5 + joints.foreDepth * 1.4);
  drawBone(joints.wrist, joints.hand, 4.5);

  if (!pose.scene && !pose.rig && (joints.armDepth > 0.55 || joints.foreDepth > 0.75)) {
    const target = joints.armDepth > 0.55 ? joints.elbow : joints.wrist;
    bodyLayer.appendChild(el('circle', {
      cx: target.x.toFixed(1),
      cy: target.y.toFixed(1),
      r: 10,
      fill: 'rgba(251, 191, 36, 0.14)',
      stroke: '#FBBF24',
      'stroke-width': 1.5,
      'stroke-dasharray': '3 2',
      opacity: 0.95,
    }));
    bodyLayer.appendChild(el('circle', {
      cx: target.x.toFixed(1),
      cy: target.y.toFixed(1),
      r: 3.2,
      fill: '#FBBF24',
    }));
    if (foreshortenLabel) {
      const lx = Math.min(265, Math.max(24, target.x - 16));
      const ly = target.y + 22 > joints.groundY - 6 ? target.y - 14 : target.y + 22;
      const t = el('text', {
        x: lx.toFixed(1),
        y: ly.toFixed(1),
        fill: '#FDE68A',
        'font-size': '9',
        'font-weight': '700',
        'font-family': 'system-ui, -apple-system, sans-serif',
        'paint-order': 'stroke',
        stroke: '#0B1324',
        'stroke-width': 3,
      });
      t.textContent = foreshortenLabel;
      bodyLayer.appendChild(t);
    }
  }

  if (frame?.id === 'cable_crunch') {
    // The near strand lies lateral to the head. Draw it in front of the
    // silhouette, with the bilateral split visible in the frontal inset.
    const end = add(joints.hand, frame.forceDirection, 32);
    drawBone(joints.hand, end, 3, '#38BDF8');
    bodyLayer.appendChild(el('circle', { cx:joints.hand.x,cy:joints.hand.y,r:4,fill:'#FB923C' }));
  }
  svgEl.appendChild(bodyLayer);

  // Layer 4: Dynamic Muscle Shapes
  const muscleLayer = el('g', { class: 'layer-muscles' });

  // Order muscles so highlighted/target renders on top
  const orderedMuscles = [...MUSCLES].sort((a, b) => {
    const aPriority = a.id === targetMuscleId || a.id === spotlightMuscleId ? 2 : 0;
    const bPriority = b.id === targetMuscleId || b.id === spotlightMuscleId ? 2 : 0;
    return aPriority - bPriority;
  });

  for (const m of orderedMuscles) {
    const evalData = muscleEval[m.id];
    if (!evalData) continue;

    let isVisible = false;
    let isActive = false;

    if (mode === 'exercise') {
      const isTarget = m.id === targetMuscleId;
      const isSynergist = exercise && exercise.synergists && exercise.synergists.includes(m.id);
      if (isTarget) {
        isVisible = true;
        isActive = true;
      } else if (showAllMuscles || isSynergist) {
        isVisible = true;
        isActive = false;
      }
    } else {
      // Free mode
      const matchesFilter = freeFilter === 'all' || m.region === freeFilter;
      if (matchesFilter) {
        isVisible = true;
        isActive = !spotlightMuscleId || spotlightMuscleId === m.id;
      }
    }

    if (!isVisible) continue;

    let aPt;
    let bPt;
    if (m.vis3d) {
      const v = m.vis3d(pose, joints.arm3d);
      aPt = joints.proj(v.o);
      bPt = joints.proj(v.i);
    } else {
      aPt = landmarks[m.renderSpec.origin];
      bPt = landmarks[m.renderSpec.insertion];
    }
    if (!aPt || !bPt) continue;

    const { path, fibers } = buildMuscleBellyPath(
      aPt,
      bPt,
      m.renderSpec.bulgeSide,
      m.renderSpec.baseWidth,
      evalData.norm
    );
    if (!path) continue;

    const palette = isActive ? STATE_COLORS[evalData.state] || STATE_COLORS.isometric : STATE_COLORS.inactive;
    const isFocused = (mode === 'exercise' && m.id === targetMuscleId) || (mode === 'free' && spotlightMuscleId === m.id);
    const fillOpacity = isFocused ? 0.92 : isActive ? (evalData.state === 'isometric' ? 0.56 : 0.84) : 0.55;

    const group = el('g', {
      class: 'muscle-shape',
      'data-muscle': m.id,
      style: onSelectMuscle ? 'cursor: pointer;' : '',
    });

    const belly = el('path', {
      d: path,
      fill: palette.fill,
      'fill-opacity': fillOpacity,
      stroke: palette.stroke,
      'stroke-width': isFocused ? (isPeakTension ? 2.4 : 1.8) : 1.1,
    });
    if ((isFocused || (mode === 'free' && evalData.state !== 'isometric')) && palette.glow !== 'none') {
      belly.style.filter = `drop-shadow(0 0 6px ${palette.glow})`;
    }
    group.appendChild(belly);

    // Muscle fiber striations inside active muscle bellies
    if (isActive) {
      for (const fPath of fibers) {
        group.appendChild(el('path', {
          d: fPath,
          fill: 'none',
          stroke: palette.fiber,
          'stroke-width': isFocused ? 1.25 : 0.85,
          'stroke-linecap': 'round',
        }));
      }
    }

    // Tendon origin & insertion dots for focused muscle
    if (isFocused) {
      group.appendChild(el('circle', { cx: aPt.x.toFixed(1), cy: aPt.y.toFixed(1), r: 3.2, fill: '#F8FAFC', stroke: '#0F172A', 'stroke-width': 1.2 }));
      group.appendChild(el('circle', { cx: bPt.x.toFixed(1), cy: bPt.y.toFixed(1), r: 3.2, fill: '#F8FAFC', stroke: '#0F172A', 'stroke-width': 1.2 }));
    }

    if (onSelectMuscle) {
      group.addEventListener('click', () => onSelectMuscle(m.id));
    }

    muscleLayer.appendChild(group);
  }

  svgEl.appendChild(muscleLayer);

  // Layer 5: Joint markers, visual angle arcs, and geometry-verified degree readouts
  const jointLayer = el('g', { class: 'layer-joints' });

  // Compute signed 2D angle (deg, CCW in screen Y-down = flexion sign convention) from refVec to actVec
  const signedDeg2D = (refV, actV) =>
    Math.atan2(refV.y * actV.x - refV.x * actV.y, refV.x * actV.x + refV.y * actV.y) / DEG;

  // Compute drawn vectors directly from the rendered joint coordinates so labels ALWAYS match drawn geometry
  const pelvisExtDir = normalize(sub(joints.hip, joints.pelvisTop)); // 0° hip extension line
  const drawnThighDir = normalize(sub(joints.knee, joints.hip));
  const drawnShinDir = normalize(sub(joints.ankle, joints.knee));
  const drawnFootDir = normalize(sub(joints.toe, joints.ankle));
  const ankleNeutralDir = { x: drawnShinDir.y, y: -drawnShinDir.x }; // 90° perpendicular to shin
  const trunkDownDir = { x: -joints.dirs.upperUp.x, y: -joints.dirs.upperUp.y };

  const drawnHipDeg = signedDeg2D(pelvisExtDir, drawnThighDir);
  const drawnKneeDeg = -signedDeg2D(drawnThighDir, drawnShinDir); // knee flexes posteriorly (-CCW)
  const drawnAnkleDeg = signedDeg2D(ankleNeutralDir, drawnFootDir);

  const isArm3D = (pose.rig && Math.abs(pose.rot) > 90) || Math.abs(pose.plane || 0) > 5 || joints.armDepth > 0.12 || joints.foreDepth > 0.12;
  const drawnArmDir = normalize(sub(joints.elbow, joints.shoulder));
  const drawnForeDir = normalize(sub(joints.wrist, joints.elbow));
  const drawnShoulderDeg = isArm3D ? pose.shoulder : signedDeg2D(trunkDownDir, drawnArmDir);
  const drawnElbowDeg = isArm3D
    ? Math.acos(Math.max(-1, Math.min(1, joints.arm3d.d.x * joints.arm3d.f.x + joints.arm3d.d.y * joints.arm3d.f.y + joints.arm3d.d.z * joints.arm3d.f.z))) / DEG
    : signedDeg2D(drawnArmDir, drawnForeDir);

  const keyJoints = [
    { key: 'shoulder', pt: joints.shoulder, val: drawnShoulderDeg, refDir: trunkDownDir, actDir: drawnArmDir, is2D: !isArm3D },
    { key: 'elbow', pt: joints.elbow, val: drawnElbowDeg, refDir: drawnArmDir, actDir: drawnForeDir, is2D: !isArm3D },
    { key: 'hip', pt: joints.hip, val: drawnHipDeg, refDir: pelvisExtDir, actDir: drawnThighDir, is2D: true },
    { key: 'knee', pt: joints.knee, val: drawnKneeDeg, refDir: drawnThighDir, actDir: drawnShinDir, is2D: true },
    { key: 'ankle', pt: joints.ankle, val: drawnAnkleDeg, refDir: ankleNeutralDir, actDir: drawnFootDir, is2D: true },
  ];

  if (pose.scene === 'cable_crunch') {
    keyJoints.push({ key: 'spine', pt: joints.midSpine, val: pose.spine,
      refDir: joints.dirs.pelvisUp, actDir: joints.dirs.upperUp, is2D: false });
  }
  // Subtle lumbosacral pivot dot at pelvisTop
  jointLayer.appendChild(el('circle', {
    cx: joints.pelvisTop.x.toFixed(1),
    cy: joints.pelvisTop.y.toFixed(1),
    r: 2.8,
    fill: '#93C5FD',
    stroke: '#0B1324',
    'stroke-width': 1.5,
  }));

  const activeMuscle = MUSCLE_MAP[targetMuscleId || spotlightMuscleId];
  const extraJoints = (mode === 'exercise' && exercise && exercise.displayJoints) || [];

  const drawAngleArc = (center, refDir, actDir) => {
    const r = 15;
    const a1 = Math.atan2(refDir.y, refDir.x);
    const a2 = Math.atan2(actDir.y, actDir.x);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < 3 * DEG) return;

    const refEnd = add(center, refDir, r + 4);
    jointLayer.appendChild(el('line', {
      x1: center.x.toFixed(1),
      y1: center.y.toFixed(1),
      x2: refEnd.x.toFixed(1),
      y2: refEnd.y.toFixed(1),
      stroke: 'rgba(251, 191, 36, 0.55)',
      'stroke-width': 1.2,
      'stroke-dasharray': '2.5 2',
    }));

    const pStart = { x: center.x + Math.cos(a1) * r, y: center.y + Math.sin(a1) * r };
    const pEnd = { x: center.x + Math.cos(a2) * r, y: center.y + Math.sin(a2) * r };
    const sweepFlag = diff > 0 ? 1 : 0;
    const largeArc = Math.abs(diff) > Math.PI ? 1 : 0;
    jointLayer.appendChild(el('path', {
      d: `M ${center.x.toFixed(1)} ${center.y.toFixed(1)} L ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)} Z`,
      fill: 'rgba(255, 106, 26, 0.18)',
      stroke: '#FFB074',
      'stroke-width': 1.2,
    }));
  };

  for (const item of keyJoints) {
    const isHighlightedJoint =
      (activeMuscle && activeMuscle.joints.includes(item.key)) || extraJoints.includes(item.key);

    if (showAngles && isHighlightedJoint && item.is2D) {
      drawAngleArc(item.pt, item.refDir, item.actDir);
    }

    jointLayer.appendChild(el('circle', {
      cx: item.pt.x.toFixed(1),
      cy: item.pt.y.toFixed(1),
      r: isHighlightedJoint ? 5.2 : 4.0,
      fill: isHighlightedJoint ? '#FF6A1A' : '#38BDF8',
      stroke: '#0B1324',
      'stroke-width': 2,
    }));

    if (showAngles && (mode === 'free' || isHighlightedJoint)) {
      const label = el('text', {
        x: (item.pt.x + (rigFrame?.id === 'leg_press' && item.key === 'ankle' ? 29 : 0) + (frame && item.key === 'shoulder' ? -69 :
          frame?.padLoad && item.key === 'ankle' ? -38 : 10)).toFixed(1),
        y: (item.pt.y + (rigFrame?.id === 'leg_press' && item.key === 'ankle' ? 15 : -7)).toFixed(1),
        fill: '#E2E8F0',
        'font-size': '10',
        'font-weight': '700',
        'font-family': 'system-ui, -apple-system, sans-serif',
        'paint-order': 'stroke',
        stroke: '#0B1324',
        'stroke-width': 3,
      });
      label.textContent =
        item.key === 'shoulder' && Math.abs(pose.plane || 0) > 5
          ? `${Math.round(item.val)}° · H${Math.round(pose.plane)}°`
          : `${Math.round(item.val)}°`;
      jointLayer.appendChild(label);
    }
  }
  svgEl.appendChild(jointLayer);

  // Layer 6: Resistance force vector arrow
  if (mode === 'exercise' && showForceVector && exercise) {
    const forceLayer = el('g', { class: 'layer-force' });
    if (rigFrame) drawPriorityForce(forceLayer,rigFrame,el);
    else if (frame) {
      drawLoad(forceLayer, frame);
      if (frame.padLoad) drawLoad(forceLayer, frame.padLoad);
    } else renderForceVector(forceLayer, exercise, joints);
    svgEl.appendChild(forceLayer);
  }
}

// Shared contact and loading model. Positions are in screen units, y down,
// z toward the near arm. Positive sagittal moment is clockwise on screen.
export function solveExerciseFrame(ex, pose, customY = null) {
  const result = solveKinematics(pose, ex.anchor, ex);
  const j = result.joints;
  const { hip, knee, ankle, toe, heel, shoulder, hand, groundY } = j;
  const equipment = {};
  const contacts = {};
  let pivot = shoulder, loadPoint = hand, forceDirection = { x: 0, y: 1 };
  let padLoad = null;
  const cable = (x,y) => {
    equipment.pulley = { x, y: ex.prop === 'pulldown_machine' ? y : customY ?? y };
    forceDirection = normalize(sub(equipment.pulley, loadPoint));
  };
  const seat = () => { equipment.seat = { x: hip.x - 24, y: hip.y + 10 }; };
  const bar = ['barbell_bench_press', 'overhead_press', 'bent_over_row', 'lat_pulldown'].includes(ex.id);
  const depth = hand3(j.arm3d).z * SVG_CM;
  if (bar) equipment.bar = { center: hand, halfWidth: HALF_SHOULDERS * SVG_CM + depth };

  switch (ex.id) {
    case 'leg_press_calf_raise': {
      seat();
      pivot = ankle;
      loadPoint = toe;
      const angle = ex.forceAngleDeg * DEG;
      forceDirection = { x: Math.cos(angle), y: Math.sin(angle) };
      const tangent = perp(forceDirection);
      const rest = add(hip, j.dirs.upperAnt, -16);
      equipment.back = [rest, add(rest, j.dirs.upperUp, 99)];
      // Slide only along the fixed rail. The forefoot can roll on the plate.
      const rail = add(ankle, tangent, 45);
      equipment.rail = [add(rail, forceDirection, 60), add(rail, forceDirection, -52)];
      const d = sub(toe, ankle);
      const s = d.x * forceDirection.x + d.y * forceDirection.y;
      const base = add(ankle, forceDirection, s - 6);
      equipment.plate = [add(base, tangent, 13), add(base, tangent, 53)];
      Object.assign(contacts, { hip, knee, ankle });
      break;
    }
    case 'seated_calf_raise':
      seat();
      equipment.step = { x: 220, y: 273 };
      equipment.pad = { x: knee.x - 3, y: knee.y - 12 };
      padLoad = { loadPoint: equipment.pad, forceDirection, color: '#FB923C' };
      pivot = ankle;
      loadPoint = toe;
      forceDirection = { x: 0, y: -1 };
      Object.assign(contacts, { hip, toe });
      break;
    case 'seated_row':
      seat();
      equipment.brace = [add(add(heel, j.dirs.footDir, -6), j.dirs.shinDir, 7),
        add(add(toe, j.dirs.footDir, 6), j.dirs.shinDir, 7)];
      cable(332, 180);
      Object.assign(contacts, { hip, toe, heel });
      break;
    case 'straight_arm_pulldown':
      cable(ex.pulley.x, ex.pulley.y);
      Object.assign(contacts, { ankle, hip, shoulder, toe });
      break;
    case 'reverse_nordic':
      pivot = knee;
      loadPoint = lerpPt(hip, shoulder, 0.45);
      equipment.mat = groundY;
      Object.assign(contacts, { knee, ankle, toe });
      break;
    case 'cable_crunch':
      pivot = j.pelvisTop;
      equipment.mat = groundY;
      cable(hip.x + 8, 24.4);
      Object.assign(contacts, { knee, ankle, toe, hip });
      break;
    case 'barbell_bench_press':
      equipment.bench = { x: hip.x - 120, y: hip.y + 12 };
      Object.assign(contacts, { hip, shoulder, heel, toe });
      break;
    case 'lat_pulldown':
      seat();
      equipment.roller = { x: hip.x + 40, y: hip.y - 13 };
      cable(165.42, 20); // machine centre, fixed independently of the pose
      Object.assign(contacts, { hip, heel, toe });
      break;
    case 'db_kickback':
      pivot = j.elbow;
      contacts.elbow = j.elbow;
      // falls through
    default:
      Object.assign(contacts, { hip, ankle, toe });
  }

  // Keep the full signed vector. Only the chart's scalar ordinate is unsigned.
  // Shoulder presses, fly and pulldown include the grip's lateral offset.
  const z = ['barbell_bench_press','overhead_press','lat_pulldown','reverse_fly'].includes(ex.id) ? depth : 0;
  const r = sub(loadPoint, pivot);
  const { x, y } = forceDirection;
  const moment = { x: -z*y, y: z*x, z: r.x*y - r.y*x };
  const magnitude = Math.hypot(moment.x, moment.y, moment.z);
  const color = equipment.pulley || padLoad ? '#38BDF8' : '#FB923C';
  return { ...result, id: ex.id, equipment, contacts, loadPoint, forceDirection, pivot,
    moment, magnitude, padLoad, color };
}

function drawLoad(layer, load) {
  const { loadPoint, forceDirection: d, color, equipment } = load;
  const v = equipment?.pulley && sub(equipment.pulley, loadPoint);
  const length = v ? Math.min(42, Math.hypot(v.x,v.y) - 6) : 36;
  if (length > 8) drawArrow2D(layer, loadPoint, Math.atan2(d.y,d.x), length, color);
}

function drawEquipment(layer, { id, joints: j, equipment: e }) {
  const steel = '#64748B', ink = '#1E293B', cyan = '#38BDF8', orange = '#FB923C';
  const floor = j.groundY;
  const line = (a,b,w=4,stroke=steel) => layer.appendChild(el('line', {
    x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke,'stroke-width':w,'stroke-linecap':'round'
  }));
  const disc = (p,r,stroke=steel,fill=ink) => layer.appendChild(el('circle', {
    cx:p.x,cy:p.y,r,fill,stroke,'stroke-width':2
  }));
  const pad = (x,y,width,height,fill=ink) => layer.appendChild(el('rect', {
    x,y,width,height,rx:3,fill,stroke:steel,'stroke-width':1.5
  }));
  if (e.seat || e.bench) {
    const { x,y } = e.seat || e.bench;
    const width = e.seat ? 58 : 138;
    for (const dx of e.seat ? [26] : [15, width-15]) {
      line({x:x+dx,y},{x:x+dx,y:floor},5);
      line({x:x+dx-15,y:floor},{x:x+dx+15,y:floor});
    }
    pad(x,y,width,11);
  }
  if (e.mat) pad(80,e.mat-1,130,7);
  if (e.brace) {
    line(e.brace[0], { x: e.brace[0].x, y: floor },4,ink);
    line(...e.brace,6);
  }
  if (e.rail) {
    line(e.rail[1], { x: e.rail[1].x + 55, y: floor },5,ink);
    line(e.rail[0], { x: e.rail[0].x - 42, y: floor },5,ink);
    line(...e.back,11);
    line(...e.rail,7,ink);
    line(...e.rail,2);
    line(...e.plate,7,'#94A3B8');
    disc(lerpPt(...e.plate,0.8),4,cyan);
  }
  if (e.step) {
    pad(e.step.x,e.step.y,26,floor-e.step.y);
    pad(e.pad.x-13,e.pad.y-5,26,10,orange);
  }
  if (e.roller) disc(e.roller,7);
  if (e.pulley) {
    const p = e.pulley;
    const x = e.roller ? 268 : id === 'seated_row' ? 344 : 315;
    line({x,y:16},{x,y:floor},7,ink);
    line({x,y:floor},{x:x-32,y:floor});
    line({x,y:p.y},p);
    if (e.roller) line({x,y:e.roller.y},e.roller,3);
    line(p,j.hand,2,cyan);
    disc(p,6);
    disc(p,2,cyan,cyan);
    disc(j.hand,5,cyan);
  }
  if (e.bar && !e.pulley) {
    disc(e.bar.center,14,steel,'rgba(148,163,184,0.13)');
    disc(e.bar.center,4,'#E2E8F0');
  } else if (id === 'db_kickback' || id === 'reverse_fly') {
    disc(j.hand,9,orange,'rgba(251,146,60,0.2)');
  }
}

// Rear view from above. Project the actual world points onto the camera's
// lateral and vertical axes. Both sides use the same near-arm solution.
function renderRearFly(svg, options, frame) {
  const { joints: j, color } = frame;
  const { showForceVector, showAngles, muscleEval, pose } = options;
  svg.replaceChildren();
  const body = el('g', { class: 'layer-body' });
  const force = el('g', { class: 'layer-force' });
  const muscle = muscleEval.rear_delt;
  const style = STATE_COLORS[muscle.state];
  const project = (p, z=0) => ({
    x: 180 + z,
    y: 115 + 0.8*(p.y-j.shoulder.y) - 0.6*(p.x-j.shoulder.x)
  });
  const bone = (a,b,width=7,stroke='#CBD5E1') => body.appendChild(el('line', {
    x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke,'stroke-width':width,'stroke-linecap':'round'
  }));
  const dot = (p,r,fill,stroke='#0F172A') => body.appendChild(el('circle', {
    cx:p.x,cy:p.y,r,fill,stroke,'stroke-width':2
  }));
  const hip = project(j.hip);
  const neck = project(j.shoulder);
  for (const side of [-1,1]) {
    const k = project(j.knee,side*26), a = project(j.ankle,side*32);
    bone(project(j.hip,side*16),k,10,'#64748B');
    bone(k,a,8,'#64748B');
    bone(a,project(j.toe,side*40),7);
    dot(k,5,'#38BDF8');
  }
  body.appendChild(el('path', {
    d: `M 149 115 Q 180 97 211 115 L 198 ${hip.y} Q 180 ${hip.y+12} 162 ${hip.y} Z`,
    fill:'#1E293B',stroke:'#64748B','stroke-width':2
  }));
  bone(hip,neck,6,'#93C5FD');
  bone(neck,project(j.head));
  dot(project(j.head),14,'#1E293B','#CBD5E1');
  for (const side of [-1,1]) {
    const arm = (p,z) => project(p, side*SVG_CM*(HALF_SHOULDERS+z));
    const s = arm(j.shoulder,0), e = arm(j.elbow,j.arm3d.elbow.z);
    const h = arm(frame.loadPoint,hand3(j.arm3d).z);
    const blade = project(j.shoulder,side*(12 - 4*pose.scapRetract));
    blade.y += 16;
    bone(blade,s,9,'#475569');
    bone(s,e,8);
    bone(e,h,6);
    const belly = buildMuscleBellyPath(blade,lerpPt(s,e,0.48),side,14,muscle.norm);
    body.appendChild(el('path', { d:belly.path,fill:style.fill,stroke:style.stroke,'stroke-width':1.6 }));
    dot(s,5,'#FB923C');
    dot(e,5,'#38BDF8');
    bone({x:h.x-8,y:h.y},{x:h.x+8,y:h.y},5,'#94A3B8');
    for (const dx of [-8,8]) bone({x:h.x+dx,y:h.y-6},{x:h.x+dx,y:h.y+6},6,'#64748B');
    dot(h,4,'#FB923C');
    if (showForceVector) drawArrow2D(force,h,Math.atan2(frame.forceDirection.y,frame.forceDirection.x),32,color);
  }
  if (showAngles) {
    const label = el('text', {x:180,y:48,'text-anchor':'middle',fill:'#E2E8F0','font-size':12});
    label.textContent = `${Math.round(pose.shoulder)}° · H${Math.round(pose.plane)}°`;
    body.appendChild(label);
  }
  svg.append(body,force);
}
