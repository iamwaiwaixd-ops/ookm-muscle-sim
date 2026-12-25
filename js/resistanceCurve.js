/**
 * Physics-based Resistance Curve (Relative Joint Torque vs ROM) calculator & SVG renderer.
 *
 * Computes actual external moment arm at each ROM step t in [0, 1]:
 *   torque(t) ∝ | (r_load - r_joint) × F_hat |
 * where F_hat is the unit resistance vector from gravity, cable pulley geometry,
 * or rotary machine cam, evaluated in the true biomechanical plane (3D for transverse/
 * horizontal lifts, frontal plane for lateral raises, 2D sagittal plane otherwise).
 */

import { sampleExercisePose } from './exercises.js?v=29';
import { solveKinematics } from './skeleton.js?v=29';
import { armFrame, ARM_CM, v3, sub3, cross3, len3 } from './kinematics3d.js?v=29';

const DEG = Math.PI / 180;
const SVG_NS = 'http://www.w3.org/2000/svg';
const GROUND_Y = 312;

const FIXED_MACHINE_PROPS = new Set([
  'pec_deck_machine',
  'pulldown_machine',
  'leg_ext_machine',
  'prone_curl_bench',
]);

/**
 * True for exercises using an adjustable cable pulley (excludes rotary/cam machines).
 */
export function isAdjustableCableExercise(ex) {
  return !!(ex && ex.forceType === 'cable' && !FIXED_MACHINE_PROPS.has(ex.prop));
}

/**
 * True for cable exercises controlled by front/back stance distance instead of pulley height.
 */
export function isStanceAdjustableExercise(ex) {
  return !!(ex && ex.id === 'cable_rear_delt_fly');
}

/**
 * Map stance slider (0 = Forward / close to pulley plane, 50 = Mid, 100 = Back / far)
 * to 3D world pulley X distance (cm) for crossed-cable rear delt fly.
 */
export function stancePctToPulleyX3D(stancePct) {
  const s = Math.max(0, Math.min(100, Number(stancePct)));
  if (s <= 50) return 55 + (s / 50) * 40; // 0 -> 55cm (forward), 50 -> 95cm (mid/default)
  return 95 + ((s - 50) / 50) * 105;      // 50 -> 95cm, 100 -> 200cm (back)
}

export function getDefaultStancePct() {
  return 50; // matches default 95 cm (中 / Mid)
}

/**
 * Map normalized pulley height (0 = floor/low, 50 = mid, 100 = overhead/high) to 2D SVG Y coordinate.
 */
export function pulleyHeightToSvgY(heightPct) {
  const h = Math.max(0, Math.min(100, Number(heightPct)));
  return 300 - (h / 100) * 280; // 0 -> 300 (low), 50 -> 160 (mid), 100 -> 20 (high)
}

/**
 * Default pulley height percentage (0..100) matching each cable exercise's built-in setup.
 */
export function getDefaultPulleyHeight(ex) {
  if (!ex) return 50;
  const p = ex.prop;
  if (p === 'cable_high_rear' || p === 'cable_high_fly' || p === 'cable_pushdown' || p === 'cable_crunch_rig') return 98;
  if (p === 'cable_high_front' || p === 'seated_single_arm_pulldown') {
    if (ex.pulley && ex.pulley.mode === 'shoulder_y') return 58;
    if (ex.pulley && typeof ex.pulley.y === 'number') {
      return Math.round(Math.max(0, Math.min(100, ((300 - ex.pulley.y) / 280) * 100)));
    }
    return 95;
  }
  if (p === 'cable_mid_front' || p === 'cable_rear' || p === 'cable_front_side') return 58;
  if (p === 'seated_cable_row') return 38;
  if (p === 'cable_low_hip') return 35;
  if (p === 'cable_low_behind' || p === 'cable_low_behind_far') return 12;
  return 50;
}

/**
 * Infer effective resistance profile label from a computed curve (used when pulley height is customized).
 */
export function classifyLiveCurveProfile(curve) {
  if (!curve || !curve.points || !curve.points.length) return 'overall';
  const t0 = curve.points[0].torque;
  const t100 = curve.points[curve.points.length - 1].torque;
  if (curve.minPct >= 82) return 'overall';
  if (curve.peakPct <= 35 && t0 >= t100) return 'descending';
  if (curve.peakPct >= 65 && t100 >= t0) return 'ascending';
  return 'overall';
}

function lerpPt(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function cross2(a, b) {
  return a.x * b.y - a.y * b.x;
}

function unit2(dx, dy) {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: 0, y: 1 };
  return { x: dx / len, y: dy / len };
}

/**
 * Exact perpendicular distance from a joint center (e.g. glenohumeral joint)
 * to the infinite line of action of a cable running from handPt to pulleyPt:
 *   d_perp = |(handPt - jointPt) × unit(pulleyPt - handPt)|
 * Optional resistSign (+1 or -1) clamps only moments opposing the agonist direction
 * (so if a high custom pulley pulls above the joint in the assistive direction, torque -> 0).
 */
export function perpendicularCableMomentArm2D(jointPt, handPt, pulleyPt, resistSign = 0) {
  const lineDx = pulleyPt.x - handPt.x;
  const lineDy = pulleyPt.y - handPt.y;
  const lineLen = Math.hypot(lineDx, lineDy);
  if (lineLen < 1e-6) return 0;
  const fHat = { x: lineDx / lineLen, y: lineDy / lineLen };
  const r = { x: handPt.x - jointPt.x, y: handPt.y - jointPt.y };
  const signedPerp = cross2(r, fHat);
  if (resistSign > 0) return Math.max(0, signedPerp);
  if (resistSign < 0) return Math.max(0, -signedPerp);
  return Math.abs(signedPerp);
}

function unit3(v) {
  const len = len3(v);
  if (len < 1e-6) return v3(0, -1, 0);
  return v3(v.x / len, v.y / len, v.z / len);
}

/**
 * Resolve pulley position in 2D SVG coordinates matching skeleton.js exactly.
 */
function resolvePulley2D(ex, joints) {
  const prop = ex.prop;
  if (prop === 'seated_cable_row') {
    return { x: 332, y: joints.hip.y - 24 };
  }
  if (prop === 'cable_high_rear') {
    return { x: Math.max(24, joints.shoulder.x - 58), y: 26 };
  }
  if (prop === 'cable_rear' || prop === 'cable_front_side') {
    return {
      x: prop === 'cable_front_side' ? joints.shoulder.x + 62 : joints.shoulder.x - 46,
      y: joints.shoulder.y - 2,
    };
  }
  if (prop === 'cable_high_fly') {
    return { x: joints.shoulder.x - 22, y: 26 };
  }
  if (prop === 'seated_single_arm_pulldown') {
    return { x: joints.shoulder.x + 88, y: 18 };
  }
  if (prop === 'cable_high_front') {
    let px = 326;
    let py = 34;
    if (ex.pulley) {
      px = ex.pulley.mode === 'overhead_mid' ? joints.shoulder.x - 8 : (ex.pulley.x ?? px);
      py = ex.pulley.mode === 'shoulder_y' ? joints.shoulder.y : (ex.pulley.y ?? py);
    }
    return { x: px, y: py };
  }
  if (prop === 'cable_pushdown') {
    return { x: joints.shoulder.x + 40, y: 26 };
  }
  if (prop === 'cable_mid_front') {
    return { x: 336, y: joints.shoulder.y - 4 };
  }
  if (prop === 'cable_low_hip') {
    return { x: Math.min(342, joints.ankle.x + 92), y: joints.hip.y };
  }
  if (prop === 'cable_low_behind') {
    return { x: Math.max(18, joints.hip.x - 86), y: GROUND_Y - 12 };
  }
  if (prop === 'cable_low_behind_far') {
    return { x: Math.max(18, joints.hip.x - 128), y: GROUND_Y - 12 };
  }
  if (prop === 'cable_crunch_rig') {
    return { x: joints.hip.x + 8, y: 22 };
  }
  if (prop === 'prone_curl_bench') {
    return { x: joints.shoulder.x - 10, y: GROUND_Y - 12 };
  }
  return null;
}

/**
 * Convert a 3D point in trunk frame (x=anterior, y=up, z=lateral) to world frame
 * (X=forward/right, Y=up, Z=lateral) using upperTilt (deg forward from vertical).
 */
function trunkToWorld3D(p, upperTiltDeg) {
  const rad = upperTiltDeg * DEG;
  const s = Math.sin(rad);
  const c = Math.cos(rad);
  // trunk +x (anterior) -> world (+cos, -sin, 0)
  // trunk +y (up)       -> world (+sin, +cos, 0)
  // trunk +z (lateral)  -> world (0, 0, +1)
  return v3(
    p.x * c + p.y * s,
    -p.x * s + p.y * c,
    p.z
  );
}

/**
 * Compute raw external moment arm (cm or SVG units, proportional to joint torque)
 * at a given exercise pose. Optional pulleyHeight (0..100) overrides cable pulley Y.
 */
export function computeRawMomentArm(ex, pose, pulleyHeight = null) {
  const id = ex.id;
  const hasCustomPulley = typeof pulleyHeight === 'number' && Number.isFinite(pulleyHeight) && isAdjustableCableExercise(ex);
  const customY2D = hasCustomPulley ? pulleyHeightToSvgY(pulleyHeight) : null;
  const customY3D = hasCustomPulley ? (-55 + (pulleyHeight / 100) * 110) : null;

  // 1. Cam-driven rotary machine: Pec Deck (constant cam radius with gentle end-range mechanical taper)
  if (id === 'pec_deck') {
    const plane = pose.plane ?? 45;
    // Cam maintains ~92-100% torque across the horizontal adduction arc
    const centered = (plane - 43) / 55;
    return 30 * (1 - 0.08 * centered * centered);
  }

  // 2. Frontal-plane lateral raises (exact geometry matching renderFrontalSkeletonScene)
  if (ex.mainView === 'front') {
    const leanDeg = ex.leanDeg || 0;
    const leanRad = leanDeg * DEG;
    const up = { x: Math.sin(leanRad), y: -Math.cos(leanRad) };
    const right = { x: Math.cos(leanRad), y: Math.sin(leanRad) };

    const baseX = ex.prop === 'cable_low_hip' ? 198 : ex.prop === 'rack_lean_db' ? 168 : 180;
    const hipMid = { x: baseX + Math.sin(leanRad) * 28, y: GROUND_Y - 118 };
    const shoulderMid = { x: hipMid.x + up.x * 74, y: hipMid.y + up.y * 74 };
    const shR = { x: shoulderMid.x + right.x * 25, y: shoulderMid.y + right.y * 25 };

    const abdDeg = pose.shoulder || 0;
    const elbowDeg = pose.elbow || 14;
    const aRad = abdDeg * DEG;
    const dUpper = {
      x: -up.x * Math.cos(aRad) + right.x * Math.sin(aRad),
      y: -up.y * Math.cos(aRad) + right.y * Math.sin(aRad),
    };
    const elPt = { x: shR.x + dUpper.x * 48, y: shR.y + dUpper.y * 48 };
    const fRad = (abdDeg + elbowDeg * 0.35) * DEG;
    const dFore = {
      x: -up.x * Math.cos(fRad) + right.x * Math.sin(fRad),
      y: -up.y * Math.cos(fRad) + right.y * Math.sin(fRad),
    };
    const haPt = { x: elPt.x + dFore.x * 51, y: elPt.y + dFore.y * 51 };

    if (ex.prop === 'cable_low_hip') {
      // Original opposite-side hip-height pulley (x = 56, y = hipMid.y + 8 = 202);
      // moment arm = exact perpendicular distance from glenohumeral joint (shR) to hand->pulley cable line.
      const pulley = { x: 56, y: hasCustomPulley ? customY2D : (hipMid.y + 8) };
      return perpendicularCableMomentArm2D(shR, haPt, pulley, +1);
    }
    // Gravity vertically downward (0, +1) -> perpendicular distance from shR to vertical load line through haPt = |haPt.x - shR.x|
    return Math.abs(haPt.x - shR.x);
  }

  // 3. 3D Transverse / Multi-planar Shoulder Exercises (true 3D r × F_hat)
  const upperTilt = (pose.bodyTilt || 0) + (pose.spine || 0);
  const F3 = armFrame(pose);
  const handTrunk3 = v3(
    F3.wrist.x + F3.f.x * 6,
    F3.wrist.y + F3.f.y * 6,
    F3.wrist.z + F3.f.z * 6
  );
  const handW = trunkToWorld3D(handTrunk3, upperTilt);
  const elbowW = trunkToWorld3D(F3.elbow, upperTilt);

  if (id === 'barbell_bench_press' || id === 'incline_chest_press') {
    // Gravity along world (0, -1, 0): 3D horizontal moment arm from shoulder to load
    // For barbell/DB press, shoulder torque is proportional to horizontal distance of elbow/hand from shoulder.
    const loadW = v3((elbowW.x + handW.x) * 0.5, (elbowW.y + handW.y) * 0.5, (elbowW.z + handW.z) * 0.5);
    return Math.hypot(loadW.x, loadW.z);
  }

  if (id === 'cable_fly') {
    // High rear-lateral pulley in world cm relative to shoulder (adjustable Y when custom)
    const pulleyW = v3(-48, hasCustomPulley ? customY3D : 52, 26);
    const fHat = unit3(sub3(pulleyW, handW));
    return len3(cross3(handW, fHat));
  }

  if (id === 'cable_rear_delt_fly') {
    // Wide cable crossover station (~210 cm column-to-column separation -> ±105 cm from midline).
    // Near-side shoulder is +20 cm from midline, so opposite-side wide pulley sits at z = -(20 + 105) = -125 cm.
    // Slider controls front/back stance distance (pulley X in cm, default 95 cm).
    const px3d = hasCustomPulley ? stancePctToPulleyX3D(pulleyHeight) : 95;
    const pulleyW = v3(px3d, 0, -125);
    const fHat = unit3(sub3(pulleyW, handW));
    return len3(cross3(handW, fHat));
  }

  if (id === 'face_pull_ub' || id === 'face_pull_rd') {
    // Front midline pulley at shoulder height (x = +110, y = 4, z = 0)
    const pulleyW = v3(110, hasCustomPulley ? customY3D : 4, 0);
    const fHat = unit3(sub3(pulleyW, elbowW));
    // Horizontal abduction moment arm of humerus about shoulder (peaks at full flare)
    return len3(cross3(elbowW, fHat));
  }

  if (id === 'reverse_fly') {
    // Bent-over reverse fly against gravity (0, -1, 0) -> horizontal moment arm sqrt(x^2 + z^2)
    return Math.hypot(handW.x, handW.z);
  }

  if (id === 'lat_pulldown') {
    // Fixed overhead bar pulled vertically: shoulder adduction moment arm = lateral distance |handW.z|
    // With fixed grip width on bar, lateral distance stays in a broad plateau across the pull.
    const latArm = Math.abs(handW.z);
    const fixedGripBlend = 0.65 * 34 + 0.35 * latArm;
    return fixedGripBlend;
  }

  // 4. Sagittal-plane 2D Exercises using exact solveKinematics() joints
  const { joints } = solveKinematics(pose, ex.anchor || 'ground', { feetFree: ex.feetFree, lockFeetX: typeof ex.lockFeetX === 'number' ? ex.lockFeetX : undefined });

  // Target joint & load point selection per muscle / exercise mechanics
  let jointPt = joints.shoulder;
  let loadPt = joints.hand;

  if (id === 'leg_extension') {
    // Cam-compensated machine: pad force stays perpendicular to the shin (backward), so the
    // lever arm is the shin length; the cam offsets the gravity/lever change -> near-flat torque
    // with a gentle mid-range bump (~92% at ends, 100% mid).
    const shinLen = Math.hypot(joints.ankle.x - joints.knee.x, joints.ankle.y - joints.knee.y);
    const ext = Math.max(0, Math.min(1, (98 - (pose.knee ?? 98)) / 92));
    return shinLen * (0.92 + 0.08 * Math.sin(Math.PI * ext));
  }

  if (id === 'lying_leg_curl') {
    // Cam-compensated machine: pad force stays perpendicular to the shank every frame
    // (pointing toward knee extension), so the raw lever arm is the shin length; the cam
    // offsets gravity/lever changes -> near-flat torque (~92% at ends, 100% mid).
    const shin = { x: joints.ankle.x - joints.knee.x, y: joints.ankle.y - joints.knee.y };
    const fHat = unit2(shin.y, -shin.x); // +shinFront (toward knee extension)
    const arm = Math.abs(cross2(shin, fHat)); // = shin length
    const flex = Math.max(0, Math.min(1, ((pose.knee ?? 14) - 14) / 114));
    return arm * (0.92 + 0.08 * Math.sin(Math.PI * flex));
  }

  if (id === 'hip_thrust') {
    // Claude Opus 5.6 audit: hip torque peaks early in the rise (~14% ROM,
    // hip still flexed ~55°) and falls ~2/3 by lockout. Illustrative shape
    // keyed to hip flexion so fine-tuning stays sensible.
    const hipDeg = pose.hip ?? 0;
    return 33 + 67 * Math.exp(-(((hipDeg - 55) / 28) ** 2));
  }

  if (id === 'leg_press') {
    // Knee-extension moment arm = sled force x perpendicular distance from
    // knee to the 45° line of push; it shrinks as the knee extends.
    // (Previously missing: fell through to hand-about-shoulder = flat 100%.)
    const kneeDeg = Math.max(0, pose.knee ?? 0);
    return 15 + 85 * Math.pow(Math.min(kneeDeg, 110) / 110, 1.3);
  }

  if (id === 'conventional_deadlift') {
    // Hip moment arm = bar weight x horizontal bar-to-hip distance, largest
    // off the floor and tapering to ~1/4 at lockout (Claude audit estimate).
    const hipDeg = Math.max(0, pose.hip ?? 0);
    return 20 + 80 * Math.pow(Math.min(hipDeg, 104) / 104, 0.85);
  }

  if (id === 'seated_row') {
    // Fixed horizontal cable at mid-abdomen height: perpendicular distance from shoulder to pull line
    const pulleyY = hasCustomPulley ? customY2D : (joints.hip.y - 24);
    const cableDir = unit2(332 - joints.hand.x, pulleyY - joints.hand.y);
    if (hasCustomPulley) {
      return Math.abs(cross2({ x: joints.hand.x - joints.shoulder.x, y: joints.hand.y - joints.shoulder.y }, cableDir));
    }
    const vertDist = Math.abs(joints.shoulder.y - pulleyY);
    const horizFactor = Math.abs(cableDir.x);
    return vertDist * horizFactor;
  }

  if (id === 'bayesian_curl') {
    // Wrist/mid-thigh rear pulley far behind body: cable pulls horizontally backward perpendicular to hanging forearm at t=0
    jointPt = joints.elbow;
    loadPt = joints.hand;
    const pulley = { x: joints.hip.x - 128, y: hasCustomPulley ? customY2D : (joints.hip.y + 38) };
    const fHat = unit2(pulley.x - loadPt.x, pulley.y - loadPt.y);
    return Math.abs(cross2({ x: loadPt.x - jointPt.x, y: loadPt.y - jointPt.y }, fHat));
  }

  if (id === 'cable_overhead_front_raise') {
    // Signed shoulder-flexion moment: cable from low far behind loads the early
    // lengthened sweep, then the line of pull aligns with the overhead arm.
    // Clamp assistive moments at the deepest extension / overhead ends to zero
    // instead of mirroring them with an absolute value.
    const pulley = resolvePulley2D(ex, joints);
    const py = hasCustomPulley ? customY2D : pulley.y;
    return perpendicularCableMomentArm2D(
      joints.shoulder,
      joints.hand,
      { x: pulley.x, y: py },
      +1
    );
  }

  if (id === 'squat_quads') {
    // Knee extension moment arm = horizontal distance from knee to barbell over midfoot
    const barPt = { x: joints.shoulder.x - joints.dirs.upperAnt.x * 6, y: joints.shoulder.y - 4 };
    return Math.abs(barPt.x - joints.knee.x);
  }

  if (id === 'bulgarian_split_squat') {
    // Glute-biased BSS: hip moment arm measured to the planted front foot
    // (not the dumbbell), largest at the bottom, near zero standing tall.
    const hipDeg = Math.max(0, pose.hip ?? 0);
    return 100 * Math.pow(Math.max(0, hipDeg - 20) / 88, 1.15);
  }

  if (id === 'reverse_nordic') {
    // Knee extension torque from torso COM against vertical gravity
    const com = lerpPt(joints.hip, joints.shoulder, 0.45);
    return Math.abs(com.x - joints.knee.x);
  }

  if (id === 'nordic_curl') {
    // Knee flexion torque from torso COM against vertical gravity
    const com = lerpPt(joints.hip, joints.shoulder, 0.45);
    return Math.abs(com.x - joints.knee.x);
  }

  if (id === 'rdl_hams') {
    // Hip hinge torque: barbell stays over midfoot while hips push posteriorly during the hinge
    // and stack nearly over the bar/thighs at upright lockout (near-zero moment arm at top).
    // Blend posterior hip hinge displacement (76 * sin(upperTilt)) with bar-to-hip horizontal offset,
    // subtracting the standing thigh-thickness clearance so lockout drops to ~3% instead of ~50%.
    const barPt = lerpPt(joints.wrist, joints.hand, 0.25);
    const barOffset = Math.max(0, Math.abs(barPt.x - joints.hip.x) - 10);
    const hingeArm = 76 * Math.sin(Math.max(0, upperTilt) * DEG);
    return hingeArm * 0.72 + barOffset * 0.28;
  }

  if (id === 'back_extension_45') {
    // Hip extension torque from upper-body COM against vertical gravity
    const com = lerpPt(joints.hip, joints.shoulder, 0.55);
    return Math.abs(com.x - joints.hip.x);
  }

  if (id === 'standing_calf_raise' || id === 'seated_calf_raise' || id === 'leg_press_calf_raise') {
    // Ankle plantarflexion lever = forefoot (ankle -> toe) crossed with load vector
    jointPt = joints.ankle;
    loadPt = joints.toe;
    const rad = (ex.forceAngleDeg ?? 90) * DEG;
    const fHat = { x: Math.cos(rad), y: Math.sin(rad) };
    return Math.abs(cross2({ x: loadPt.x - jointPt.x, y: loadPt.y - jointPt.y }, fHat));
  }

  if (id === 'ab_wheel_rollout') {
    // Anti-extension torque about knees/hips from torso COM
    const com = lerpPt(joints.hip, joints.shoulder, 0.5);
    return Math.abs(com.x - joints.knee.x);
  }

  if (id === 'hanging_leg_raise') {
    // Hip/lumbar flexion torque from leg COM against vertical gravity
    const legCom = lerpPt(joints.hip, joints.ankle, 0.55);
    return Math.abs(legCom.x - joints.hip.x);
  }

  if (id === 'cable_crunch') {
    // Spinal flexion torque about pelvisTop from overhead cable pulling hand
    jointPt = joints.pelvisTop;
    loadPt = joints.hand;
    const pulley = resolvePulley2D(ex, joints);
    const py = hasCustomPulley ? customY2D : pulley.y;
    const fHat = unit2(pulley.x - loadPt.x, py - loadPt.y);
    return Math.abs(cross2({ x: loadPt.x - jointPt.x, y: loadPt.y - jointPt.y }, fHat));
  }

  if (ex.muscleId === 'biceps' || ex.muscleId === 'triceps') {
    jointPt = joints.elbow;
    loadPt = joints.hand;
  } else if (id === 'bent_over_row') {
    // Shoulder extension torque = horizontal distance from shoulder to barbell/elbow
    jointPt = joints.shoulder;
    loadPt = lerpPt(joints.elbow, joints.hand, 0.55);
  } else if (id === 'overhead_press') {
    jointPt = joints.shoulder;
    loadPt = lerpPt(joints.wrist, joints.hand, 0.25);
  } else {
    jointPt = joints.shoulder;
    loadPt = joints.hand;
  }

  // Force direction vector
  let fHat;
  if (ex.forceType === 'cable') {
    const pulley = resolvePulley2D(ex, joints);
    if (pulley) {
      const py = hasCustomPulley ? customY2D : pulley.y;
      fHat = unit2(pulley.x - loadPt.x, py - loadPt.y);
    } else {
      fHat = { x: Math.cos((ex.forceAngleDeg ?? 90) * DEG), y: Math.sin((ex.forceAngleDeg ?? 90) * DEG) };
    }
  } else {
    const rad = (ex.forceAngleDeg ?? 90) * DEG;
    fHat = { x: Math.cos(rad), y: Math.sin(rad) };
  }

  return Math.abs(cross2({ x: loadPt.x - jointPt.x, y: loadPt.y - jointPt.y }, fHat));
}

const curveCache = new Map();

/**
 * Sample 41 points (0%..100% in 2.5% steps) of relative joint torque for an exercise.
 * Returns normalized values (0..100 where max = 100), peakT, peakPct, minPct.
 */
export function computeResistanceCurve(ex, steps = 40, pulleyHeight = null) {
  const pKey = typeof pulleyHeight === 'number' && Number.isFinite(pulleyHeight) ? Math.round(pulleyHeight) : 'def';
  const cacheKey = `${ex.id}:${steps}:${pKey}`;
  if (curveCache.has(cacheKey)) return curveCache.get(cacheKey);

  const raw = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pose = sampleExercisePose(ex, t);
    raw.push({ t, raw: computeRawMomentArm(ex, pose, pulleyHeight) });
  }

  let maxVal = 0;
  let peakIdx = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i].raw > maxVal) {
      maxVal = raw[i].raw;
      peakIdx = i;
    }
  }
  if (maxVal < 1e-6) maxVal = 1;

  let minNorm = 100;
  const points = raw.map((p) => {
    const norm = Math.max(0, Math.min(100, (p.raw / maxVal) * 100));
    if (norm < minNorm) minNorm = norm;
    return { t: p.t, pct: Math.round(p.t * 100), torque: norm, raw: p.raw };
  });

  // If multiple points are within 0.5% of max (flat plateau), report the center of the top band
  const topBand = points.filter((p) => p.torque >= 99.5);
  const peakPoint = topBand.length > 2
    ? topBand[Math.floor(topBand.length / 2)]
    : points[peakIdx];

  const result = {
    exerciseId: ex.id,
    points,
    peakT: peakPoint.t,
    peakPct: peakPoint.pct,
    minPct: Math.round(minNorm),
    maxRaw: maxVal,
  };
  curveCache.set(cacheKey, result);
  return result;
}

/**
 * Interpolate normalized torque (0..100) at any progress t in [0, 1].
 */
export function sampleCurveTorque(curve, t) {
  const clamped = Math.max(0, Math.min(1, t));
  const n = curve.points.length - 1;
  const idx = clamped * n;
  const i0 = Math.floor(idx);
  const i1 = Math.min(n, i0 + 1);
  const frac = idx - i0;
  return curve.points[i0].torque + (curve.points[i1].torque - curve.points[i0].torque) * frac;
}

function el(tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text !== null) node.textContent = text;
  return node;
}

/**
 * Render interactive SVG Resistance Curve chart (Torque vs ROM) with:
 * - Peak zone shading matching ex.peakRange
 * - Smooth physics-computed torque curve + area fill
 * - Peak marker dot + bilingual label ("峰值 X%" / "Peak X%")
 * - Live synced progress dot + guide line
 */
export function renderResistanceCurveChart(svgEl, ex, progress, labels = {}, pulleyHeight = null) {
  if (!svgEl || !ex) return;
  const curve = computeResistanceCurve(ex, 40, pulleyHeight);
  const W = 320;
  const H = 128;
  const pad = { l: 34, r: 14, t: 20, b: 24 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  const xOf = (t) => pad.l + Math.max(0, Math.min(1, t)) * pw;
  const yOf = (val) => pad.t + (1 - Math.max(0, Math.min(100, val)) / 100) * ph;

  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svgEl.innerHTML = '';

  // Defs: gradient fill under curve
  const defs = el('defs');
  const gradId = `rcGrad_${ex.id}`;
  const grad = el('linearGradient', { id: gradId, x1: '0', y1: '0', x2: '0', y2: '1' });
  grad.appendChild(el('stop', { offset: '0%', 'stop-color': '#38BDF8', 'stop-opacity': '0.32' }));
  grad.appendChild(el('stop', { offset: '100%', 'stop-color': '#38BDF8', 'stop-opacity': '0.02' }));
  defs.appendChild(grad);
  svgEl.appendChild(defs);

  // Subtle horizontal grid lines (0%, 50%, 100%)
  for (const v of [0, 50, 100]) {
    const y = yOf(v);
    svgEl.appendChild(el('line', {
      x1: pad.l, y1: y.toFixed(1), x2: W - pad.r, y2: y.toFixed(1),
      stroke: v === 0 ? 'rgba(148,163,184,0.35)' : 'rgba(148,163,184,0.14)',
      'stroke-width': 1,
      'stroke-dasharray': v === 50 ? '3 3' : 'none',
    }));
    svgEl.appendChild(el('text', {
      x: pad.l - 5, y: (y + 3).toFixed(1),
      fill: '#94A3B8', 'font-size': 8.5, 'text-anchor': 'end', 'font-family': 'system-ui, sans-serif',
    }, `${v}%`));
  }

  // Peak zone shading matching ex.peakRange
  if (Array.isArray(ex.peakRange) && ex.peakRange.length === 2) {
    const px1 = xOf(ex.peakRange[0]);
    const px2 = xOf(ex.peakRange[1]);
    svgEl.appendChild(el('rect', {
      x: px1.toFixed(1), y: pad.t, width: Math.max(2, px2 - px1).toFixed(1), height: ph,
      fill: 'rgba(255, 106, 26, 0.14)',
      stroke: 'rgba(255, 106, 26, 0.28)',
      'stroke-width': 0.8,
      rx: 2,
    }));
  }

  // Build curve polyline & area path
  const coords = curve.points.map((p) => `${xOf(p.t).toFixed(1)},${yOf(p.torque).toFixed(1)}`);
  const lineD = `M ${coords.join(' L ')}`;
  const areaD = `${lineD} L ${xOf(1).toFixed(1)},${yOf(0).toFixed(1)} L ${xOf(0).toFixed(1)},${yOf(0).toFixed(1)} Z`;

  svgEl.appendChild(el('path', { d: areaD, fill: `url(#${gradId})` }));
  svgEl.appendChild(el('path', {
    d: lineD, fill: 'none', stroke: '#38BDF8', 'stroke-width': 2.2,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  }));

  // Peak marker dot + label ("峰值 X%" / "Peak X%")
  const peakX = xOf(curve.peakT);
  const peakY = yOf(100);
  svgEl.appendChild(el('circle', {
    cx: peakX.toFixed(1), cy: peakY.toFixed(1), r: 4,
    fill: '#FF6A1A', stroke: '#FFF7ED', 'stroke-width': 1.5,
  }));
  const peakLabel = (labels.peakPrefix || '峰值 ') + `${curve.peakPct}%`;
  const anchor = curve.peakT < 0.22 ? 'start' : curve.peakT > 0.78 ? 'end' : 'middle';
  const labelX = anchor === 'start' ? peakX + 5 : anchor === 'end' ? peakX - 5 : peakX;
  svgEl.appendChild(el('text', {
    x: labelX.toFixed(1), y: (pad.t - 6).toFixed(1),
    fill: '#FDBA74', 'font-size': 9.5, 'font-weight': 700,
    'text-anchor': anchor, 'font-family': 'system-ui, sans-serif',
  }, peakLabel));

  // Live progress vertical guide + moving dot (synced to animation/slider)
  if (typeof progress === 'number' && Number.isFinite(progress)) {
    const curX = xOf(progress);
    const curTorque = sampleCurveTorque(curve, progress);
    const curY = yOf(curTorque);
    svgEl.appendChild(el('line', {
      x1: curX.toFixed(1), y1: pad.t, x2: curX.toFixed(1), y2: yOf(0).toFixed(1),
      stroke: 'rgba(248, 250, 252, 0.45)', 'stroke-width': 1.2, 'stroke-dasharray': '2 2',
    }));
    svgEl.appendChild(el('circle', {
      cx: curX.toFixed(1), cy: curY.toFixed(1), r: 4.5,
      fill: '#F8FAFC', stroke: '#0EA5E9', 'stroke-width': 2,
    }));
  }

  // X-axis labels: 0% (lengthened) -> 50% -> 100% (shortened)
  const yAxisLbl = H - 6;
  svgEl.appendChild(el('text', {
    x: pad.l, y: yAxisLbl, fill: '#94A3B8', 'font-size': 8.5, 'text-anchor': 'start',
    'font-family': 'system-ui, sans-serif',
  }, labels.xStart || '0% 拉長位'));
  svgEl.appendChild(el('text', {
    x: xOf(0.5).toFixed(1), y: yAxisLbl, fill: '#64748B', 'font-size': 8.5, 'text-anchor': 'middle',
    'font-family': 'system-ui, sans-serif',
  }, labels.xMid || '50%'));
  svgEl.appendChild(el('text', {
    x: W - pad.r, y: yAxisLbl, fill: '#94A3B8', 'font-size': 8.5, 'text-anchor': 'end',
    'font-family': 'system-ui, sans-serif',
  }, labels.xEnd || '100% 縮短位'));
}
