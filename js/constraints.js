// Inverse kinematics for prescribed contacts. All limits are in the v28
// skeleton's SVG units. Express the result as ordinary pose angles so the
// sliders, muscle models, secondary projections and curve sample the same pose.
import { ARM_CM, armFrame, dot3, cross3, len3, scale3, sub3, add3, v3 } from './kinematics3d.js?v=31';

const rad = Math.PI / 180;
const acos = x => Math.acos(Math.max(-1, Math.min(1, x)));
export const CM = 50 / ARM_CM.upper;
export const NECK = 14;
export const HEAD_RADIUS = 13;
export const HEAD_OFFSET = NECK + HEAD_RADIUS * 0.85;
export const PALM = 6;
export const HALF_SHOULDERS = 18; // cm from body centre
export const hand3 = F => add3(F.wrist, scale3(F.f, PALM));

function reach(p, target, pole) {
  // Input relative to shoulder, +x forward, +y down, +z lateral.
  const a = CM * ARM_CM.upper;
  const b = CM * (ARM_CM.fore + PALM);
  const r = len3(target);
  const u = scale3(target, 1 / r);
  const h = (a*a - b*b + r*r) / (2*r);
  const normal = sub3(pole, scale3(u, dot3(pole, u)));
  const elbow = add3(scale3(u, h), scale3(normal, Math.sqrt(Math.max(0, a*a - h*h)) / len3(normal)));
  const tilt = (p.bodyTilt + p.spine) * rad;
  const c = Math.cos(tilt), s = Math.sin(tilt);
  const local = v => v3(c*v.x + s*v.y, s*v.x - c*v.y, v.z);
  const d = local(scale3(elbow, 1/a));
  const f = local(scale3(sub3(target, elbow), 1/b));
  p.shoulder = acos(-d.y) / rad;
  p.plane = Math.atan2(d.z, d.x) / rad;
  p.elbow = acos(dot3(d, f)) / rad;
  const { b0 } = armFrame(p);
  p.rot = Math.atan2(dot3(f, cross3(b0, d)), dot3(f, b0)) / rad;
}

function seatedCalf(p) {
  // Closed chain. Combine shin and rotated foot, then solve the knee
  // triangle with the hip and ball of the foot fixed 84 across, 58 down.
  const x = 84, y = 58, thigh = 62;
  const a = (90 + p.ankle) * rad;
  const dx = 22 * Math.sin(a), dy = 58 + 22 * Math.cos(a);
  const r = Math.hypot(x,y), tibiaFoot = Math.hypot(dx,dy);
  const thighA = Math.atan2(x,y) + acos((r*r + thigh*thigh - tibiaFoot*tibiaFoot)/(2*r*thigh));
  const shinA = Math.atan2(x - thigh*Math.sin(thighA), y - thigh*Math.cos(thighA)) - Math.atan2(dx,dy);
  p.hip = thighA / rad;
  p.knee = (thighA - shinA) / rad;
  p.soleus = true;
}

export function constrainPose(ex, p, t) {
  if (!ex.constrained) return p;
  p.scene = ex.id;
  if (Number.isFinite(ex.lockFeetX)) p.lockFeetX = ex.lockFeetX;
  switch (ex.id) {
    case 'seated_calf_raise':
      seatedCalf(p);
      break;
    case 'seated_row':
      reach(p, v3(93 - 71*t, 40, -5), v3(-46, 30, 26));
      break;
    case 'cable_crunch': {
      // Both rope ends travel beside the temples. The elbow stays anterior.
      const a = (p.bodyTilt + p.spine + p.neck) * rad;
      const s = Math.sin(a), c = Math.cos(a);
      reach(p, v3(HEAD_OFFSET*s + 12*c, -HEAD_OFFSET*c + 12*s, -10), v3(c, s, 0.15));
      break;
    }
    case 'barbell_bench_press':
      reach(p, v3(24*(1-t), -17 - 78*t, 36), v3(24, 36, 36));
      break;
    case 'overhead_press': {
      // Clear the nose before bringing the bar back above the shoulders.
      const u = Math.max(0, (t - 0.38) / 0.62);
      const x = (21 + 3*Math.sin(Math.PI*t)) * (1 - u*u*(3 - 2*u));
      reach(p, v3(x, -4 - 97*t, 16), v3(21, 44, 18));
      break;
    }
    case 'lat_pulldown':
      reach(p, v3(26, -89 + 94*t, 42), v3(4, 44, 34));
      break;
    case 'bent_over_row':
      reach(p, v3(-18*t, 101 - 66*t, 16), v3(-44, -10, 17));
      break;
  }
  return p;
}
