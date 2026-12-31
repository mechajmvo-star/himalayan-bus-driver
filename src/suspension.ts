/**
 * Bus body suspension: damped springs for heave (bounce over bumps), pitch (squat and dive)
 * and roll (lean in corners). Visual response only; the Rapier chassis is unchanged.
 *
 * Pure math, with no three.js or Rapier imports, so it can be unit-tested in Node.
 *
 * Each axis is a damped second-order system pulled toward a target:
 *   x'' = w^2 (target - x) + 2 z w (targetVel - x')
 * with w = 2*pi*hz and z the damping ratio. It is integrated in small sub-steps, so it stays
 * stable at any frame rate.
 */

export interface SpringAxis {
  x: number;
  v: number;
}

export interface SuspensionTuning {
  heaveHz: number;
  pitchHz: number;
  rollHz: number;
  heaveZeta: number;
  pitchZeta: number;
  rollZeta: number;
}

/** Light, soft coach springs: a bus rocks slowly and settles without ringing. */
export const SUSPENSION_TUNING: SuspensionTuning = {
  heaveHz: 1.6,
  pitchHz: 1.25,
  rollHz: 1.1,
  heaveZeta: 0.28,
  pitchZeta: 0.34,
  rollZeta: 0.42,
};

const MAX_SUBSTEP_S = 1 / 120; // keeps w*h well below the stability limit for hz up to ~6
const MAX_FRAME_S = 0.1; // never integrate more than 100 ms in one call (tab switches, hitches)

/** Advance one damped axis toward `target` (with optional target velocity) by dt seconds. */
export function stepSpring(
  s: SpringAxis,
  target: number,
  hz: number,
  zeta: number,
  dt: number,
  targetVel = 0
): void {
  if (!(dt > 0)) return;
  const w = 2 * Math.PI * hz;
  const w2 = w * w;
  const c = 2 * zeta * w;
  let remaining = Math.min(dt, MAX_FRAME_S);
  while (remaining > 1e-9) {
    const h = Math.min(MAX_SUBSTEP_S, remaining);
    const a = w2 * (target - s.x) + c * (targetVel - s.v);
    s.v += a * h; // semi-implicit Euler: velocity first, then position
    s.x += s.v * h;
    remaining -= h;
  }
}

/** Surface roughness in metres of bump amplitude (typical 1-sigma). Unknown surfaces get a mild value. */
export const ROAD_ROUGHNESS_M: Record<string, number> = {
  asphalt: 0.0035,
  bridge: 0.0025,
  gravel: 0.011,
  broken: 0.018,
  mud: 0.014,
  snow: 0.008,
  water: 0.012,
};

/** Speed at which the road input reaches full strength (below this the bus is nearly stationary). */
const FULL_INPUT_SPEED_MS = 2.5;

/**
 * Deterministic road height profile at route distance s (metres).
 * Three incommensurate sine waves give bumps that do not repeat in a visible pattern.
 * Returns the road height and its rate of change for the damper (already scaled by speed).
 */
export function roadInput(
  s: number,
  surface: string,
  inPothole: boolean,
  speedMs: number
): { z: number; dz: number } {
  const base = ROAD_ROUGHNESS_M[surface] ?? 0.01;
  const amp = base * (inPothole ? 2.6 : 1);
  const k = Math.min(1, Math.max(0, speedMs / FULL_INPUT_SPEED_MS));
  const a1 = 0.55, f1 = 0.91, p1 = 0.0;
  const a2 = 0.3, f2 = 2.37, p2 = 1.3;
  const a3 = 0.15, f3 = 5.93, p3 = 0.4;
  const z = amp * (a1 * Math.sin(s * f1 + p1) + a2 * Math.sin(s * f2 + p2) + a3 * Math.sin(s * f3 + p3));
  // d/ds of the profile, times the speed the bus moves along s
  const dzds = amp * (a1 * f1 * Math.cos(s * f1 + p1) + a2 * f2 * Math.cos(s * f2 + p2) + a3 * f3 * Math.cos(s * f3 + p3));
  return { z: z * k, dz: dzds * speedMs * k };
}

export interface BodyMotion {
  heave: SpringAxis;
  pitch: SpringAxis;
  roll: SpringAxis;
}

export function createBodyMotion(): BodyMotion {
  return { heave: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, roll: { x: 0, v: 0 } };
}

export interface BodyMotionTargets {
  pitch: number;
  roll: number;
  heave: number;
  heaveVel: number;
}

/**
 * Step all three body springs. `stiffness` (>= 1) comes from the suspension upgrade level:
 * higher levels are a little stiffer, so the body moves less for the same bump.
 */
export function stepBodyMotion(
  m: BodyMotion,
  t: BodyMotionTargets,
  stiffness: number,
  dt: number,
  tuning: SuspensionTuning = SUSPENSION_TUNING
): void {
  const st = Math.sqrt(Math.max(0.5, stiffness));
  stepSpring(m.heave, t.heave, tuning.heaveHz * st, tuning.heaveZeta, dt, t.heaveVel);
  stepSpring(m.pitch, t.pitch, tuning.pitchHz * st, tuning.pitchZeta, dt);
  stepSpring(m.roll, t.roll, tuning.rollHz * st, tuning.rollZeta, dt);
}
