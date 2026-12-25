/**
 * Mini orthographic diagrams (relative to the trunk) that complement the side view:
 *   'top'   = transverse-plane view from above the head: horizontal adduction / abduction
 *   'front' = frontal-plane view from the front: abduction / adduction
 * Both arms are drawn (mirrored), using the same 3D arm model as the side view.
 */
import { hand3, HALF_SHOULDERS, CM } from './constraints.js?v=30';
import { renderSkeletonScene, solveExerciseFrame } from './skeleton.js?v=30';
import { armFrame, horizontalAngleDeg, frontalAbductionDeg } from './kinematics3d.js?v=30';

const DEG = Math.PI / 180;
const SVG_NS = 'http://www.w3.org/2000/svg';
const K = 0.6; // px per cm

function trunkToWorld(p, tiltDeg) {
  const r = tiltDeg * DEG;
  const s = Math.sin(r);
  const c = Math.cos(r);
  return { x: p.x * c + p.y * s, y: -p.x * s + p.y * c, z: p.z };
}

function el(tag, attrs = {}) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

export function renderMiniView(svg, { pose, view, exercise, muscleEval, customPulleyY, showAllMuscles, armColor = '#FF6A1A', crossedCables = false, pulleyDistCm = 95, singleArmOverheadFront = false, worldAligned = false }) {
  svg.innerHTML = '';
  svg.setAttribute('viewBox', view === 'side' ? '0 0 360 360' : '0 0 130 130');
  if (view === 'side') {
    renderSkeletonScene(svg, { pose, exercise, muscleEval, mode:'exercise',
      sideInset:true, showAllMuscles, targetMuscleId:exercise.muscleId });
    return { angle: Math.round(pose.elbow) };
  }
  const frame = exercise?.constrained ? solveExerciseFrame(exercise,pose,customPulleyY) : null;
  const F = frame?.joints.arm3d || armFrame(pose);
  const grip = frame ? hand3(F) : F.wrist;
  const tiltDeg = worldAligned ? ((pose.bodyTilt || 0) + (pose.spine || 0)) : 0;
  const elbowP = tiltDeg ? trunkToWorld(F.elbow, tiltDeg) : F.elbow;
  const wristP = tiltDeg ? trunkToWorld(grip, tiltDeg) : grip;
  const W = 130;
  const cx = W / 2;
  const shoulderHalf = frame ? HALF_SHOULDERS*K : 17;

  // Background
  svg.appendChild(el('rect', { x: 0, y: 0, width: W, height: W, rx: 10, fill: 'rgba(9,16,31,0.88)', stroke: 'rgba(148,163,184,0.35)' }));

  let cy;
  let mapR; // (3D vector) -> screen delta for near-side (right) arm
  if (view === 'top') {
    cy = 74;
    // x (anterior) -> up on screen, z (lateral) -> right
    mapR = (p) => ({ x: p.z * K, y: -p.x * K });
    // frontal line + forward arrow
    svg.appendChild(el('line', { x1: 8, y1: cy, x2: W - 8, y2: cy, stroke: 'rgba(148,163,184,0.30)', 'stroke-dasharray': '3 3' }));
    svg.appendChild(el('line', { x1: cx, y1: cy, x2: cx, y2: 12, stroke: 'rgba(56,189,248,0.35)', 'stroke-dasharray': '3 3' }));
    // trunk (transverse section) + head with nose pointing anterior
    svg.appendChild(el('ellipse', { cx, cy: cy + 3, rx: shoulderHalf + 4, ry: 9, fill: '#1E293B', stroke: '#94A3B8', 'stroke-width': 1.2 }));
    svg.appendChild(el('circle', { cx, cy: cy + 1, r: 7, fill: '#0F172A', stroke: '#CBD5E1', 'stroke-width': 1.2 }));
    svg.appendChild(el('polygon', { points: `${cx - 3},${cy - 5} ${cx + 3},${cy - 5} ${cx},${cy - 10}`, fill: '#38BDF8' }));
  } else {
    cy = worldAligned ? 64 : 46;
    // z (lateral) -> right, y (up) -> up
    mapR = (p) => ({ x: p.z * K, y: -p.y * K });
    svg.appendChild(el('line', { x1: 8, y1: cy, x2: W - 8, y2: cy, stroke: 'rgba(148,163,184,0.30)', 'stroke-dasharray': '3 3' }));
    // head + trunk (frontal; foreshortened when reclined on incline bench)
    const cosT = Math.max(0.45, Math.cos(Math.abs(tiltDeg) * DEG));
    const trunkH = Math.round(44 * cosT);
    const headDy = Math.round(15 * cosT);
    if (worldAligned) {
      svg.appendChild(el('rect', { x: cx - shoulderHalf - 3, y: cy - headDy - 8, width: (shoulderHalf + 3) * 2, height: trunkH + headDy + 8, rx: 6, fill: '#0F172A', stroke: '#334155', 'stroke-width': 1.2 }));
    }
    svg.appendChild(el('circle', { cx, cy: cy - headDy, r: 8, fill: '#0F172A', stroke: '#CBD5E1', 'stroke-width': 1.2 }));
    svg.appendChild(el('rect', { x: cx - shoulderHalf, y: cy - 4, width: shoulderHalf * 2, height: trunkH, rx: 7, fill: '#1E293B', stroke: '#94A3B8', 'stroke-width': 1.2 }));
  }

  if (frame) {
    const { equipment, joints } = frame;
    const dy = mapR(wristP).y;
    const line = (x1,y1,x2,y2,stroke,width) => svg.appendChild(el('line', {
      x1,y1,x2,y2,stroke,'stroke-width':width,'stroke-linecap':'round'
    }));
    if (equipment.bar) {
      const half = equipment.bar.halfWidth*K/CM + 9;
      line(cx-half,cy+dy,cx+half,cy+dy,'#94A3B8',3);
      if (!equipment.pulley) {
        for (const x of [cx-half,cx+half]) line(x,cy+dy-5,x,cy+dy+5,'#64748B',5);
      }
    }
    if (equipment.pulley) {
      const dx = equipment.pulley.x - joints.shoulder.x;
      const up = joints.shoulder.y - equipment.pulley.y;
      const a = (pose.bodyTilt + pose.spine) * DEG;
      const local = worldAligned ? { x:dx,y:up } :
        { x:dx*Math.cos(a)-up*Math.sin(a), y:dx*Math.sin(a)+up*Math.cos(a) };
      const py = cy - (view === 'top' ? local.x : local.y)*K/CM;
      const y = Math.max(6,Math.min(124,py));
      if (equipment.bar) line(cx,y,cx,cy+dy,'#38BDF8',1.6);
      else for (const side of [-1,1]) line(cx,y,cx+side*(shoulderHalf+mapR(wristP).x),cy+dy,'#38BDF8',1.6);
      svg.appendChild(el('circle',{cx,cy:y,r:3.5,fill:'#64748B',stroke:'#CBD5E1'}));
    }
  }

  // Draw arms (single-arm exercises highlight working near-side arm; bilateral draws both mirrored)
  const sides = singleArmOverheadFront ? [1] : [1, -1];
  for (const side of sides) {
    const sx = cx + side * shoulderHalf;
    const map = (p) => {
      const r = mapR(p);
      return { x: sx + side * r.x, y: cy + r.y };
    };
    const s = { x: sx, y: cy };
    const e = map(elbowP);
    const w = map(wristP);
    svg.appendChild(el('line', { x1: s.x, y1: s.y, x2: e.x, y2: e.y, stroke: armColor, 'stroke-width': 5, 'stroke-linecap': 'round', opacity: 0.9 }));
    svg.appendChild(el('line', { x1: e.x, y1: e.y, x2: w.x, y2: w.y, stroke: '#CBD5E1', 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
    svg.appendChild(el('circle', { cx: s.x, cy: s.y, r: 2.8, fill: '#38BDF8' }));
    svg.appendChild(el('circle', { cx: e.x, cy: e.y, r: 2.5, fill: '#F8FAFC' }));
    svg.appendChild(el('circle', { cx: w.x, cy: w.y, r: 3, fill: '#FB923C' }));
  }

  // Overhead-front single-arm cable pulley (shown consistently in both front and top mini-views)
  if (singleArmOverheadFront) {
    const sx = cx + shoulderHalf;
    const hand3 = { x: F.wrist.x + F.f.x * 6, y: F.wrist.y + F.f.y * 6, z: F.wrist.z + F.f.z * 6 };
    const r = mapR(hand3);
    const hx = sx + r.x;
    const hy = cy + r.y;
    // Pulley sits overhead (y = +82 cm above shoulder) and in front of body/head (x = +62 cm anterior), aligned slightly inside working shoulder
    const pulley3 = { x: 62, y: 82, z: -6 };
    const pr = mapR(pulley3);
    const px = Math.max(10, Math.min(W - 10, sx + pr.x));
    const py = Math.max(9, Math.min(W - 10, cy + pr.y));
    svg.appendChild(el('line', { x1: hx, y1: hy, x2: px, y2: py, stroke: '#38BDF8', 'stroke-width': 1.8, 'stroke-dasharray': '4 3' }));
    svg.appendChild(el('circle', { cx: px, cy: py, r: 4, fill: '#1E293B', stroke: '#94A3B8', 'stroke-width': 1.5 }));
  }

  // Wide cable crossover station crossed cables (shown in both top and front mini-views):
  // Left & right columns sit wide apart near the outer frame (x = 12 and x = 118, 106 px separation ≈ 210 cm wide station)
  if (crossedCables) {
    const stationHalf = 53; // cx=65 -> left pulley x=12, right pulley x=118 (separation = 106 px, vs old 34 px)
    if (view === 'top') {
      const clampedDist = Math.max(55, Math.min(185, pulleyDistCm));
      const py = Math.max(12, cy - clampedDist * K);
      for (const side of [1, -1]) {
        const sx = cx + side * shoulderHalf;
        const r = mapR({ x: F.wrist.x + F.f.x * 6, y: 0, z: F.wrist.z + F.f.z * 6 });
        const hx = sx + side * r.x;
        const hy = cy + r.y;
        const px = cx - side * stationHalf;
        svg.appendChild(el('rect', { x: px - 4.5, y: py - 4.5, width: 9, height: 9, rx: 2, fill: '#0F172A', stroke: '#475569', 'stroke-width': 1.2 }));
        svg.appendChild(el('line', { x1: hx, y1: hy, x2: px, y2: py, stroke: '#FBBF24', 'stroke-width': 1.8, 'stroke-dasharray': '4 3' }));
        svg.appendChild(el('circle', { cx: px, cy: py, r: 3.8, fill: '#334155', stroke: '#CBD5E1', 'stroke-width': 1.4 }));
      }
    } else {
      // Front view of wide cable crossover columns + shoulder-height pulleys + crossed cables
      const py = cy - 2;
      for (const side of [1, -1]) {
        const colX = cx - side * stationHalf;
        svg.appendChild(el('line', { x1: colX, y1: 12, x2: colX, y2: W - 10, stroke: '#334155', 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
      }
      for (const side of [1, -1]) {
        const sx = cx + side * shoulderHalf;
        const r = mapR({ x: 0, y: F.wrist.y + F.f.y * 6, z: F.wrist.z + F.f.z * 6 });
        const hx = sx + side * r.x;
        const hy = cy + r.y;
        const px = cx - side * stationHalf;
        svg.appendChild(el('line', { x1: hx, y1: hy, x2: px, y2: py, stroke: '#FBBF24', 'stroke-width': 1.8, 'stroke-dasharray': '4 3' }));
        svg.appendChild(el('circle', { cx: px, cy: py, r: 3.8, fill: '#334155', stroke: '#CBD5E1', 'stroke-width': 1.4 }));
      }
    }
  }

  if (view === 'top') {
    return { angle: Math.round(horizontalAngleDeg(F)) };
  }
  const projected = frame && worldAligned ? { d: trunkToWorld(F.d,tiltDeg) } : F;
  return { angle: Math.round(frontalAbductionDeg(projected)) };
}
