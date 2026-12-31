/**
 * Roadside villager motion: pacing back and forth along the road shoulder with a simple walk cycle.
 * Pure math, with no three.js imports, so it can be unit-tested in Node.
 */

/** Distance covered by one full stride cycle (two steps), metres. */
export const STRIDE_M = 1.4;
/** Hip and shoulder swing amplitudes at full walk, radians. */
export const LEG_SWING_RAD = 0.42;
export const ARM_SWING_RAD = 0.3;
/** Vertical bob of the body at each step, metres. */
export const BOB_M = 0.035;

/**
 * Position along a segment of half-length `range` after walking `distance` metres.
 * Walks from -range to +range, turns, walks back, and repeats. `dir` is the walking direction.
 */
export function pingPong(distance: number, range: number): { offset: number; dir: 1 | -1 } {
  if (!(range > 0)) return { offset: 0, dir: 1 };
  const period = 4 * range;
  const d = ((distance % period) + period) % period;
  if (d < 2 * range) return { offset: -range + d, dir: 1 };
  return { offset: range - (d - 2 * range), dir: -1 };
}

export interface WalkPose {
  /** Left hip swing, radians. The right leg swings the opposite way. */
  legSwing: number;
  /** Left shoulder swing, radians. Arms swing opposite to the legs on the same side. */
  armSwing: number;
  /** Body height offset, metres (non-negative, two bobs per stride). */
  bob: number;
}

/** Walk-cycle pose for a distance walked (metres). Standing still gives a zero pose. */
export function walkPose(distance: number): WalkPose {
  const phase = (distance / STRIDE_M) * 2 * Math.PI;
  const s = Math.sin(phase);
  return {
    legSwing: s * LEG_SWING_RAD,
    armSwing: -s * ARM_SWING_RAD,
    bob: Math.abs(s) * BOB_M,
  };
}
