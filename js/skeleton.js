import { MUSCLES, MUSCLE_MAP } from './muscles.js';
import { armFrame, ARM_CM } from './kinematics3d.js';

const DEG = Math.PI / 180;
const SVG_NS = 'http://www.w3.org/2000/svg';

// Anatomical segment lengths (in SVG viewBox units, 360x360)
const SEG = {
  lowerTorso: 34,
  upperTorso: 42,
  neck: 14,
  headR: 13,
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
  const bodyTilt = pose.bodyTilt || 0;
  const spine = pose.spine || 0;
  const shoulderAng = pose.shoulder || 0;
  const elbowAng = pose.elbow || 0;
  const hipAng = pose.hip || 0;
  const kneeAng = pose.knee || 0;
  const ankleAng = pose.ankle || 0;

  const upperTilt = bodyTilt + spine;

  // Direction unit vectors (character faces +x when upright)
  const lowerUp = { x: Math.sin(bodyTilt * DEG), y: -Math.cos(bodyTilt * DEG) };
  const lowerAnt = { x: Math.cos(bodyTilt * DEG), y: Math.sin(bodyTilt * DEG) };

  const upperUp = { x: Math.sin(upperTilt * DEG), y: -Math.cos(upperTilt * DEG) };
  const upperAnt = { x: Math.cos(upperTilt * DEG), y: Math.sin(upperTilt * DEG) };

  // Start hip at origin (0, 0), then translate after anchoring
  const hip = { x: 0, y: 0 };
  const midSpine = add(hip, lowerUp, SEG.lowerTorso);
  const shoulder = add(midSpine, upperUp, SEG.upperTorso);
  const neckTop = add(shoulder, upperUp, SEG.neck);
  const head = add(neckTop, upperUp, SEG.headR * 0.85);

  // Arm chain: 3D trunk-frame kinematics, orthographic side-view projection (foreshortening is automatic)
  const CM = SEG.upperArm / ARM_CM.upper; // screen units per cm
  const F = armFrame(pose);
  const projRaw = (p) => ({
    x: shoulder.x + (p.x * upperAnt.x + p.y * upperUp.x) * CM,
    y: shoulder.y + (p.x * upperAnt.y + p.y * upperUp.y) * CM,
  });
  const elbow = projRaw(F.elbow);
  const wrist = projRaw(F.wrist);
  const hand = projRaw({ x: F.wrist.x + F.f.x * 6, y: F.wrist.y + F.f.y * 6, z: 0 });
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
  const allPts = [hip, midSpine, shoulder, neckTop, head, elbow, wrist, hand, knee, ankle, toe, heel];
  if (rearLeg) allPts.push(rearLeg.knee, rearLeg.ankle, rearLeg.toe, rearLeg.heel);

  const GROUND_Y = 312;
  let tx = 180;
  let ty = 190;

  const lowestFootY = Math.max(ankle.y + 4, toe.y + 3, heel.y + 3);
  // Bench / seat / hip-thrust poses keep the feet planted on the floor (no floating feet)
  const feetOnGround =
    ['seated', 'bench_supine', 'bench_incline', 'hip_thrust'].includes(anchor) && !opts.feetFree;

  if (anchor === 'ground') {
    ty = GROUND_Y - lowestFootY;
    const minX = Math.min(...allPts.map((p) => p.x));
    const maxX = Math.max(...allPts.map((p) => p.x));
    tx = 180 - (minX + maxX) * 0.5;
  } else if (feetOnGround) {
    ty = GROUND_Y - lowestFootY;
    if (anchor === 'bench_supine') {
      const midTorso = lerpPt(hip, shoulder, 0.5);
      tx = 168 - midTorso.x;
    } else if (anchor === 'hip_thrust') {
      tx = 125 - shoulder.x;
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

  // Gentle auto-fit safety clamp so nothing ever escapes the 360x360 frame
  const shiftedPts = allPts.map((p) => ({ x: p.x + tx, y: p.y + ty }));
  const sMinX = Math.min(...shiftedPts.map((p) => p.x));
  const sMaxX = Math.max(...shiftedPts.map((p) => p.x));
  const sMinY = Math.min(...shiftedPts.map((p) => p.y));
  const sMaxY = Math.max(...shiftedPts.map((p) => p.y));

  if (sMinX < 28) tx += 28 - sMinX;
  else if (sMaxX > 332) tx -= sMaxX - 332;

  const groundLocked = anchor === 'ground' || anchor === 'ground_step' || feetOnGround || anchor === 'kneeling';
  if (!groundLocked) {
    if (sMinY < 26) ty += 26 - sMinY;
    else if (sMaxY > 334) ty -= sMaxY - 334;
  }

  const shift = (p) => ({ x: p.x + tx, y: p.y + ty });

  const joints = {
    hip: shift(hip),
    midSpine: shift(midSpine),
    shoulder: shift(shoulder),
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
    dirs: { lowerUp, lowerAnt, upperUp, upperAnt, thighDir, thighFront, shinDir, shinFront, footDir },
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

    // Glutes
    pelvisBack: add(lerpPt(j.hip, j.midSpine, 0.28), lowerAnt, -15),
    femurUpperBack: add(lerpPt(j.hip, j.knee, 0.46), thighFront, -9),

    // Hamstrings
    ischium: add(j.hip, lowerAnt, -11),
    shinProximalBack: add(lerpPt(j.knee, j.ankle, 0.26), shinFront, -7),

    // Calves
    kneeBack: add(j.knee, shinFront, -7),
    heel: j.heel,

    // Abs
    ribFront: add(lerpPt(j.midSpine, j.shoulder, 0.36), upperAnt, 15),
    pubis: add(j.hip, lowerAnt, 12),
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
function renderProps(layer, prop, joints) {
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
    // Angled backrest + seat
    const backStart = add(joints.hip, joints.dirs.lowerAnt, -12);
    const backEnd = add(joints.shoulder, joints.dirs.upperAnt, -14);
    layer.appendChild(el('line', { x1: backStart.x, y1: backStart.y + 6, x2: backEnd.x, y2: backEnd.y - 6, stroke: benchStroke, 'stroke-width': 11, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: backStart.x, y1: backStart.y + 6, x2: backStart.x + 36, y2: backStart.y + 12, stroke: benchStroke, 'stroke-width': 10, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: backStart.x + 8, y1: backStart.y + 12, x2: backStart.x + 8, y2: gY, stroke: benchStroke, 'stroke-width': 4 }));
    layer.appendChild(el('line', { x1: backEnd.x + 12, y1: backEnd.y + 20, x2: backEnd.x + 12, y2: gY, stroke: benchStroke, 'stroke-width': 4 }));
  } else if (prop === 'prone_curl_bench') {
    const bx = joints.knee.x - 10;
    const bw = Math.abs(joints.shoulder.x - joints.knee.x) + 32;
    const by = joints.hip.y + 10;
    layer.appendChild(el('rect', { x: bx, y: by, width: bw, height: 11, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
    layer.appendChild(el('line', { x1: bx + 18, y1: by + 11, x2: bx + 18, y2: gY, stroke: benchStroke, 'stroke-width': 4.5 }));
    layer.appendChild(el('line', { x1: bx + bw - 18, y1: by + 11, x2: bx + bw - 18, y2: gY, stroke: benchStroke, 'stroke-width': 4.5 }));
    // Roller pad at ankle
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
  } else if (prop === 'seated_cable_row' || prop === 'pulldown_machine' || prop === 'leg_ext_machine' || prop === 'seated_calf_machine' || prop === 'seated_conc_db') {
    const sx = joints.hip.x - 24;
    const sy = joints.hip.y + 10;
    layer.appendChild(el('rect', { x: sx, y: sy, width: 58, height: 11, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
    layer.appendChild(el('line', { x1: sx + 28, y1: sy + 11, x2: sx + 28, y2: gY, stroke: benchStroke, 'stroke-width': 5 }));
    if (prop === 'leg_ext_machine') {
      layer.appendChild(el('rect', { x: sx - 4, y: sy - 56, width: 10, height: 58, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
      layer.appendChild(el('circle', { cx: joints.ankle.x + 6, cy: joints.ankle.y, r: 7, fill: '#FF6A1A', 'fill-opacity': 0.85, stroke: '#FED7AA', 'stroke-width': 1.5 }));
    }
    if (prop === 'pulldown_machine') {
      layer.appendChild(el('line', { x1: joints.hand.x, y1: 18, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
      layer.appendChild(el('circle', { cx: joints.hand.x, cy: 18, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
    }
    if (prop === 'seated_cable_row') {
      layer.appendChild(el('line', { x1: joints.hand.x, y1: joints.hand.y, x2: 342, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
      layer.appendChild(el('circle', { cx: 342, cy: joints.hand.y, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
    }
    if (prop === 'seated_calf_machine') {
      layer.appendChild(el('rect', { x: joints.toe.x - 14, y: joints.toe.y + 4, width: 26, height: gY - joints.toe.y - 4, rx: 3, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
      layer.appendChild(el('rect', { x: joints.knee.x - 10, y: joints.knee.y - 16, width: 20, height: 10, rx: 4, fill: '#FF6A1A', 'fill-opacity': 0.8 }));
    }
  } else if (prop === 'cable_rear') {
    // Fly cables come from pulleys out to the sides at shoulder height (side view: slightly behind the body)
    const px = joints.shoulder.x - 46;
    const py = joints.shoulder.y - 4;
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_high_front') {
    layer.appendChild(el('line', { x1: 334, y1: 38, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: 334, cy: 38, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_mid_front') {
    const py = joints.shoulder.y - 10;
    layer.appendChild(el('line', { x1: 336, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: 336, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_low_hip') {
    // Low pulley on the opposite side near the feet (frontal-plane cable lateral raise)
    const px = joints.ankle.x + 8;
    const py = gY - 8;
    layer.appendChild(el('line', { x1: px, y1: py, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: px, cy: py, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'cable_crunch_rig') {
    layer.appendChild(el('line', { x1: 120, y1: 24, x2: joints.hand.x, y2: joints.hand.y, stroke: cableColor, 'stroke-width': 2, 'stroke-dasharray': '4 3', opacity: 0.75 }));
    layer.appendChild(el('circle', { cx: 120, cy: 24, r: 6, fill: benchColor, stroke: metal, 'stroke-width': 2 }));
  } else if (prop === 'pullup_bar') {
    layer.appendChild(el('line', { x1: 90, y1: joints.wrist.y - 2, x2: 270, y2: joints.wrist.y - 2, stroke: metal, 'stroke-width': 5, 'stroke-linecap': 'round' }));
    layer.appendChild(el('line', { x1: 102, y1: 10, x2: 102, y2: joints.wrist.y - 2, stroke: benchStroke, 'stroke-width': 4 }));
    layer.appendChild(el('line', { x1: 258, y1: 10, x2: 258, y2: joints.wrist.y - 2, stroke: benchStroke, 'stroke-width': 4 }));
  } else if (prop === 'calf_step') {
    layer.appendChild(el('rect', { x: joints.toe.x - 16, y: 290, width: 36, height: gY - 290, rx: 3, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
  } else if (prop === 'bss_bench_db' && joints.rearLeg) {
    const rx = joints.rearLeg.ankle.x - 24;
    const ry = joints.rearLeg.ankle.y + 5;
    layer.appendChild(el('rect', { x: rx, y: ry, width: 44, height: 12, rx: 4, fill: benchColor, stroke: benchStroke, 'stroke-width': 1.5 }));
    layer.appendChild(el('line', { x1: rx + 22, y1: ry + 12, x2: rx + 22, y2: gY, stroke: benchStroke, 'stroke-width': 5 }));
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
  if (exercise.prop === 'flat_bench_bar' || exercise.prop === 'standing_barbell' || exercise.prop === 'hinge_barbell' || exercise.prop === 'rdl_barbell') {
    origin = lerpPt(joints.wrist, joints.hand, 0.25);
  } else if (exercise.prop === 'squat_barbell') {
    origin = add(joints.shoulder, joints.dirs.upperAnt, -6);
  } else if (exercise.prop === 'hip_thrust_bench') {
    origin = { x: joints.hip.x + 6, y: joints.hip.y - 4 };
  } else if (exercise.prop === 'leg_ext_machine' || exercise.prop === 'prone_curl_bench') {
    origin = joints.ankle;
  } else if (exercise.prop === 'calf_step' || exercise.prop === 'seated_calf_machine') {
    origin = joints.knee;
  } else if (exercise.prop === 'pullup_bar') {
    origin = joints.ankle;
  }

  const rad = (exercise.forceAngleDeg ?? 90) * DEG;
  const len = 42;
  const tip = { x: origin.x + Math.cos(rad) * len, y: origin.y + Math.sin(rad) * len };
  const color = exercise.forceType === 'cable' ? '#38BDF8' : '#FB923C';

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
 * Main render function: updates the entire 2D side-view SVG scene cleanly.
 */
export function renderSkeletonScene(svgEl, options) {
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
  const { joints, landmarks } = solveKinematics(pose, anchor, { feetFree: !!(exercise && exercise.feetFree) });

  svgEl.innerHTML = '';

  // Defs for subtle background grid pattern (built via proper SVG DOM elements)
  const defs = el('defs');
  const pattern = el('pattern', {
    id: 'ookmGrid',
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
  svgEl.appendChild(el('rect', { width: 360, height: 360, fill: 'url(#ookmGrid)' }));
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
  const propLayer = el('g', { class: 'layer-props' });
  if (mode === 'exercise' && exercise) {
    renderProps(propLayer, exercise.prop, joints);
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

  // Layer 3: Subtle torso ribcage & pelvis silhouette for realistic side-view anatomy
  const bodyLayer = el('g', { class: 'layer-body' });
  const ribTop = add(lerpPt(joints.midSpine, joints.shoulder, 0.85), joints.dirs.upperAnt, 6);
  const ribFront = add(lerpPt(joints.midSpine, joints.shoulder, 0.40), joints.dirs.upperAnt, 15);
  const ribBack = add(lerpPt(joints.midSpine, joints.shoulder, 0.55), joints.dirs.upperAnt, -12);
  const pelvisFront = add(joints.hip, joints.dirs.lowerAnt, 12);
  const pelvisBack = add(joints.hip, joints.dirs.lowerAnt, -13);

  bodyLayer.appendChild(el('path', {
    d: `M ${ribTop.x.toFixed(1)} ${ribTop.y.toFixed(1)} Q ${ribFront.x.toFixed(1)} ${ribFront.y.toFixed(1)} ${pelvisFront.x.toFixed(1)} ${pelvisFront.y.toFixed(1)} L ${pelvisBack.x.toFixed(1)} ${pelvisBack.y.toFixed(1)} Q ${ribBack.x.toFixed(1)} ${ribBack.y.toFixed(1)} ${ribTop.x.toFixed(1)} ${ribTop.y.toFixed(1)} Z`,
    fill: 'rgba(30, 41, 59, 0.62)',
    stroke: 'rgba(148, 163, 184, 0.30)',
    'stroke-width': 1.5,
  }));

  // Spine & bone segments
  const boneStroke = '#CBD5E1';
  const boneShadow = '#1E293B';

  const drawBone = (a, b, width = 7) => {
    bodyLayer.appendChild(el('line', {
      x1: a.x.toFixed(1), y1: a.y.toFixed(1),
      x2: b.x.toFixed(1), y2: b.y.toFixed(1),
      stroke: boneShadow, 'stroke-width': width + 3, 'stroke-linecap': 'round',
    }));
    bodyLayer.appendChild(el('line', {
      x1: a.x.toFixed(1), y1: a.y.toFixed(1),
      x2: b.x.toFixed(1), y2: b.y.toFixed(1),
      stroke: boneStroke, 'stroke-width': width, 'stroke-linecap': 'round',
    }));
  };

  // Spine
  drawBone(joints.hip, joints.midSpine, 6.5);
  drawBone(joints.midSpine, joints.shoulder, 6.5);
  drawBone(joints.shoulder, joints.neckTop, 5);

  // Head with side-view face direction indicator
  bodyLayer.appendChild(el('circle', {
    cx: joints.head.x.toFixed(1),
    cy: joints.head.y.toFixed(1),
    r: SEG.headR,
    fill: '#1E293B',
    stroke: boneStroke,
    'stroke-width': 2.5,
  }));
  const noseTip = add(joints.head, joints.dirs.upperAnt, SEG.headR + 3.5);
  const noseBase = add(joints.head, joints.dirs.upperAnt, SEG.headR - 1);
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

  if (joints.armDepth > 0.55 || joints.foreDepth > 0.75) {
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

  // Layer 5: Joint markers
  const jointLayer = el('g', { class: 'layer-joints' });
  const keyJoints = [
    { key: 'shoulder', pt: joints.shoulder, val: pose.shoulder },
    { key: 'elbow', pt: joints.elbow, val: pose.elbow },
    { key: 'hip', pt: joints.hip, val: pose.hip },
    { key: 'knee', pt: joints.knee, val: pose.knee },
    { key: 'ankle', pt: joints.ankle, val: pose.ankle },
  ];

  const activeMuscle = MUSCLE_MAP[targetMuscleId || spotlightMuscleId];
  for (const item of keyJoints) {
    const isHighlightedJoint = activeMuscle && activeMuscle.joints.includes(item.key);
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
        x: (item.pt.x + 9).toFixed(1),
        y: (item.pt.y - 7).toFixed(1),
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
    renderForceVector(forceLayer, exercise, joints);
    svgEl.appendChild(forceLayer);
  }
}
