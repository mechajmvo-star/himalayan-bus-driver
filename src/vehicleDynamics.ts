/**
 * Pure vehicle-dynamics helpers for the Himalayan bus model.
 *
 * Everything in this file is plain math (no three.js, no Rapier), so the
 * numbers can be checked in Node without a browser. busPhysics.ts calls these
 * helpers every simulation step.
 *
 * Units are SI throughout: metres, seconds, kilograms, m/s and m/s².
 */

export const GRAVITY = 9.81;

/** Front-to-rear axle distance of a full-size Nepali highway bus (m). */
export const WHEELBASE_M = 5.2;

/** Maximum road-wheel steering angle (rad, about 30°). Gives a turning radius near 9 m. */
export const MAX_WHEEL_ANGLE_RAD = 0.52;

/**
 * Understeer gradient K in the steady-state turn equation r = v·δ / (L + K·v²) (s²/m).
 * A heavy, high-centre-of-gravity bus understeers more as speed rises.
 */
export const UNDERSTEER_K = 0.002;

/** Peak tyre friction on dry asphalt (μ). */
export const DRY_TYRE_MU = 0.8;

/**
 * Rollover threshold for a high, loaded bus, in g. A bus tips well before its
 * tyres start to slide, so this limit is the one that matters on hairpins.
 */
export const ROLLOVER_LAT_G = 0.42;

/** Peak service-brake deceleration on dry asphalt (m/s²). Air-braked buses manage about 5. */
export const DRY_SERVICE_DECEL = 5.2;

/** Average passenger mass including a bag (kg). */
export const PASSENGER_MASS_KG = 70;

/** Luggage carried on the roof rack (kg). */
export const ROOF_LUGGAGE_KG = 90;

/**
 * Drive-force scale. Longitudinal acceleration = torque × gear factor × torque
 * factor × this scale ÷ loaded mass. Calibrated so a loaded 9.2 t bus reaches
 * roughly 2.7 m/s² in 1st gear, about half of the previous arcade value.
 */
export const DRIVE_FORCE_SCALE = 14.0; // stronger acceleration (+22%)

/**
 * Aerodynamic drag per unit mass (m⁻¹): decel = AERO_DRAG_K · v².
 * Derived from ½·ρ·Cd·A ÷ m for a bus (Cd·A ≈ 5.2 m², m ≈ 9.2 t).
 */
export const AERO_DRAG_K = 0.00045;

/** Engine-braking decel per gear (index = gear, m/s²) at reference rpm. Gear 1 is strongest. */
const ENGINE_BRAKE_BY_GEAR = [0, 1.35, 1.05, 0.78, 0.55, 0.38, 0.26];

/**
 * Normalised diesel torque curve, peak = 1.0 at about 1,500 rpm. Shape of a
 * bus-spec diesel: a broad plateau from 1,200 to 1,800 rpm that falls away
 * toward the 3,250 rpm limit.
 */
const DIESEL_TORQUE_CURVE: ReadonlyArray<readonly [number, number]> = [
  [600, 0.42],
  [800, 0.62],
  [1000, 0.8],
  [1200, 0.92],
  [1500, 1.0],
  [1800, 0.98],
  [2100, 0.93],
  [2400, 0.84],
  [2700, 0.72],
  [3000, 0.56],
  [3300, 0.36],
];

/** Scales the normalised curve so average output matches the earlier tuning. */
const DIESEL_PEAK_FACTOR = 1.12;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Torque multiplier for a diesel engine at the given crankshaft rpm. */
export function dieselTorqueFactor(rpm: number): number {
  const c = DIESEL_TORQUE_CURVE;
  if (rpm <= c[0][0]) return c[0][1] * DIESEL_PEAK_FACTOR;
  for (let i = 1; i < c.length; i++) {
    if (rpm <= c[i][0]) {
      const [r0, f0] = c[i - 1];
      const [r1, f1] = c[i];
      const k = (rpm - r0) / (r1 - r0);
      return (f0 + (f1 - f0) * k) * DIESEL_PEAK_FACTOR;
    }
  }
  return c[c.length - 1][1] * DIESEL_PEAK_FACTOR;
}

/** Total mass with the current passengers and roof luggage (kg). */
export function loadedMassKg(baseMassKg: number, passengers: number): number {
  return baseMassKg + Math.max(0, passengers) * PASSENGER_MASS_KG + ROOF_LUGGAGE_KG;
}

/** Peak lateral acceleration the tyres can hold before sliding (m/s²). */
export function tyreLateralLimit(totalGrip: number): number {
  return DRY_TYRE_MU * GRAVITY * clamp(totalGrip, 0.2, 1.28);
}

/** Lateral acceleration at which a loaded bus starts to roll over (m/s²). */
export function rolloverLateralLimit(): number {
  return ROLLOVER_LAT_G * GRAVITY;
}

/**
 * Steady-state yaw rate (rad/s) for a road-wheel angle at a signed forward
 * speed. Uses the understeer form r = v·tan(δ) / (L + K·v²), so yaw rate is
 * proportional to speed at low speed and flattens out at speed.
 */
export function bicycleYawRate(forwardSpeed: number, wheelAngle: number, understeerK = UNDERSTEER_K): number {
  const v = forwardSpeed;
  return (v * Math.tan(wheelAngle)) / (WHEELBASE_M + understeerK * v * v);
}

/**
 * Caps yaw so the lateral acceleration stays under maxLateralAccel. Above the
 * cap the bus cannot turn as sharply as the wheels ask, so it runs wide.
 */
export function limitYawToLateralAccel(
  yawRate: number,
  speed: number,
  maxLateralAccel: number
): { yawRate: number; limited: boolean } {
  const aLat = Math.abs(speed * yawRate);
  if (aLat <= maxLateralAccel || Math.abs(speed) < 0.5) return { yawRate, limited: false };
  return { yawRate: yawRate * (maxLateralAccel / aLat), limited: true };
}

/**
 * Service-brake decel magnitude (m/s²). The pedal is progressive, so the first
 * part of travel is gentle. Heavier loads brake a little less well (air brakes
 * are load-sensed, so the effect is small).
 */
export function serviceBrakeDecel(brakeInput: number, totalGrip: number, brakeEff: number, massRatio: number): number {
  const pedal = Math.pow(clamp(brakeInput, 0, 1), 1.2);
  const grip = clamp(totalGrip, 0.2, 1.0);
  return DRY_SERVICE_DECEL * pedal * grip * brakeEff * Math.pow(clamp(massRatio, 0.5, 1.2), 0.35);
}

/** Engine-braking decel magnitude (m/s²) when the throttle is closed in gear. */
export function engineBrakeDecel(gear: number, rpm: number, isElectric: boolean): number {
  const g = Math.min(6, Math.max(0, Math.round(gear)));
  if (g === 0) return 0;
  const rpmFactor = clamp((rpm - 700) / 1300, 0.35, 1.25);
  return ENGINE_BRAKE_BY_GEAR[g] * rpmFactor * (isElectric ? 1.2 : 1.0);
}

/** Drive acceleration magnitude (m/s²) from engine torque through the gear ratio. */
export function driveAccelMagnitude(p: {
  maxTorque: number;
  engineUpgradeMult: number;
  torqueFactor: number;
  engineEff: number;
  uphillPenalty: number;
  clutchEngage: number;
  gearRatio: number;
  loadedMass: number;
}): number {
  const effectiveRatio = Math.pow(Math.abs(p.gearRatio), 0.72);
  return (
    (p.maxTorque * p.engineUpgradeMult * p.torqueFactor * p.engineEff * p.uphillPenalty * p.clutchEngage * effectiveRatio * DRIVE_FORCE_SCALE) /
    Math.max(1, p.loadedMass)
  );
}

/** Gravity component along the road (m/s²). Positive grade is uphill, so the result is negative. */
export function gradeAccel(gradeDeg: number): number {
  return -GRAVITY * Math.sin((gradeDeg * Math.PI) / 180);
}

/** Aerodynamic drag decel opposing forward motion (m/s²). */
export function aeroDragAccel(forwardSpeed: number): number {
  return -Math.sign(forwardSpeed) * forwardSpeed * forwardSpeed * AERO_DRAG_K;
}
