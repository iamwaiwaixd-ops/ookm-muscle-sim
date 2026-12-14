/**
 * Simplified 3D shoulder / arm kinematics in the TRUNK frame (teaching model).
 *
 * Trunk frame axes (near-side arm):
 *   x = anterior (front of chest), y = up (along trunk toward head), z = lateral (toward the side / viewer)
 *
 * Pose parameters:
 *   shoulder (E): elevation angle of the humerus away from "hanging down" (0 = arm at side, 90 = horizontal, 180 = overhead).
 *                 Negative E = extension behind the trunk (only meaningful with plane ~ 0).
 *   plane    (P): plane of elevation / horizontal angle. 0 = straight forward (sagittal flexion),
 *                 90 = out to the side (frontal-plane abduction), >90 = behind the frontal plane (horizontal abduction),
 *                 negative = across the body (horizontal adduction past midline).
 *   rot      (R): humeral twist that sets which way the elbow bends the forearm.
 *                 0 = forearm folds toward the head when arm is out to the side (externally rotated, e.g. face pull end)
 *                 90 = forearm folds toward the front when arm is out to the side (e.g. bench press, fly "hug").
 *                 With the arm at the side or in pure sagittal flexion, R = 0 reproduces the classic side-view curl.
 *   elbow       : elbow flexion (0 = straight).
 *
 * Side view = orthographic projection onto the (x, y) plane, so a limb pointing along z (toward the viewer)
 * is automatically foreshortened.
 */

const DEG = Math.PI / 180;

export const ARM_CM = { upper: 30, fore: 26 };

export const v3 = (x, y, z) => ({ x, y, z });
export const add3 = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub3 = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale3 = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot3 = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross3 = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const len3 = (a) => Math.hypot(a.x, a.y, a.z);
export const dist3 = (a, b) => len3(sub3(a, b));

/**
 * Compute arm unit vectors and joint positions (cm, shoulder joint at origin) in the trunk frame.
 */
export function armFrame(pose) {
  const E = (pose.shoulder || 0) * DEG;
  const P = (pose.plane || 0) * DEG;
  const R = (pose.rot || 0) * DEG;
  const el = (pose.elbow || 0) * DEG;

  const sE = Math.sin(E);
  const cE = Math.cos(E);
  const sP = Math.sin(P);
  const cP = Math.cos(P);

  // Humerus direction
  const d = v3(sE * cP, -cE, sE * sP);
  // Untwisted "anterior surface" direction of the humerus (perpendicular to d)
  const b0 = v3(cE * cP, sE, cE * sP);
  // Twist about the humerus
  const c = cross3(b0, d);
  const cR = Math.cos(R);
  const sR = Math.sin(R);
  const b = v3(b0.x * cR + c.x * sR, b0.y * cR + c.y * sR, b0.z * cR + c.z * sR);
  // Forearm direction
  const f = v3(
    Math.cos(el) * d.x + Math.sin(el) * b.x,
    Math.cos(el) * d.y + Math.sin(el) * b.y,
    Math.cos(el) * d.z + Math.sin(el) * b.z
  );

  const elbow = scale3(d, ARM_CM.upper);
  const wrist = add3(elbow, scale3(f, ARM_CM.fore));

  return { d, b0, b, f, elbow, wrist };
}

/** Horizontal angle of the humerus in the trunk's transverse plane (0 = forward, 90 = side). */
export function horizontalAngleDeg(F) {
  return Math.atan2(F.d.z, F.d.x) / DEG;
}

/** Frontal-plane abduction angle (0 = arm down at side, 90 = horizontal out to side). */
export function frontalAbductionDeg(F) {
  return Math.atan2(F.d.z, -F.d.y) / DEG;
}
