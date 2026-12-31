import { stepSpring, roadInput, createBodyMotion, stepBodyMotion, SUSPENSION_TUNING } from '../src/suspension';
import { pingPong, walkPose, STRIDE_M, LEG_SWING_RAD, ARM_SWING_RAD, BOB_M } from '../src/npc';

let failed = 0;
const check = (ok: boolean, name: string, detail: string) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(54)} ${detail}`);
};
const fin = (x: number) => Number.isFinite(x);

// 1. Step response of one axis: settles to the target without ringing forever
{
  const s = { x: 0, v: 0 };
  let peak = 0;
  for (let i = 0; i < 6 * 60; i++) { stepSpring(s, 0.1, 1.25, 0.34, 1 / 60); peak = Math.max(peak, s.x); }
  const overshoot = (peak - 0.1) / 0.1;
  check(Math.abs(s.x - 0.1) < 1e-3 && Math.abs(s.v) < 1e-3, 'pitch step settles after 6 s', `x=${s.x.toFixed(5)} overshoot=${(overshoot * 100).toFixed(0)}%`);
}

// 2. Frame-rate independence: 10 s at 60, 144 and 30 fps give the same result
{
  const runAt = (fps: number) => {
    const m = createBodyMotion();
    const n = Math.round(10 * fps);
    for (let i = 0; i < n; i++) {
      const t = i / fps;
      const road = roadInput(t * 8, 'gravel', false, 8);
      stepBodyMotion(m, { pitch: 0.03 * Math.sin(t * 1.3), roll: 0.02 * Math.cos(t * 0.9), heave: road.z, heaveVel: road.dz }, 1, 1 / fps);
    }
    return m;
  };
  const a = runAt(60), b = runAt(144), c = runAt(30);
  const dif = Math.max(Math.abs(a.heave.x - b.heave.x), Math.abs(a.pitch.x - b.pitch.x), Math.abs(a.heave.x - c.heave.x));
  check(dif < 0.004, 'same result at 30, 60 and 144 fps (10 s)', `max diff=${dif.toExponential(2)} m/rad`);
}

// 3. Stability: huge and erratic inputs, including a 2-second hitch, never produce NaN or blow up
{
  const m = createBodyMotion();
  let maxAbs = 0;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < 20000; i++) {
    const dt = i === 5000 ? 2.0 : i % 3 === 0 ? 1 / 240 : 1 / 45;
    stepBodyMotion(m, { pitch: rnd() * 0.5, roll: rnd() * 0.5, heave: rnd() * 0.05, heaveVel: rnd() * 2 }, 1.5, dt);
    maxAbs = Math.max(maxAbs, Math.abs(m.heave.x), Math.abs(m.pitch.x), Math.abs(m.roll.x));
    if (!fin(m.heave.x) || !fin(m.pitch.x) || !fin(m.roll.x) || !fin(m.heave.v)) break;
  }
  check(fin(maxAbs) && maxAbs < 5, 'stable under erratic input and a 2 s hitch', `max |state|=${maxAbs.toFixed(3)}`);
  const z = { x: 0.2, v: 0.1 }; stepSpring(z, 0, 1.6, 0.28, 0); stepSpring(z, 0, 1.6, 0.28, -1);
  check(z.x === 0.2 && z.v === 0.1, 'zero or negative dt leaves state unchanged', `x=${z.x} v=${z.v}`);
}

// 4. Road input: zero at standstill, bounded, larger on rough surfaces, larger in potholes
{
  const still = roadInput(123.4, 'broken', true, 0);
  check(still.z === 0 && still.dz === 0, 'no road input when stationary', `z=${still.z} dz=${still.dz}`);
  let maxA = 0, maxG = 0, maxP = 0;
  for (let s = 0; s < 400; s += 0.05) {
    maxA = Math.max(maxA, Math.abs(roadInput(s, 'asphalt', false, 10).z));
    maxG = Math.max(maxG, Math.abs(roadInput(s, 'gravel', false, 10).z));
    maxP = Math.max(maxP, Math.abs(roadInput(s, 'gravel', true, 10).z));
  }
  check(maxA < 0.0035 && maxG < 0.011 && maxP > maxG * 2 && maxP < 0.011 * 2.6 + 1e-9, 'road amplitude: asphalt < gravel < pothole', `asphalt=${(maxA * 1000).toFixed(1)}mm gravel=${(maxG * 1000).toFixed(1)}mm pothole=${(maxP * 1000).toFixed(1)}mm`);
}

// 5. Body heave over gravel at 10 m/s stays small (a bus, not a trampoline)
{
  const m = createBodyMotion();
  let maxHeave = 0, maxRoad = 0;
  for (let i = 0; i < 60 * 40; i++) {
    const t = i / 60, s = 10 * t;
    const road = roadInput(s, 'gravel', false, 10);
    stepBodyMotion(m, { pitch: 0, roll: 0, heave: road.z, heaveVel: road.dz }, 1, 1 / 60);
    maxHeave = Math.max(maxHeave, Math.abs(m.heave.x));
    maxRoad = Math.max(maxRoad, Math.abs(road.z));
  }
  check(maxHeave < 0.05, 'gravel at 10 m/s: body heave under 5 cm', `body=${(maxHeave * 1000).toFixed(1)}mm road=${(maxRoad * 1000).toFixed(1)}mm`);
}

// 6. Stiffer upgrade moves less over the same bumps
{
  const amp = (stiff: number) => {
    const m = createBodyMotion();
    let mx = 0;
    for (let i = 0; i < 60 * 40; i++) {
      const road = roadInput(10 * (i / 60), 'broken', false, 10);
      stepBodyMotion(m, { pitch: 0, roll: 0, heave: road.z, heaveVel: road.dz }, stiff, 1 / 60);
      mx = Math.max(mx, Math.abs(m.heave.x));
    }
    return mx;
  };
  const soft = amp(1), stiff = amp(1.8);
  check(stiff < soft || Math.abs(stiff - soft) < 0.002, 'suspension upgrade reduces heave (or keeps it equal)', `level1=${(soft * 1000).toFixed(1)}mm upgraded=${(stiff * 1000).toFixed(1)}mm`);
  check(SUSPENSION_TUNING.heaveHz > 0, 'tuning constants present', `heaveHz=${SUSPENSION_TUNING.heaveHz}`);
}

// 7. Pacing: stays within range, turns at the ends, period is 4*range
{
  const R = 8;
  let inRange = true, turnsOk = true, prevOff = pingPong(0, R).offset, prevDir = pingPong(0, R).dir;
  let turns = 0;
  for (let d = 0; d < 200; d += 0.01) {
    const p = pingPong(d, R);
    if (Math.abs(p.offset) > R + 1e-9) inRange = false;
    if (p.dir !== prevDir) { turns++; if (Math.abs(Math.abs(p.offset) - R) > 0.02) turnsOk = false; prevDir = p.dir; }
    if (Math.abs(p.offset - prevOff) > 0.011) inRange = false; // continuous
    prevOff = p.offset;
  }
  const a = pingPong(3.7, R), b = pingPong(3.7 + 4 * R, R);
  check(inRange && turnsOk && turns >= 12, 'pacing: bounded, continuous, turns at the ends', `turns=${turns} in 200 m`);
  check(Math.abs(a.offset - b.offset) < 1e-9 && a.dir === b.dir, 'pacing: period is 4 x range', `${a.offset.toFixed(3)} == ${b.offset.toFixed(3)}`);
}

// 8. Walk cycle: still at rest, bounded swing, arms opposite legs
{
  const rest = walkPose(0);
  check(rest.legSwing === 0 && rest.armSwing === 0 && rest.bob === 0, 'standing pose is neutral at distance 0', `leg=${rest.legSwing}`);
  let maxLeg = 0, maxArm = 0, maxBob = 0, oppose = true;
  for (let d = 0; d < 10; d += 0.01) {
    const p = walkPose(d);
    maxLeg = Math.max(maxLeg, Math.abs(p.legSwing));
    maxArm = Math.max(maxArm, Math.abs(p.armSwing));
    maxBob = Math.max(maxBob, p.bob);
    if (Math.sign(p.legSwing) * Math.sign(p.armSwing) > 0 && Math.abs(p.legSwing) > 1e-6) oppose = false;
  }
  check(maxLeg <= LEG_SWING_RAD + 1e-9 && maxArm <= ARM_SWING_RAD + 1e-9 && maxBob <= BOB_M + 1e-9, 'walk swing stays within the set amplitudes', `leg=${maxLeg.toFixed(2)} arm=${maxArm.toFixed(2)} bob=${(maxBob * 1000).toFixed(0)}mm`);
  check(oppose && walkPose(STRIDE_M / 4).legSwing > 0.4, 'arms swing opposite the legs', `peak leg=${walkPose(STRIDE_M / 4).legSwing.toFixed(3)}`);
}

console.log(failed === 0 ? '\nALL MOTION CHECKS PASSED' : `\n${failed} CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
