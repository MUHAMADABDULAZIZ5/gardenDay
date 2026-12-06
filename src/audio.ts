export type SfxKind =
  | 'click'
  | 'step'
  | 'inspect'
  | 'buy'
  | 'shears'
  | 'hoe'
  | 'plant'
  | 'water'
  | 'cure'
  | 'harvest'
  | 'coin'
  | 'error'
  | 'morning'
  | 'animal';

/**
 * Audio engine for the Stardew-inspired background track and generated
 * lightweight sound effects.
 */
class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private footstepNoise: AudioBuffer | null = null;
  private footstepCount = 0;
  private muted = false;
  private started = false;
  private bgmVolume = 0.22;
  private sfxVolume = 0.55;
  private readonly bgm: HTMLAudioElement;

  constructor() {
    this.bgm = new Audio('/audio/spring-valley.mp3');
    this.bgm.loop = true;
    this.bgm.preload = 'auto';
    this.bgm.volume = this.bgmVolume;

    try {
      this.muted = localStorage.getItem('kebun-pakar-3d-muted') === 'true';
      const bgmVolume = Number(localStorage.getItem('kebun-pakar-3d-bgm-volume'));
      const sfxVolume = Number(localStorage.getItem('kebun-pakar-3d-sfx-volume'));
      if (Number.isFinite(bgmVolume) && localStorage.getItem('kebun-pakar-3d-bgm-volume') !== null) {
        this.bgmVolume = Math.min(1, Math.max(0, bgmVolume));
      }
      if (Number.isFinite(sfxVolume) && localStorage.getItem('kebun-pakar-3d-sfx-volume') !== null) {
        this.sfxVolume = Math.min(1, Math.max(0, sfxVolume));
      }
      this.bgm.volume = this.muted ? 0 : this.bgmVolume;
    } catch {
      this.muted = false;
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.footstepNoise = this.ctx.createBuffer(
        1,
        Math.ceil(this.ctx.sampleRate * 0.14),
        this.ctx.sampleRate
      );
      const noiseSamples = this.footstepNoise.getChannelData(0);
      for (let i = 0; i < noiseSamples.length; i++) {
        noiseSamples[i] = Math.random() * 2 - 1;
      }

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (!this.started) {
      this.started = true;
      this.startBgm();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.unlock();
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.7,
        this.ctx.currentTime,
        0.04
      );
    }
    this.bgm.volume = this.muted ? 0 : this.bgmVolume;
    try {
      localStorage.setItem('kebun-pakar-3d-muted', String(this.muted));
    } catch {
      // Audio preference remains session-only if storage is unavailable.
    }
    if (!this.muted) {
      void this.bgm.play().catch(() => undefined);
    }
    return this.muted;
  }

  private startBgm(): void {
    this.bgm.volume = this.muted ? 0 : this.bgmVolume;
    if (!this.muted) {
      void this.bgm.play().catch(() => undefined);
    }
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setBgmVolume(volume: number): void {
    this.bgmVolume = Math.min(1, Math.max(0, volume));
    this.bgm.volume = this.muted ? 0 : this.bgmVolume;
    this.persistAudioPreferences();
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.min(1, Math.max(0, volume));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        this.sfxVolume,
        this.ctx.currentTime,
        0.04
      );
    }
    this.persistAudioPreferences();
  }

  private persistAudioPreferences(): void {
    try {
      localStorage.setItem('kebun-pakar-3d-muted', String(this.muted));
      localStorage.setItem('kebun-pakar-3d-bgm-volume', String(this.bgmVolume));
      localStorage.setItem('kebun-pakar-3d-sfx-volume', String(this.sfxVolume));
    } catch {
      // Preferences remain session-only if browser storage is unavailable.
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    dest: AudioNode | null,
    delaySec = 0,
    cutoffHz = 1600
  ): void {
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime + delaySec;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playFootstep(): void {
    if (!this.ctx || !this.sfxGain || !this.footstepNoise || this.muted) return;

    const now = this.ctx.currentTime;
    const side = this.footstepCount++ % 2 === 0 ? -0.16 : 0.16;
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(side, now);
    panner.connect(this.sfxGain);

    const crunch = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const crunchGain = this.ctx.createGain();
    crunch.buffer = this.footstepNoise;
    crunch.playbackRate.setValueAtTime(0.9 + Math.random() * 0.2, now);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + Math.random() * 350, now);
    filter.Q.setValueAtTime(0.8, now);
    crunchGain.gain.setValueAtTime(0.0001, now);
    crunchGain.gain.linearRampToValueAtTime(0.24, now + 0.006);
    crunchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    crunch.connect(filter);
    filter.connect(crunchGain);
    crunchGain.connect(panner);
    crunch.start(now);
    crunch.stop(now + 0.14);

    const pitch = this.footstepCount % 2 === 0 ? 88 : 102;
    this.playTone(pitch, 0.075, 'triangle', 0.24, panner, 0, 280);
  }

  public playSfx(kind: SfxKind): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;

    switch (kind) {
      case 'click':
        this.playTone(620, 0.07, 'sine', 0.16, this.sfxGain, 0, 2200);
        break;
      case 'step':
        this.playFootstep();
        break;
      case 'inspect':
        this.playTone(760, 0.08, 'triangle', 0.12, this.sfxGain, 0, 2600);
        this.playTone(940, 0.11, 'sine', 0.12, this.sfxGain, 0.08, 2800);
        break;
      case 'buy':
        this.playTone(880, 0.09, 'triangle', 0.16, this.sfxGain, 0, 2400);
        this.playTone(1175, 0.16, 'sine', 0.18, this.sfxGain, 0.06, 3000);
        break;
      case 'shears':
        [520, 390, 610].forEach((f, i) => {
          this.playTone(f, 0.08, 'triangle', 0.15, this.sfxGain, i * 0.055, 1800);
        });
        break;
      case 'hoe':
        this.playTone(150, 0.12, 'triangle', 0.28, this.sfxGain, 0, 600);
        this.playTone(110, 0.1, 'sine', 0.22, this.sfxGain, 0.04, 450);
        break;
      case 'plant':
        this.playTone(420, 0.09, 'sine', 0.2, this.sfxGain, 0, 1800);
        this.playTone(580, 0.12, 'triangle', 0.18, this.sfxGain, 0.06, 1800);
        break;
      case 'water':
        this.playTone(480, 0.12, 'sine', 0.16, this.sfxGain, 0, 2000);
        this.playTone(660, 0.14, 'sine', 0.16, this.sfxGain, 0.07, 2200);
        this.playTone(840, 0.12, 'sine', 0.12, this.sfxGain, 0.14, 2400);
        break;
      case 'cure':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.playTone(f, 0.26, 'triangle', 0.22, this.sfxGain, i * 0.07, 2600);
        });
        break;
      case 'harvest':
        [587.33, 739.99, 880].forEach((f, i) => {
          this.playTone(f, 0.2, 'triangle', 0.22, this.sfxGain, i * 0.06, 2400);
        });
        break;
      case 'coin':
        this.playTone(987.77, 0.12, 'sine', 0.24, this.sfxGain, 0, 3200);
        this.playTone(1318.51, 0.28, 'sine', 0.24, this.sfxGain, 0.08, 3400);
        break;
      case 'error':
        this.playTone(240, 0.14, 'triangle', 0.2, this.sfxGain, 0, 800);
        this.playTone(190, 0.18, 'triangle', 0.2, this.sfxGain, 0.1, 700);
        break;
      case 'morning':
        [523.25, 659.25, 783.99, 880, 783.99].forEach((f, i) => {
          this.playTone(f, 0.34, 'triangle', 0.2, this.sfxGain, i * 0.11, 2200);
        });
        break;
      case 'animal':
        this.playTone(784, 0.12, 'sine', 0.18, this.sfxGain, 0, 2000);
        this.playTone(988, 0.16, 'sine', 0.16, this.sfxGain, 0.08, 2200);
        break;
    }
  }
}

export const audio = new CozyAudioEngine();

