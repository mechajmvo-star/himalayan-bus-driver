import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import type { BridgeType, GraphicsPreset, RouteSpec, SurfaceType, WeatherType } from './types';
import { pingPong, walkPose } from './npc';

export interface RouteSample {
  s: number;
  t: number;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  lateralOffset: number;
  gradeDeg: number;
  surface: SurfaceType;
  roadHalfWidth: number;
  speedLimitKmh: number;
  isSingleLaneBridge: boolean;
  inPothole: boolean;
}

/** A roadside villager: a cloned figure with pivots for its legs and arms, pacing along the shoulder. */
interface Villager {
  root: THREE.Object3D;
  hipL: THREE.Object3D;
  hipR: THREE.Object3D;
  shL: THREE.Object3D;
  shR: THREE.Object3D;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  lateral: number;
  speed: number;
  range: number;
  distance: number;
}

/** Villagers are animated and shown only within this distance of the bus (metres). */
const VILLAGER_VIEW_DIST_M = 160;
const EXHAUST_IDLE_COLOR = new THREE.Color('#a5abb3');
const EXHAUST_LOAD_COLOR = new THREE.Color('#4b4f56');

export interface BridgeZone {
  type: BridgeType;
  startS: number;
  endS: number;
  startT: number;
  endT: number;
  halfWidth: number;
  isSingleLane: boolean;
  midPoint: THREE.Vector3;
  warned: boolean;
}

export interface BusStopZone {
  index: number;
  name: string;
  nameNe: string;
  s: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  waitingCount: number;
  served: boolean;
  boardingAnim: number; // 0..1 while passengers walk toward door
  paxMeshes: THREE.Object3D[];
  paxHomePos: THREE.Vector3[];
  ringMesh: THREE.Mesh;
}

export interface PetrolPumpZone {
  s: number;
  position: THREE.Vector3;
  ringMesh: THREE.Mesh;
}

export interface LandslideZone {
  s: number;
  position: THREE.Vector3;
  warned: boolean;
}

export interface WorldTextures {
  asphalt: THREE.Texture;
  asphaltNormal: THREE.Texture;
  asphaltRough: THREE.Texture;
  gravel: THREE.Texture;
  gravelNormal: THREE.Texture;
  gravelRough: THREE.Texture;
  broken: THREE.Texture;
  snow: THREE.Texture;
  terrain: THREE.Texture;
  terrainNormal: THREE.Texture;
  terrainRough: THREE.Texture;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ridgeNoise(x: number, z: number, seed: number): number {
  const n1 = 1 - Math.abs(Math.sin(x * 0.0085 + seed) * Math.cos(z * 0.0075 - seed * 0.7));
  const n2 = 1 - Math.abs(Math.sin(x * 0.021 - z * 0.017 + seed * 1.9));
  const n3 = Math.sin(x * 0.048 + z * 0.041) * 0.5 + 0.5;
  return n1 * n1 * 0.58 + n2 * n2 * 0.30 + n3 * 0.12;
}

export class NepalWorld {
  readonly group = new THREE.Group();
  readonly route: RouteSpec;
  readonly curve: THREE.CatmullRomCurve3;
  readonly totalLength: number;
  readonly samples: {
    s: number;
    t: number;
    point: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
    surface: SurfaceType;
    gradeDeg: number;
    roadHalfWidth: number;
    speedLimitKmh: number;
    bridgeType: BridgeType | null;
    isSingleLaneBridge: boolean;
  }[] = [];

  readonly busStops: BusStopZone[] = [];
  readonly petrolPumps: PetrolPumpZone[] = [];
  readonly landslides: LandslideZone[] = [];
  readonly bridges: BridgeZone[] = [];
  readonly potholesS: number[] = [];
  bridgeMidPoint: THREE.Vector3 | null = null;

  private roadHalfWidth: number;
  private asphaltMat: THREE.MeshStandardMaterial;
  private gravelMat: THREE.MeshStandardMaterial;
  private brokenMat: THREE.MeshStandardMaterial;
  private snowMat: THREE.MeshStandardMaterial;
  private terrainMat: THREE.MeshStandardMaterial;
  private sharedMaterials: THREE.Material[] = [];

  private waterUniforms = { uTime: { value: 0 } };
  private windUniforms = { uTime: { value: 0 } };
  private skyUniforms = {
    uZenith: { value: new THREE.Color('#20508c') },
    uHorizon: { value: new THREE.Color('#b6d4ec') },
    uGround: { value: new THREE.Color('#2c3c36') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
    uSunColor: { value: new THREE.Color('#fff4d8') },
    uNightFactor: { value: 0.0 },
  };
  private skyDome!: THREE.Mesh;
  private cloudGroup = new THREE.Group();

  private rainPoints: THREE.Points | null = null;
  private rainPositions: Float32Array | null = null;
  private snowPoints: THREE.Points | null = null;
  private snowPositions: Float32Array | null = null;
  private dustPoints: THREE.Points | null = null;
  private dustPositions: Float32Array | null = null;
  private dustVelocities: Float32Array | null = null;
  private dustLife: Float32Array | null = null;
  private dustCursor = 0;
  private exhaustPoints: THREE.Points | null = null;
  private exhaustPositions: Float32Array | null = null;
  private exhaustVelocities: Float32Array | null = null;
  private exhaustLife: Float32Array | null = null;
  private exhaustCursor = 0;
  private exhaustAcc = 0;
  private exhaustMat: THREE.PointsMaterial | null = null;
  private villagers: Villager[] = [];

  private colliders: RAPIER_NS.Collider[] = [];
  private bodies: RAPIER_NS.RigidBody[] = [];
  private rapierWorld: RAPIER_NS.World;
  private RAPIER: typeof RAPIER_NS;

  readonly sunLight: THREE.DirectionalLight;
  readonly fillLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  constructor(
    scene: THREE.Scene,
    RAPIER: typeof RAPIER_NS,
    rapierWorld: RAPIER_NS.World,
    route: RouteSpec,
    textures: WorldTextures,
    propsGltf: THREE.Group,
    lights: {
      sun: THREE.DirectionalLight;
      fill: THREE.DirectionalLight;
      hemi: THREE.HemisphereLight;
      fog: THREE.FogExp2;
    }
  ) {
    this.RAPIER = RAPIER;
    this.rapierWorld = rapierWorld;
    this.route = route;
    this.sunLight = lights.sun;
    this.fillLight = lights.fill;
    this.hemiLight = lights.hemi;
    this.fog = lights.fog;
    this.roadHalfWidth = route.difficulty >= 4 ? 4.55 : 5.4;

    this.asphaltMat = new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: textures.asphaltRough,
      roughness: 0.72,
      metalness: 0.06,
    });
    this.gravelMat = new THREE.MeshStandardMaterial({
      map: textures.gravel,
      normalMap: textures.gravelNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: textures.gravelRough,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.brokenMat = new THREE.MeshStandardMaterial({
      map: textures.broken,
      normalMap: textures.gravelNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.88,
      metalness: 0.03,
    });
    this.snowMat = new THREE.MeshStandardMaterial({
      map: textures.snow,
      normalMap: textures.gravelNormal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.65,
      metalness: 0.08,
    });
    this.terrainMat = new THREE.MeshStandardMaterial({
      map: textures.terrain,
      normalMap: textures.terrainNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.terrainRough,
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this.sharedMaterials.push(this.asphaltMat, this.gravelMat, this.brokenMat, this.snowMat, this.terrainMat);

    // 1. Build 3D Himalayan mountain spline with steep climbs, descents & hairpin switchbacks
    const rng = mulberry32(route.seed);
    const controlPts: THREE.Vector3[] = [];
    const numCtrl = 30;
    const stepLen = route.distanceM / (numCtrl - 1);
    let cx = 0;
    let cy = 14;
    let cz = 0;
    let heading = 0;

    for (let i = 0; i < numCtrl; i++) {
      controlPts.push(new THREE.Vector3(cx, cy, cz));
      const prog = i / (numCtrl - 1);

      if (i >= 2) {
        const turnScale = 0.24 + (route.hairpins / 12) * 0.48;
        const wave = Math.sin(prog * Math.PI * (2.6 + route.hairpins * 0.48) + route.seed * 0.1);
        heading += wave * turnScale + (rng() - 0.5) * 0.2;
        heading = Math.max(-1.12, Math.min(1.12, heading));
      }

      // Varied mountain profile: steep uphill climbs (+6..11 deg), flat bridge crossings, and steep downhill descents (-6..11 deg)
      let dy = 0;
      if (i === 0 || i === 1) {
        dy = 0.35;
      } else if (prog >= 0.41 && prog <= 0.52) {
        // Level suspension bridge valley crossing
        dy = -0.35 * Math.sin(((prog - 0.41) / 0.11) * Math.PI);
      } else if (prog >= 0.26 && prog <= 0.34) {
        // First bridge approach
        dy = 0.2;
      } else if (prog >= 0.70 && prog <= 0.77) {
        // Rural single-lane bridge gorge crossing
        dy = -0.25;
      } else if (prog < 0.41) {
        // Steep uphill climb!
        dy = (route.elevationGain / (numCtrl * 0.34)) * (0.75 + rng() * 0.55);
      } else if (prog < 0.70) {
        // High mountain ridge climb
        dy = (route.elevationGain / (numCtrl * 0.38)) * (0.65 + rng() * 0.65);
      } else {
        // Dramatic steep downhill descent!
        dy = -(route.elevationGain / (numCtrl * 0.30)) * (0.85 + rng() * 0.45);
      }

      cx += Math.sin(heading) * stepLen;
      cz += Math.cos(heading) * stepLen;
      cy = Math.max(8, cy + dy);
    }

    this.curve = new THREE.CatmullRomCurve3(controlPts, false, 'catmullrom', 0.45);
    this.totalLength = this.curve.getLength();

    // Define varied bridge zones along this route
    const bridgeDefs: { startT: number; endT: number; type: BridgeType; halfWidth: number; isSingleLane: boolean }[] = [
      {
        startT: 0.27,
        endT: 0.32,
        type: route.difficulty <= 2 ? 'concrete' : 'steel',
        halfWidth: route.difficulty <= 2 ? 4.6 : 4.1,
        isSingleLane: false,
      },
      {
        startT: 0.43,
        endT: 0.50,
        type: 'suspension',
        halfWidth: 3.85,
        isSingleLane: false,
      },
    ];
    if (route.difficulty >= 2) {
      bridgeDefs.push({
        startT: 0.71,
        endT: 0.76,
        type: 'single_lane',
        halfWidth: 2.85,
        isSingleLane: true,
      });
    }

    const sampleCount = Math.floor(this.totalLength / 4.0);
    for (let i = 0; i <= sampleCount; i++) {
      const t = i / sampleCount;
      const point = this.curve.getPointAt(t);
      const tangent = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent).normalize();
      const gradeDeg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(tangent.y, -0.5, 0.5)));

      let surface: SurfaceType;
      let bridgeType: BridgeType | null = null;
      let isSingleLaneBridge = false;
      let sampleHalfW = this.roadHalfWidth;

      const activeBridge = bridgeDefs.find((b) => t >= b.startT && t <= b.endT);
      if (activeBridge) {
        surface = 'bridge';
        bridgeType = activeBridge.type;
        isSingleLaneBridge = activeBridge.isSingleLane;
        sampleHalfW = activeBridge.halfWidth;
      } else if (route.hasRiverCrossing && t >= 0.62 && t <= 0.65) {
        surface = 'water';
      } else {
        const mixIdx = Math.min(route.surfaceMix.length - 1, Math.floor(t * route.surfaceMix.length));
        surface = route.surfaceMix[mixIdx];
        // Narrow cliffside stretches on harder mountain routes
        if (route.difficulty >= 3 && t > 0.14 && t < 0.90) {
          const narrowWave = Math.sin(t * Math.PI * 6.0) * 0.55;
          sampleHalfW = Math.max(3.65, this.roadHalfWidth - 0.45 + narrowWave);
        }
      }

      // Smooth width transition right before/after single-lane bridges
      for (const b of bridgeDefs) {
        if (b.isSingleLane) {
          const margin = 0.015;
          if (t >= b.startT - margin && t < b.startT) {
            const k = (t - (b.startT - margin)) / margin;
            sampleHalfW = THREE.MathUtils.lerp(sampleHalfW, b.halfWidth, k);
          } else if (t > b.endT && t <= b.endT + margin) {
            const k = 1 - (t - b.endT) / margin;
            sampleHalfW = THREE.MathUtils.lerp(sampleHalfW, b.halfWidth, k);
          }
        }
      }

      // Realistic speed limit per road type & slope
      let speedLimitKmh = 60;
      if (isSingleLaneBridge) speedLimitKmh = 20;
      else if (surface === 'bridge') speedLimitKmh = 30;
      else if (surface === 'mud' || surface === 'snow' || surface === 'water') speedLimitKmh = 25;
      else if (surface === 'gravel' || surface === 'broken') speedLimitKmh = 40;
      else if (Math.abs(gradeDeg) > 6.5 || sampleHalfW < 4.2) speedLimitKmh = 35;
      else if (route.difficulty === 1) speedLimitKmh = 70;

      this.samples.push({
        s: t * this.totalLength,
        t,
        point,
        tangent,
        right,
        surface,
        gradeDeg,
        roadHalfWidth: sampleHalfW,
        speedLimitKmh,
        bridgeType,
        isSingleLaneBridge,
      });
    }

    for (const b of bridgeDefs) {
      const midIdx = Math.floor(((b.startT + b.endT) * 0.5) * (this.samples.length - 1));
      const midSmp = this.samples[midIdx];
      this.bridges.push({
        type: b.type,
        startS: b.startT * this.totalLength,
        endS: b.endT * this.totalLength,
        startT: b.startT,
        endT: b.endT,
        halfWidth: b.halfWidth,
        isSingleLane: b.isSingleLane,
        midPoint: midSmp.point.clone(),
        warned: false,
      });
    }

    for (let i = 10; i < this.samples.length - 10; i += 6) {
      const smp = this.samples[i];
      if ((smp.surface === 'gravel' || smp.surface === 'mud' || smp.surface === 'broken') && rng() < 0.48) {
        this.potholesS.push(smp.s);
      }
    }

    // 2. Dynamic Atmospheric Sky Dome & Drifting Clouds
    this.buildSkyAndClouds(rng);

    // 3. Road Mesh + Terraced Mountain Terrain + Steel Guardrails + Rapier Collider
    this.buildRoadAndTerrain();

    // 4. Sculpted Multi-Ridge Himalayan Mountain Range (no low-poly cones!)
    this.buildHimalayanRange(rng);

    // 5. Animated River, Suspension Bridge & Cliffside Waterfall
    this.buildRiverBridgeAndWaterfall();

    // 6. Nepali Villages, Tea Shops, Stupas, Traffic Signs, KM Stones, Instanced Swaying Forest & Landslides
    this.buildPropsAndZones(propsGltf, rng);

    // 7. Weather & Tire Spray Particle Systems (Rain, Snow, Mud/Dust)
    this.buildParticleSystems();

    scene.add(this.group);
  }

  private buildSkyAndClouds(rng: () => number): void {
    const skyGeo = new THREE.SphereGeometry(1350, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNightFactor;
        varying vec3 vDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -1.0, 1.0);
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(max(h, 1e-4), 0.52))
            : mix(uHorizon, uGround, pow(max(-h, 1e-4), 0.45));

          // Sun disc & warm atmospheric halo
          float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunAmt, 14.0) * 0.28 * (1.0 - uNightFactor);
          col += uSunColor * smoothstep(0.996, 0.9992, sunAmt) * 1.4 * (1.0 - uNightFactor);

          // Subtle stars at night
          if (uNightFactor > 0.1 && h > 0.08) {
            vec2 starUv = floor(d.xz / max(h, 0.15) * 95.0);
            float st = step(0.993, hash(starUv));
            col += vec3(0.85, 0.92, 1.0) * st * uNightFactor * smoothstep(0.08, 0.35, h);
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.group.add(this.skyDome);

    // Drifting Himalayan volumetric cloud clusters (3-4 overlapping puffs per cloud)
    const cloudGeo = new THREE.SphereGeometry(1, 9, 6);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#f5f8fc',
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const center = this.samples[Math.floor(this.samples.length * 0.5)].point;
    for (let i = 0; i < 16; i++) {
      const cluster = new THREE.Group();
      const ang = rng() * Math.PI * 2;
      const dist = 160 + rng() * 680;
      cluster.position.set(
        center.x + Math.cos(ang) * dist,
        center.y + 145 + rng() * 95,
        center.z + Math.sin(ang) * dist
      );
      const puffs = 3 + Math.floor(rng() * 2);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        const sx = 28 + rng() * 38;
        const sy = 12 + rng() * 14;
        const sz = 22 + rng() * 30;
        puff.scale.set(sx, sy, sz);
        puff.position.set((p - 1.2) * 26 + (rng() - 0.5) * 14, (rng() - 0.5) * 8, (rng() - 0.5) * 18);
        cluster.add(puff);
      }
      this.cloudGroup.add(cluster);
    }
    this.group.add(this.cloudGroup);
  }

  private buildRoadAndTerrain(): void {
    const N = this.samples.length;
    const hw = this.roadHalfWidth;
    const isSnowyRoute = Boolean(this.route.isSnowy);

    const bucketPos: Record<'asphalt' | 'gravel' | 'broken' | 'snow', number[]> = {
      asphalt: [],
      gravel: [],
      broken: [],
      snow: [],
    };
    const bucketUv: Record<'asphalt' | 'gravel' | 'broken' | 'snow', number[]> = {
      asphalt: [],
      gravel: [],
      broken: [],
      snow: [],
    };

    const colVerts: number[] = [];
    const colIndices: number[] = [];

    const terrVerts: number[] = [];
    const terrUvs: number[] = [];
    const terrCols: number[] = [];
    const terrIndices: number[] = [];

    const profileOffsets = [-82, -38, -13, -hw - 0.85, hw + 0.85, 13, 40, 86];
    const profileCols = profileOffsets.length;

    for (let i = 0; i < N; i++) {
      const smp = this.samples[i];
      const p = smp.point;
      const r = smp.right;
      const shw = smp.roadHalfWidth;
      const vCoord = smp.s * 0.12;

      const cOffs = [
        { d: -shw - 2.2, dy: 0.85 },
        { d: -shw, dy: 0.0 },
        { d: shw, dy: 0.0 },
        { d: shw + 2.2, dy: 1.75 },
      ];
      for (const co of cOffs) {
        colVerts.push(p.x + r.x * co.d, p.y + co.dy, p.z + r.z * co.d);
      }

      const rowProfileOffsets = [-82, -38, -13, -shw - 0.85, shw + 0.85, 13, 40, 86];
      for (let j = 0; j < profileCols; j++) {
        const d = rowProfileOffsets[j];
        let dy = -0.18;
        const col = new THREE.Color('#3b6d34');
        const wave = Math.sin(smp.s * 0.032 + j * 1.4) * 3.8 + Math.cos(smp.s * 0.075 - j) * 1.4;

        if (j === 0) {
          dy = -38 + wave;
          col.set(isSnowyRoute ? '#596b6e' : '#26492a');
        } else if (j === 1) {
          dy = -18 + Math.floor(wave * 0.4) * 1.6;
          col.set(isSnowyRoute ? '#7d8c92' : '#3d6e35');
        } else if (j === 2) {
          dy = -4.2 + wave * 0.25;
          col.set(isSnowyRoute ? '#a9b7bf' : '#586644');
        } else if (j === 3 || j === 4) {
          dy = -0.22;
          col.set(isSnowyRoute ? '#bfc8cf' : '#5a554a');
        } else if (j === 5) {
          dy = 5.2 + Math.abs(wave) * 0.65;
          col.set(isSnowyRoute ? '#8e989f' : '#656056');
        } else if (j === 6) {
          dy = 22 + Math.floor(Math.sin(smp.s * 0.048) * 2.5) * 2.1;
          col.set(isSnowyRoute ? '#cfd9e0' : '#3d6c35');
        } else {
          dy = 50 + wave * 2.6;
          col.set(isSnowyRoute ? '#e8f0f6' : '#526549');
        }

        if (smp.surface === 'bridge' && (j === 3 || j === 4)) {
          dy = -9.5;
        }

        terrVerts.push(p.x + r.x * d, p.y + dy, p.z + r.z * d);
        terrUvs.push((d + 90) * 0.045, smp.s * 0.045);
        terrCols.push(col.r, col.g, col.b);
      }

      if (i < N - 1) {
        const next = this.samples[i + 1];
        const p1 = next.point;
        const r1 = next.right;
        const shw1 = next.roadHalfWidth;
        const vCoord1 = next.s * 0.12;

        const l0x = p.x - r.x * shw, l0y = p.y, l0z = p.z - r.z * shw;
        const r0x = p.x + r.x * shw, r0y = p.y, r0z = p.z + r.z * shw;
        const l1x = p1.x - r1.x * shw1, l1y = p1.y, l1z = p1.z - r1.z * shw1;
        const r1x = p1.x + r1.x * shw1, r1y = p1.y, r1z = p1.z + r1.z * shw1;

        let bucket: 'asphalt' | 'gravel' | 'broken' | 'snow' = 'gravel';
        if (smp.surface === 'asphalt' || (smp.surface === 'bridge' && smp.bridgeType !== 'single_lane')) bucket = 'asphalt';
        else if (smp.surface === 'broken' || smp.bridgeType === 'single_lane') bucket = 'broken';
        else if (smp.surface === 'snow') bucket = 'snow';

        bucketPos[bucket].push(l0x, l0y, l0z, l1x, l1y, l1z, r0x, r0y, r0z);
        bucketUv[bucket].push(0, vCoord, 0, vCoord1, 1, vCoord);
        bucketPos[bucket].push(r0x, r0y, r0z, l1x, l1y, l1z, r1x, r1y, r1z);
        bucketUv[bucket].push(1, vCoord, 0, vCoord1, 1, vCoord1);

        const baseC = i * 4;
        const nextC = (i + 1) * 4;
        for (let k = 0; k < 3; k++) {
          colIndices.push(baseC + k, nextC + k, baseC + k + 1);
          colIndices.push(baseC + k + 1, nextC + k, nextC + k + 1);
        }

        const baseT = i * profileCols;
        const nextT = (i + 1) * profileCols;
        for (let k = 0; k < profileCols - 1; k++) {
          terrIndices.push(baseT + k, nextT + k, baseT + k + 1);
          terrIndices.push(baseT + k + 1, nextT + k, nextT + k + 1);
        }
      }
    }

    const matMap = {
      asphalt: this.asphaltMat,
      gravel: this.gravelMat,
      broken: this.brokenMat,
      snow: this.snowMat,
    };
    for (const key of ['asphalt', 'gravel', 'broken', 'snow'] as const) {
      if (bucketPos[key].length > 0) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(bucketPos[key], 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucketUv[key], 2));
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, matMap[key]);
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }

    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.Float32BufferAttribute(terrVerts, 3));
    tGeo.setAttribute('uv', new THREE.Float32BufferAttribute(terrUvs, 2));
    tGeo.setAttribute('color', new THREE.Float32BufferAttribute(terrCols, 3));
    tGeo.setIndex(terrIndices);
    tGeo.computeVertexNormals();
    const tMesh = new THREE.Mesh(tGeo, this.terrainMat);
    tMesh.receiveShadow = true;
    this.group.add(tMesh);

    const centerSmp = this.samples[Math.floor(this.samples.length * 0.5)].point;
    const valleyGeo = new THREE.PlaneGeometry(2600, 2600);
    valleyGeo.rotateX(-Math.PI / 2);
    const valleyMat = new THREE.MeshStandardMaterial({
      color: isSnowyRoute ? '#495a63' : '#26442f',
      roughness: 0.96,
    });
    const valleyFloor = new THREE.Mesh(valleyGeo, valleyMat);
    valleyFloor.position.set(centerSmp.x, -30, centerSmp.z);
    this.group.add(valleyFloor);

    // Cliffside Highway Guard Posts + Steel W-Beam Guardrails (with realistic unprotected cliff gaps on dangerous mountain sections!)
    const postGeo = new THREE.BoxGeometry(0.26, 0.94, 0.26);
    const postMat = new THREE.MeshStandardMaterial({ color: '#e6e3da', roughness: 0.65 });
    const hazardPostMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.48 });
    const railGeo = new THREE.BoxGeometry(0.12, 0.32, 4.3);
    const railMat = new THREE.MeshStandardMaterial({ color: '#b4bcc6', roughness: 0.42, metalness: 0.68 });

    const postMats: THREE.Matrix4[] = [];
    const hazardMats: THREE.Matrix4[] = [];
    const railMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (let i = 2; i < N - 2; i += 2) {
      const smp = this.samples[i];
      if (smp.surface === 'bridge') continue;
      const shw = smp.roadHalfWidth;
      const gx = smp.point.x - smp.right.x * (shw + 0.38);
      const gy = smp.point.y + 0.44;
      const gz = smp.point.z - smp.right.z * (shw + 0.38);
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, Math.atan2(smp.tangent.x, smp.tangent.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();

      // Leave realistic barrier gaps on exposed rocky/mud/gravel mountain cliff stretches
      const exposedCliff =
        (this.route.difficulty >= 3 && (i % 14 >= 8 && i % 14 <= 12)) ||
        (smp.surface === 'mud' && i % 8 >= 4);

      if (exposedCliff) {
        if (i % 4 === 0) hazardMats.push(dummy.matrix.clone());
      } else {
        postMats.push(dummy.matrix.clone());
        if (i % 2 === 0 && i < N - 3) {
          dummy.position.set(gx, gy + 0.16, gz);
          dummy.updateMatrix();
          railMats.push(dummy.matrix.clone());
        }
      }
    }

    if (postMats.length > 0) {
      const postInst = new THREE.InstancedMesh(postGeo, postMat, postMats.length);
      postMats.forEach((m, idx) => postInst.setMatrixAt(idx, m));
      postInst.instanceMatrix.needsUpdate = true;
      this.group.add(postInst);
    }
    if (hazardMats.length > 0) {
      const hazInst = new THREE.InstancedMesh(postGeo, hazardPostMat, hazardMats.length);
      hazardMats.forEach((m, idx) => hazInst.setMatrixAt(idx, m));
      hazInst.instanceMatrix.needsUpdate = true;
      this.group.add(hazInst);
    }
    if (railMats.length > 0) {
      const railInst = new THREE.InstancedMesh(railGeo, railMat, railMats.length);
      railMats.forEach((m, idx) => railInst.setMatrixAt(idx, m));
      railInst.instanceMatrix.needsUpdate = true;
      this.group.add(railInst);
    }

    // Rapier static trimesh collider for road & curbs
    const rb = this.rapierWorld.createRigidBody(this.RAPIER.RigidBodyDesc.fixed());
    const colDesc = this.RAPIER.ColliderDesc.trimesh(new Float32Array(colVerts), new Uint32Array(colIndices))
      .setFriction(0.0)
      .setRestitution(0.05);
    const col = this.rapierWorld.createCollider(colDesc, rb);
    this.bodies.push(rb);
    this.colliders.push(col);
  }

  private buildHimalayanRange(rng: () => number): void {
    // Realistic sculpted 360-degree multi-layered Himalayan mountain range (high-detail noise ridges!)
    const center = this.samples[Math.floor(this.samples.length * 0.5)].point;
    const rangeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.02,
    });

    const rings = [
      { innerR: 290, outerR: 620, maxH: 210, baseY: -35, snowLine: 0.68, segA: 128, segR: 16 },
      { innerR: 540, outerR: 1120, maxH: 430, baseY: -45, snowLine: 0.52, segA: 144, segR: 20 },
    ];

    for (let ringIdx = 0; ringIdx < rings.length; ringIdx++) {
      const cfg = rings[ringIdx];
      const verts: number[] = [];
      const cols: number[] = [];
      const indices: number[] = [];
      const cSnow = new THREE.Color('#eef5fc');
      const cRock = new THREE.Color('#5a626e');
      const cMid = new THREE.Color('#3e5746');
      const cFoot = new THREE.Color('#2a4538');
      const tmp = new THREE.Color();

      for (let r = 0; r <= cfg.segR; r++) {
        const rn = r / cfg.segR;
        const radius = THREE.MathUtils.lerp(cfg.innerR, cfg.outerR, rn);
        // Bell-curve ridge envelope so peaks rise dramatically in the middle of the ring
        const envelope = Math.sin(rn * Math.PI);
        for (let a = 0; a <= cfg.segA; a++) {
          const ang = (a / cfg.segA) * Math.PI * 2;
          const wx = center.x + Math.cos(ang) * radius;
          const wz = center.z + Math.sin(ang) * radius;
          const n = ridgeNoise(wx, wz, this.route.seed * 0.13 + ringIdx * 7.3);
          const peakMod = 0.65 + 0.35 * Math.sin(ang * (5 + ringIdx * 3) + rng() * 0.02);
          const elev = envelope * n * peakMod * cfg.maxH;
          const wy = cfg.baseY + elev;

          verts.push(wx, wy, wz);

          const hNorm = elev / cfg.maxH;
          if (hNorm > cfg.snowLine) {
            const sBlend = Math.min(1, (hNorm - cfg.snowLine) / 0.18);
            tmp.copy(cRock).lerp(cSnow, sBlend);
          } else if (hNorm > cfg.snowLine * 0.55) {
            const rBlend = (hNorm - cfg.snowLine * 0.55) / (cfg.snowLine * 0.45);
            tmp.copy(cMid).lerp(cRock, rBlend);
          } else {
            const fBlend = hNorm / Math.max(0.01, cfg.snowLine * 0.55);
            tmp.copy(cFoot).lerp(cMid, fBlend);
          }
          cols.push(tmp.r, tmp.g, tmp.b);
        }
      }

      const stride = cfg.segA + 1;
      for (let r = 0; r < cfg.segR; r++) {
        for (let a = 0; a < cfg.segA; a++) {
          const i0 = r * stride + a;
          const i1 = i0 + 1;
          const i2 = i0 + stride;
          const i3 = i2 + 1;
          indices.push(i0, i2, i1);
          indices.push(i1, i2, i3);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, rangeMat);
      this.group.add(mesh);
    }
  }

  private buildRiverBridgeAndWaterfall(): void {
    if (this.bridges.length === 0) return;

    const waterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.waterUniforms.uTime,
        uDeep: { value: new THREE.Color('#105a6d') },
        uFoam: { value: new THREE.Color('#bde7f2') },
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(p.x * 0.25 + uTime * 2.4) * 0.16 + cos(p.z * 0.22 + uTime * 1.9) * 0.14;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uFoam;
        varying vec2 vUv;
        void main() {
          float ripple = sin(vUv.x * 52.0 + uTime * 3.8) * cos(vUv.y * 30.0 - uTime * 2.6);
          float foam = smoothstep(0.58, 0.90, ripple);
          vec3 col = mix(uDeep, uFoam, foam * 0.58);
          gl_FragColor = vec4(col, 0.92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
    });

    const towerMat = new THREE.MeshStandardMaterial({ color: '#c43e2b', roughness: 0.46, metalness: 0.48 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.48, metalness: 0.68 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.88, metalness: 0.04 });
    const timberMat = new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.9, metalness: 0.02 });
    const cableMat = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.55, metalness: 0.72 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45 });
    const riverGeo = new THREE.PlaneGeometry(340, 82, 20, 10);
    riverGeo.rotateX(-Math.PI / 2);

    for (const bz of this.bridges) {
      const bSamples = this.samples.filter((s) => s.t >= bz.startT && s.t <= bz.endT);
      if (bSamples.length < 3) continue;

      const start = bSamples[0];
      const mid = bSamples[Math.floor(bSamples.length / 2)];
      const end = bSamples[bSamples.length - 1];
      const hw = bz.halfWidth + 0.35;

      // Flowing Himalayan river beneath every bridge
      const river = new THREE.Mesh(riverGeo, waterMat);
      river.position.set(mid.point.x, mid.point.y - 9.8, mid.point.z);
      river.rotation.y = Math.atan2(mid.tangent.x, mid.tangent.z);
      this.group.add(river);

      if (bz.type === 'suspension') {
        this.bridgeMidPoint = mid.point.clone();

        // Cascading Himalayan Waterfall overlooking the main suspension bridge!
        const wfMat = new THREE.ShaderMaterial({
          uniforms: { uTime: this.waterUniforms.uTime },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            varying vec2 vUv;
            void main() {
              float stream = sin(vUv.x * 26.0) * 0.5 + 0.5;
              float fall = sin(vUv.y * 28.0 + uTime * 9.5) * 0.5 + 0.5;
              float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
              float foam = mix(0.55, 1.0, stream * fall);
              vec3 col = mix(vec3(0.55, 0.82, 0.92), vec3(0.95, 0.98, 1.0), foam);
              gl_FragColor = vec4(col, edge * 0.84);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        });
        const wfGeo = new THREE.PlaneGeometry(8.5, 42, 4, 8);
        const waterfall = new THREE.Mesh(wfGeo, wfMat);
        waterfall.position.set(
          mid.point.x + mid.right.x * 46,
          mid.point.y + 11,
          mid.point.z + mid.right.z * 46
        );
        waterfall.lookAt(mid.point.x, mid.point.y + 4, mid.point.z);
        this.group.add(waterfall);

        // Red Suspension Towers
        for (const anchor of [start, end]) {
          for (const side of [-1, 1]) {
            const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 14.5, 0.68), towerMat);
            pylon.position.set(
              anchor.point.x + anchor.right.x * hw * side,
              anchor.point.y + 6.7,
              anchor.point.z + anchor.right.z * hw * side
            );
            pylon.castShadow = true;
            this.group.add(pylon);
          }
          const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.85, 0.62, 0.62), towerMat);
          bar.position.set(anchor.point.x, anchor.point.y + 13.0, anchor.point.z);
          bar.rotation.y = Math.atan2(anchor.tangent.x, anchor.tangent.z);
          this.group.add(bar);
        }

        // Side guardrails + vertical suspender cables
        for (let i = 0; i < bSamples.length - 1; i++) {
          const a = bSamples[i];
          const b = bSamples[i + 1];
          const len = a.point.distanceTo(b.point);
          const yaw = Math.atan2(a.tangent.x, a.tangent.z);
          const u = i / Math.max(1, bSamples.length - 1);
          const cableH = 3.2 + Math.pow((u - 0.5) * 2, 2) * 9.5;
          for (const side of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.12, len + 0.12), cableMat);
            rail.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 0.65,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            rail.rotation.y = yaw;
            this.group.add(rail);

            if (i % 2 === 0) {
              const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, cableH, 6), cableMat);
              hanger.position.set(
                a.point.x + a.right.x * hw * side,
                a.point.y + cableH * 0.5 + 0.6,
                a.point.z + a.right.z * hw * side
              );
              this.group.add(hanger);
            }
          }
        }
      } else if (bz.type === 'steel') {
        // Steel Truss Mountain Bridge (heavy grey steel side trusses + overhead cross-braces)
        for (let i = 0; i < bSamples.length - 1; i++) {
          const a = bSamples[i];
          const b = bSamples[i + 1];
          const len = a.point.distanceTo(b.point);
          const yaw = Math.atan2(a.tangent.x, a.tangent.z);
          for (const side of [-1, 1]) {
            const lowBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.45, len + 0.14), steelMat);
            lowBeam.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 0.35,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            lowBeam.rotation.y = yaw;
            this.group.add(lowBeam);

            const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.35, len + 0.14), steelMat);
            topBeam.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 4.8,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            topBeam.rotation.y = yaw;
            this.group.add(topBeam);

            const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.9, 0.28), steelMat);
            post.position.set(a.point.x + a.right.x * hw * side, a.point.y + 2.45, a.point.z + a.right.z * hw * side);
            post.rotation.y = yaw;
            this.group.add(post);
          }
          if (i % 2 === 0) {
            const cross = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.4, 0.28, 0.28), steelMat);
            cross.position.set(a.point.x, a.point.y + 4.85, a.point.z);
            cross.rotation.y = yaw;
            this.group.add(cross);
          }
        }
      } else if (bz.type === 'concrete') {
        // Concrete Highway Bridge (tall concrete gorge piers + solid concrete side parapets)
        for (let i = 0; i < bSamples.length - 1; i++) {
          const a = bSamples[i];
          const b = bSamples[i + 1];
          const len = a.point.distanceTo(b.point);
          const yaw = Math.atan2(a.tangent.x, a.tangent.z);
          for (const side of [-1, 1]) {
            const wall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.05, len + 0.12), concreteMat);
            wall.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 0.52,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            wall.rotation.y = yaw;
            this.group.add(wall);
          }
          if (i === Math.floor(bSamples.length * 0.3) || i === Math.floor(bSamples.length * 0.7)) {
            const pier = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.6, 12.0, 1.6), concreteMat);
            pier.position.set(a.point.x, a.point.y - 6.0, a.point.z);
            pier.rotation.y = yaw;
            this.group.add(pier);
          }
        }
      } else if (bz.type === 'single_lane') {
        // Narrow Single-Lane Old Rural Mountain Bridge (weathered timber rails + hazard approach markers)
        for (let i = 0; i < bSamples.length - 1; i++) {
          const a = bSamples[i];
          const b = bSamples[i + 1];
          const len = a.point.distanceTo(b.point);
          const yaw = Math.atan2(a.tangent.x, a.tangent.z);
          for (const side of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, len + 0.10), timberMat);
            rail.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 0.44,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            rail.rotation.y = yaw;
            this.group.add(rail);
          }
        }
        // Bright yellow-black hazard entry bollards at both ends of single-lane bridge
        for (const endSmp of [start, end]) {
          for (const side of [-1, 1]) {
            const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.32), hazardMat);
            bollard.position.set(
              endSmp.point.x + endSmp.right.x * hw * side,
              endSmp.point.y + 0.75,
              endSmp.point.z + endSmp.right.z * hw * side
            );
            this.group.add(bollard);
          }
        }
      }
    }
  }

  private buildPropsAndZones(propsGltf: THREE.Group, rng: () => number): void {
    const findProto = (name: string): THREE.Object3D | null => {
      let found: THREE.Object3D | null = null;
      propsGltf.traverse((o) => {
        if (o.name === name) found = o;
      });
      return found;
    };

    // Three village house styles (tile roof, tin roof, concrete with roof terrace), varied along the road
    // Walking villagers: three clothing variants built in scripts/build_models.py
    const villagerVariants = ['NepaliVillagerA', 'NepaliVillagerB', 'NepaliVillagerC']
      .map((name) => ({ name, proto: findProto(name) }))
      .filter((v): v is { name: string; proto: THREE.Object3D } => v.proto !== null);
    const houseProtos = ['NepaliHouse', 'NepaliHouseTin', 'NepaliHouseFlat']
      .map((name) => findProto(name))
      .filter((p): p is THREE.Object3D => p !== null);
    const shopProto = findProto('NepaliShop');
    const stupaProto = findProto('StupaTemple');
    const treeProto = findProto('PineTree');
    const pumpProto = findProto('PetrolPump');
    const paxProto = findProto('Passenger');
    const signProto = findProto('TrafficSign');
    const kmProto = findProto('KmStone');

    const hw = this.roadHalfWidth;

    const stopList = [
      { en: 'Kalanki Bus Park', ne: 'कलंकी बसपार्क' },
      { en: 'Thankot Pass', ne: 'थानकोट भन्ज्याङ' },
      { en: 'Naubise Bazaar', ne: 'नौबिसे बजार' },
      { en: 'Mugling Junction', ne: 'मुग्लिन चोक' },
      { en: 'Dumre Village', ne: 'डुम्रे गाउँ' },
      { en: 'Himalayan Terminus', ne: 'हिमालयन बसपार्क' },
    ];

    for (let sIdx = 0; sIdx < this.route.stops; sIdx++) {
      const t = (sIdx + 1) / this.route.stops;
      const clampedT = Math.min(0.96, t * 0.96);
      const sampleIdx = Math.min(this.samples.length - 1, Math.floor(clampedT * (this.samples.length - 1)));
      const smp = this.samples[sampleIdx];
      const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);

      const ringGeo = new THREE.RingGeometry(2.6, 3.35, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#22e58b',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(smp.point.x, smp.point.y + 0.08, smp.point.z);
      this.group.add(ringMesh);

      const shelter = new THREE.Group();
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.2, 5.4),
        new THREE.MeshStandardMaterial({ color: '#c93424', roughness: 0.58 })
      );
      roof.position.set(0, 2.8, 0);
      shelter.add(roof);
      const postMat = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.7 });
      for (const pz of [-2.2, 2.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.18), postMat);
        post.position.set(0.9, 1.4, pz);
        shelter.add(post);
      }
      shelter.position.set(
        smp.point.x + smp.right.x * (hw + 2.2),
        smp.point.y,
        smp.point.z + smp.right.z * (hw + 2.2)
      );
      shelter.rotation.y = yaw;
      this.group.add(shelter);

      const waitingCount = sIdx === this.route.stops - 1 ? 0 : 4 + Math.floor(rng() * 5);
      const paxMeshes: THREE.Object3D[] = [];
      const paxHomePos: THREE.Vector3[] = [];
      if (paxProto) {
        for (let pIdx = 0; pIdx < Math.min(waitingCount, 5); pIdx++) {
          const pax = paxProto.clone(true);
          const along = (pIdx - 2) * 0.92;
          const pPos = new THREE.Vector3(
            smp.point.x + smp.right.x * (hw + 1.15) + smp.tangent.x * along,
            smp.point.y,
            smp.point.z + smp.right.z * (hw + 1.15) + smp.tangent.z * along
          );
          pax.position.copy(pPos);
          pax.rotation.y = yaw - Math.PI / 2;
          this.group.add(pax);
          paxMeshes.push(pax);
          paxHomePos.push(pPos);
        }
      }

      // Nepali Village cluster: houses (styles alternate along the road) + roadside tea shop + stupa
      if (houseProtos.length > 0) {
        for (let h = 0; h < 2; h++) {
          const house = houseProtos[(sIdx * 2 + h) % houseProtos.length].clone(true);
          const offsetAlong = h === 0 ? -10 : 11;
          house.position.set(
            smp.point.x + smp.right.x * (hw + 6.8) + smp.tangent.x * offsetAlong,
            smp.point.y + 0.35,
            smp.point.z + smp.right.z * (hw + 6.8) + smp.tangent.z * offsetAlong
          );
          house.rotation.y = yaw - Math.PI / 2;
          this.group.add(house);
        }
      }
      // Walking villagers on the road shoulder: every other village stop, one or two each, some standing still
      if (villagerVariants.length > 0 && sIdx % 2 === 1) {
        const count = 1 + Math.floor(rng() * 2);
        for (let k = 0; k < count; k++) {
          const variant = villagerVariants[Math.floor(rng() * villagerVariants.length)];
          const root = variant.proto.clone(true);
          const hipL = root.getObjectByName(`${variant.name}_HipL`);
          const hipR = root.getObjectByName(`${variant.name}_HipR`);
          const shL = root.getObjectByName(`${variant.name}_ShoulderL`);
          const shR = root.getObjectByName(`${variant.name}_ShoulderR`);
          if (!hipL || !hipR || !shL || !shR) continue;
          root.visible = false;
          this.group.add(root);
          this.villagers.push({
            root,
            hipL,
            hipR,
            shL,
            shR,
            point: smp.point.clone(),
            tangent: smp.tangent.clone(),
            right: smp.right.clone(),
            lateral: hw + 2.2 + rng() * 1.6,
            speed: rng() < 0.3 ? 0 : 0.9 + rng() * 0.5,
            range: 3 + rng() * 4,
            distance: rng() * 40,
          });
        }
      }
      if (shopProto) {
        const shop = shopProto.clone(true);
        shop.position.set(
          smp.point.x + smp.right.x * (hw + 5.2) + smp.tangent.x * -4.2,
          smp.point.y + 0.15,
          smp.point.z + smp.right.z * (hw + 5.2) + smp.tangent.z * -4.2
        );
        shop.rotation.y = yaw - Math.PI / 2;
        this.group.add(shop);
      }
      if (stupaProto && sIdx % 2 === 0) {
        const stupa = stupaProto.clone(true);
        stupa.position.set(
          smp.point.x + smp.right.x * (hw + 9.0) + smp.tangent.x * 17,
          smp.point.y + 0.75,
          smp.point.z + smp.right.z * (hw + 9.0) + smp.tangent.z * 17
        );
        this.group.add(stupa);
      }

      const st = stopList[sIdx % stopList.length];
      this.busStops.push({
        index: sIdx,
        name: st.en,
        nameNe: st.ne,
        s: smp.s,
        position: smp.point.clone(),
        tangent: smp.tangent.clone(),
        waitingCount,
        served: false,
        boardingAnim: 0,
        paxMeshes,
        paxHomePos,
        ringMesh,
      });
    }

    // Petrol Pumps
    if (pumpProto) {
      for (const ft of [0.33, 0.68]) {
        const idx = Math.floor(ft * (this.samples.length - 1));
        const smp = this.samples[idx];
        const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);

        const pump = pumpProto.clone(true);
        pump.position.set(
          smp.point.x + smp.right.x * (hw + 4.3),
          smp.point.y,
          smp.point.z + smp.right.z * (hw + 4.3)
        );
        pump.rotation.y = yaw;
        this.group.add(pump);

        const ringGeo = new THREE.RingGeometry(2.4, 3.05, 24);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMesh = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
        );
        ringMesh.position.set(smp.point.x, smp.point.y + 0.09, smp.point.z);
        this.group.add(ringMesh);

        this.petrolPumps.push({ s: smp.s, position: smp.point.clone(), ringMesh });
      }
    }

    // Nepali Traffic Signs & Kilometer Milestone Stones along the highway
    for (let i = 6; i < this.samples.length - 6; i += 16) {
      const smp = this.samples[i];
      if (smp.surface === 'bridge') continue;
      const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      if (kmProto && i % 32 === 6) {
        const km = kmProto.clone(true);
        km.position.set(
          smp.point.x + smp.right.x * (hw + 1.05),
          smp.point.y,
          smp.point.z + smp.right.z * (hw + 1.05)
        );
        km.rotation.y = yaw;
        this.group.add(km);
      } else if (signProto && (Math.abs(smp.gradeDeg) > 3.5 || i % 32 === 22)) {
        const sign = signProto.clone(true);
        sign.position.set(
          smp.point.x + smp.right.x * (hw + 1.15),
          smp.point.y,
          smp.point.z + smp.right.z * (hw + 1.15)
        );
        sign.rotation.y = yaw;
        this.group.add(sign);
      }
    }

    // Landslide Boulder Obstacles
    if (this.route.hasLandslides) {
      const rockMat = new THREE.MeshStandardMaterial({ color: '#6b655c', roughness: 0.94, flatShading: true });
      const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
      const slideTs = [0.26, 0.57, 0.81];
      for (const st of slideTs) {
        const idx = Math.floor(st * (this.samples.length - 1));
        const smp = this.samples[idx];
        for (let b = 0; b < 3; b++) {
          const rock = new THREE.Mesh(rockGeo, rockMat);
          const rScale = 0.75 + rng() * 0.65;
          rock.scale.set(rScale, rScale * 0.75, rScale);
          const rx = smp.point.x + smp.right.x * (hw - 1.4 - b * 0.45) + smp.tangent.x * (b - 1) * 1.9;
          const ry = smp.point.y + 0.65 * rScale;
          const rz = smp.point.z + smp.right.z * (hw - 1.4 - b * 0.45) + smp.tangent.z * (b - 1) * 1.9;
          rock.position.set(rx, ry, rz);
          rock.castShadow = true;
          this.group.add(rock);

          const rb = this.rapierWorld.createRigidBody(this.RAPIER.RigidBodyDesc.fixed().setTranslation(rx, ry, rz));
          const col = this.rapierWorld.createCollider(this.RAPIER.ColliderDesc.ball(0.88 * rScale), rb);
          this.bodies.push(rb);
          this.colliders.push(col);
        }
        this.landslides.push({ s: smp.s, position: smp.point.clone(), warned: false });
      }
    }

    // OPTIMIZED INSTANCED HIMALAYAN PINE FOREST WITH GPU WIND SWAY!
    this.buildInstancedForest(treeProto, hw, rng);
  }

  private buildInstancedForest(treeProto: THREE.Object3D | null, hw: number, rng: () => number): void {
    const matrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (let i = 3; i < this.samples.length - 3; i += 2) {
      const smp = this.samples[i];
      if (smp.surface === 'bridge') continue;
      if (rng() < 0.76) {
        const dist = hw + 8.5 + rng() * 26;
        const dy = 2.6 + (dist - hw) * 0.44;
        const sc = 0.78 + rng() * 0.68;
        dummy.position.set(smp.point.x + smp.right.x * dist, smp.point.y + dy, smp.point.z + smp.right.z * dist);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }
      if (rng() < 0.58) {
        const dist = -(hw + 8.5 + rng() * 24);
        const dy = -4.6 + (dist + hw) * 0.42;
        const sc = 0.8 + rng() * 0.72;
        dummy.position.set(smp.point.x + smp.right.x * dist, smp.point.y + dy, smp.point.z + smp.right.z * dist);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }
    }
    if (matrices.length === 0) return;

    // Extract child meshes from PineTree proto and instance each part cleanly (only 6 draw calls for 300+ trees!)
    if (treeProto) {
      const partMeshes: THREE.Mesh[] = [];
      treeProto.traverse((o) => {
        if (o instanceof THREE.Mesh) partMeshes.push(o);
      });
      const localMat = new THREE.Matrix4();
      const finalMat = new THREE.Matrix4();
      const windUniforms = this.windUniforms;

      for (const pm of partMeshes) {
        const isFoliage = pm.name !== 'Tree_Trunk';
        const mat = (pm.material as THREE.MeshStandardMaterial).clone();
        if (isFoliage) {
          mat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = windUniforms.uTime;
            shader.vertexShader = shader.vertexShader.replace(
              '#include <common>',
              `#include <common>\nuniform float uTime;`
            );
            shader.vertexShader = shader.vertexShader.replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              float sway = sin(uTime * 1.6 + instanceMatrix[3][0] * 0.15 + instanceMatrix[3][2] * 0.15) * 0.14;
              transformed.x += sway * max(0.0, (position.y + 1.2) * 0.35);`
            );
          };
          mat.customProgramCacheKey = () => 'nepal_pine_wind_v1';
        }
        const inst = new THREE.InstancedMesh(pm.geometry, mat, matrices.length);
        pm.updateMatrix();
        localMat.copy(pm.matrix);
        for (let idx = 0; idx < matrices.length; idx++) {
          finalMat.multiplyMatrices(matrices[idx], localMat);
          inst.setMatrixAt(idx, finalMat);
        }
        inst.instanceMatrix.needsUpdate = true;
        this.group.add(inst);
      }
    }
  }

  private buildParticleSystems(): void {
    // 1. Rain streaks
    const rainCount = 950;
    const rPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 70;
      rPos[i * 3 + 1] = Math.random() * 32;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    const rMat = new THREE.PointsMaterial({
      color: '#d4e6f7',
      size: 0.24,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(rGeo, rMat);
    this.rainPoints.frustumCulled = false;
    this.rainPositions = rPos;
    this.group.add(this.rainPoints);

    // 2. Himalayan Snowfall
    const snowCount = 750;
    const sPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 75;
      sPos[i * 3 + 1] = Math.random() * 34;
      sPos[i * 3 + 2] = (Math.random() - 0.5) * 75;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({
      color: '#ffffff',
      size: 0.32,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(sGeo, sMat);
    this.snowPoints.frustumCulled = false;
    this.snowPositions = sPos;
    this.group.add(this.snowPoints);

    // 3. Tire Mud / Dust Spray Particles
    const dustCount = 120;
    const dPos = new Float32Array(dustCount * 3);
    const dVel = new Float32Array(dustCount * 3);
    const dLife = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dPos[i * 3 + 1] = -9999;
      dLife[i] = 0;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const dMat = new THREE.PointsMaterial({
      color: '#9c8668',
      size: 0.65,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dGeo, dMat);
    this.dustPoints.frustumCulled = false;
    this.dustPositions = dPos;
    this.dustVelocities = dVel;
    this.dustLife = dLife;
    this.group.add(this.dustPoints);

    // 4. Diesel exhaust puffs (soft round sprites, not squares)
    const exCount = 96;
    const exPos = new Float32Array(exCount * 3);
    const exVel = new Float32Array(exCount * 3);
    const exLife = new Float32Array(exCount);
    for (let i = 0; i < exCount; i++) exPos[i * 3 + 1] = -9999;
    const exGeo = new THREE.BufferGeometry();
    exGeo.setAttribute('position', new THREE.BufferAttribute(exPos, 3));
    const puffCanvas = document.createElement('canvas');
    puffCanvas.width = 64;
    puffCanvas.height = 64;
    const pctx = puffCanvas.getContext('2d');
    if (pctx) {
      const grad = pctx.createRadialGradient(32, 32, 2, 32, 32, 31);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.6)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      pctx.fillStyle = grad;
      pctx.fillRect(0, 0, 64, 64);
    }
    this.exhaustMat = new THREE.PointsMaterial({
      color: EXHAUST_IDLE_COLOR,
      map: new THREE.CanvasTexture(puffCanvas),
      size: 1.6,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    this.exhaustPoints = new THREE.Points(exGeo, this.exhaustMat);
    this.exhaustPoints.frustumCulled = false;
    this.exhaustPositions = exPos;
    this.exhaustVelocities = exVel;
    this.exhaustLife = exLife;
    this.group.add(this.exhaustPoints);
  }

  /** Diesel exhaust: grey puffs from the rear roof pipe. Denser under throttle and at speed. */
  emitExhaust(
    pos: THREE.Vector3,
    forward: THREE.Vector3,
    right: THREE.Vector3,
    up: THREE.Vector3,
    throttle: number,
    speedKmh: number,
    dt: number,
    enabled: boolean
  ): void {
    if (!enabled || !this.exhaustPoints || !this.exhaustPositions || !this.exhaustVelocities || !this.exhaustLife) {
      this.exhaustAcc = 0;
      return;
    }
    const load = THREE.MathUtils.clamp(throttle, 0, 1);
    // Puffs per second: a steady trickle at idle, a thick plume when working hard
    const rate = 0.6 + load * 5.2 + THREE.MathUtils.clamp(speedKmh / 60, 0, 1) * 0.5;
    this.exhaustAcc += dt * rate;
    // Light grey at idle, darker under load
    if (this.exhaustMat) this.exhaustMat.color.copy(EXHAUST_IDLE_COLOR).lerp(EXHAUST_LOAD_COLOR, load);
    while (this.exhaustAcc >= 1) {
      this.exhaustAcc -= 1;
      const i = this.exhaustCursor;
      this.exhaustCursor = (i + 1) % this.exhaustLife.length;
      // Tail pipe: rear, right side, roof height
      this.exhaustPositions[i * 3] = pos.x - forward.x * 4.3 + right.x * 0.9 + up.x * 2.6;
      this.exhaustPositions[i * 3 + 1] = pos.y - forward.y * 4.3 + right.y * 0.9 + up.y * 2.6;
      this.exhaustPositions[i * 3 + 2] = pos.z - forward.z * 4.3 + right.z * 0.9 + up.z * 2.6;
      // Puffs drift slightly backwards and rise
      this.exhaustVelocities[i * 3] = -forward.x * 0.35 + (Math.random() - 0.5) * 0.5;
      this.exhaustVelocities[i * 3 + 1] = 0.9 + Math.random() * 0.6;
      this.exhaustVelocities[i * 3 + 2] = -forward.z * 0.35 + (Math.random() - 0.5) * 0.5;
      this.exhaustLife[i] = 1.8 + Math.random() * 1.2;
    }
  }

  private updateExhaust(dt: number): void {
    if (!this.exhaustPoints || !this.exhaustPositions || !this.exhaustVelocities || !this.exhaustLife) return;
    const drag = Math.exp(-0.7 * dt);
    let dirty = false;
    for (let i = 0; i < this.exhaustLife.length; i++) {
      if (this.exhaustLife[i] <= 0) continue;
      this.exhaustLife[i] -= dt;
      dirty = true;
      if (this.exhaustLife[i] <= 0) {
        this.exhaustPositions[i * 3 + 1] = -9999;
        continue;
      }
      const vx = this.exhaustVelocities[i * 3] * drag;
      const vy = this.exhaustVelocities[i * 3 + 1] * drag + 0.3 * dt; // slight buoyancy
      const vz = this.exhaustVelocities[i * 3 + 2] * drag;
      this.exhaustVelocities[i * 3] = vx;
      this.exhaustVelocities[i * 3 + 1] = vy;
      this.exhaustVelocities[i * 3 + 2] = vz;
      this.exhaustPositions[i * 3] += vx * dt;
      this.exhaustPositions[i * 3 + 1] += vy * dt;
      this.exhaustPositions[i * 3 + 2] += vz * dt;
    }
    if (dirty) (this.exhaustPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  /** Walk the villagers along the shoulder with their walk cycle. Only those near the bus are shown. */
  private updateVillagers(dt: number, busPos: THREE.Vector3): void {
    for (const v of this.villagers) {
      const dx = v.point.x - busPos.x;
      const dz = v.point.z - busPos.z;
      const near = dx * dx + dz * dz < VILLAGER_VIEW_DIST_M * VILLAGER_VIEW_DIST_M;
      v.root.visible = near;
      if (!near) continue;
      v.distance += dt * v.speed;
      const pace = pingPong(v.distance, v.range);
      v.root.position.set(
        v.point.x + v.right.x * v.lateral + v.tangent.x * pace.offset,
        v.point.y + v.tangent.y * pace.offset + 0.02,
        v.point.z + v.right.z * v.lateral + v.tangent.z * pace.offset
      );
      // The figure faces its walking direction (its front is +Z in the exported model)
      v.root.rotation.y = Math.atan2(v.tangent.x * pace.dir, v.tangent.z * pace.dir);
      const pose = v.speed > 0 ? walkPose(v.distance) : { legSwing: 0, armSwing: 0, bob: 0 };
      v.root.position.y += pose.bob;
      v.hipL.rotation.x = pose.legSwing;
      v.hipR.rotation.x = -pose.legSwing;
      v.shL.rotation.x = pose.armSwing;
      v.shR.rotation.x = -pose.armSwing;
    }
  }

  emitTireDust(pos: THREE.Vector3, forward: THREE.Vector3, right: THREE.Vector3, surface: SurfaceType, speedKmh: number): void {
    if (!this.dustPositions || !this.dustVelocities || !this.dustLife || !this.dustPoints) return;
    if (speedKmh < 10) return;
    if (surface === 'asphalt' || surface === 'bridge') return;

    const mat = this.dustPoints.material as THREE.PointsMaterial;
    if (surface === 'snow') mat.color.set('#e8f1f8');
    else if (surface === 'water') mat.color.set('#b8dce8');
    else if (surface === 'mud') mat.color.set('#6e5338');
    else mat.color.set('#a89476');

    for (const side of [-1.1, 1.1]) {
      const idx = this.dustCursor;
      this.dustCursor = (this.dustCursor + 1) % this.dustLife.length;
      const wx = pos.x - forward.x * 2.5 + right.x * side + (Math.random() - 0.5) * 0.4;
      const wy = pos.y - 0.85;
      const wz = pos.z - forward.z * 2.5 + right.z * side + (Math.random() - 0.5) * 0.4;
      this.dustPositions[idx * 3] = wx;
      this.dustPositions[idx * 3 + 1] = wy;
      this.dustPositions[idx * 3 + 2] = wz;
      this.dustVelocities[idx * 3] = -forward.x * 1.5 + (Math.random() - 0.5) * 1.2;
      this.dustVelocities[idx * 3 + 1] = 1.2 + Math.random() * 1.4;
      this.dustVelocities[idx * 3 + 2] = -forward.z * 1.5 + (Math.random() - 0.5) * 1.2;
      this.dustLife[idx] = 0.75 + Math.random() * 0.45;
    }
  }

  applyEnvironment(timeOfDay: number, weather: WeatherType, graphics: GraphicsPreset, busPos: THREE.Vector3): void {
    const hourNorm = ((timeOfDay % 24) + 24) % 24;
    const sunAngle = ((hourNorm - 6) / 12) * Math.PI;
    const isDay = hourNorm >= 5.5 && hourNorm <= 18.8;
    const sunElev = Math.max(0.05, Math.sin(sunAngle));
    const isGolden = isDay && (hourNorm < 7.6 || hourNorm > 16.8);

    const sunDir = new THREE.Vector3(Math.cos(sunAngle) * 48, isDay ? 18 + sunElev * 52 : 30, 26);
    this.sunLight.position.copy(busPos).add(sunDir);
    this.sunLight.target.position.copy(busPos);
    this.sunLight.target.updateMatrixWorld();

    this.skyUniforms.uSunDir.value.copy(sunDir).normalize();
    this.skyUniforms.uNightFactor.value = isDay ? 0.0 : 1.0;

    const isRain = weather === 'light_rain' || weather === 'heavy_rain';
    const weatherDim =
      weather === 'heavy_rain'
        ? 0.58
        : weather === 'light_rain'
          ? 0.72
          : weather === 'fog'
            ? 0.74
            : weather === 'snow'
              ? 0.78
              : weather === 'cloudy'
                ? 0.84
                : 1.0;

    if (isDay) {
      this.sunLight.color.set(isGolden ? '#ffb469' : '#fff5e0');
      this.sunLight.intensity = (1.65 + sunElev * 1.45) * weatherDim;
      this.hemiLight.color.set(isRain || weather === 'fog' ? '#8ea0b2' : isGolden ? '#f3b78b' : '#9ec8f0');
      this.hemiLight.groundColor.set('#3d4a3a');
      this.hemiLight.intensity = 1.25 * weatherDim;
      this.fillLight.intensity = 0.58 * weatherDim;

      if (isGolden) {
        this.skyUniforms.uZenith.value.set('#283c6b');
        this.skyUniforms.uHorizon.value.set('#e5955d');
        this.skyUniforms.uSunColor.value.set('#ffbe78');
      } else if (isRain || weather === 'fog') {
        this.skyUniforms.uZenith.value.set('#5a6b7c');
        this.skyUniforms.uHorizon.value.set('#96a7b6');
        this.skyUniforms.uSunColor.value.set('#d8e2ec');
      } else if (weather === 'snow') {
        this.skyUniforms.uZenith.value.set('#7a92a8');
        this.skyUniforms.uHorizon.value.set('#cbd8e3');
        this.skyUniforms.uSunColor.value.set('#eef6ff');
      } else {
        this.skyUniforms.uZenith.value.set('#1e5292');
        this.skyUniforms.uHorizon.value.set('#c4d9e2'); // hazier horizon, like the misty valleys in the reference photos
        this.skyUniforms.uSunColor.value.set('#fff5dc');
      }
    } else {
      // Mountain moonlit night (keep ambient >= 0.90 so cliff edges remain readable!)
      this.sunLight.color.set('#9ab8e8');
      this.sunLight.intensity = 0.96;
      this.hemiLight.color.set('#587096');
      this.hemiLight.groundColor.set('#222a34');
      this.hemiLight.intensity = 0.96;
      this.fillLight.intensity = 0.44;
      this.skyUniforms.uZenith.value.set('#071022');
      this.skyUniforms.uHorizon.value.set('#1a2a44');
    }

    const fogColor = !isDay
      ? '#182438'
      : weather === 'fog'
        ? '#b4c2ce'
        : weather === 'heavy_rain'
          ? '#708294'
          : weather === 'light_rain'
            ? '#889aab'
            : weather === 'snow'
              ? '#c9d7e3'
              : isGolden
                ? '#d9a47e'
                : weather === 'cloudy'
                  ? '#a5b7c7'
                  : '#c2d3d8';
    this.fog.color.set(fogColor);
    this.fog.density =
      weather === 'fog'
        ? 0.0115
        : weather === 'heavy_rain'
          ? 0.0076
          : weather === 'snow'
            ? 0.0068
            : weather === 'light_rain'
              ? 0.0052
              : weather === 'cloudy'
                ? 0.0038
                : 0.0019;

    // Wet-road specular reflections during rain!
    this.asphaltMat.roughness = weather === 'heavy_rain' ? 0.16 : weather === 'light_rain' ? 0.30 : 0.78;
    this.asphaltMat.metalness = weather === 'heavy_rain' ? 0.42 : weather === 'light_rain' ? 0.24 : 0.06;
    this.gravelMat.roughness = isRain ? 0.42 : 0.92;
    this.brokenMat.roughness = isRain ? 0.38 : 0.88;

    if (this.rainPoints) {
      const mat = this.rainPoints.material as THREE.PointsMaterial;
      mat.opacity = weather === 'heavy_rain' ? 0.72 : weather === 'light_rain' ? 0.42 : 0.0;
    }
    if (this.snowPoints) {
      const mat = this.snowPoints.material as THREE.PointsMaterial;
      mat.opacity = weather === 'snow' ? 0.82 : 0.0;
    }

    this.skyDome.position.copy(busPos);

    const shadowHalf = graphics === 'low' ? 18 : graphics === 'medium' ? 28 : 42;
    const cam = this.sunLight.shadow.camera;
    if (cam.right !== shadowHalf) {
      cam.left = -shadowHalf;
      cam.right = shadowHalf;
      cam.top = shadowHalf;
      cam.bottom = -shadowHalf;
      cam.updateProjectionMatrix();
    }
  }

  update(dt: number, busPos: THREE.Vector3, weather: WeatherType): void {
    this.updateVillagers(dt, busPos);
    this.updateExhaust(dt);
    this.waterUniforms.uTime.value += dt;
    this.windUniforms.uTime.value += dt;
    this.cloudGroup.rotation.y += dt * 0.0035;

    // Animate boarding passengers walking into the bus!
    for (const stop of this.busStops) {
      if (stop.served && stop.boardingAnim < 1 && stop.paxMeshes.length > 0) {
        stop.boardingAnim = Math.min(1, stop.boardingAnim + dt * 0.85);
        for (let i = 0; i < stop.paxMeshes.length; i++) {
          const m = stop.paxMeshes[i];
          const home = stop.paxHomePos[i];
          m.position.lerpVectors(home, busPos, stop.boardingAnim);
          m.position.y = home.y + Math.abs(Math.sin(stop.boardingAnim * Math.PI * 6)) * 0.16;
          if (stop.boardingAnim >= 0.96) m.visible = false;
        }
      }
    }

    if (this.rainPoints && this.rainPositions && (weather === 'light_rain' || weather === 'heavy_rain')) {
      const arr = this.rainPositions;
      const count = arr.length / 3;
      const speed = weather === 'heavy_rain' ? 34 : 22;
      for (let i = 0; i < count; i++) {
        arr[i * 3 + 1] -= dt * speed;
        if (arr[i * 3 + 1] < -2) {
          arr[i * 3] = (Math.random() - 0.5) * 66;
          arr[i * 3 + 1] = 24 + Math.random() * 10;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 66;
        }
      }
      this.rainPoints.position.set(busPos.x, busPos.y, busPos.z);
      (this.rainPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    if (this.snowPoints && this.snowPositions && weather === 'snow') {
      const arr = this.snowPositions;
      const count = arr.length / 3;
      const t = this.windUniforms.uTime.value;
      for (let i = 0; i < count; i++) {
        arr[i * 3] += Math.sin(t + i) * dt * 1.6;
        arr[i * 3 + 1] -= dt * 4.2;
        if (arr[i * 3 + 1] < -2) {
          arr[i * 3] = (Math.random() - 0.5) * 72;
          arr[i * 3 + 1] = 26 + Math.random() * 10;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 72;
        }
      }
      this.snowPoints.position.set(busPos.x, busPos.y, busPos.z);
      (this.snowPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    if (this.dustPoints && this.dustPositions && this.dustVelocities && this.dustLife) {
      let dirty = false;
      for (let i = 0; i < this.dustLife.length; i++) {
        if (this.dustLife[i] > 0) {
          this.dustLife[i] -= dt;
          if (this.dustLife[i] <= 0) {
            this.dustPositions[i * 3 + 1] = -9999;
          } else {
            this.dustPositions[i * 3] += this.dustVelocities[i * 3] * dt;
            this.dustPositions[i * 3 + 1] += this.dustVelocities[i * 3 + 1] * dt;
            this.dustPositions[i * 3 + 2] += this.dustVelocities[i * 3 + 2] * dt;
            this.dustVelocities[i * 3 + 1] -= dt * 2.2;
          }
          dirty = true;
        }
      }
      if (dirty) {
        (this.dustPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    }
  }

  sampleRoute(worldPos: THREE.Vector3): RouteSample {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.samples.length; i++) {
      const p = this.samples[i].point;
      const dx = worldPos.x - p.x;
      const dz = worldPos.z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const smp = this.samples[bestIdx];
    const diff = new THREE.Vector3().subVectors(worldPos, smp.point);
    const lateralOffset = diff.dot(smp.right);
    const inPothole = this.potholesS.some((ps) => Math.abs(ps - smp.s) < 2.2);

    return {
      s: smp.s,
      t: smp.t,
      point: smp.point,
      tangent: smp.tangent,
      right: smp.right,
      lateralOffset,
      gradeDeg: smp.gradeDeg,
      surface: smp.surface,
      roadHalfWidth: smp.roadHalfWidth,
      speedLimitKmh: smp.speedLimitKmh,
      isSingleLaneBridge: smp.isSingleLaneBridge,
      inPothole,
    };
  }

  sampleAtS(s: number): {
    s: number;
    t: number;
    point: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
    surface: SurfaceType;
    gradeDeg: number;
    roadHalfWidth: number;
    speedLimitKmh: number;
    isSingleLaneBridge: boolean;
  } {
    const clamped = THREE.MathUtils.clamp(s, 0, this.totalLength);
    const maxIdx = this.samples.length - 1;
    const fIdx = (clamped / Math.max(1, this.totalLength)) * maxIdx;
    const i0 = Math.min(maxIdx, Math.max(0, Math.floor(fIdx)));
    const i1 = Math.min(maxIdx, i0 + 1);
    const frac = fIdx - i0;
    const a = this.samples[i0];
    const b = this.samples[i1];
    return {
      s: clamped,
      t: THREE.MathUtils.lerp(a.t, b.t, frac),
      point: new THREE.Vector3().lerpVectors(a.point, b.point, frac),
      tangent: new THREE.Vector3().lerpVectors(a.tangent, b.tangent, frac).normalize(),
      right: new THREE.Vector3().lerpVectors(a.right, b.right, frac).normalize(),
      surface: a.surface,
      gradeDeg: THREE.MathUtils.lerp(a.gradeDeg, b.gradeDeg, frac),
      roadHalfWidth: THREE.MathUtils.lerp(a.roadHalfWidth, b.roadHalfWidth, frac),
      speedLimitKmh: a.speedLimitKmh,
      isSingleLaneBridge: a.isSingleLaneBridge,
    };
  }

  getSpawnTransform(): { position: THREE.Vector3; yaw: number } {
    const smp = this.samples[2];
    const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
    return {
      position: new THREE.Vector3(smp.point.x, smp.point.y + 0.35, smp.point.z),
      yaw,
    };
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else if (!this.sharedMaterials.includes(obj.material)) {
          obj.material.dispose();
        }
      }
    });
    this.sharedMaterials.forEach((m) => m.dispose());

    for (const c of this.colliders) {
      this.rapierWorld.removeCollider(c, false);
    }
    for (const b of this.bodies) {
      this.rapierWorld.removeRigidBody(b);
    }
    this.colliders = [];
    this.bodies = [];
  }
}
