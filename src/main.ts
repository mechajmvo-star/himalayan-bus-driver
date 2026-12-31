import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import {
  BUS_FLEET,
  DEFAULT_SAVE,
  DEFAULT_SETTINGS,
  ROUTES,
  type BusTelemetry,
  type CameraMode,
  type GameModeId,
  type GraphicsPreset,
  type LangCode,
  type SaveData,
  type TrafficDensity,
  type WeatherType,
} from './types';
import { t } from './i18n';
import { BusAudioSystem } from './audio';
import { NepalWorld, type WorldTextures } from './world';
import { BusController, type BusInputState } from './busPhysics';
import { TrafficManager } from './traffic';
import { GameUI } from './ui';
import { warmupShaders } from './shaderWarmup';

const CAMERA_ORDER: CameraMode[] = ['third', 'cockpit', 'bumper', 'left', 'right', 'free'];

class HimalayanBusGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private timer = new THREE.Timer();

  private rapierWorld!: RAPIER.World;
  private world!: NepalWorld;
  private bus!: BusController;
  private traffic!: TrafficManager;
  private audio!: BusAudioSystem;
  private ui!: GameUI;
  private save: SaveData = structuredClone(DEFAULT_SAVE);

  private busGltfScene!: THREE.Group;
  private propsGltfScene!: THREE.Group;
  private trafficGltfScene!: THREE.Group;
  private textures!: WorldTextures & { sky: THREE.Texture };

  private sunLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;

  private screen: 'title' | 'playing' | 'gameover' = 'title';
  private paused = false;
  private cameraMode: CameraMode = 'third';
  private titleOrbitAngle = 0.55;
  private freeCamYaw = 0.6;
  private freeCamPitch = 0.25;
  private freeCamDragging = false;
  private freeCamLastX = 0;
  private freeCamLastY = 0;
  private camPosSmooth = new THREE.Vector3();
  private camLookSmooth = new THREE.Vector3();
  private bridgeWarnCooldown = 0;
  private accumulator = 0;
  private lastRenderMs = 0;
  private lastTelemetry!: BusTelemetry;
  private nextStopAnnouncedIdx = -1;
  private overheatWarnCooldown = 0;
  private headlightWarnCooldown = 0;

  private keys = new Set<string>();
  private touchInput: BusInputState = { throttle: 0, brake: 0, steer: 0, clutch: 0, handbrake: false };

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#b6d2e8', 0.0019);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / Math.max(1, window.innerHeight), 0.18, 1700);
    this.handleResize();

    this.hemiLight = new THREE.HemisphereLight('#9ec8f0', '#3d4a3a', 1.25);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff5e0', 2.6);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1536, 1536);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 180;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight('#8bb4df', 0.58);
    this.fillLight.position.set(-40, 28, -30);
    this.scene.add(this.fillLight);

    window.addEventListener('resize', () => this.handleResize());
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.paused = true;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.audio?.suspend();
      } else {
        this.audio?.resume();
      }
    });

    // Free camera drag support on canvas
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.screen === 'playing' && this.cameraMode === 'free') {
        this.freeCamDragging = true;
        this.freeCamLastX = e.clientX;
        this.freeCamLastY = e.clientY;
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.freeCamDragging) return;
      const dx = e.clientX - this.freeCamLastX;
      const dy = e.clientY - this.freeCamLastY;
      this.freeCamLastX = e.clientX;
      this.freeCamLastY = e.clientY;
      const camSens = this.save.settings.cameraSensitivity || 1.0;
      this.freeCamYaw -= dx * 0.007 * camSens;
      this.freeCamPitch = THREE.MathUtils.clamp(this.freeCamPitch + dy * 0.005 * camSens, 0.06, 0.95);
    });
    window.addEventListener('pointerup', () => {
      this.freeCamDragging = false;
    });

    this.bindKeyboard();
  }

  async boot(): Promise<void> {
    const loaded = await loadState<Partial<SaveData>>('save_slot_1', DEFAULT_SAVE);
    this.save = this.hydrateSave(loaded);
    this.camera.fov = this.save.settings.cameraFov;
    this.camera.updateProjectionMatrix();

    this.audio = new BusAudioSystem(this.save.settings.bgmVolume, this.save.settings.sfxVolume);
    this.ui = new GameUI(this.save, {
      onStartDrive: () => this.startDrive(),
      onClaimDaily: () => this.claimDailyReward(),
      onResume: () => {
        this.paused = false;
      },
      onRestart: () => this.startDrive(),
      onMainMenu: () => this.returnToTitle(),
      onSelectBus: (id) => this.selectBus(id),
      onBuyBus: (id) => this.buyBus(id),
      onPaintBus: (hex) => this.paintBus(hex),
      onUpgradeEngine: () => this.upgradeBus('engine'),
      onUpgradeSusp: () => this.upgradeBus('suspension'),
      onRepairBus: () => this.repairBus(),
      onRefuelBus: () => this.refuelBus(),
      onSelectRoute: (id) => this.selectRoute(id),
      onUnlockRoute: (id) => this.unlockRoute(id),
      onSelectMode: (id) => this.selectMode(id),
      onChangeLang: (lang) => this.setLang(lang),
      onChangeGraphics: (g) => this.setGraphics(g),
      onChangeFps: (fps) => this.setFpsCap(fps),
      onChangeBatterySaver: (enabled) => this.setBatterySaver(enabled),
      onChangeTransmission: (tr) => this.setTransmission(tr),
      onChangeSteeringType: (st) => this.setSteeringType(st),
      onChangeSteeringSens: (val) => this.setSteeringSensitivity(val),
      onChangeCameraSens: (val) => this.setCameraSensitivity(val),
      onChangeCameraFov: (fov) => this.setCameraFov(fov),
      onChangeTrafficDensity: (d) => this.setTrafficDensity(d),
      onChangeWeather: (w) => this.setWeather(w),
      onChangeTime: (h) => this.setTimeOfDay(h),
      onToggleMute: () => this.audio.toggleMute(),
      onToggleDoor: () => this.toggleDoor(),
      onToggleLights: () => this.toggleLights(),
      onToggleWipers: () => this.toggleWipers(),
      onToggleIndicator: (side) => this.toggleIndicator(side),
      onToggleHandbrake: () => this.toggleHandbrake(),
      onHorn: () => {
        this.audio.unlockAndStart();
        const pitch = this.bus?.spec.enginePitch ?? 1.0;
        this.audio.playHorn(0.88 + pitch * 0.14);
      },
      onCycleCamera: () => this.cycleCamera(),
      onShiftUp: () => this.handleManualShift('up'),
      onShiftDown: () => this.handleManualShift('down'),
      onRecover: () => this.recoverBus(),
      onPauseToggle: () => this.togglePause(),
      onTouchInputChange: (patch) => {
        if (patch.throttle !== undefined) this.touchInput.throttle = patch.throttle;
        if (patch.brake !== undefined) this.touchInput.brake = patch.brake;
        if (patch.clutch !== undefined) this.touchInput.clutch = patch.clutch;
        if (patch.steer !== undefined) this.touchInput.steer = patch.steer;
      },
      onClickSound: () => this.audio.playClick(),
    });

    const texLoader = new THREE.TextureLoader();
    const gltfLoader = new GLTFLoader();

    const loadTex = (url: string, repeatX: number, repeatY: number, isColor: boolean, isEquirect = false) =>
      new Promise<THREE.Texture>((resolve, reject) => {
        texLoader.load(
          url,
          (tex) => {
            if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
            if (isEquirect) {
              tex.mapping = THREE.EquirectangularReflectionMapping;
            } else {
              tex.wrapS = THREE.RepeatWrapping;
              tex.wrapT = THREE.RepeatWrapping;
              tex.repeat.set(repeatX, repeatY);
              tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
            }
            resolve(tex);
          },
          undefined,
          reject
        );
      });

    const [
      ,
      asphalt,
      asphaltNormal,
      asphaltRough,
      gravel,
      gravelNormal,
      gravelRough,
      broken,
      snow,
      terrain,
      terrainNormal,
      terrainRough,
      sky,
      busGltf,
      propsGltf,
      trafficGltf,
    ] = await Promise.all([
      RAPIER.init(),
      loadTex('assets/textures/asphalt_road.png', 1, 1, true),
      loadTex('assets/textures/asphalt_road_normal.data.png', 1, 1, false),
      loadTex('assets/textures/asphalt_road_roughness.data.png', 1, 1, false),
      loadTex('assets/textures/gravel_mud.png', 1, 1, true),
      loadTex('assets/textures/gravel_mud_normal.data.png', 1, 1, false),
      loadTex('assets/textures/gravel_mud_roughness.data.png', 1, 1, false),
      loadTex('assets/textures/broken_road.png', 1, 1, true),
      loadTex('assets/textures/snow_road.png', 1, 1, true),
      loadTex('assets/textures/mountain_terrain.png', 2, 2, true),
      loadTex('assets/textures/mountain_terrain_normal.data.png', 2, 2, false),
      loadTex('assets/textures/mountain_terrain_roughness.data.png', 2, 2, false),
      loadTex('assets/textures/sky_himalaya.png', 1, 1, true, true),
      gltfLoader.loadAsync('assets/models/nepal_bus.glb'),
      gltfLoader.loadAsync('assets/models/nepal_props.glb'),
      gltfLoader.loadAsync('assets/models/nepal_traffic.glb'),
      this.audio.init(),
    ]);

    this.textures = {
      asphalt,
      asphaltNormal,
      asphaltRough,
      gravel,
      gravelNormal,
      gravelRough,
      broken,
      snow,
      terrain,
      terrainNormal,
      terrainRough,
      sky,
    };
    this.busGltfScene = busGltf.scene;
    this.propsGltfScene = propsGltf.scene;
    this.trafficGltfScene = trafficGltf.scene;

    // Bake PMREM reflections from equirectangular Himalayan sky
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(sky).texture;
    this.scene.environmentIntensity = 0.82;
    pmrem.dispose();

    this.rapierWorld = new RAPIER.World({ x: 0, y: -9.81, z: 0 });

    this.applyGraphicsPreset(this.save.settings.graphics);
    this.rebuildWorldAndBus();

    await warmupShaders(this.renderer, this.scene, this.camera, [
      asphalt,
      asphaltNormal,
      gravel,
      broken,
      snow,
      terrain,
      sky,
    ]);

    this.ui.setReady();
    this.registerWindowHandle();
    registerAutoSave(() => ({ save_slot_1: this.save }), { intervalMs: 12000 });

    requestAnimationFrame((now) => this.loop(now));
  }

  private hydrateSave(raw: Partial<SaveData> | null): SaveData {
    if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_SAVE);
    const rawSettings: any = raw.settings ?? {};
    // Migrate legacy 'rain' weather string to 'heavy_rain'
    const migratedWeather: WeatherType =
      rawSettings.weather === 'rain' ? 'heavy_rain' : (rawSettings.weather ?? DEFAULT_SETTINGS.weather);
    // Migrate legacy v1 default 'en' -> 'ne' on schema upgrade while preserving user's future choice
    const lang: LangCode =
      (raw.schemaVersion ?? 1) < 2 ? 'ne' : rawSettings.lang === 'en' || rawSettings.lang === 'ne' ? rawSettings.lang : 'ne';

    const settings = {
      ...DEFAULT_SETTINGS,
      ...rawSettings,
      lang,
      weather: migratedWeather,
    };

    return {
      ...structuredClone(DEFAULT_SAVE),
      ...raw,
      schemaVersion: 2,
      money: Number.isFinite(raw.money) ? raw.money! : DEFAULT_SAVE.money,
      ownedBuses: Array.isArray(raw.ownedBuses) && raw.ownedBuses.length ? raw.ownedBuses : [...DEFAULT_SAVE.ownedBuses],
      unlockedRoutes:
        Array.isArray(raw.unlockedRoutes) && raw.unlockedRoutes.length
          ? raw.unlockedRoutes
          : [...DEFAULT_SAVE.unlockedRoutes],
      upgrades: { ...DEFAULT_SAVE.upgrades, ...(raw.upgrades ?? {}) },
      settings,
    };
  }

  private persistSave(): void {
    saveState('save_slot_1', this.save).catch(() => {});
  }

  private claimDailyReward(): void {
    const todayKey = new Date().toISOString().slice(0, 10);
    if (this.save.lastDailyClaimDay === todayKey) return;
    this.save.lastDailyClaimDay = todayKey;
    this.save.dailyStreak = (this.save.dailyStreak || 0) + 1;
    const bonus = 1000 + Math.min(4, this.save.dailyStreak - 1) * 250;
    this.save.money += bonus;
    this.audio.unlockAndStart();
    this.audio.playCash();
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private rebuildWorldAndBus(): void {
    if (this.traffic) this.traffic.dispose(this.scene);
    if (this.bus) this.bus.dispose(this.scene);
    if (this.world) this.world.dispose(this.scene);

    const route = ROUTES.find((r) => r.id === this.save.selectedRouteId) ?? ROUTES[0];
    const busSpec = BUS_FLEET.find((b) => b.id === this.save.selectedBusId) ?? BUS_FLEET[0];
    const upgrades = this.save.upgrades[busSpec.id] ?? {
      engineLevel: 1,
      suspensionLevel: 1,
      paintColor: busSpec.defaultColor,
      trimColor: busSpec.trimColor,
    };

    this.world = new NepalWorld(
      this.scene,
      RAPIER,
      this.rapierWorld,
      route,
      this.textures,
      this.propsGltfScene,
      {
        sun: this.sunLight,
        fill: this.fillLight,
        hemi: this.hemiLight,
        fog: this.fog,
      }
    );

    const spawn = this.world.getSpawnTransform();
    this.bus = new BusController(
      this.scene,
      RAPIER,
      this.rapierWorld,
      this.busGltfScene,
      busSpec,
      upgrades,
      spawn.position,
      spawn.yaw
    );

    this.traffic = new TrafficManager(
      this.scene,
      this.world,
      this.trafficGltfScene,
      this.save.settings.trafficDensity
    );

    if (this.save.selectedModeId === 'night') {
      this.save.settings.timeOfDay = 21.5;
      this.bus.headlights = true;
    } else if (this.save.selectedModeId === 'dangerous') {
      this.save.settings.weather = 'heavy_rain';
      this.bus.headlights = true;
    } else if (route.isSnowy && this.save.settings.weather === 'clear') {
      this.save.settings.weather = 'snow';
    }

    this.nextStopAnnouncedIdx = -1;
    this.world.applyEnvironment(
      this.save.settings.timeOfDay,
      this.save.settings.weather,
      this.save.settings.graphics,
      spawn.position
    );

    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.bus.getQuaternion());
    this.camPosSmooth.copy(spawn.position).addScaledVector(forward, -12.5).add(new THREE.Vector3(0, 5.2, 0));
    this.camLookSmooth.copy(spawn.position).addScaledVector(forward, 10);

    this.lastTelemetry = this.bus.step(
      1 / 60,
      { throttle: 0, brake: 0, steer: 0, clutch: 0, handbrake: false },
      this.world,
      this.save.settings.transmission,
      this.save.settings.weather,
      this.save.settings.timeOfDay,
      this.save.settings.steeringSensitivity,
      { onGearShift: () => {}, onBrakeHiss: () => {}, onCrash: () => {}, onDangerComplaint: () => {} }
    );
  }

  private startDrive(): void {
    this.audio.unlockAndStart();
    this.rebuildWorldAndBus();
    this.screen = 'playing';
    this.paused = false;
    this.ui.showScreen('playing');
    this.ui.showToast(t(this.save.settings.lang, 'welcomeAnnouncement'), 4.5, false);
    this.audio.playVoice('vo_welcome');
    this.syncWindowHandle();
  }

  private returnToTitle(): void {
    this.screen = 'title';
    this.paused = false;
    this.ui.showScreen('title');
    this.ui.syncSave(this.save);
    this.audio.updateEngine(750, 0, 0, false, 1, 'clear', false, false);
    this.syncWindowHandle();
  }

  private togglePause(): void {
    if (this.screen !== 'playing') return;
    if (this.ui.isModalOpen()) {
      this.ui.closeModal();
      this.paused = false;
    } else {
      this.paused = true;
      this.ui.openModal('pause');
    }
  }

  private selectBus(id: string): void {
    if (!this.save.ownedBuses.includes(id)) return;
    this.save.selectedBusId = id;
    if (!this.save.upgrades[id]) {
      const spec = BUS_FLEET.find((b) => b.id === id)!;
      this.save.upgrades[id] = {
        engineLevel: 1,
        suspensionLevel: 1,
        paintColor: spec.defaultColor,
        trimColor: spec.trimColor,
      };
    }
    this.persistSave();
    this.rebuildWorldAndBus();
    this.ui.syncSave(this.save);
  }

  private buyBus(id: string): void {
    const spec = BUS_FLEET.find((b) => b.id === id);
    if (!spec || this.save.ownedBuses.includes(id)) return;
    if (this.save.money < spec.price) return;
    this.save.money -= spec.price;
    this.save.ownedBuses.push(id);
    this.audio.playCash();
    this.selectBus(id);
  }

  private paintBus(hex: string): void {
    const id = this.save.selectedBusId;
    const spec = BUS_FLEET.find((b) => b.id === id) ?? BUS_FLEET[0];
    if (!this.save.upgrades[id]) {
      this.save.upgrades[id] = { engineLevel: 1, suspensionLevel: 1, paintColor: hex, trimColor: spec.trimColor };
    } else {
      this.save.upgrades[id].paintColor = hex;
    }
    this.bus.applyAppearance(this.save.upgrades[id]);
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private upgradeBus(part: 'engine' | 'suspension'): void {
    const id = this.save.selectedBusId;
    const spec = BUS_FLEET.find((b) => b.id === id) ?? BUS_FLEET[0];
    const upg = (this.save.upgrades[id] ??= {
      engineLevel: 1,
      suspensionLevel: 1,
      paintColor: spec.defaultColor,
      trimColor: spec.trimColor,
    });
    const lvl = part === 'engine' ? upg.engineLevel : upg.suspensionLevel;
    if (lvl >= 4) return;
    const cost = lvl * (part === 'engine' ? 1200 : 1000);
    if (this.save.money < cost) return;
    this.save.money -= cost;
    if (part === 'engine') upg.engineLevel++;
    else upg.suspensionLevel++;
    this.audio.playCash();
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private repairBus(): void {
    if (this.save.money < 300 && this.bus.damage <= 0) return;
    if (this.save.money >= 300) this.save.money -= 300;
    this.bus.damage = 0;
    this.audio.playCash();
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private refuelBus(): void {
    if (this.save.money >= 200) this.save.money -= 200;
    this.bus.fuel = 100;
    this.audio.playCash();
    this.ui.showToast(`${t(this.save.settings.lang, 'refuel')} — 100%`, 2.2, false);
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private selectRoute(id: string): void {
    if (!this.save.unlockedRoutes.includes(id)) return;
    this.save.selectedRouteId = id;
    this.persistSave();
    this.rebuildWorldAndBus();
    this.ui.syncSave(this.save);
  }

  private unlockRoute(id: string): void {
    const r = ROUTES.find((x) => x.id === id);
    if (!r || this.save.unlockedRoutes.includes(id)) return;
    if (this.save.money < r.unlockCost) return;
    this.save.money -= r.unlockCost;
    this.save.unlockedRoutes.push(id);
    this.audio.playCash();
    this.selectRoute(id);
  }

  private selectMode(mode: GameModeId): void {
    this.save.selectedModeId = mode;
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private setLang(lang: LangCode): void {
    this.save.settings.lang = lang;
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private setGraphics(preset: GraphicsPreset): void {
    this.save.settings.graphics = preset;
    this.applyGraphicsPreset(preset);
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private setBatterySaver(enabled: boolean): void {
    this.save.settings.batterySaver = enabled;
    if (enabled) this.save.settings.fpsCap = 30;
    this.applyGraphicsPreset(this.save.settings.graphics);
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private applyGraphicsPreset(preset: GraphicsPreset): void {
    const baseDpr = preset === 'low' ? 1 : preset === 'medium' ? 1.25 : preset === 'high' ? 1.5 : 2;
    const mobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const deviceCap = mobileDevice ? 1.25 : 1.5;
    const maxDpr = this.save.settings.batterySaver ? 1 : Math.min(baseDpr, deviceCap);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = preset !== 'low' && !this.save.settings.batterySaver;
    if (this.world && this.bus) {
      this.world.applyEnvironment(
        this.save.settings.timeOfDay,
        this.save.settings.weather,
        preset,
        this.bus.getPosition()
      );
    }
  }

  private setFpsCap(fps: 30 | 60): void {
    this.save.settings.fpsCap = fps;
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private setTransmission(mode: 'auto' | 'manual'): void {
    this.save.settings.transmission = mode;
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private setSteeringType(type: 'buttons' | 'wheel'): void {
    this.save.settings.steeringType = type;
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private setSteeringSensitivity(val: number): void {
    this.save.settings.steeringSensitivity = THREE.MathUtils.clamp(val, 0.5, 2.0);
    this.persistSave();
  }

  private setCameraSensitivity(val: number): void {
    this.save.settings.cameraSensitivity = THREE.MathUtils.clamp(val, 0.5, 2.0);
    this.persistSave();
  }

  private setCameraFov(fov: number): void {
    this.save.settings.cameraFov = THREE.MathUtils.clamp(fov, 50, 85);
    this.camera.fov = this.save.settings.cameraFov;
    this.camera.updateProjectionMatrix();
    this.persistSave();
  }

  private setTrafficDensity(density: TrafficDensity): void {
    this.save.settings.trafficDensity = density;
    if (this.traffic && this.bus) {
      this.traffic.setDensity(density, this.bus.lastRouteS);
    }
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private handleManualShift(dir: 'up' | 'down'): void {
    if (!this.bus) return;
    const clutchHeld =
      this.touchInput.clutch > 0.35 ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('shift');
    const res =
      dir === 'up'
        ? this.bus.shiftUp(this.save.settings.transmission, clutchHeld)
        : this.bus.shiftDown(this.save.settings.transmission, clutchHeld);
    if (res === 'ok') {
      this.audio.playGear();
    } else if (res === 'needClutch') {
      this.ui.showToast(t(this.save.settings.lang, 'needClutchMsg'), 2.0, true);
    } else if (res === 'badShift') {
      this.ui.showToast(t(this.save.settings.lang, 'badShiftMsg'), 2.0, true);
    }
  }

  private setWeather(w: WeatherType): void {
    this.save.settings.weather = w;
    this.persistSave();
    this.ui.syncSave(this.save);
  }

  private setTimeOfDay(hour: number): void {
    this.save.settings.timeOfDay = hour;
    this.persistSave();
  }

  private toggleDoor(): void {
    if (!this.bus || this.screen !== 'playing') return;
    if (this.lastTelemetry.speedKmh > 6 && !this.bus.doorOpen) return;
    this.bus.doorOpen = !this.bus.doorOpen;
    this.audio.playDoor();

    if (this.bus.doorOpen) {
      const pos = this.bus.getPosition();
      const lang = this.save.settings.lang;
      for (const stop of this.world.busStops) {
        if (!stop.served && stop.position.distanceTo(pos) < 12.5) {
          stop.served = true;
          this.bus.stopsCompleted++;
          const isFinal = stop.index === this.world.busStops.length - 1;
          const fareRate = Math.round(125 * (0.6 + (this.bus.satisfaction / 100) * 0.6));
          const stopTitle = lang === 'ne' ? stop.nameNe : stop.name;

          if (isFinal) {
            const satBonus = this.bus.satisfaction >= 75 ? Math.round((this.bus.satisfaction - 60) * 20) : 0;
            const totalBonus = this.world.route.baseReward + this.bus.passengers * fareRate + satBonus;
            this.bus.passengers = 0;
            this.bus.tripFareEarned += totalBonus;
            this.save.money += totalBonus;
            this.save.totalTrips++;
            this.save.totalEarnings += totalBonus;
            this.audio.playCash();
            this.audio.playVoice('vo_fare');
            this.persistSave();
            this.completeRoute(satBonus);
          } else {
            const dropped = Math.min(this.bus.passengers, 2 + Math.floor(Math.random() * 4));
            const boarded = Math.min(
              this.lastTelemetry.maxPassengers - (this.bus.passengers - dropped),
              stop.waitingCount
            );
            this.bus.passengers = Math.max(0, this.bus.passengers - dropped + boarded);
            const fare = (dropped + boarded) * fareRate;
            this.bus.tripFareEarned += fare;
            this.save.money += fare;
            (stop.ringMesh.material as THREE.MeshBasicMaterial).color.set('#64748b');
            this.audio.playCash();
            this.audio.playVoice('vo_boarding');
            this.ui.showToast(
              `${stopTitle}: +${boarded} / -${dropped} · ${t(lang, 'fareCollected')} +NPR ${fare}`,
              3.6,
              false
            );
            this.persistSave();
          }
          break;
        }
      }
    }
  }

  private toggleLights(): void {
    if (!this.bus) return;
    this.bus.headlights = !this.bus.headlights;
  }

  private toggleWipers(): void {
    if (!this.bus) return;
    this.bus.wipersManual = !this.bus.wipersManual;
  }

  private toggleIndicator(side: 'left' | 'right'): void {
    if (!this.bus) return;
    if (side === 'left') {
      this.bus.indicatorLeft = !this.bus.indicatorLeft;
      if (this.bus.indicatorLeft) this.bus.indicatorRight = false;
    } else {
      this.bus.indicatorRight = !this.bus.indicatorRight;
      if (this.bus.indicatorRight) this.bus.indicatorLeft = false;
    }
  }

  private toggleHandbrake(): void {
    if (!this.bus) return;
    this.bus.handbrake = !this.bus.handbrake;
    this.audio.playBrakeHiss();
  }

  private cycleCamera(): void {
    const idx = CAMERA_ORDER.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    this.ui.showToast(t(this.save.settings.lang, `cam_${this.cameraMode}` as any), 1.8, false);
  }

  private recoverBus(): void {
    if (!this.bus || !this.world) return;
    this.bus.resetToRoute(this.world);
    this.bus.damage = Math.min(95, this.bus.damage + 8);
  }

  private completeRoute(satBonus = 0): void {
    this.screen = 'gameover';
    this.paused = true;
    this.audio.updateEngine(750, 0, 0, false, 1, 'clear', false, false);
    this.ui.showResult(true, 'missionComplete', this.bus.tripFareEarned, this.bus.satisfaction, satBonus);
    this.syncWindowHandle();
  }

  private failTrip(reasonKey: 'outOfFuelMsg' | 'busWreckedMsg'): void {
    this.screen = 'gameover';
    this.paused = true;
    this.audio.updateEngine(750, 0, 0, false, 1, 'clear', false, false);
    this.ui.showResult(false, reasonKey, this.bus.tripFareEarned, this.bus.satisfaction, 0);
    this.syncWindowHandle();
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.code) this.keys.add(e.code);
      if (e.key) this.keys.add(e.key.toLowerCase());
      if (this.screen !== 'playing') return;
      if (e.code === 'Escape' || e.key === 'Escape') this.togglePause();
      if (this.paused) return;
      if (e.code === 'KeyC' || e.key.toLowerCase() === 'c') this.cycleCamera();
      if (e.code === 'KeyO' || e.key.toLowerCase() === 'o') this.toggleDoor();
      if (e.code === 'KeyL' || e.key.toLowerCase() === 'l') this.toggleLights();
      if (e.code === 'KeyV' || e.key.toLowerCase() === 'v') this.toggleWipers();
      if (e.code === 'KeyH' || e.key.toLowerCase() === 'h') {
        this.audio.unlockAndStart();
        const pitch = this.bus?.spec.enginePitch ?? 1.0;
        this.audio.playHorn(0.88 + pitch * 0.14);
      }
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        this.toggleHandbrake();
      }
      if (e.code === 'KeyZ' || e.key.toLowerCase() === 'z') this.toggleIndicator('left');
      if (e.code === 'KeyX' || e.key.toLowerCase() === 'x') this.toggleIndicator('right');
      if (e.code === 'KeyE' || e.key.toLowerCase() === 'e') {
        this.handleManualShift('up');
      }
      if (e.code === 'KeyQ' || e.key.toLowerCase() === 'q') {
        this.handleManualShift('down');
      }
      if ((e.code === 'KeyF' || e.key.toLowerCase() === 'f') && this.lastTelemetry.atPetrolPump) this.refuelBus();
      if (e.code === 'KeyR' || e.key.toLowerCase() === 'r') this.recoverBus();
    });
    window.addEventListener('keyup', (e) => {
      if (e.code) this.keys.delete(e.code);
      if (e.key) this.keys.delete(e.key.toLowerCase());
    });
  }

  private sampleInputs(): BusInputState {
    let throttle = this.touchInput.throttle;
    let brake = this.touchInput.brake;
    let steer = this.touchInput.steer;
    let clutch = this.touchInput.clutch;

    if (this.keys.has('KeyW') || this.keys.has('w') || this.keys.has('ArrowUp') || this.keys.has('arrowup')) throttle = 1;
    if (this.keys.has('KeyS') || this.keys.has('s') || this.keys.has('ArrowDown') || this.keys.has('arrowdown')) brake = 1;
    if (this.keys.has('KeyA') || this.keys.has('a') || this.keys.has('ArrowLeft') || this.keys.has('arrowleft')) steer = 1;
    if (this.keys.has('KeyD') || this.keys.has('d') || this.keys.has('ArrowRight') || this.keys.has('arrowright')) steer = -1;
    if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('shift')) clutch = 1;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      if (Math.abs(gp.axes[0]) > 0.14) steer = -gp.axes[0];
      if (gp.buttons[7]?.value > 0.1) throttle = Math.max(throttle, gp.buttons[7].value);
      if (gp.buttons[6]?.value > 0.1) brake = Math.max(brake, gp.buttons[6].value);
      break;
    }

    return {
      throttle,
      brake,
      steer,
      clutch,
      handbrake: this.bus?.handbrake ?? false,
    };
  }

  private stepSimulation(dt: number): void {
    if (!this.world || !this.bus) return;

    if (this.screen === 'playing' && !this.paused) {
      this.save.settings.timeOfDay = (this.save.settings.timeOfDay + dt * 0.045) % 24;
    }

    const input =
      this.screen === 'playing' && !this.paused
        ? this.sampleInputs()
        : { throttle: 0, brake: 0, steer: 0, clutch: 0, handbrake: true };

    this.rapierWorld.timestep = dt;
    this.rapierWorld.step();

    const lang = this.save.settings.lang;
    const tel = this.bus.step(
      dt,
      input,
      this.world,
      this.save.settings.transmission,
      this.save.settings.weather,
      this.save.settings.timeOfDay,
      this.save.settings.steeringSensitivity,
      {
        onGearShift: () => this.audio.playGear(),
        onBrakeHiss: () => this.audio.playBrakeHiss(),
        onCrash: (intensity) => {
          this.audio.playCrash(intensity);
          this.ui.showToast(t(lang, 'dangerousDriving'), 2.8, true);
          this.audio.playVoice('vo_danger');
        },
        onDangerComplaint: () => {
          this.ui.showToast(t(lang, 'dangerAnnouncement'), 3.2, true);
          this.audio.playVoice('vo_danger');
        },
      }
    );
    this.lastTelemetry = tel;

    const busPos = this.bus.getPosition();

    // Step two-way oncoming AI traffic system
    let oncomingBridgeWarn = false;
    if (this.traffic) {
      const trRes = this.traffic.step(
        dt,
        busPos,
        this.bus.lastRouteS,
        this.bus.lastLateralOffset,
        tel.speedKmh,
        this.save.settings.timeOfDay,
        this.save.settings.weather,
        {
          onTrafficHorn: (pitch) => {
            if (this.screen === 'playing' && !this.paused) {
              this.audio.playHorn(pitch);
            }
          },
          onCollision: (pushDir, impactSpeedKmh) => {
            this.bus.applyTrafficImpact(pushDir, impactSpeedKmh);
            this.audio.playCrash(Math.min(1, impactSpeedKmh / 40));
            this.ui.showToast(t(lang, 'trafficCollisionMsg'), 3.0, true);
            this.audio.playVoice('vo_danger');
          },
        }
      );
      oncomingBridgeWarn = trRes.oncomingOnSingleLaneBridge;
    }

    this.world.update(dt, busPos, this.save.settings.weather);
    this.world.applyEnvironment(
      this.save.settings.timeOfDay,
      this.save.settings.weather,
      this.save.settings.graphics,
      busPos
    );

    if (this.screen === 'playing' && !this.paused) {
      const spec = this.bus.spec;
      const nearRiver = this.world.bridgeMidPoint ? busPos.distanceTo(this.world.bridgeMidPoint) < 75 : false;
      this.audio.updateEngine(
        tel.rpm,
        tel.throttle,
        tel.speedKmh,
        spec.isElectric,
        spec.enginePitch,
        this.save.settings.weather,
        nearRiver,
        true
      );

      this.overheatWarnCooldown = Math.max(0, this.overheatWarnCooldown - dt);
      if (this.overheatWarnCooldown <= 0) {
        if (tel.engineTemp > 110) {
          this.ui.showToast(t(lang, 'overheatEngine'), 3.0, true);
          this.overheatWarnCooldown = 6;
        } else if (tel.brakeTemp > 108) {
          this.ui.showToast(t(lang, 'overheatBrake'), 3.0, true);
          this.overheatWarnCooldown = 6;
        } else if (tel.atBusStop && !tel.doorOpen) {
          this.ui.showToast(t(lang, 'stopZonePrompt'), 2.5, false);
          this.overheatWarnCooldown = 4;
        } else if (tel.atPetrolPump) {
          this.ui.showToast(t(lang, 'fuelZonePrompt'), 2.5, false);
          this.overheatWarnCooldown = 4;
        }
      }

      // Single-lane bridge yield warning
      this.bridgeWarnCooldown = Math.max(0, this.bridgeWarnCooldown - dt);
      for (const bz of this.world.bridges) {
        if (bz.isSingleLane && !bz.warned && this.bus.lastRouteS > bz.startS - 60 && this.bus.lastRouteS < bz.startS) {
          bz.warned = true;
          this.ui.showToast(t(lang, 'yieldBridgeMsg'), 3.5, true);
          this.bridgeWarnCooldown = 8;
        }
      }
      if (oncomingBridgeWarn && this.bridgeWarnCooldown <= 0) {
        this.ui.showToast(t(lang, 'yieldBridgeMsg'), 3.0, true);
        this.bridgeWarnCooldown = 8;
      }

      // Headlights required warning during night or dense fog
      this.headlightWarnCooldown = Math.max(0, this.headlightWarnCooldown - dt);
      if (tel.headlightsNeeded && tel.speedKmh > 6 && this.headlightWarnCooldown <= 0) {
        this.ui.showToast(t(lang, 'headlightsPrompt'), 3.4, true);
        this.audio.playVoice('vo_headlights');
        this.headlightWarnCooldown = 14;
      }

      for (const stop of this.world.busStops) {
        if (!stop.served && stop.index > this.nextStopAnnouncedIdx && stop.position.distanceTo(busPos) < 55) {
          this.nextStopAnnouncedIdx = stop.index;
          this.audio.playVoice('vo_next_stop');
          const sTitle = lang === 'ne' ? stop.nameNe : stop.name;
          this.ui.showToast(`${sTitle} — ${t(lang, 'nextStopAnnouncement')}`, 3.2, false);
        }
      }

      for (const ls of this.world.landslides) {
        if (!ls.warned && ls.position.distanceTo(busPos) < 50) {
          ls.warned = true;
          this.ui.showToast(t(lang, 'landslideAhead'), 3.5, true);
        }
      }

      if (this.save.selectedModeId !== 'free') {
        if (tel.fuel <= 0.05 && tel.speedKmh < 1) {
          this.failTrip('outOfFuelMsg');
        } else if (tel.damage >= 99) {
          this.failTrip('busWreckedMsg');
        }
      }
    }

    this.ui.tickToast(dt);
    this.syncWindowHandle();
  }

  private updateCamera(dt: number): void {
    const pos = this.bus.getPosition();
    const quat = this.bus.getQuaternion();
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quat).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
    const camSens = THREE.MathUtils.clamp(this.save.settings.cameraSensitivity || 1.0, 0.5, 2.0);
    const followRate = 5.5 + camSens * 2.5;

    if (this.screen === 'title') {
      this.titleOrbitAngle += dt * 0.22;
      const dist = 13.5;
      this.camera.position.set(
        pos.x + Math.sin(this.titleOrbitAngle) * dist,
        pos.y + 4.4,
        pos.z + Math.cos(this.titleOrbitAngle) * dist
      );
      this.camera.lookAt(pos.x, pos.y + 1.1, pos.z);
      return;
    }

    // Automatic Reverse Camera when in Reverse gear (unless using Free camera)
    if (this.lastTelemetry?.isReversing && this.cameraMode !== 'free') {
      const eye = pos.clone().addScaledVector(forward, -4.45 * this.bus.spec.scale[2]).addScaledVector(up, 1.38);
      const look = eye.clone().addScaledVector(forward, -16).addScaledVector(up, -3.4);
      this.camera.position.copy(eye);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(look);
      return;
    }

    const isInterior = this.cameraMode === 'cockpit' || this.cameraMode === 'bumper';
    if (this.cameraMode === 'third') {
      const steerLook = this.lastTelemetry ? this.lastTelemetry.steer * 2.2 : 0;
      const targetPos = pos.clone().addScaledVector(forward, -12.6).add(new THREE.Vector3(0, 5.0, 0));
      const targetLook = pos
        .clone()
        .addScaledVector(forward, 13.0)
        .addScaledVector(right, steerLook)
        .add(new THREE.Vector3(0, 1.4, 0));
      if (this.camPosSmooth.distanceTo(pos) < 5.0) {
        this.camPosSmooth.copy(targetPos);
        this.camLookSmooth.copy(targetLook);
      } else {
        this.camPosSmooth.lerp(targetPos, Math.min(1, dt * followRate));
        this.camLookSmooth.lerp(targetLook, Math.min(1, dt * (followRate + 2.0)));
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(this.camPosSmooth);
      this.camera.lookAt(this.camLookSmooth);
    } else if (this.cameraMode === 'cockpit') {
      // Realistic driver eye-level camera in front of seatback, framing steering wheel, live 3D gauges, side mirrors & road ahead
      const vib = this.bus.engineVibrationY;
      const sx = this.bus.spec.scale[0];
      const sy = this.bus.spec.scale[1];
      const sz = this.bus.spec.scale[2];
      const eye = pos
        .clone()
        .addScaledVector(right, -0.60 * sx)
        .addScaledVector(up, 1.15 * sy + vib + this.bus.cockpitHeaveOffset)
        .addScaledVector(forward, 2.72 * sz);
      const steerYawOffset = this.lastTelemetry ? this.lastTelemetry.steer * 1.85 : 0;
      const look = eye
        .clone()
        .addScaledVector(forward, 26)
        .addScaledVector(up, -2.55 + this.bus.cockpitPitchOffset * 24)
        .addScaledVector(right, steerYawOffset);
      // Subtle head roll into mountain turns
      const camUp = up.clone().addScaledVector(right, this.bus.cockpitRollOffset).normalize();
      this.camera.up.copy(camUp);
      this.camera.position.copy(eye);
      this.camera.lookAt(look);
      this.camPosSmooth.copy(eye);
      this.camLookSmooth.copy(look);
    } else if (this.cameraMode === 'bumper') {
      const eye = pos.clone().addScaledVector(forward, 4.48 * this.bus.spec.scale[2]).addScaledVector(up, 0.30);
      const look = eye.clone().addScaledVector(forward, 32).addScaledVector(up, -1.2);
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(eye);
      this.camera.lookAt(look);
      this.camPosSmooth.copy(eye);
      this.camLookSmooth.copy(look);
    } else if (this.cameraMode === 'left') {
      // Left-side camera (+X in bus local space = boarding door / left road shoulder side)
      const targetPos = pos
        .clone()
        .addScaledVector(right, 6.8)
        .addScaledVector(forward, -2.8)
        .add(new THREE.Vector3(0, 2.5, 0));
      const targetLook = pos.clone().addScaledVector(forward, 6.5).add(new THREE.Vector3(0, 0.9, 0));
      if (this.camPosSmooth.distanceTo(pos) < 5.0) {
        this.camPosSmooth.copy(targetPos);
        this.camLookSmooth.copy(targetLook);
      } else {
        this.camPosSmooth.lerp(targetPos, Math.min(1, dt * followRate));
        this.camLookSmooth.lerp(targetLook, Math.min(1, dt * (followRate + 1.5)));
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(this.camPosSmooth);
      this.camera.lookAt(this.camLookSmooth);
    } else if (this.cameraMode === 'right') {
      // Right-side camera (-X in bus local space = driver / cliff & oncoming lane side)
      const targetPos = pos
        .clone()
        .addScaledVector(right, -6.8)
        .addScaledVector(forward, -2.8)
        .add(new THREE.Vector3(0, 2.5, 0));
      const targetLook = pos.clone().addScaledVector(forward, 6.5).add(new THREE.Vector3(0, 0.9, 0));
      if (this.camPosSmooth.distanceTo(pos) < 5.0) {
        this.camPosSmooth.copy(targetPos);
        this.camLookSmooth.copy(targetLook);
      } else {
        this.camPosSmooth.lerp(targetPos, Math.min(1, dt * followRate));
        this.camLookSmooth.lerp(targetLook, Math.min(1, dt * (followRate + 1.5)));
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(this.camPosSmooth);
      this.camera.lookAt(this.camLookSmooth);
    } else if (this.cameraMode === 'free') {
      // Free orbit camera around bus (drag to look around)
      const dist = 14.2;
      const horiz = Math.cos(this.freeCamPitch) * dist;
      const targetPos = pos
        .clone()
        .add(new THREE.Vector3(Math.sin(this.freeCamYaw) * horiz, Math.sin(this.freeCamPitch) * dist + 1.5, Math.cos(this.freeCamYaw) * horiz));
      if (!isInterior && this.camPosSmooth.distanceTo(pos) < 5.0) {
        this.camPosSmooth.copy(targetPos);
      } else {
        this.camPosSmooth.lerp(targetPos, Math.min(1, dt * (followRate + 1.0)));
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(this.camPosSmooth);
      this.camera.lookAt(pos.x, pos.y + 1.2, pos.z);
    }
  }

  private loop(nowMs: number): void {
    requestAnimationFrame((t) => this.loop(t));

    const effectiveFps = this.save.settings.batterySaver ? 30 : this.save.settings.fpsCap;
    const minFrameMs = effectiveFps === 30 ? 31 : 0;
    if (minFrameMs > 0 && nowMs - this.lastRenderMs < minFrameMs) return;
    this.lastRenderMs = nowMs;

    this.timer.update(nowMs);
    const dt = Math.min(0.05, this.timer.getDelta());

    this.accumulator += dt;
    const fixedStep = 1 / 60;
    while (this.accumulator >= fixedStep) {
      this.stepSimulation(fixedStep);
      this.accumulator -= fixedStep;
    }

    this.updateCamera(dt);
    if (this.screen === 'playing' && this.lastTelemetry) {
      this.ui.updateHUD(this.lastTelemetry, this.cameraMode, this.audio.isMuted());
    }

    this.renderer.render(this.scene, this.camera);
  }

  private handleResize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private registerWindowHandle(): void {
    window.game = {
      state: {
        screen: this.screen,
        score: Math.round(this.save.money),
        lives: 3,
        player: {
          x: 0,
          y: 0,
          z: 0,
          speedKmh: 0,
          gear: 1,
          rpm: 750,
          fuel: 100,
          damage: 0,
          passengers: 8,
          satisfaction: 92,
          routeProgress: 0,
          surface: 'asphalt',
          camera: this.cameraMode,
          trafficCount: this.traffic?.activeCount ?? 0,
        },
        routeId: this.save.selectedRouteId,
        busId: this.save.selectedBusId,
        modeId: this.save.selectedModeId,
        money: this.save.money,
        lang: this.save.settings.lang,
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(1 / 60);
        }
        this.updateCamera(1 / 60);
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      startDrive: () => this.startDrive(),
      setCamera: (mode: CameraMode) => {
        this.cameraMode = mode;
        this.updateCamera(1 / 60);
        this.syncWindowHandle();
      },
      teleportToStop: (stopIndex = 0) => {
        const stop = this.world.busStops[Math.min(stopIndex, this.world.busStops.length - 1)];
        if (stop) this.bus.resetToRoute(this.world, stop.s);
      },
      completeRoute: () => this.completeRoute(),
    };
    this.syncWindowHandle();
  }

  private syncWindowHandle(): void {
    if (!window.game || !this.bus || !this.lastTelemetry) return;
    const pos = this.bus.getPosition();
    window.game.state = {
      screen: this.screen,
      score: Math.round(this.save.money),
      lives: Math.max(0, Math.ceil((100 - this.lastTelemetry.damage) / 34)),
      player: {
        x: Math.round(pos.x * 100) / 100,
        y: Math.round(pos.y * 100) / 100,
        z: Math.round(pos.z * 100) / 100,
        speedKmh: Math.round(this.lastTelemetry.speedKmh * 10) / 10,
        gear: this.lastTelemetry.gear,
        rpm: Math.round(this.lastTelemetry.rpm),
        fuel: Math.round(this.lastTelemetry.fuel),
        damage: Math.round(this.lastTelemetry.damage),
        passengers: this.lastTelemetry.passengers,
        satisfaction: Math.round(this.lastTelemetry.satisfaction),
        routeProgress: Math.round(this.lastTelemetry.routeProgress * 1000) / 1000,
        surface: this.lastTelemetry.surface,
        camera: this.cameraMode,
        trafficCount: this.traffic?.activeCount ?? 0,
      },
      routeId: this.save.selectedRouteId,
      busId: this.save.selectedBusId,
      modeId: this.save.selectedModeId,
      money: Math.round(this.save.money),
      lang: this.save.settings.lang,
    };
  }
}

const game = new HimalayanBusGame();
game.boot().catch((err) => {
  console.error('Himalayan Bus Driver boot failed:', err);
});
