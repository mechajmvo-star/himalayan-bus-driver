import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';
import type { WeatherType } from './types';

export class BusAudioSystem {
  private audio: AudioManager;
  private loaded = false;
  private engineStarted = false;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private lastVoiceTime = 0;

  constructor(bgmVol = 0.45, sfxVol = 0.8) {
    this.audio = createAudio({
      bgmVolume: bgmVol,
      sfxVolume: sfxVol,
      muteStorageKey: 'himalayan_bus_mute',
      defaultSfxMinGapMs: 80,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load({
      bgm: 'assets/audio/himalayan_bgm.mp3',
      horn: 'assets/audio/sfx_horn.wav',
      gear: 'assets/audio/sfx_gear.wav',
      door: 'assets/audio/sfx_door.wav',
      crash: 'assets/audio/sfx_crash.wav',
      cash: 'assets/audio/sfx_cash.wav',
      click: 'assets/audio/sfx_click.wav',
      brake: 'assets/audio/sfx_brake.wav',
      vo_welcome: 'assets/audio/vo_welcome.mp3',
      vo_next_stop: 'assets/audio/vo_next_stop.mp3',
      vo_fare: 'assets/audio/vo_fare.mp3',
      vo_danger: 'assets/audio/vo_danger.mp3',
      vo_boarding: 'assets/audio/vo_boarding.mp3',
      vo_headlights: 'assets/audio/vo_headlights.mp3',
    });
  }

  unlockAndStart(): void {
    this.audio.unlock();
    this.audio.playBgm('bgm', { loop: true, volume: 0.72, fadeMs: 600 });
    this.startEngineSynth();
  }

  private startEngineSynth(): void {
    if (this.engineStarted) return;
    const ctx = this.audio.context;
    const sfxBus = this.audio.sfxGain;
    if (!ctx || !sfxBus) return;
    this.engineStarted = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    filter.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.value = 0.0;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 40;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 80;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(sfxBus);
    osc1.start();
    osc2.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineFilter = filter;
    this.engineGain = gain;

    // Shared noise buffer for rain, tire friction & Himalayan mountain wind/river ambience
    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Rain / tire surface friction bed
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 950;
    rainFilter.Q.value = 0.65;

    const rGain = ctx.createGain();
    rGain.gain.value = 0.0;

    noiseSrc.connect(rainFilter);
    rainFilter.connect(rGain);
    rGain.connect(sfxBus);
    noiseSrc.start();
    this.rainFilter = rainFilter;
    this.rainGain = rGain;

    // Mountain wind & river rushing ambience
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.2;

    const wGain = ctx.createGain();
    wGain.gain.value = 0.0;

    windSrc.connect(windFilter);
    windFilter.connect(wGain);
    wGain.connect(sfxBus);
    windSrc.start();
    this.windGain = wGain;
  }

  updateEngine(
    rpm: number,
    throttle: number,
    speedKmh: number,
    isElectric: boolean,
    enginePitch: number,
    weather: WeatherType,
    nearRiver: boolean,
    active: boolean
  ): void {
    const ctx = this.audio.context;
    if (!ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineGain || !this.engineFilter) return;
    const now = ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, now, 0.15);
      if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }

    const rpmNorm = Math.max(0, Math.min(1, (rpm - 650) / 2600));
    const baseFreq = (isElectric ? 115 + rpmNorm * 340 : 32 + rpmNorm * 94) * enginePitch;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * (isElectric ? 1.5 : 2.02), now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(
      isElectric ? 380 + rpmNorm * 650 : 115 + rpmNorm * 430 + throttle * 190,
      now,
      0.08
    );
    const targetGain = isElectric ? 0.04 + rpmNorm * 0.055 : 0.075 + throttle * 0.085 + rpmNorm * 0.06;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);

    if (this.rainGain && this.rainFilter) {
      const isHeavy = weather === 'heavy_rain';
      const isLight = weather === 'light_rain';
      const rainAmt = isHeavy ? 0.11 : isLight ? 0.055 : weather === 'snow' ? 0.028 : 0;
      const roadNoise = Math.min(0.085, (speedKmh / 95) * 0.055);
      this.rainFilter.frequency.setTargetAtTime(isHeavy ? 1250 : 880, now, 0.2);
      this.rainGain.gain.setTargetAtTime(roadNoise + rainAmt, now, 0.2);
    }

    if (this.windGain) {
      const windBase = 0.022 + (speedKmh / 110) * 0.032 + (nearRiver ? 0.065 : 0) + (weather === 'snow' ? 0.03 : 0);
      this.windGain.gain.setTargetAtTime(windBase, now, 0.25);
    }
  }

  playHorn(rate = 1.0): void {
    this.audio.playSfx('horn', { volume: 0.9, rate, minGapMs: 380 });
  }

  playGear(): void {
    this.audio.playSfx('gear', { volume: 0.65, jitter: 0.06, minGapMs: 120 });
  }

  playBrakeHiss(): void {
    this.audio.playSfx('brake', { volume: 0.55, jitter: 0.08, minGapMs: 650 });
  }

  playDoor(): void {
    this.audio.playSfx('door', { volume: 0.75, minGapMs: 300 });
  }

  playCrash(intensity = 1): void {
    this.audio.playSfx('crash', { volume: Math.min(1, 0.45 + intensity * 0.55), jitter: 0.08, minGapMs: 280 });
  }

  playCash(): void {
    this.audio.playSfx('cash', { volume: 0.85, minGapMs: 250 });
  }

  playClick(): void {
    this.audio.playSfx('click', { volume: 0.5, minGapMs: 60 });
  }

  playVoice(
    key: 'vo_welcome' | 'vo_next_stop' | 'vo_fare' | 'vo_danger' | 'vo_boarding' | 'vo_headlights'
  ): void {
    const now = performance.now();
    if (now - this.lastVoiceTime < 3500) return;
    this.lastVoiceTime = now;
    this.audio.playSfx(key, { volume: 0.95, minGapMs: 2000 });
  }

  setVolumes(bgm: number, sfx: number): void {
    this.audio.setBgmVolume(bgm);
    this.audio.setSfxVolume(sfx);
  }

  toggleMute(): boolean {
    return this.audio.toggleMute();
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  suspend(): void {
    this.audio.context?.suspend().catch(() => {});
  }

  resume(): void {
    this.audio.context?.resume().catch(() => {});
  }
}
