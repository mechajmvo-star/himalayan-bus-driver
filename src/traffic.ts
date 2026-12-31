import * as THREE from 'three';
import type { TrafficDensity, WeatherType } from './types';
import type { NepalWorld } from './world';

type TrafficKind = 'bus' | 'car' | 'jeep' | 'truck' | 'moto';

interface TrafficVehicle {
  kind: TrafficKind;
  mesh: THREE.Object3D;
  s: number; // distance along spline (moves from high s -> 0 for oncoming)
  speedMs: number;
  cruiseSpeedMs: number;
  lateralOffset: number;
  targetLateralOffset: number;
  halfWidth: number;
  halfLength: number;
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMats: THREE.MeshStandardMaterial[];
  hornCooldown: number;
  braking: boolean;
}

const VEHICLE_SPECS: Record<
  TrafficKind,
  { protoName: string; cruiseKmh: [number, number]; halfW: number; halfL: number; colors?: string[] }
> = {
  bus: {
    protoName: 'TrafficBus',
    cruiseKmh: [30, 42],
    halfW: 1.2,
    halfL: 3.9,
    colors: ['#1e5f99', '#1c7c54', '#c96a18', '#b83227'],
  },
  car: {
    protoName: 'TrafficCar',
    cruiseKmh: [40, 54],
    halfW: 0.9,
    halfL: 2.1,
    colors: ['#e2e8f0', '#334155', '#b91c1c', '#1d4ed8', '#eab308'],
  },
  jeep: {
    protoName: 'TrafficJeep',
    cruiseKmh: [36, 48],
    halfW: 0.96,
    halfL: 2.25,
    colors: ['#1f5f3b', '#e5e7eb', '#7c2d12', '#1e3a5f'],
  },
  truck: {
    protoName: 'TrafficTruck',
    cruiseKmh: [26, 36],
    halfW: 1.15,
    halfL: 3.4,
    colors: ['#d95f18', '#0f766e', '#b45309', '#991b1b'],
  },
  moto: {
    protoName: 'TrafficMoto',
    cruiseKmh: [42, 58],
    halfW: 0.42,
    halfL: 0.95,
    colors: ['#dc2626', '#2563eb', '#111827', '#f59e0b'],
  },
};

const DENSITY_COUNT: Record<TrafficDensity, number> = {
  off: 0,
  low: 4,
  medium: 8,
  high: 14,
};

const KIND_POOL: TrafficKind[] = ['car', 'jeep', 'moto', 'bus', 'truck', 'car', 'jeep', 'moto'];

export interface TrafficStepCallbacks {
  onTrafficHorn: (pitch: number) => void;
  onCollision: (pushDir: THREE.Vector3, impactSpeedKmh: number) => void;
}

export class TrafficManager {
  readonly group = new THREE.Group();
  private vehicles: TrafficVehicle[] = [];
  private prototypes = new Map<TrafficKind, THREE.Object3D>();
  private world: NepalWorld;
  private density: TrafficDensity = 'medium';
  private collisionCooldown = 0;

  constructor(scene: THREE.Scene, world: NepalWorld, trafficGltf: THREE.Group, density: TrafficDensity) {
    this.world = world;
    this.density = density;

    for (const [kind, spec] of Object.entries(VEHICLE_SPECS) as [TrafficKind, (typeof VEHICLE_SPECS)[TrafficKind]][]) {
      let found: THREE.Object3D | null = null;
      trafficGltf.traverse((o) => {
        if (o.name === spec.protoName) found = o;
      });
      if (found) this.prototypes.set(kind, found);
    }

    scene.add(this.group);
    this.rebuild(density, 0);
  }

  get activeCount(): number {
    return this.vehicles.length;
  }

  setDensity(density: TrafficDensity, playerS: number): void {
    if (this.density === density && this.vehicles.length === DENSITY_COUNT[density]) return;
    this.density = density;
    this.rebuild(density, playerS);
  }

  private clearVehicles(): void {
    for (const v of this.vehicles) {
      this.group.remove(v.mesh);
      v.mesh.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.Material) {
          o.material.dispose();
        }
      });
    }
    this.vehicles = [];
  }

  private rebuild(density: TrafficDensity, playerS: number): void {
    this.clearVehicles();
    const count = DENSITY_COUNT[density];
    if (count <= 0) return;

    const totalLen = this.world.totalLength;
    const spacing = Math.max(58, (totalLen - 90) / count);

    for (let i = 0; i < count; i++) {
      const kind = KIND_POOL[i % KIND_POOL.length];
      const proto = this.prototypes.get(kind);
      if (!proto) continue;

      const mesh = proto.clone(true);
      mesh.position.set(0, 0, 0);
      const spec = VEHICLE_SPECS[kind];
      const paintHex = spec.colors ? spec.colors[i % spec.colors.length] : null;
      const headlightMats: THREE.MeshStandardMaterial[] = [];
      const taillightMats: THREE.MeshStandardMaterial[] = [];

      mesh.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material instanceof THREE.MeshStandardMaterial) {
            obj.material = obj.material.clone();
            const mName = obj.material.name;
            if (mName === 'TrafficHeadlight') {
              headlightMats.push(obj.material);
            } else if (mName === 'TrafficTaillight') {
              taillightMats.push(obj.material);
            } else if (
              paintHex &&
              (mName === 'TrafficBusPaint' ||
                mName === 'TrafficCarPaint' ||
                mName === 'TrafficJeepPaint' ||
                mName === 'TrafficTruckCab' ||
                mName === 'TrafficMotoPaint')
            ) {
              obj.material.color.set(paintHex);
            }
          }
        }
      });

      this.group.add(mesh);

      // Spread oncoming vehicles ahead of player along the road
      let spawnS = playerS + 75 + i * spacing;
      if (spawnS > totalLen - 25) {
        spawnS = 65 + ((spawnS - 65) % Math.max(120, totalLen - 90));
      }

      const smp = this.world.sampleAtS(spawnS);
      const laneOffset = -Math.max(1.4, smp.roadHalfWidth * 0.48);
      const [minKmh, maxKmh] = spec.cruiseKmh;
      const cruiseMs = (minKmh + ((i * 37) % 100) / 100 * (maxKmh - minKmh)) / 3.6;

      this.vehicles.push({
        kind,
        mesh,
        s: spawnS,
        speedMs: cruiseMs,
        cruiseSpeedMs: cruiseMs,
        lateralOffset: laneOffset,
        targetLateralOffset: laneOffset,
        halfWidth: spec.halfW,
        halfLength: spec.halfL,
        headlightMats,
        taillightMats,
        hornCooldown: 1 + (i % 4),
        braking: false,
      });
    }
  }

  step(
    dt: number,
    playerPos: THREE.Vector3,
    playerS: number,
    playerLateral: number,
    playerSpeedKmh: number,
    timeOfDay: number,
    weather: WeatherType,
    callbacks: TrafficStepCallbacks
  ): { oncomingOnSingleLaneBridge: boolean } {
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    const hourNorm = ((timeOfDay % 24) + 24) % 24;
    const lightsOn = hourNorm < 6.0 || hourNorm > 18.2 || weather === 'fog' || weather === 'heavy_rain';
    const totalLen = this.world.totalLength;
    let oncomingOnSingleLaneBridge = false;

    // Check if player is currently on or right before a single-lane bridge
    const playerOnSingleBridge = this.world.bridges.find(
      (b) => b.isSingleLane && playerS >= b.startS - 14 && playerS <= b.endS + 6
    );

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      v.hornCooldown = Math.max(0, v.hornCooldown - dt);

      const smp = this.world.sampleAtS(v.s);

      // Desired lane: oncoming travels toward s=0 on the -right side (opposite of player's +right left-hand lane)
      const normalLane = -Math.max(1.35, smp.roadHalfWidth * 0.46);
      v.targetLateralOffset = smp.isSingleLaneBridge ? 0 : normalLane;

      // Check if this vehicle is on a single-lane bridge ahead of player
      if (smp.isSingleLaneBridge && v.s > playerS && v.s - playerS < 85) {
        oncomingOnSingleLaneBridge = true;
      }

      // Compute desired speed based on road curves, surface, bridges, player & other traffic
      let desiredSpeed = v.cruiseSpeedMs;
      if (smp.surface === 'mud' || smp.surface === 'snow' || smp.surface === 'water') {
        desiredSpeed *= 0.62;
      } else if (smp.surface === 'gravel' || smp.surface === 'broken') {
        desiredSpeed *= 0.78;
      }
      if (smp.isSingleLaneBridge) {
        desiredSpeed = Math.min(desiredSpeed, 22 / 3.6);
      }

      // Yield before single-lane bridge if player is already crossing it!
      if (playerOnSingleBridge && v.s > playerOnSingleBridge.endS && v.s < playerOnSingleBridge.endS + 26) {
        desiredSpeed = 0;
      }

      // Avoid colliding with another oncoming vehicle directly ahead (lower s)
      for (let j = 0; j < this.vehicles.length; j++) {
        if (i === j) continue;
        const other = this.vehicles[j];
        const gap = v.s - other.s;
        if (gap > 0 && gap < v.halfLength + other.halfLength + 12) {
          desiredSpeed = Math.min(desiredSpeed, other.speedMs * 0.85);
          if (gap < v.halfLength + other.halfLength + 5) desiredSpeed = 0;
        }
      }

      // React to player bus ahead in oncoming vehicle's path
      const dsPlayer = v.s - playerS; // positive when oncoming vehicle is ahead of player
      const latGap = Math.abs(v.lateralOffset - playerLateral);
      if (dsPlayer > 0 && dsPlayer < 46) {
        // Honk when approaching player on narrow bends, bridges, or if player drifts into oncoming lane
        const isNarrowOrCurve = smp.roadHalfWidth < 4.7 || Math.abs(smp.gradeDeg) > 4.5 || latGap < 2.6;
        if (isNarrowOrCurve && dsPlayer < 34 && dsPlayer > 10 && v.hornCooldown <= 0) {
          v.hornCooldown = 7.5;
          const pitch = v.kind === 'moto' ? 1.55 : v.kind === 'car' ? 1.28 : v.kind === 'jeep' ? 1.12 : 0.82;
          callbacks.onTrafficHorn(pitch);
        }

        // Brake if player is blocking oncoming lane
        const minSafeLat = v.halfWidth + 1.35;
        if (latGap < minSafeLat) {
          if (dsPlayer < 18) {
            desiredSpeed = 0;
          } else {
            desiredSpeed = Math.min(desiredSpeed, 14 / 3.6);
          }
          // Try edging slightly toward outer cliff/shoulder to give room
          v.targetLateralOffset = Math.max(-smp.roadHalfWidth + v.halfWidth + 0.25, normalLane - 0.55);
        }
      }

      // Smooth acceleration / braking
      const accelRate = desiredSpeed < v.speedMs ? 9.5 : 3.2;
      v.braking = desiredSpeed < v.speedMs - 1.2 || desiredSpeed === 0;
      v.speedMs += (desiredSpeed - v.speedMs) * Math.min(1, dt * accelRate);
      if (v.speedMs < 0.05 && desiredSpeed === 0) v.speedMs = 0;

      // Advance along spline toward s = 0
      v.s -= v.speedMs * dt;

      // Recycle vehicle smoothly ahead of player when it passes far behind or hits start of route
      if (v.s < 18 || v.s < playerS - 85) {
        const respawnS = Math.min(totalLen - 18, Math.max(playerS + 145 + (i % 5) * 32, totalLen * 0.25));
        if (respawnS > playerS + 65 && respawnS < totalLen - 12) {
          v.s = respawnS;
          const rsmp = this.world.sampleAtS(v.s);
          v.lateralOffset = -Math.max(1.35, rsmp.roadHalfWidth * 0.46);
          v.speedMs = v.cruiseSpeedMs;
        } else {
          // Route end reached; wrap to far end
          v.s = totalLen - 16 - (i % 4) * 20;
          v.speedMs = v.cruiseSpeedMs;
        }
      }

      // Smooth lateral lane tracking
      v.lateralOffset += (v.targetLateralOffset - v.lateralOffset) * Math.min(1, dt * 3.5);

      // Update 3D transform on road surface (facing -tangent!)
      const cur = this.world.sampleAtS(v.s);
      const wx = cur.point.x + cur.right.x * v.lateralOffset;
      const wy = cur.point.y + 0.03;
      const wz = cur.point.z + cur.right.z * v.lateralOffset;
      v.mesh.position.set(wx, wy, wz);

      // Face opposite tangent (-cur.tangent) with road slope pitch
      const fwdX = -cur.tangent.x;
      const fwdY = -cur.tangent.y;
      const fwdZ = -cur.tangent.z;
      const yaw = Math.atan2(fwdX, fwdZ);
      const pitch = -Math.asin(THREE.MathUtils.clamp(fwdY, -0.45, 0.45));
      v.mesh.rotation.order = 'YXZ';
      v.mesh.rotation.set(pitch, yaw, 0);

      // Headlights & brake lights
      for (const hm of v.headlightMats) {
        hm.emissiveIntensity = lightsOn ? 3.8 : 0.35;
      }
      for (const tm of v.taillightMats) {
        tm.emissiveIntensity = v.braking ? 3.2 : lightsOn ? 1.1 : 0.25;
      }

      // Check proximity collision with player bus
      if (this.collisionCooldown <= 0) {
        const dx = playerPos.x - wx;
        const dz = playerPos.z - wz;
        const dy = Math.abs(playerPos.y - (wy + 1.1));
        const distSq = dx * dx + dz * dz;
        const hitRadius = v.halfWidth + 1.45;
        if (dy < 2.4 && distSq < hitRadius * hitRadius) {
          this.collisionCooldown = 1.25;
          const pushDir = new THREE.Vector3(dx, 0, dz).normalize();
          if (pushDir.lengthSq() < 0.01) pushDir.copy(cur.right);
          const relSpeed = playerSpeedKmh + v.speedMs * 3.6;
          v.speedMs = 0;
          callbacks.onCollision(pushDir, relSpeed);
        }
      }
    }

    return { oncomingOnSingleLaneBridge };
  }

  dispose(scene: THREE.Scene): void {
    this.clearVehicles();
    scene.remove(this.group);
  }
}
