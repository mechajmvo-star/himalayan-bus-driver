import {
  BUS_FLEET,
  PAINT_SWATCHES,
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
import { t, type I18nKey } from './i18n';

export interface UICallbacks {
  onStartDrive: () => void;
  onClaimDaily: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onSelectBus: (busId: string) => void;
  onBuyBus: (busId: string) => void;
  onPaintBus: (hex: string) => void;
  onUpgradeEngine: () => void;
  onUpgradeSusp: () => void;
  onRepairBus: () => void;
  onRefuelBus: () => void;
  onSelectRoute: (routeId: string) => void;
  onUnlockRoute: (routeId: string) => void;
  onSelectMode: (modeId: GameModeId) => void;
  onChangeLang: (lang: LangCode) => void;
  onChangeGraphics: (preset: GraphicsPreset) => void;
  onChangeFps: (fps: 30 | 60) => void;
  onChangeBatterySaver: (enabled: boolean) => void;
  onChangeTransmission: (mode: 'auto' | 'manual') => void;
  onChangeSteeringType: (type: 'buttons' | 'wheel') => void;
  onChangeSteeringSens: (val: number) => void;
  onChangeCameraSens: (val: number) => void;
  onChangeCameraFov: (fov: number) => void;
  onChangeTrafficDensity: (density: TrafficDensity) => void;
  onChangeWeather: (w: WeatherType) => void;
  onChangeTime: (hour: number) => void;
  onToggleMute: () => void;
  onToggleDoor: () => void;
  onToggleLights: () => void;
  onToggleWipers: () => void;
  onToggleIndicator: (side: 'left' | 'right') => void;
  onToggleHandbrake: () => void;
  onHorn: () => void;
  onCycleCamera: () => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onRecover: () => void;
  onPauseToggle: () => void;
  onTouchInputChange: (patch: { throttle?: number; brake?: number; clutch?: number; steer?: number }) => void;
  onClickSound: () => void;
}

const MODES: GameModeId[] = ['career', 'free', 'passenger', 'offroad', 'night', 'dangerous'];
const WEATHERS: WeatherType[] = ['clear', 'cloudy', 'fog', 'light_rain', 'heavy_rain', 'snow'];
const TRAFFIC_LEVELS: TrafficDensity[] = ['off', 'low', 'medium', 'high'];

export class GameUI {
  private cb: UICallbacks;
  private save: SaveData;

  private titleOverlay: HTMLElement;
  private hudOverlay: HTMLElement;
  private modalOverlay: HTMLElement;
  private modalTitle: HTMLElement;
  private modalBody: HTMLElement;
  private resultOverlay: HTMLElement;
  private toastBanner: HTMLElement;
  private startBtn: HTMLButtonElement;

  private activeModal: 'none' | 'garage' | 'routes' | 'settings' | 'pause' = 'none';
  private toastTimer = 0;

  private steerLeftHeld = false;
  private steerRightHeld = false;
  private wheelDragging = false;
  private wheelAngle = 0;

  constructor(save: SaveData, cb: UICallbacks) {
    this.save = save;
    this.cb = cb;

    this.titleOverlay = document.getElementById('title-overlay')!;
    this.hudOverlay = document.getElementById('hud-overlay')!;
    this.modalOverlay = document.getElementById('modal-overlay')!;
    this.modalTitle = document.getElementById('modal-title')!;
    this.modalBody = document.getElementById('modal-body')!;
    this.resultOverlay = document.getElementById('result-overlay')!;
    this.toastBanner = document.getElementById('hud-toast')!;
    this.startBtn = document.getElementById('btn-start-drive') as HTMLButtonElement;

    this.bindStaticEvents();
    this.refreshLocalization();
  }

  setReady(): void {
    this.startBtn.disabled = false;
    this.startBtn.setAttribute('data-gate', 'ready');
    const loadingNote = document.getElementById('loading-status');
    if (loadingNote) loadingNote.style.display = 'none';
  }

  syncSave(save: SaveData): void {
    this.save = save;
    this.refreshLocalization();
    if (this.activeModal !== 'none') {
      this.openModal(this.activeModal);
    }
  }

  private bindStaticEvents(): void {
    this.startBtn.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onStartDrive();
    });
    document.getElementById('btn-daily-reward')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onClaimDaily();
    });
    document.getElementById('btn-open-garage')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.openModal('garage');
    });
    document.getElementById('btn-open-routes')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.openModal('routes');
    });
    document.getElementById('btn-open-settings')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.openModal('settings');
    });
    document.getElementById('btn-title-lang')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onChangeLang(this.save.settings.lang === 'en' ? 'ne' : 'en');
    });

    document.getElementById('btn-modal-close')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.closeModal();
    });

    document.getElementById('btn-hud-cam')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onCycleCamera();
    });
    document.getElementById('btn-hud-lang')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onChangeLang(this.save.settings.lang === 'en' ? 'ne' : 'en');
    });
    document.getElementById('btn-hud-mute')!.addEventListener('click', () => {
      this.cb.onToggleMute();
    });
    document.getElementById('btn-hud-pause')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onPauseToggle();
    });

    document.getElementById('btn-horn')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.cb.onHorn();
    });
    document.getElementById('btn-lights')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onToggleLights();
    });
    document.getElementById('btn-wipers')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onToggleWipers();
    });
    document.getElementById('btn-ind-l')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onToggleIndicator('left');
    });
    document.getElementById('btn-ind-r')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onToggleIndicator('right');
    });
    document.getElementById('btn-door')!.addEventListener('click', () => {
      this.cb.onToggleDoor();
    });
    document.getElementById('btn-handbrake')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onToggleHandbrake();
    });
    document.getElementById('btn-gear-up')!.addEventListener('click', () => {
      this.cb.onShiftUp();
    });
    document.getElementById('btn-gear-down')!.addEventListener('click', () => {
      this.cb.onShiftDown();
    });
    document.getElementById('btn-hud-refuel')!.addEventListener('click', () => {
      this.cb.onRefuelBus();
    });
    document.getElementById('btn-hud-recover')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onRecover();
    });

    this.bindHoldButton('btn-gas', (down) => this.cb.onTouchInputChange({ throttle: down ? 1 : 0 }));
    this.bindHoldButton('btn-brake', (down) => this.cb.onTouchInputChange({ brake: down ? 1 : 0 }));
    this.bindHoldButton('btn-clutch', (down) => this.cb.onTouchInputChange({ clutch: down ? 1 : 0 }));
    this.bindHoldButton('btn-steer-l', (down) => {
      this.steerLeftHeld = down;
      this.emitButtonSteer();
    });
    this.bindHoldButton('btn-steer-r', (down) => {
      this.steerRightHeld = down;
      this.emitButtonSteer();
    });

    const wheelEl = document.getElementById('touch-steering-wheel')!;
    const updateWheelFromEvent = (e: PointerEvent) => {
      const rect = wheelEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const sens = this.save.settings.steeringSensitivity || 1.0;
      const dx = ((e.clientX - cx) / (rect.width * 0.48)) * sens;
      const clamped = Math.max(-1, Math.min(1, dx));
      this.wheelAngle = clamped * 115;
      wheelEl.style.transform = `rotate(${this.wheelAngle}deg)`;
      this.cb.onTouchInputChange({ steer: -clamped });
    };
    wheelEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.wheelDragging = true;
      try {
        wheelEl.setPointerCapture(e.pointerId);
      } catch {
        /* ignore synthetic pointerId */
      }
      updateWheelFromEvent(e);
    });
    wheelEl.addEventListener('pointermove', (e) => {
      if (!this.wheelDragging) return;
      updateWheelFromEvent(e);
    });
    const endWheel = () => {
      this.wheelDragging = false;
      this.wheelAngle = 0;
      wheelEl.style.transform = 'rotate(0deg)';
      this.cb.onTouchInputChange({ steer: 0 });
    };
    wheelEl.addEventListener('pointerup', endWheel);
    wheelEl.addEventListener('pointercancel', endWheel);
    wheelEl.addEventListener('lostpointercapture', endWheel);

    document.getElementById('btn-result-restart')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onRestart();
    });
    document.getElementById('btn-result-menu')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onMainMenu();
    });
  }

  private bindHoldButton(id: string, onChange: (down: boolean) => void): void {
    const el = document.getElementById(id)!;
    let activePointerId: number | null = null;
    const setDown = (down: boolean) => {
      el.classList.toggle('pressed', down);
      onChange(down);
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      activePointerId = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore synthetic pointerId */
      }
      setDown(true);
    });
    const release = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      activePointerId = null;
      setDown(false);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', () => {
      if (activePointerId !== null) {
        activePointerId = null;
        setDown(false);
      }
    });
  }

  private emitButtonSteer(): void {
    const steer = (this.steerLeftHeld ? 1 : 0) - (this.steerRightHeld ? 1 : 0);
    this.cb.onTouchInputChange({ steer });
  }

  showScreen(screen: 'title' | 'playing' | 'gameover'): void {
    this.titleOverlay.style.display = screen === 'title' ? 'flex' : 'none';
    this.hudOverlay.style.display = screen === 'playing' ? 'block' : 'none';
    this.resultOverlay.style.display = screen === 'gameover' ? 'flex' : 'none';
    if (screen === 'playing') {
      this.closeModal();
    }
  }

  showResult(won: boolean, reasonKey: I18nKey, earned: number, satisfaction: number, satBonus = 0): void {
    const lang = this.save.settings.lang;
    this.showScreen('gameover');
    document.getElementById('result-title')!.textContent = t(lang, won ? 'missionComplete' : 'gameOver');
    document.getElementById('result-reason')!.textContent = t(lang, reasonKey);
    const bonusTxt = satBonus > 0 ? ` (+${t(lang, 'satBonus')} NPR ${satBonus.toLocaleString()})` : '';
    document.getElementById('result-earned')!.textContent = `${t(lang, 'earnings')}: NPR ${Math.round(earned).toLocaleString()}${bonusTxt}`;
    document.getElementById('result-sat')!.textContent = `${t(lang, 'satisfaction')}: ${Math.round(satisfaction)}%`;
  }

  showToast(text: string, duration = 3.2, isWarning = false): void {
    this.toastBanner.textContent = text;
    this.toastBanner.className = isWarning ? 'hud-toast warn' : 'hud-toast';
    this.toastBanner.style.opacity = '1';
    this.toastTimer = duration;
  }

  tickToast(dt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastBanner.style.opacity = '0';
      }
    }
  }

  openModal(kind: 'garage' | 'routes' | 'settings' | 'pause'): void {
    this.activeModal = kind;
    this.modalOverlay.style.display = 'flex';
    const lang = this.save.settings.lang;

    if (kind === 'garage') {
      this.modalTitle.textContent = `${t(lang, 'garage')} — NPR ${Math.round(this.save.money).toLocaleString()}`;
      this.renderGarageBody();
    } else if (kind === 'routes') {
      this.modalTitle.textContent = `${t(lang, 'selectRoute')} — NPR ${Math.round(this.save.money).toLocaleString()}`;
      this.renderRoutesBody();
    } else if (kind === 'settings') {
      this.modalTitle.textContent = t(lang, 'settings');
      this.renderSettingsBody();
    } else if (kind === 'pause') {
      this.modalTitle.textContent = t(lang, 'title');
      this.renderPauseBody();
    }
  }

  closeModal(): void {
    this.activeModal = 'none';
    this.modalOverlay.style.display = 'none';
  }

  isModalOpen(): boolean {
    return this.activeModal !== 'none';
  }

  private renderGarageBody(): void {
    const lang = this.save.settings.lang;
    const activeBus = BUS_FLEET.find((b) => b.id === this.save.selectedBusId) ?? BUS_FLEET[0];
    const upg = this.save.upgrades[activeBus.id] ?? {
      engineLevel: 1,
      suspensionLevel: 1,
      paintColor: activeBus.defaultColor,
      trimColor: activeBus.trimColor,
    };

    const engCost = upg.engineLevel * 1200;
    const suspCost = upg.suspensionLevel * 1000;

    this.modalBody.innerHTML = `
      <div class="garage-grid">
        ${BUS_FLEET.map((b) => {
          const owned = this.save.ownedBuses.includes(b.id);
          const selected = this.save.selectedBusId === b.id;
          return `
            <div class="card ${selected ? 'active' : ''}">
              <div class="card-brand">${b.brand}</div>
              <div class="card-title">${lang === 'ne' ? b.nameNe : b.nameEn}</div>
              <div class="card-desc">${lang === 'ne' ? b.descNe : b.descEn}</div>
              <div class="card-stats">
                <span>${t(lang, 'capacity')}: ${b.capacity}</span>
                <span>${t(lang, 'torque')}: ${b.maxTorque}</span>
                <span>${t(lang, 'offroad')}: ${Math.round(b.offroadGrip * 100)}%</span>
              </div>
              <button class="btn-small ${selected ? 'btn-active' : owned ? 'btn-secondary' : 'btn-primary'}" data-bus-act="${owned ? 'select' : 'buy'}" data-bus-id="${b.id}">
                ${selected ? t(lang, 'selected') : owned ? t(lang, 'select') : `${t(lang, 'buy')} (NPR ${b.price.toLocaleString()})`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
      <div class="upgrade-bar">
        <div class="upgrade-col">
          <div class="upgrade-label">${t(lang, 'paintColor')}</div>
          <div class="swatch-row">
            ${PAINT_SWATCHES.map(
              (s) =>
                `<button class="swatch ${upg.paintColor === s.hex ? 'active' : ''}" style="background:${s.hex}" title="${s.name}" data-paint="${s.hex}"></button>`
            ).join('')}
          </div>
        </div>
        <div class="upgrade-col actions">
          <button class="btn-small btn-secondary" id="btn-upg-eng" ${upg.engineLevel >= 4 ? 'disabled' : ''}>
            ${t(lang, 'upgradeEngine')} Lv.${upg.engineLevel}/4 ${upg.engineLevel < 4 ? `(NPR ${engCost})` : 'MAX'}
          </button>
          <button class="btn-small btn-secondary" id="btn-upg-susp" ${upg.suspensionLevel >= 4 ? 'disabled' : ''}>
            ${t(lang, 'upgradeSusp')} Lv.${upg.suspensionLevel}/4 ${upg.suspensionLevel < 4 ? `(NPR ${suspCost})` : 'MAX'}
          </button>
          <button class="btn-small btn-secondary" id="btn-garage-repair">${t(lang, 'repair')} (NPR 300)</button>
          <button class="btn-small btn-secondary" id="btn-garage-refuel">${t(lang, 'refuel')} (NPR 200)</button>
        </div>
      </div>
    `;

    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-bus-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSound();
        const id = btn.dataset.busId!;
        if (btn.dataset.busAct === 'buy') this.cb.onBuyBus(id);
        else this.cb.onSelectBus(id);
      });
    });
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-paint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSound();
        this.cb.onPaintBus(btn.dataset.paint!);
      });
    });
    document.getElementById('btn-upg-eng')?.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onUpgradeEngine();
    });
    document.getElementById('btn-upg-susp')?.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onUpgradeSusp();
    });
    document.getElementById('btn-garage-repair')?.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onRepairBus();
    });
    document.getElementById('btn-garage-refuel')?.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onRefuelBus();
    });
  }

  private renderRoutesBody(): void {
    const lang = this.save.settings.lang;
    this.modalBody.innerHTML = `
      <div class="mode-pills">
        ${MODES.map(
          (m) => `
          <button class="pill-btn ${this.save.selectedModeId === m ? 'active' : ''}" data-mode="${m}">
            ${t(lang, `mode_${m}` as I18nKey)}
          </button>
        `
        ).join('')}
      </div>
      <div class="garage-grid">
        ${ROUTES.map((r) => {
          const unlocked = this.save.unlockedRoutes.includes(r.id);
          const selected = this.save.selectedRouteId === r.id;
          const stars = '★'.repeat(r.difficulty) + '☆'.repeat(5 - r.difficulty);
          return `
            <div class="card ${selected ? 'active' : ''}">
              <div class="card-brand">${stars} · ${(r.distanceM / 1000).toFixed(1)} KM</div>
              <div class="card-title">${lang === 'ne' ? r.nameNe : r.nameEn}</div>
              <div class="card-desc">${lang === 'ne' ? r.descNe : r.descEn}</div>
              <div class="card-stats">
                <span>${t(lang, 'stops')}: ${r.stops}</span>
                <span>NPR ${r.baseReward.toLocaleString()}</span>
              </div>
              <button class="btn-small ${selected ? 'btn-active' : unlocked ? 'btn-secondary' : 'btn-primary'}" data-route-act="${unlocked ? 'select' : 'unlock'}" data-route-id="${r.id}">
                ${selected ? t(lang, 'selected') : unlocked ? t(lang, 'select') : `${t(lang, 'unlock')} (NPR ${r.unlockCost.toLocaleString()})`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;

    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSound();
        this.cb.onSelectMode(btn.dataset.mode as GameModeId);
      });
    });
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-route-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSound();
        const id = btn.dataset.routeId!;
        if (btn.dataset.routeAct === 'unlock') this.cb.onUnlockRoute(id);
        else this.cb.onSelectRoute(id);
      });
    });
  }

  private renderSettingsBody(): void {
    const s = this.save.settings;
    const lang = s.lang;
    this.modalBody.innerHTML = `
      <div class="settings-list">
        <div class="setting-row">
          <span>${t(lang, 'langLabel')}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.lang === 'ne' ? 'active' : ''}" data-set-lang="ne">नेपाली</button>
            <button class="pill-btn ${s.lang === 'en' ? 'active' : ''}" data-set-lang="en">English</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, 'graphicsLabel')}</span>
          <div class="btn-group">
            ${(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[])
              .map(
                (g) => `<button class="pill-btn ${s.graphics === g ? 'active' : ''}" data-set-gfx="${g}">${g.toUpperCase()}</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, 'fpsLabel')}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.fpsCap === 30 ? 'active' : ''}" data-set-fps="30">30 FPS</button>
            <button class="pill-btn ${s.fpsCap === 60 ? 'active' : ''}" data-set-fps="60">60 FPS</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, 'batteryLabel')}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.batterySaver ? 'active' : ''}" data-set-batt="1">${t(lang, 'on')}</button>
            <button class="pill-btn ${!s.batterySaver ? 'active' : ''}" data-set-batt="0">${t(lang, 'off')}</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, 'transLabel')}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.transmission === 'auto' ? 'active' : ''}" data-set-trans="auto">${t(lang, 'auto')}</button>
            <button class="pill-btn ${s.transmission === 'manual' ? 'active' : ''}" data-set-trans="manual">${t(lang, 'manual')}</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, 'steerLabel')}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.steeringType === 'buttons' ? 'active' : ''}" data-set-steer="buttons">${t(lang, 'buttons')}</button>
            <button class="pill-btn ${s.steeringType === 'wheel' ? 'active' : ''}" data-set-steer="wheel">${t(lang, 'wheel')}</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, 'steerSensLabel')}: <strong id="lbl-steer-sens">${s.steeringSensitivity.toFixed(1)}x</strong></span>
          <input type="range" id="rng-steer-sens" min="0.5" max="2.0" step="0.1" value="${s.steeringSensitivity.toFixed(1)}" />
        </div>
        <div class="setting-row">
          <span>${t(lang, 'camSensLabel')}: <strong id="lbl-cam-sens">${s.cameraSensitivity.toFixed(1)}x</strong></span>
          <input type="range" id="rng-cam-sens" min="0.5" max="2.0" step="0.1" value="${s.cameraSensitivity.toFixed(1)}" />
        </div>
        <div class="setting-row">
          <span>${t(lang, 'camFovLabel')}: <strong id="lbl-cam-fov">${Math.round(s.cameraFov)}°</strong></span>
          <input type="range" id="rng-cam-fov" min="50" max="85" step="1" value="${Math.round(s.cameraFov)}" />
        </div>
        <div class="setting-row">
          <span>${t(lang, 'trafficLabel')}</span>
          <div class="btn-group">
            ${TRAFFIC_LEVELS.map(
              (d) => `<button class="pill-btn ${s.trafficDensity === d ? 'active' : ''}" data-set-traffic="${d}">${t(lang, `traffic_${d}` as I18nKey)}</button>`
            ).join('')}
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, 'weatherLabel')}</span>
          <div class="btn-group">
            ${WEATHERS.map(
              (w) =>
                `<button class="pill-btn ${s.weather === w ? 'active' : ''}" data-set-weather="${w}">${t(lang, `weather_${w}` as I18nKey)}</button>`
            ).join('')}
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, 'timeLabel')}: <strong id="lbl-time-val">${Math.floor(s.timeOfDay)}:00</strong></span>
          <input type="range" id="rng-time" min="0" max="23" step="1" value="${Math.floor(s.timeOfDay)}" />
        </div>
      </div>
    `;

    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-set-lang]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onChangeLang(b.dataset.setLang as LangCode))
    );
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-set-gfx]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onChangeGraphics(b.dataset.setGfx as GraphicsPreset))
    );
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-set-fps]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onChangeFps(Number(b.dataset.setFps) as 30 | 60))
    );
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-set-batt]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onChangeBatterySaver(b.dataset.setBatt === '1'))
    );
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-set-trans]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onChangeTransmission(b.dataset.setTrans as 'auto' | 'manual'))
    );
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-set-steer]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onChangeSteeringType(b.dataset.setSteer as 'buttons' | 'wheel'))
    );
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-set-traffic]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onChangeTrafficDensity(b.dataset.setTraffic as TrafficDensity))
    );
    this.modalBody.querySelectorAll<HTMLButtonElement>('[data-set-weather]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onChangeWeather(b.dataset.setWeather as WeatherType))
    );

    const rngSteer = document.getElementById('rng-steer-sens') as HTMLInputElement | null;
    rngSteer?.addEventListener('input', () => {
      const v = Number(rngSteer.value);
      const lbl = document.getElementById('lbl-steer-sens');
      if (lbl) lbl.textContent = `${v.toFixed(1)}x`;
      this.cb.onChangeSteeringSens(v);
    });
    const rngCam = document.getElementById('rng-cam-sens') as HTMLInputElement | null;
    rngCam?.addEventListener('input', () => {
      const v = Number(rngCam.value);
      const lbl = document.getElementById('lbl-cam-sens');
      if (lbl) lbl.textContent = `${v.toFixed(1)}x`;
      this.cb.onChangeCameraSens(v);
    });
    const rngFov = document.getElementById('rng-cam-fov') as HTMLInputElement | null;
    rngFov?.addEventListener('input', () => {
      const v = Number(rngFov.value);
      const lbl = document.getElementById('lbl-cam-fov');
      if (lbl) lbl.textContent = `${Math.round(v)}°`;
      this.cb.onChangeCameraFov(v);
    });
    const rng = document.getElementById('rng-time') as HTMLInputElement | null;
    rng?.addEventListener('input', () => {
      const h = Number(rng.value);
      const lbl = document.getElementById('lbl-time-val');
      if (lbl) lbl.textContent = `${h}:00`;
      this.cb.onChangeTime(h);
    });
  }

  private renderPauseBody(): void {
    const lang = this.save.settings.lang;
    this.modalBody.innerHTML = `
      <div class="pause-actions">
        <button class="btn-primary" id="btn-pause-resume">${t(lang, 'resume')}</button>
        <button class="btn-secondary" id="btn-pause-settings">${t(lang, 'settings')}</button>
        <button class="btn-secondary" id="btn-pause-restart">${t(lang, 'restart')}</button>
        <button class="btn-secondary" id="btn-pause-menu">${t(lang, 'mainMenu')}</button>
      </div>
    `;
    document.getElementById('btn-pause-resume')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.closeModal();
      this.cb.onResume();
    });
    document.getElementById('btn-pause-settings')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.openModal('settings');
    });
    document.getElementById('btn-pause-restart')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.closeModal();
      this.cb.onRestart();
    });
    document.getElementById('btn-pause-menu')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.closeModal();
      this.cb.onMainMenu();
    });
  }

  refreshLocalization(): void {
    const lang = this.save.settings.lang;
    const set = (id: string, key: I18nKey) => {
      const el = document.getElementById(id);
      if (el) el.textContent = t(lang, key);
    };
    set('title-main', 'title');
    set('title-sub', 'subtitle');
    set('btn-start-drive', 'startGame');
    set('btn-open-garage', 'garage');
    set('btn-open-routes', 'selectRoute');
    set('btn-open-settings', 'settings');
    set('btn-gas', 'accel');
    set('btn-brake', 'brake');
    set('btn-clutch', 'clutch');
    set('btn-handbrake', 'handbrake');
    set('btn-horn', 'horn');
    set('btn-lights', 'lights');
    set('btn-wipers', 'wipers');
    set('btn-door', 'door');
    set('btn-hud-refuel', 'refuel');
    set('btn-hud-recover', 'recoverBus');
    set('btn-result-restart', 'restart');
    set('btn-result-menu', 'mainMenu');
    set('hud-reverse-badge', 'reverseCam');
    set('lbl-dash-gear', 'gear');
    set('lbl-dash-fuel', 'fuel');
    set('lbl-dash-eng', 'engineTemp');
    set('lbl-dash-brk', 'brakeTemp');
    set('lbl-dash-dmg', 'damage');

    const todayKey = new Date().toISOString().slice(0, 10);
    const dailyBtn = document.getElementById('btn-daily-reward') as HTMLButtonElement | null;
    if (dailyBtn) {
      const claimed = this.save.lastDailyClaimDay === todayKey;
      dailyBtn.disabled = claimed;
      dailyBtn.textContent = claimed ? t(lang, 'dailyClaimed') : t(lang, 'dailyReward');
    }

    const langBtn = document.getElementById('btn-title-lang');
    if (langBtn) langBtn.textContent = lang === 'en' ? 'नेपाली' : 'English';
    const hudLang = document.getElementById('btn-hud-lang');
    if (hudLang) hudLang.textContent = lang === 'en' ? 'ने' : 'EN';

    const bus = BUS_FLEET.find((b) => b.id === this.save.selectedBusId) ?? BUS_FLEET[0];
    const route = ROUTES.find((r) => r.id === this.save.selectedRouteId) ?? ROUTES[0];
    const summaryEl = document.getElementById('title-selection-badge');
    if (summaryEl) {
      summaryEl.textContent = `${lang === 'ne' ? bus.nameNe : bus.nameEn}  •  ${lang === 'ne' ? route.nameNe : route.nameEn}  •  ${t(lang, `mode_${this.save.selectedModeId}` as I18nKey)}  •  ${t(lang, 'money')}: NPR ${Math.round(this.save.money).toLocaleString()}`;
    }

    const steerBtns = document.getElementById('steer-buttons-group')!;
    const steerWheel = document.getElementById('touch-steering-wheel')!;
    steerBtns.style.display = this.save.settings.steeringType === 'buttons' ? 'flex' : 'none';
    steerWheel.style.display = this.save.settings.steeringType === 'wheel' ? 'flex' : 'none';

    const isManual = this.save.settings.transmission === 'manual';
    const manualBox = document.getElementById('manual-gear-box')!;
    manualBox.style.display = isManual ? 'flex' : 'none';
    const clutchBtn = document.getElementById('btn-clutch')!;
    clutchBtn.style.display = isManual ? 'flex' : 'none';
  }

  updateHUD(tel: BusTelemetry, camMode: CameraMode, isMuted: boolean): void {
    const lang = this.save.settings.lang;

    document.getElementById('hud-speed-val')!.textContent = String(Math.round(tel.speedKmh));
    document.getElementById('hud-speed-unit')!.textContent = t(lang, 'speed');
    const limitEl = document.getElementById('hud-speed-limit');
    if (limitEl) {
      limitEl.textContent = `${t(lang, 'speedLimitLabel')} ${tel.speedLimitKmh}`;
      limitEl.classList.toggle('over-limit', tel.speedKmh > tel.speedLimitKmh + 5);
    }
    document.getElementById('hud-gear-val')!.textContent =
      tel.gear === -1 ? 'R' : tel.gear === 0 ? 'N' : String(tel.gear);

    const rpmPct = Math.min(100, Math.max(0, ((tel.rpm - 600) / 2600) * 100));
    const rpmFill = document.getElementById('hud-rpm-fill')!;
    rpmFill.style.width = `${rpmPct}%`;
    rpmFill.style.background = rpmPct > 82 ? '#ef4444' : rpmPct > 60 ? '#f59e0b' : '#22c55e';

    document.getElementById('hud-fuel-val')!.textContent = `${Math.round(tel.fuel)}%`;
    document.getElementById('hud-eng-val')!.textContent = `${Math.round(tel.engineTemp)}°`;
    document.getElementById('hud-brk-val')!.textContent = `${Math.round(tel.brakeTemp)}°`;
    document.getElementById('hud-dmg-val')!.textContent = `${Math.round(tel.damage)}%`;

    document.getElementById('hud-eng-val')!.classList.toggle('danger', tel.engineTemp > 106);
    document.getElementById('hud-brk-val')!.classList.toggle('danger', tel.brakeTemp > 104);
    document.getElementById('hud-fuel-val')!.classList.toggle('danger', tel.fuel < 15);

    document.getElementById('hud-pax-val')!.textContent = `${tel.passengers}/${tel.maxPassengers}`;
    document.getElementById('hud-sat-val')!.textContent = `${Math.round(tel.satisfaction)}%`;
    document.getElementById('hud-money-val')!.textContent = `${t(lang, 'money')}: NPR ${Math.round(this.save.money).toLocaleString()}`;
    document.getElementById('hud-surface-badge')!.textContent = `${t(lang, `surf_${tel.surface}` as I18nKey)} · ${tel.gradeDeg >= 0 ? '+' : ''}${Math.round(tel.gradeDeg)}°`;
    document.getElementById('hud-next-stop')!.textContent = `${t(lang, 'nextStop')}: ${Math.round(tel.nextStopDistM)}m (${tel.stopsCompleted}/${tel.totalStops})`;
    document.getElementById('hud-route-fill')!.style.width = `${Math.min(100, Math.round(tel.routeProgress * 100))}%`;

    document.getElementById('btn-hud-cam')!.textContent = `${t(lang, 'camera')}: ${t(lang, `cam_${camMode}` as I18nKey)}`;
    document.getElementById('btn-hud-mute')!.textContent = isMuted ? '🔇' : '🔊';

    const lightsBtn = document.getElementById('btn-lights')!;
    lightsBtn.classList.toggle('active-toggle', tel.headlights);
    lightsBtn.classList.toggle('alert-pulse', tel.headlightsNeeded);

    document.getElementById('btn-wipers')!.classList.toggle('active-toggle', tel.wipersOn);
    document.getElementById('btn-ind-l')!.classList.toggle('active-toggle', tel.indicatorLeft);
    document.getElementById('btn-ind-r')!.classList.toggle('active-toggle', tel.indicatorRight);
    document.getElementById('btn-door')!.classList.toggle('active-toggle', tel.doorOpen);
    document.getElementById('btn-handbrake')!.classList.toggle('active-toggle', tel.handbrake);

    document.getElementById('hud-reverse-badge')!.style.display = tel.isReversing ? 'block' : 'none';
    document.getElementById('btn-hud-refuel')!.style.display = tel.atPetrolPump ? 'inline-flex' : 'none';
    document.getElementById('btn-hud-recover')!.style.display = tel.rolledOver ? 'inline-flex' : 'none';
  }
}
