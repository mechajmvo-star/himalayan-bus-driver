import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import type { BusSpec, BusTelemetry, BusUpgradeState, TransmissionMode, WeatherType } from './types';
import type { NepalWorld } from './world';
import {
  MAX_WHEEL_ANGLE_RAD,
  GRAVITY,
  aeroDragAccel,
  bicycleYawRate,
  dieselTorqueFactor,
  driveAccelMagnitude,
  engineBrakeDecel,
  gradeAccel,
  limitYawToLateralAccel,
  loadedMassKg,
  rolloverLateralLimit,
  serviceBrakeDecel,
  tyreLateralLimit,
} from './vehicleDynamics';
import { createBodyMotion, roadInput, stepBodyMotion, type BodyMotion } from './suspension';

export interface BusInputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1 (right = -1, left = +1 in Three.js yaw)
  clutch: number; // 0..1
  handbrake: boolean;
}

const GEAR_RATIOS: Record<number, number> = {
  [-1]: -3.6,
  0: 0,
  1: 4.5,
  2: 2.85,
  3: 1.92,
  4: 1.38,
  5: 1.04,
  6: 0.82,
};

// Realistic speed ceiling per gear (fraction of bus top speed)
const GEAR_MAX_FRAC: Record<number, number> = {
  [-1]: 0.24,
  0: 0,
  1: 0.22,
  2: 0.38,
  3: 0.56,
  4: 0.74,
  5: 0.89,
  6: 1.04,
};

export type ShiftResult = 'ok' | 'needClutch' | 'badShift' | 'limit';

export class BusController {
  readonly meshRoot = new THREE.Group();
  readonly body: RAPIER_NS.RigidBody;
  readonly collider: RAPIER_NS.Collider;

  readonly spec: BusSpec;
  private upgrades: BusUpgradeState;
  private rapierWorld: RAPIER_NS.World;
  private RAPIER: typeof RAPIER_NS;

  // Articulated GLB parts
  private wheelSpinPivots: THREE.Object3D[] = [];
  private frontWheelSteerPivots: THREE.Object3D[] = [];
  private steeringWheelSpin: THREE.Object3D | null = null;
  private gearStickPivot: THREE.Object3D | null = null;
  private doorPivot: THREE.Object3D | null = null;
  private wiperL: THREE.Object3D | null = null;
  private wiperR: THREE.Object3D | null = null;
  private seatedPax: THREE.Object3D[] = [];
  private headlightMeshes: THREE.Mesh[] = [];
  private brakeLightMeshes: THREE.Mesh[] = [];
  private reverseLightMeshes: THREE.Mesh[] = [];
  private indicatorLeftMeshes: THREE.Mesh[] = [];
  private indicatorRightMeshes: THREE.Mesh[] = [];
  private paintMaterials: THREE.MeshStandardMaterial[] = [];
  private trimMaterials: THREE.MeshStandardMaterial[] = [];

  // Live 3D Cockpit Instrument Cluster CanvasTexture
  private dashCanvas: HTMLCanvasElement;
  private dashCtx: CanvasRenderingContext2D;
  private dashTexture: THREE.CanvasTexture;
  private dashTimer = 0;

  // Headlight SpotLights (always visible=true, intensity toggled -> zero shader recompiles!)
  private headSpotL: THREE.SpotLight;
  private headSpotR: THREE.SpotLight;

  // Dynamic simulation state
  gear = 1;
  rpm = 750;
  fuel = 100;
  engineTemp = 78;
  brakeTemp = 45;
  damage = 0;
  handbrake = false;
  doorOpen = false;
  headlights = false;
  wipersManual = false;
  indicatorLeft = false;
  indicatorRight = false;
  passengers = 8;
  satisfaction = 92;
  tripFareEarned = 0;
  stopsCompleted = 0;
  distanceTraveledM = 0;

  private wheelSpin = 0;
  private doorAngle = 0;
  private wiperPhase = 0;
  private smoothSteer = 0;
  private wheelAngleRad = 0; // road-wheel angle from the steering model (drives visuals)
  private lastLateralAccel = 0; // m/s², used for body lean
  private gearStickX = 0;
  private gearStickZ = 0;
  private blinkTimer = 0;
  private prevSpeedKmh = 0;
  private prevForwardSpeed = 0;
  private prevBrakeHeld = false;
  private lastPos = new THREE.Vector3();
  private complaintCooldown = 0;
  private engineVibTime = 0;
  engineVibrationY = 0;
  cockpitPitchOffset = 0; // spring-damped accel squat / braking dive (camera offset units)
  cockpitRollOffset = 0; // spring-damped turning head lean (camera up-vector tilt)
  cockpitHeaveOffset = 0; // spring-damped bounce over bumps (metres)
  private bodyMotion: BodyMotion = createBodyMotion();
  lastRouteS = 0;
  lastLateralOffset = 0;

  constructor(
    scene: THREE.Scene,
    RAPIER: typeof RAPIER_NS,
    rapierWorld: RAPIER_NS.World,
    busGltfScene: THREE.Group,
    spec: BusSpec,
    upgrades: BusUpgradeState,
    spawnPos: THREE.Vector3,
    spawnYaw: number
  ) {
    this.RAPIER = RAPIER;
    this.rapierWorld = rapierWorld;
    this.spec = spec;
    this.upgrades = upgrades;

    // Live 3D Cockpit Dashboard Canvas
    this.dashCanvas = document.createElement('canvas');
    this.dashCanvas.width = 512;
    this.dashCanvas.height = 160;
    this.dashCtx = this.dashCanvas.getContext('2d')!;
    this.dashTexture = new THREE.CanvasTexture(this.dashCanvas);
    this.dashTexture.colorSpace = THREE.SRGBColorSpace;

    const model = busGltfScene.clone(true);
    model.scale.set(spec.scale[0], spec.scale[1], spec.scale[2]);
    model.position.y = -1.15;

    model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material instanceof THREE.MeshStandardMaterial) {
          obj.material = obj.material.clone();
          const mName = obj.material.name;
          if (mName === 'BusPaint') this.paintMaterials.push(obj.material);
          if (mName === 'BusTrim') this.trimMaterials.push(obj.material);
          if (obj.name === 'DashScreen') {
            obj.material.map = this.dashTexture;
            obj.material.emissiveMap = this.dashTexture;
            obj.material.emissive.set('#ffffff');
            obj.material.emissiveIntensity = 0.95;
            obj.material.roughness = 0.2;
            obj.material.needsUpdate = true;
          }
        }
      }
      if (obj.name === 'RoofRackGroup') obj.visible = spec.roofStyle === 'rack';
      if (obj.name === 'ACUnitGroup') obj.visible = spec.roofStyle === 'ac';

      if (obj.name.endsWith('_Spin')) {
        this.wheelSpinPivots.push(obj);
      }
      if (obj.name === 'Wheel_FL' || obj.name === 'Wheel_FR') {
        this.frontWheelSteerPivots.push(obj);
      }
      if (obj.name === 'SteeringWheelSpin') this.steeringWheelSpin = obj;
      if (obj.name === 'GearStickPivot') this.gearStickPivot = obj;
      if (obj.name === 'DoorFront') this.doorPivot = obj;
      if (obj.name === 'Wiper_L') this.wiperL = obj;
      if (obj.name === 'Wiper_R') this.wiperR = obj;
      if (obj.name.startsWith('SeatedPax_')) this.seatedPax.push(obj);

      if (obj.name.startsWith('Headlight_') && obj instanceof THREE.Mesh) this.headlightMeshes.push(obj);
      if (obj.name.startsWith('BrakeLight_') && obj instanceof THREE.Mesh) this.brakeLightMeshes.push(obj);
      if (obj.name.startsWith('ReverseLight_') && obj instanceof THREE.Mesh) this.reverseLightMeshes.push(obj);
      if ((obj.name === 'Indicator_FL' || obj.name === 'Indicator_RL') && obj instanceof THREE.Mesh) {
        this.indicatorLeftMeshes.push(obj);
      }
      if ((obj.name === 'Indicator_FR' || obj.name === 'Indicator_RR') && obj instanceof THREE.Mesh) {
        this.indicatorRightMeshes.push(obj);
      }
    });

    this.meshRoot.add(model);

    // Grounded Contact Shadow Blob beneath bus
    const blobGeo = new THREE.PlaneGeometry(3.4, 9.2);
    blobGeo.rotateX(-Math.PI / 2);
    const blobMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      uniforms: { uOpacity: { value: 0.45 } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec2 d = (vUv - 0.5) * 2.0;
          float a = (1.0 - smoothstep(0.2, 1.0, length(d))) * uOpacity;
          gl_FragColor = vec4(0.02, 0.03, 0.06, a);
        }
      `,
    });
    const blob = new THREE.Mesh(blobGeo, blobMat);
    blob.position.y = -1.1;
    this.meshRoot.add(blob);

    // Pair of Headlight SpotLights
    this.headSpotL = new THREE.SpotLight('#fff5d6', 0, 76, Math.PI / 4.8, 0.45, 1.15);
    this.headSpotL.position.set(0.85, 0.05, 4.1);
    const targetL = new THREE.Object3D();
    targetL.position.set(0.6, -1.2, 24);
    this.meshRoot.add(targetL);
    this.headSpotL.target = targetL;
    this.meshRoot.add(this.headSpotL);

    this.headSpotR = new THREE.SpotLight('#fff5d6', 0, 76, Math.PI / 4.8, 0.45, 1.15);
    this.headSpotR.position.set(-0.85, 0.05, 4.1);
    const targetR = new THREE.Object3D();
    targetR.position.set(-0.6, -1.2, 24);
    this.meshRoot.add(targetR);
    this.headSpotR.target = targetR;
    this.meshRoot.add(this.headSpotR);

    this.applyAppearance(upgrades);
    this.drawDashboard(0, 750, 1, 100, 78);
    scene.add(this.meshRoot);

    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spawnYaw);
    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnPos.x, spawnPos.y + 1.25, spawnPos.z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setLinearDamping(0.04)
      .setAngularDamping(2.6);
    this.body = rapierWorld.createRigidBody(rbDesc);

    const colDesc = RAPIER.ColliderDesc.cuboid(
      1.18 * spec.scale[0],
      1.12 * spec.scale[1],
      4.05 * spec.scale[2]
    )
      .setDensity(1.4)
      .setFriction(0.0)
      .setRestitution(0.05);
    this.collider = rapierWorld.createCollider(colDesc, this.body);
    this.lastPos.copy(spawnPos);
    this.syncVisuals(0, false);
  }

  private drawDashboard(speedKmh: number, rpm: number, gear: number, fuel: number, engTemp: number): void {
    const ctx = this.dashCtx;
    ctx.fillStyle = '#09111b';
    ctx.fillRect(0, 0, 512, 160);

    // Subtle bezel border
    ctx.strokeStyle = '#253952';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 152);

    const drawDial = (cx: number, cy: number, r: number, valNorm: number, label: string, valText: string, color: string) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 2.22);
      ctx.strokeStyle = '#1e2f44';
      ctx.lineWidth = 10;
      ctx.stroke();

      const endAng = Math.PI * 0.78 + Math.min(1, Math.max(0, valNorm)) * Math.PI * 1.44;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI * 0.78, endAng);
      ctx.strokeStyle = color;
      ctx.lineWidth = 10;
      ctx.stroke();

      // Needle
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(endAng) * (r - 12), cy + Math.sin(endAng) * (r - 12));
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(valText, cx, cy + 12);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(label, cx, cy + 32);
    };

    drawDial(104, 84, 58, speedKmh / 120, 'KM/H', String(Math.round(speedKmh)), '#38bdf8');
    drawDial(408, 84, 58, (rpm - 600) / 2600, 'RPM', (rpm / 1000).toFixed(1), rpm > 2600 ? '#ef4444' : '#22c55e');

    // Center Gear & Fuel / Temp bars
    ctx.fillStyle = '#162436';
    ctx.fillRect(194, 18, 124, 58);
    ctx.strokeStyle = '#e8a427';
    ctx.lineWidth = 2;
    ctx.strokeRect(194, 18, 124, 58);

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    const gTxt = gear === -1 ? 'R' : gear === 0 ? 'N' : String(gear);
    ctx.fillText(gTxt, 256, 61);

    // Fuel bar
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FUEL', 194, 98);
    ctx.fillStyle = '#1e2f44';
    ctx.fillRect(194, 104, 124, 10);
    ctx.fillStyle = fuel < 20 ? '#ef4444' : '#22c55e';
    ctx.fillRect(194, 104, Math.max(0, Math.min(124, (fuel / 100) * 124)), 10);

    // Engine Temp bar
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`TEMP ${Math.round(engTemp)}°C`, 194, 132);
    ctx.fillStyle = '#1e2f44';
    ctx.fillRect(194, 138, 124, 10);
    const tNorm = Math.max(0, Math.min(1, (engTemp - 70) / 60));
    ctx.fillStyle = engTemp > 106 ? '#ef4444' : '#f59e0b';
    ctx.fillRect(194, 138, tNorm * 124, 10);

    // Blinking indicator arrows
    const blinkOn = Math.floor(this.blinkTimer * 2.6) % 2 === 0;
    if (this.indicatorLeft && blinkOn) {
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('◀', 164, 48);
    }
    if (this.indicatorRight && blinkOn) {
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('▶', 330, 48);
    }

    this.dashTexture.needsUpdate = true;
  }

  applyAppearance(upgrades: BusUpgradeState): void {
    this.upgrades = upgrades;
    for (const m of this.paintMaterials) {
      m.color.set(upgrades.paintColor || this.spec.defaultColor);
    }
    for (const m of this.trimMaterials) {
      m.color.set(upgrades.trimColor || this.spec.trimColor);
    }
  }

  private canShiftTo(targetGear: number, transmission: TransmissionMode, clutchHeld: boolean): ShiftResult {
    if (targetGear < -1 || targetGear > 6) return 'limit';
    const speedKmh = Math.abs(this.prevForwardSpeed) * 3.6;

    // Prevent unrealistic direction jumps while moving
    if (targetGear === -1 && this.prevForwardSpeed > 1.2) return 'badShift';
    if (targetGear >= 1 && this.prevForwardSpeed < -1.2) return 'badShift';

    if (transmission === 'manual') {
      // Require clutch when shifting gears while rolling (except dropping into Neutral)
      if (targetGear !== 0 && speedKmh > 6.5 && !clutchHeld) {
        return 'needClutch';
      }
      // Prevent extreme over-rev downshifts (e.g., 5th -> 1st at highway speed)
      if (targetGear >= 1 && targetGear < this.gear) {
        const nextMaxKmh = this.spec.maxSpeedKmh * (GEAR_MAX_FRAC[targetGear] ?? 1) * 1.18;
        if (speedKmh > nextMaxKmh) return 'badShift';
      }
    }
    return 'ok';
  }

  shiftUp(transmission: TransmissionMode = 'manual', clutchHeld = true): ShiftResult {
    const res = this.canShiftTo(this.gear + 1, transmission, clutchHeld);
    if (res === 'ok') this.gear++;
    return res;
  }

  shiftDown(transmission: TransmissionMode = 'manual', clutchHeld = true): ShiftResult {
    const res = this.canShiftTo(this.gear - 1, transmission, clutchHeld);
    if (res === 'ok') this.gear--;
    return res;
  }

  applyTrafficImpact(pushDir: THREE.Vector3, impactSpeedKmh: number): void {
    const lv = this.body.linvel();
    const pushStrength = Math.min(8, Math.max(2.5, impactSpeedKmh * 0.14));
    this.body.setLinvel(
      {
        x: lv.x * 0.35 + pushDir.x * pushStrength,
        y: lv.y,
        z: lv.z * 0.35 + pushDir.z * pushStrength,
      },
      true
    );
    const dmg = Math.min(22, Math.max(4, impactSpeedKmh * 0.25));
    this.damage = Math.min(100, this.damage + dmg);
    this.satisfaction = Math.max(0, this.satisfaction - dmg * 0.85);
  }

  resetToRoute(world: NepalWorld, targetS?: number): void {
    const pos = this.getPosition();
    const smp =
      targetS !== undefined
        ? world.samples[
            Math.min(
              world.samples.length - 1,
              Math.max(0, Math.floor((targetS / world.totalLength) * (world.samples.length - 1)))
            )
          ]
        : world.sampleRoute(pos);
    const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.body.setTranslation({ x: smp.point.x, y: smp.point.y + 1.45, z: smp.point.z }, true);
    this.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.syncVisuals(0, false, 1 / 60);
  }

  getPosition(): THREE.Vector3 {
    const t = this.body.translation();
    return new THREE.Vector3(t.x, t.y, t.z);
  }

  getQuaternion(): THREE.Quaternion {
    const r = this.body.rotation();
    return new THREE.Quaternion(r.x, r.y, r.z, r.w);
  }

  step(
    dt: number,
    input: BusInputState,
    world: NepalWorld,
    transmission: TransmissionMode,
    weather: WeatherType,
    timeOfDay: number,
    steeringSensitivity: number,
    callbacks: {
      onGearShift: () => void;
      onBrakeHiss: () => void;
      onCrash: (intensity: number) => void;
      onDangerComplaint: () => void;
    }
  ): BusTelemetry {
    const pos = this.getPosition();
    const quat = this.getQuaternion();
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quat).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();

    const lv = this.body.linvel();
    const vel = new THREE.Vector3(lv.x, lv.y, lv.z);
    const forwardSpeed = vel.dot(forward);
    const lateralSpeed = vel.dot(right);
    const speedKmh = Math.abs(forwardSpeed) * 3.6;

    const routeSample = world.sampleRoute(pos);
    this.lastRouteS = routeSample.s;
    this.lastLateralOffset = routeSample.lateralOffset;
    const rolledOver = up.y < 0.52;

    // Surface + Weather traction physics
    let surfaceGrip = 1.0;
    if (routeSample.surface === 'gravel') surfaceGrip = 0.72;
    else if (routeSample.surface === 'broken') surfaceGrip = 0.68;
    else if (routeSample.surface === 'mud') surfaceGrip = 0.46;
    else if (routeSample.surface === 'snow') surfaceGrip = 0.42;
    else if (routeSample.surface === 'water') surfaceGrip = 0.54;
    else if (routeSample.surface === 'bridge') surfaceGrip = 0.94;

    if (weather === 'heavy_rain') surfaceGrip *= 0.74;
    else if (weather === 'light_rain') surfaceGrip *= 0.85;
    else if (weather === 'snow') surfaceGrip *= 0.68;

    const suspBonus = 1 + (this.upgrades.suspensionLevel - 1) * 0.1;
    const totalGrip = Math.min(1.28, surfaceGrip * this.spec.offroadGrip * suspBonus);

    // Brake air hiss sound on hard braking release
    if (this.prevBrakeHeld && input.brake < 0.1 && speedKmh > 12) {
      callbacks.onBrakeHiss();
    }
    this.prevBrakeHeld = input.brake > 0.45;

    // Automatic 6-Speed Transmission with grade-aware hill holding
    if (transmission === 'auto') {
      if (input.brake > 0.35 && forwardSpeed < 0.35 && input.throttle < 0.1) {
        if (this.gear !== -1) {
          this.gear = -1;
          callbacks.onGearShift();
        }
      } else if (input.throttle > 0.12 && this.gear <= 0) {
        this.gear = 1;
        callbacks.onGearShift();
      } else if (this.gear >= 1) {
        const gearTopKmh = this.spec.maxSpeedKmh * (GEAR_MAX_FRAC[this.gear] ?? 1);
        const upshiftRpm = routeSample.gradeDeg > 4.5 ? 2750 : 2420;
        const downshiftRpm = routeSample.gradeDeg > 4.0 ? 1480 : 1180;
        if ((this.rpm > upshiftRpm || speedKmh > gearTopKmh * 0.92) && this.gear < 6 && routeSample.gradeDeg < 7.5) {
          this.gear++;
          callbacks.onGearShift();
        } else if ((this.rpm < downshiftRpm || (routeSample.gradeDeg > 5.5 && speedKmh < gearTopKmh * 0.48)) && this.gear > 1) {
          this.gear--;
          callbacks.onGearShift();
        }
      }
    }

    // RPM & Engine Torque Curve (clutch disconnects engine from drivetrain in manual mode!)
    const gearRatio = GEAR_RATIOS[this.gear] ?? 0;
    const clutchEngage = transmission === 'manual' ? Math.max(0, 1 - input.clutch) : 1;
    const gearTopMs = ((this.spec.maxSpeedKmh * 1.20 / 3.6) * (GEAR_MAX_FRAC[this.gear] ?? 1)) * (1 + (this.upgrades.engineLevel - 1) * 0.06);
    const speedRatioInGear = gearTopMs > 0.5 ? Math.abs(forwardSpeed) / gearTopMs : 0;
    const loadRpmBoost = Math.max(0, routeSample.gradeDeg) * input.throttle * 42;
    const coupledRpm = 780 + speedRatioInGear * 2280 + input.throttle * 260 + loadRpmBoost;
    const freeRevRpm = 750 + input.throttle * 2350;
    const targetRpm =
      this.gear === 0
        ? freeRevRpm
        : THREE.MathUtils.clamp(THREE.MathUtils.lerp(freeRevRpm, coupledRpm, clutchEngage), 720, 3250);
    this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 8.5);

    // Cockpit engine vibration
    this.engineVibTime += dt * (18 + (this.rpm / 3200) * 34);
    this.engineVibrationY =
      (this.spec.isElectric ? 0.0008 : 0.0032 + input.throttle * 0.0028) * Math.sin(this.engineVibTime);

    // Engine & Brake thermal simulation (uphill climbing heats engine; prolonged downhill braking heats brakes)
    const engineLoad = input.throttle * (1 + Math.max(0, routeSample.gradeDeg) * 0.16);
    const engineHeatRate = engineLoad > 0.58 && this.rpm > 2150 ? 6.4 * engineLoad : -5.4;
    this.engineTemp = THREE.MathUtils.clamp(this.engineTemp + engineHeatRate * dt, 75, 130);

    const massBrakeFactor = this.spec.massKg / 9200;
    const brakeLoad = input.brake * (speedKmh / 34) * massBrakeFactor * (1 + Math.max(0, -routeSample.gradeDeg) * 0.22);
    const brakeHeatRate = brakeLoad > 0.22 ? 12.6 * brakeLoad : -6.8;
    this.brakeTemp = THREE.MathUtils.clamp(this.brakeTemp + brakeHeatRate * dt, 40, 140);

    const engineEff = this.engineTemp > 110 ? 0.54 : 1.0;
    const brakeEff = this.brakeTemp > 108 ? 0.44 : 1.0;

    if (this.fuel > 0 && (input.throttle > 0.05 || speedKmh > 1)) {
      const burn = (0.042 + input.throttle * 0.15 + Math.max(0, routeSample.gradeDeg) * 0.014) * dt;
      this.fuel = Math.max(0, this.fuel - burn);
    }

    const distFromRoadY = Math.abs(pos.y - (routeSample.point.y + 1.25));
    const grounded = !rolledOver && distFromRoadY < 2.25;

    const sens = THREE.MathUtils.clamp(steeringSensitivity, 0.5, 2.0);
    this.smoothSteer += (input.steer - this.smoothSteer) * Math.min(1, dt * (5.5 + sens * 4.5));

    if (grounded) {
      const engineUpgradeMult = 1 + (this.upgrades.engineLevel - 1) * 0.16;
      const canDrive = this.fuel > 0.01 && !this.handbrake && !this.doorOpen && this.damage < 99;
      const maxSpeedMs = (this.spec.maxSpeedKmh * 1.20 / 3.6) * (1 + (this.upgrades.engineLevel - 1) * 0.06);

      // Gravity along the road grade (g·sinθ). Positive gradeDeg = uphill (pulls backward).
      const slopeGravityAccel = gradeAccel(routeSample.gradeDeg);

      // Steep hill torque loss in high gears (forces realistic downshifting to 1st/2nd/3rd on climbs!)
      const uphillHighGearPenalty =
        routeSample.gradeDeg > 3.2 && this.gear >= 3
          ? Math.max(0.32, 1 - (routeSample.gradeDeg - 3.2) * 0.072 * (this.gear - 2))
          : 1.0;

      // Load: passengers and roof luggage add mass the engine has to push up hills and stop.
      const loadedMass = loadedMassKg(this.spec.massKg, this.passengers);
      // Diesel torque curve (flat for electric). Peaks mid-range, falls off near the rev limit.
      const torqueFactor = this.spec.isElectric ? 1.16 : dieselTorqueFactor(this.rpm);

      let driveAccel = 0;
      if (canDrive && input.throttle > 0.02 && gearRatio !== 0) {
        const gearSpeedCap = Math.min(maxSpeedMs, gearTopMs > 1 ? gearTopMs * 1.05 : maxSpeedMs);
        const dirSign = Math.sign(gearRatio);
        // Smooth governor taper near gear rev limit
        const revTaper =
          Math.sign(forwardSpeed) === dirSign && Math.abs(forwardSpeed) > gearSpeedCap * 0.88
            ? THREE.MathUtils.clamp((gearSpeedCap - Math.abs(forwardSpeed)) / (gearSpeedCap * 0.14), 0, 1)
            : 1.0;
        const rawForce = driveAccelMagnitude({
          maxTorque: this.spec.maxTorque,
          engineUpgradeMult,
          torqueFactor,
          engineEff,
          uphillPenalty: uphillHighGearPenalty,
          clutchEngage,
          gearRatio,
          loadedMass,
        });
        driveAccel = dirSign * input.throttle * rawForce * revTaper * Math.min(1.08, totalGrip * 1.08);
      }

      // Reverse movement in auto mode when holding brake while stopped
      if (canDrive && transmission === 'auto' && this.gear === -1 && input.brake > 0.15 && forwardSpeed <= 0.25) {
        if (Math.abs(forwardSpeed) < 6.8) {
          driveAccel = -input.brake * 6.2 * totalGrip;
        }
      }

      // Service brakes: progressive pedal, grip-limited, weaker when the bus is loaded or the drums are hot
      let brakeDecel = 0;
      if (input.brake > 0.02 && !(transmission === 'auto' && this.gear === -1 && forwardSpeed <= 0.15)) {
        if (Math.abs(forwardSpeed) > 0.08) {
          const massRatio = this.spec.massKg / loadedMass;
          brakeDecel = -Math.sign(forwardSpeed) * serviceBrakeDecel(input.brake, totalGrip, brakeEff, massRatio);
        } else {
          // Brake held at walking pace: bring the bus to a dead stop instead of creeping
          brakeDecel = -forwardSpeed * 6 * input.brake;
        }
      }
      if (this.handbrake || this.doorOpen) {
        brakeDecel = -Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed) * 9, 19.0);
      }

      // Engine braking on descents: strongest in 1st, fading through the top gears, scaled by rpm
      if (input.throttle < 0.05 && clutchEngage > 0.5 && this.gear >= 1 && forwardSpeed > 3.0) {
        brakeDecel -= engineBrakeDecel(this.gear, this.rpm, this.spec.isElectric);
      }

      // Realistic aerodynamic drag (v^2) + surface rolling resistance
      const rollCoeff =
        routeSample.surface === 'mud'
          ? 0.48
          : routeSample.surface === 'water'
            ? 0.62
            : routeSample.surface === 'snow'
              ? 0.28
              : routeSample.surface === 'gravel' || routeSample.surface === 'broken'
                ? 0.18
                : 0.075;
      const aeroDrag = aeroDragAccel(forwardSpeed);
      const rollingDrag = -Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed) * 1.5, 1.0) * rollCoeff;

      const totalLongAccel = driveAccel + brakeDecel + slopeGravityAccel + aeroDrag + rollingDrag;
      const nextForward = forwardSpeed + totalLongAccel * dt;
      const lateralDamp = Math.exp(-totalGrip * 7.8 * dt);
      const nextLateral = lateralSpeed * lateralDamp;

      const newVel = new THREE.Vector3().addScaledVector(forward, nextForward).addScaledVector(right, nextLateral);
      newVel.y = lv.y;

      // Suspension jolt on potholes & broken mountain roads
      if ((routeSample.inPothole || routeSample.surface === 'broken') && speedKmh > 16) {
        if (routeSample.inPothole || Math.random() < 0.12) {
          newVel.y += (Math.random() - 0.35) * (routeSample.inPothole ? 1.35 : 0.7);
        }
      }

      // Steering: the front wheels set the turn radius (bicycle model with understeer). Tyre grip and the
      // rollover limit cap the lateral acceleration, so a fast bus runs wide on hairpins instead of turning on a dime.
      this.wheelAngleRad = THREE.MathUtils.clamp(
        this.smoothSteer * MAX_WHEEL_ANGLE_RAD * (0.75 + sens * 0.25),
        -MAX_WHEEL_ANGLE_RAD,
        MAX_WHEEL_ANGLE_RAD
      );
      const idealYaw = bicycleYawRate(forwardSpeed, this.wheelAngleRad);
      const latLimit = Math.min(tyreLateralLimit(totalGrip), rolloverLateralLimit());
      const yawRate = limitYawToLateralAccel(idealYaw, forwardSpeed, latLimit).yawRate;
      this.lastLateralAccel = forwardSpeed * yawRate;

      // Body lean follows lateral acceleration, plus a small rollover pull at speed on hairpins
      const av = this.body.angvel();
      const rollPush = -this.smoothSteer * Math.max(0, speedKmh - 28) * 0.014;
      this.body.setAngvel({ x: av.x * 0.85, y: yawRate, z: av.z * 0.82 + rollPush * dt * 8 }, true);

      // Preserve forward momentum through a turn. The bus heading rotates during
      // the next Rapier step, so rotate the planar velocity by the same yaw delta.
      // Without this, the next frame sees the old world-space velocity as lateral
      // slip and lateralDamp removes it, making the bus lose speed just by steering.
      newVel.applyAxisAngle(new THREE.Vector3(0, 1, 0), yawRate * dt);
      this.body.setLinvel({ x: newVel.x, y: newVel.y, z: newVel.z }, true);

      const euler = new THREE.Euler().setFromQuaternion(quat, 'YXZ');
      if (Math.abs(euler.z) < 0.45 && speedKmh < 62) {
        const righting = -euler.z * 3.8 * suspBonus;
        this.body.applyTorqueImpulse({ x: forward.x * righting * dt * 80, y: 0, z: forward.z * righting * dt * 80 }, true);
      }

      // Body suspension: damped springs for pitch (accel/brake), roll (cornering) and heave (road bumps)
      const longAccelClamped = THREE.MathUtils.clamp((nextForward - forwardSpeed) / Math.max(0.001, dt), -10, 8);
      const targetPitch = -longAccelClamped * 0.0035;
      const targetRoll = THREE.MathUtils.clamp(this.lastLateralAccel / GRAVITY, -0.5, 0.5) * 0.07;
      const road = roadInput(routeSample.s, routeSample.surface, routeSample.inPothole, Math.abs(forwardSpeed));
      stepBodyMotion(
        this.bodyMotion,
        { pitch: targetPitch, roll: targetRoll, heave: road.z, heaveVel: road.dz },
        1 + (this.upgrades.suspensionLevel - 1) * 0.1,
        dt
      );
      this.cockpitPitchOffset = this.bodyMotion.pitch.x;
      this.cockpitRollOffset = this.bodyMotion.roll.x;
      this.cockpitHeaveOffset = this.bodyMotion.heave.x;

      // Emit tire dust / mud / snow spray particles

      // Emit tire dust / mud / snow spray particles
      world.emitTireDust(pos, forward, right, routeSample.surface, speedKmh);
    }

    this.prevForwardSpeed = forwardSpeed;

    // Exhaust: diesel buses smoke harder under throttle and load; electric buses emit nothing
    world.emitExhaust(pos, forward, right, up, input.throttle, speedKmh, dt, !this.spec.isElectric && this.fuel > 0.01);

    // Impact detection
    const decelSpike = this.prevSpeedKmh - speedKmh;
    if (decelSpike > 18) {
      const dmgAdd = Math.min(28, (decelSpike - 16) * 0.85);
      this.damage = Math.min(100, this.damage + dmgAdd);
      this.satisfaction = Math.max(0, this.satisfaction - dmgAdd * 0.9);
      callbacks.onCrash(Math.min(1, dmgAdd / 20));
    }
    this.prevSpeedKmh = speedKmh;

    // Dangerous driving complaints (also triggered if speeding way over dangerous mountain road limit)
    this.complaintCooldown = Math.max(0, this.complaintCooldown - dt);
    if (
      this.passengers > 0 &&
      this.complaintCooldown <= 0 &&
      ((Math.abs(lateralSpeed) > 4.0 && speedKmh > 25) ||
        speedKmh > routeSample.speedLimitKmh + 22 ||
        ((routeSample.surface === 'mud' || routeSample.surface === 'snow') && speedKmh > 44) ||
        Math.abs(routeSample.lateralOffset) > routeSample.roadHalfWidth + 0.4)
    ) {
      this.satisfaction = Math.max(0, this.satisfaction - 4.5);
      this.complaintCooldown = 6.0;
      callbacks.onDangerComplaint();
    }

    const stepDist = pos.distanceTo(this.lastPos);
    if (stepDist < 12) this.distanceTraveledM += stepDist;
    this.lastPos.copy(pos);

    // Wipers animate automatically during rain/snow or when toggled manually
    const wipersActive = this.wipersManual || weather === 'light_rain' || weather === 'heavy_rain' || weather === 'snow';
    const wiperSpeed = weather === 'heavy_rain' ? 5.6 : 3.4;
    if (wipersActive) {
      this.wiperPhase += dt * wiperSpeed;
    } else {
      this.wiperPhase *= Math.max(0, 1 - dt * 5);
    }

    // Articulated visuals
    this.wheelSpin += (forwardSpeed / 0.52) * dt;
    const targetDoor = this.doorOpen ? -Math.PI * 0.46 : 0;
    this.doorAngle += (targetDoor - this.doorAngle) * Math.min(1, dt * 6);
    this.blinkTimer += dt;
    this.syncVisuals(input.brake, wipersActive, dt);

    // Refresh 3D cockpit dashboard texture at ~15 Hz
    this.dashTimer += dt;
    if (this.dashTimer >= 0.066) {
      this.dashTimer = 0;
      this.drawDashboard(speedKmh, this.rpm, this.gear, this.fuel, this.engineTemp);
    }

    let atBusStop = false;
    let nextStopDistM = Math.max(0, world.totalLength - routeSample.s);
    for (const stop of world.busStops) {
      if (!stop.served && stop.s >= routeSample.s - 18) {
        const d = stop.position.distanceTo(pos);
        nextStopDistM = Math.max(0, stop.s - routeSample.s);
        if (d < 11.5) atBusStop = true;
        break;
      }
    }

    const atPetrolPump = world.petrolPumps.some((p) => p.position.distanceTo(pos) < 11.0);
    const hourNorm = ((timeOfDay % 24) + 24) % 24;
    const isNight = hourNorm < 5.6 || hourNorm > 18.6;
    const headlightsNeeded = (isNight || weather === 'fog' || weather === 'heavy_rain') && !this.headlights;

    return {
      speedKmh,
      speedLimitKmh: routeSample.speedLimitKmh,
      rpm: this.rpm,
      gear: this.gear,
      throttle: input.throttle,
      brake: input.brake,
      clutch: input.clutch,
      steer: this.smoothSteer,
      handbrake: this.handbrake,
      doorOpen: this.doorOpen,
      headlights: this.headlights,
      headlightsNeeded,
      wipersOn: wipersActive,
      isReversing: this.gear === -1,
      indicatorLeft: this.indicatorLeft,
      indicatorRight: this.indicatorRight,
      fuel: this.fuel,
      engineTemp: this.engineTemp,
      brakeTemp: this.brakeTemp,
      damage: this.damage,
      surface: routeSample.surface,
      gradeDeg: routeSample.gradeDeg,
      onSingleLaneBridge: routeSample.isSingleLaneBridge,
      rolledOver,
      passengers: this.passengers,
      maxPassengers: this.spec.capacity,
      satisfaction: this.satisfaction,
      routeProgress: routeSample.t,
      distanceTraveledM: this.distanceTraveledM,
      totalDistanceM: world.totalLength,
      nextStopDistM,
      atBusStop,
      atPetrolPump,
      stopsCompleted: this.stopsCompleted,
      totalStops: world.busStops.length,
      tripFareEarned: this.tripFareEarned,
    };
  }

  private syncVisuals(brakeInput: number, wipersActive: boolean, dt = 1 / 60): void {
    const t = this.body.translation();
    const r = this.body.rotation();
    this.meshRoot.position.set(t.x, t.y, t.z);
    this.meshRoot.quaternion.set(r.x, r.y, r.z, r.w);
    // Body bounce: the bus model rises and falls on its springs over bumps (a few centimetres)
    if (this.cockpitHeaveOffset !== 0) {
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.meshRoot.quaternion);
      this.meshRoot.position.addScaledVector(up, this.cockpitHeaveOffset);
    }

    for (const w of this.wheelSpinPivots) {
      w.rotation.x = this.wheelSpin;
    }
    for (const fw of this.frontWheelSteerPivots) {
      fw.rotation.y = this.wheelAngleRad;
    }
    // Properly pivoted SteeringWheelSpin rotates cleanly in its tilted plane!
    if (this.steeringWheelSpin) {
      this.steeringWheelSpin.rotation.y = -this.smoothSteer * 2.5;
    }
    // Smooth 6-speed + R H-pattern gear stick animation
    if (this.gearStickPivot) {
      const targetGX = this.gear === 0 ? 0 : this.gear === -1 || this.gear % 2 === 1 ? 0.22 : -0.22;
      const targetGZ =
        this.gear === -1 ? -0.24 : this.gear === 0 ? 0 : this.gear <= 2 ? -0.14 : this.gear <= 4 ? 0 : 0.16;
      this.gearStickX += (targetGX - this.gearStickX) * Math.min(1, dt * 14);
      this.gearStickZ += (targetGZ - this.gearStickZ) * Math.min(1, dt * 14);
      this.gearStickPivot.rotation.set(this.gearStickX, 0, this.gearStickZ);
    }
    if (this.doorPivot) {
      this.doorPivot.rotation.y = this.doorAngle;
    }

    // Animated windshield wipers
    const wiperAng = wipersActive ? Math.sin(this.wiperPhase) * 0.68 : -0.58;
    if (this.wiperL) this.wiperL.rotation.z = wiperAng;
    if (this.wiperR) this.wiperR.rotation.z = wiperAng;

    // Show seated passengers inside cabin matching current passenger count
    const visibleSlots = Math.min(this.seatedPax.length, Math.ceil((this.passengers / Math.max(1, this.spec.capacity)) * this.seatedPax.length));
    for (let i = 0; i < this.seatedPax.length; i++) {
      this.seatedPax[i].visible = i < visibleSlots;
    }

    // Headlights
    const hlIntensity = this.headlights ? 135 : 0;
    this.headSpotL.intensity = hlIntensity;
    this.headSpotR.intensity = hlIntensity;
    for (const m of this.headlightMeshes) {
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = this.headlights ? 3.2 : 0.3;
    }

    // Brake & Reverse lights
    const braking = brakeInput > 0.1 || this.handbrake;
    for (const m of this.brakeLightMeshes) {
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = braking ? 3.4 : this.headlights ? 1.1 : 0.35;
    }
    for (const m of this.reverseLightMeshes) {
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = this.gear === -1 ? 3.0 : 0.08;
    }

    // Blinking indicators
    const blinkOn = Math.floor(this.blinkTimer * 2.6) % 2 === 0;
    for (const m of this.indicatorLeftMeshes) {
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = this.indicatorLeft && blinkOn ? 3.0 : 0.1;
    }
    for (const m of this.indicatorRightMeshes) {
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = this.indicatorRight && blinkOn ? 3.0 : 0.1;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.meshRoot);
    this.dashTexture.dispose();
    this.rapierWorld.removeCollider(this.collider, false);
    this.rapierWorld.removeRigidBody(this.body);
  }
}
