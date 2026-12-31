// Numeric check of the bus dynamics helpers, using the same gearbox logic
// and force terms as busPhysics.ts (auto mode, asphalt, flat unless stated).
import {
  GRAVITY,
  aeroDragAccel,
  bicycleYawRate,
  dieselTorqueFactor,
  driveAccelMagnitude,
  engineBrakeDecel,
  gradeAccel,
  limitYawToLateralAccel,
  loadedMassKg,
  MAX_WHEEL_ANGLE_RAD,
  rolloverLateralLimit,
  serviceBrakeDecel,
  tyreLateralLimit,
} from '../src/vehicleDynamics';

const GEAR_RATIOS: Record<number, number> = { 1: 4.5, 2: 2.85, 3: 1.92, 4: 1.38, 5: 1.04, 6: 0.82 };
const GEAR_MAX_FRAC: Record<number, number> = { 1: 0.22, 2: 0.38, 3: 0.56, 4: 0.74, 5: 0.89, 6: 1.04 };

type Bus = { name: string; massKg: number; maxTorque: number; maxSpeedKmh: number };
const LOCAL: Bus = { name: 'Local (9.2 t, 640 Nm)', massKg: 9200, maxTorque: 640, maxSpeedKmh: 82 };
const WORKHORSE: Bus = { name: 'Sagarmatha (10.2 t, 760 Nm)', massKg: 10200, maxTorque: 760, maxSpeedKmh: 86 };

interface RunOpts {
  bus: Bus;
  passengers: number;
  gradeDeg?: number;
  throttle?: number;
  brake?: number;
  v0?: number; // m/s
  seconds: number;
  stopAtZero?: boolean;
  grip?: number;
}

function run(o: RunOpts) {
  const grade = o.gradeDeg ?? 0;
  const grip = o.grip ?? 1.02;
  const throttle = o.throttle ?? 1;
  const brake = o.brake ?? 0;
  const loadedMass = loadedMassKg(o.bus.massKg, o.passengers);
  const massRatio = o.bus.massKg / loadedMass;
  const rollCoeff = 0.075;
  let v = o.v0 ?? 0;
  let gear = 1;
  let t = 0;
  let dist = 0;
  const dt = 0.01;
  const marks: Record<string, number> = {};
  let maxV = 0;
  while (t < o.seconds) {
    const speedKmh = Math.abs(v) * 3.6;
    const gearTopKmh = o.bus.maxSpeedKmh * (GEAR_MAX_FRAC[gear] ?? 1);
    const speedRatio = gearTopKmh > 0 ? Math.abs(v) / (gearTopKmh / 3.6) : 0;
    const rpm = 780 + speedRatio * 2280 + throttle * 260 + Math.max(0, grade) * throttle * 42;
    // Auto gearbox, same rules as busPhysics.ts
    const upRpm = grade > 4.5 ? 2750 : 2420;
    const downRpm = grade > 4.0 ? 1480 : 1180;
    if ((rpm > upRpm || speedKmh > gearTopKmh * 0.92) && gear < 6 && grade < 7.5) gear++;
    else if ((rpm < downRpm || (grade > 5.5 && speedKmh < gearTopKmh * 0.48)) && gear > 1) gear--;
    const rpmNow = Math.min(3250, Math.max(720, rpm));

    const gearRatio = GEAR_RATIOS[gear];
    const gearTopMs = (o.bus.maxSpeedKmh / 3.6) * (GEAR_MAX_FRAC[gear] ?? 1);
    const gearSpeedCap = Math.min(o.bus.maxSpeedKmh / 3.6, gearTopMs * 1.05);
    const uphillPenalty =
      grade > 3.2 && gear >= 3 ? Math.max(0.32, 1 - (grade - 3.2) * 0.072 * (gear - 2)) : 1.0;
    const revTaper =
      Math.abs(v) > gearSpeedCap * 0.88
        ? Math.max(0, Math.min(1, (gearSpeedCap - Math.abs(v)) / (gearSpeedCap * 0.14)))
        : 1.0;

    let accel = 0;
    if (throttle > 0.02) {
      const raw = driveAccelMagnitude({
        maxTorque: o.bus.maxTorque,
        engineUpgradeMult: 1,
        torqueFactor: dieselTorqueFactor(rpmNow),
        engineEff: 1,
        uphillPenalty,
        clutchEngage: 1,
        gearRatio,
        loadedMass,
      });
      accel += throttle * raw * revTaper * Math.min(1.08, grip * 1.08);
    }
    if (brake > 0.02) {
      if (Math.abs(v) > 0.08) accel -= Math.sign(v) * serviceBrakeDecel(brake, grip, 1, massRatio);
      else accel -= v * 6 * brake;
    }
    if (throttle < 0.05 && v > 3.0) accel -= engineBrakeDecel(gear, rpmNow, false);
    accel += gradeAccel(grade);
    accel += aeroDragAccel(v);
    accel += -Math.sign(v) * Math.min(Math.abs(v) * 1.5, 1.0) * rollCoeff;

    v += accel * dt;
    if (o.stopAtZero && v < 0.02 && brake > 0) {
      v = 0;
      marks.stoppedAt = t;
      break;
    }
    dist += v * dt;
    t += dt;
    maxV = Math.max(maxV, v);
    if (marks.kmh40 === undefined && v * 3.6 >= 40) marks.kmh40 = t;
    if (marks.kmh60 === undefined && v * 3.6 >= 60) marks.kmh60 = t;
  }
  return { v, t, dist, maxKmh: maxV * 3.6, gear, marks };
}

const fmt = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : 'n/a');
let failures = 0;
function check(label: string, value: string, ok: boolean) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label.padEnd(58)} ${value}`);
  if (!ok) failures++;
}

console.log('--- Acceleration (flat, 20 passengers, full throttle)');
for (const bus of [LOCAL, WORKHORSE]) {
  const r = run({ bus, passengers: 20, seconds: 90 });
  const t40 = r.marks.kmh40 ?? NaN;
  const t60 = r.marks.kmh60 ?? NaN;
  check(`${bus.name}: 0-40 km/h`, `${fmt(t40)} s`, t40 >= 8 && t40 <= 16);
  check(`${bus.name}: 0-60 km/h`, `${fmt(t60)} s`, t60 >= 15 && t60 <= 26);
  check(`${bus.name}: top speed on flat (90 s)`, `${fmt(r.maxKmh, 0)} km/h`, r.maxKmh >= 72 && r.maxKmh <= 92);
}

console.log('--- Load effect (local bus, 0-40 km/h)');
const empty = run({ bus: LOCAL, passengers: 0, seconds: 90 });
const full = run({ bus: LOCAL, passengers: 28, seconds: 90 });
const tEmpty = empty.marks.kmh40 ?? NaN;
const tFull = full.marks.kmh40 ?? NaN;
check('full bus slower than empty bus (0-40 km/h)', `${fmt(tEmpty)} s empty vs ${fmt(tFull)} s full`, tFull > tEmpty + 0.8);

console.log('--- Hill climbing (full throttle, 20 passengers, 60 s from 5 km/h)');
function climbs(grade: number, bus: Bus, passengers: number) {
  const r = run({ bus, passengers, gradeDeg: grade, v0: 5 / 3.6, seconds: 60 });
  return r.v * 3.6 > 4 && r.v > 0;
}
for (const pct of [8, 10, 12, 14]) {
  const deg = (Math.atan(pct / 100) * 180) / Math.PI;
  const r = run({ bus: LOCAL, passengers: 20, gradeDeg: deg, v0: 5 / 3.6, seconds: 60 });
  console.log(`      ${pct}% grade: ${(r.v * 3.6).toFixed(1)} km/h after 60 s, gear ${r.gear} (local bus, 20 pax)`);
}
{
  const deg12 = (Math.atan(0.12) * 180) / Math.PI;
  const deg10 = (Math.atan(0.10) * 180) / Math.PI;
  const c10 = run({ bus: LOCAL, passengers: 20, gradeDeg: deg10, v0: 5 / 3.6, seconds: 60 });
  check('10% grade sustainable with 20 passengers', `${fmt(c10.v * 3.6, 1)} km/h after 60 s in gear ${c10.gear}`, c10.v * 3.6 >= 8);
  const c12 = run({ bus: LOCAL, passengers: 28, gradeDeg: deg12, v0: 5 / 3.6, seconds: 60 });
  check('12% grade with full bus (28 pax) still moves', `${fmt(c12.v * 3.6, 1)} km/h after 60 s`, c12.v * 3.6 >= 3);
}

console.log('--- Braking (flat, dry asphalt, full pedal, 20 passengers)');
for (const kmh of [40, 60]) {
  const r = run({ bus: LOCAL, passengers: 20, v0: kmh / 3.6, brake: 1, throttle: 0, seconds: 60, stopAtZero: true });
  check(`stop from ${kmh} km/h`, `${fmt(r.dist)} m in ${fmt(r.t)} s`, r.dist > (kmh === 40 ? 9 : 20) && r.dist < (kmh === 40 ? 16 : 32));
}

console.log('--- Steering limits (dry asphalt)');
const latDry = Math.min(tyreLateralLimit(1.02), rolloverLateralLimit());
console.log(`      rollover limit ${fmt(rolloverLateralLimit(), 2)} m/s², tyre limit ${fmt(tyreLateralLimit(1.02), 2)} m/s², used ${fmt(latDry, 2)} m/s²`);
for (const R of [10, 15, 25, 40]) {
  const vMax = Math.sqrt(latDry * R);
  check(`hairpin radius ${R} m: max speed`, `${fmt(vMax * 3.6, 0)} km/h`, vMax * 3.6 >= 10 && vMax * 3.6 <= 60);
}
// Minimum turning radius at full lock, low speed (should be near 9 m)
const minR = (5.2 + 0.002 * 4) / Math.tan(MAX_WHEEL_ANGLE_RAD);
check('minimum turning radius at full lock', `${fmt(minR)} m`, minR > 8 && minR < 11);
// Understeer: at 80 km/h the bus turns wider than the kinematic radius
const v80 = 80 / 3.6;
const yaw80 = bicycleYawRate(v80, 0.2);
const kin = v80 / ((v80 * Math.tan(0.2)) / 5.2 || 1);
const actual = v80 / yaw80;
check('understeer at 80 km/h widens the turn', `${fmt(actual)} m vs ${fmt(kin)} m kinematic`, actual > kin * 1.05);
// Lateral cap engages on a sharp corner at speed
const capped = limitYawToLateralAccel(bicycleYawRate(15, 0.52), 15, latDry);
check('yaw is capped on a sharp corner at 54 km/h', `limited=${capped.limited}`, capped.limited === true);

console.log('--- Grade gravity sanity');
check('10% grade gravity component', `${fmt(-gradeAccel((Math.atan(0.1) * 180) / Math.PI), 2)} m/s² (≈ g·0.0995)`, Math.abs(-gradeAccel((Math.atan(0.1) * 180) / Math.PI) - GRAVITY * 0.0995) < 0.02);

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
