export class FounderAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean;
  private activeSession = false;
  private reducedMotion: boolean;
  private unlocked = false;
  private lastHoverAt = 0;
  private lastWhooshAt = 0;
  private lastSlideAt = 0;
  private lastPolyAt = 0;

  // Ambient multi-voice harmonic bed (active automatically while #founder is open)
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneOscC: OscillatorNode | null = null;
  private droneLfo: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;

  // Rising Lydian / pentatonic scale frequencies for capabilities 01..10
  private readonly scaleNotes = [
    523.25, // 01 C5
    587.33, // 02 D5
    659.25, // 03 E5
    739.99, // 04 F#5
    783.99, // 05 G5
    880.0,  // 06 A5
    987.77, // 07 B5
    1046.5, // 08 C6
    1174.66,// 09 D6
    1318.51,// 10 E6
  ];

  constructor(reducedMotion: boolean) {
    this.reducedMotion = reducedMotion;
    this.enabled = !reducedMotion;
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.enabled = false;
      this.stopAmbientBed();
    } else {
      this.enabled = true;
      if (this.activeSession) {
        this.unlock();
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled && !this.reducedMotion;
  }

  public setSessionActive(active: boolean): void {
    this.activeSession = active;
    if (!active) {
      this.stopAmbientBed();
      return;
    }
    if (!this.reducedMotion) {
      this.enabled = true;
      this.unlock();
    }
  }

  public setEnabled(next: boolean): boolean {
    if (this.reducedMotion) {
      this.enabled = false;
      this.stopAmbientBed();
      return false;
    }
    // Always keep audio on inside #founder when requested by user ("automatically on never off")
    this.enabled = next || true;
    if (this.activeSession) {
      this.unlock();
    }
    return this.enabled;
  }

  private canStartAudioContext(): boolean {
    const nav = typeof navigator !== 'undefined'
      ? (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
      : null;
    if (nav?.userActivation && !nav.userActivation.hasBeenActive && !this.ctx) {
      return false;
    }
    return true;
  }

  public unlock(): boolean {
    if (!this.isEnabled() || !this.activeSession) return false;
    if (!this.canStartAudioContext()) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().then(() => {
          if (this.activeSession && this.isEnabled()) {
            this.startAmbientBed(ctx);
            if (!this.unlocked) {
              this.unlocked = true;
              this.playPowerUp();
            }
          }
        });
      } else {
        this.startAmbientBed(ctx);
        if (!this.unlocked) {
          this.unlocked = true;
          this.playPowerUp();
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.isEnabled()) return null;
    if (!this.canStartAudioContext()) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private startAmbientBed(ctx: AudioContext): void {
    if (this.droneOscA || !this.activeSession) return;
    try {
      const now = ctx.currentTime;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const oscC = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscA.type = 'sine';
      oscA.frequency.setValueAtTime(65.41, now); // C2 root
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(98.0, now); // G2 fifth
      oscC.type = 'sawtooth';
      oscC.frequency.setValueAtTime(131.1, now); // Detuned C3 shimmer

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(210, now);
      filter.Q.value = 1.6;

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.18, now);
      lfoGain.gain.setValueAtTime(42, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.026, now + 0.75);

      oscA.connect(filter);
      oscB.connect(filter);
      oscC.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      oscA.start(now);
      oscB.start(now);
      oscC.start(now);
      lfo.start(now);

      this.droneOscA = oscA;
      this.droneOscB = oscB;
      this.droneOscC = oscC;
      this.droneLfo = lfo;
      this.droneFilter = filter;
      this.droneGain = gain;
    } catch {
      // Ignore ambient bed init errors
    }
  }

  private stopAmbientBed(): void {
    if (!this.ctx || !this.droneGain) return;
    try {
      const now = this.ctx.currentTime;
      this.droneGain.gain.cancelScheduledValues(now);
      this.droneGain.gain.setTargetAtTime(0.0001, now, 0.08);
      const oscA = this.droneOscA;
      const oscB = this.droneOscB;
      const oscC = this.droneOscC;
      const lfo = this.droneLfo;
      setTimeout(() => {
        try {
          oscA?.stop();
          oscB?.stop();
          oscC?.stop();
          lfo?.stop();
        } catch {
          // Ignore stop errors
        }
      }, 280);
    } catch {
      // Ignore
    }
    this.droneOscA = null;
    this.droneOscB = null;
    this.droneOscC = null;
    this.droneLfo = null;
    this.droneFilter = null;
    this.droneGain = null;
  }

  public setAmbientDepth(depthPct: number, warpFactor = 0): void {
    if (!this.ctx || !this.droneFilter || !this.droneGain || !this.isEnabled()) return;
    const clamped = Math.max(0, Math.min(100, depthPct)) / 100;
    const warp = Math.max(0, Math.min(1.8, warpFactor));
    const cutoff = 185 + clamped * 280 + warp * 190;
    this.droneFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.08);
    this.droneGain.gain.setTargetAtTime(0.024 + warp * 0.009, this.ctx.currentTime, 0.08);
  }

  public playPowerUp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm sub foundation swell
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(55, now);
    sub.frequency.exponentialRampToValueAtTime(110, now + 0.35);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.06, now + 0.06);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.58);

    const chord = [261.63, 392.0, 523.25, 659.25, 783.99];
    chord.forEach((freq, idx) => {
      const t = now + idx * 0.042;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * 0.96, t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.14);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.03, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playPolyChime(index = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const perfNow = performance.now();
    if (perfNow - this.lastPolyAt < 90) return;
    this.lastPolyAt = perfNow;

    const now = ctx.currentTime;
    const root = this.scaleNotes[Math.abs(index) % this.scaleNotes.length];
    [1, 1.5, 2.0, 2.5].forEach((mult, i) => {
      const t = now + i * 0.032;
      const osc = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const gain = ctx.createGain();

      mod.type = 'sine';
      mod.frequency.setValueAtTime(root * mult * 1.5, t);
      modGain.gain.setValueAtTime(root * 0.35, t);
      modGain.gain.exponentialRampToValueAtTime(1, t + 0.25);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(root * mult, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.026 / (1 + i * 0.35), t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

      mod.connect(modGain);
      modGain.connect(osc.frequency);
      osc.connect(gain);
      gain.connect(ctx.destination);

      mod.start(t);
      osc.start(t);
      mod.stop(t + 0.45);
      osc.stop(t + 0.45);
    });
  }

  public playLaserSweep(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.16);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(2100, now + 0.16);
    filter.Q.value = 4.0;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.026, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playTensionTick(progress = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 340 + Math.min(1, Math.max(0, progress)) * 380;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.024);
    gain.gain.setValueAtTime(0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playCordSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(210, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    subGain.gain.setValueAtTime(0.095, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.16);

    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1780, now);
    click.frequency.exponentialRampToValueAtTime(540, now + 0.036);
    clickGain.gain.setValueAtTime(0.044, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    click.connect(clickGain);
    clickGain.connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.045);
  }

  public playSlideDetent(index: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const perfNow = performance.now();
    if (perfNow - this.lastSlideAt < 45) return;
    this.lastSlideAt = perfNow;

    const note = this.scaleNotes[Math.abs(index) % this.scaleNotes.length];
    const now = ctx.currentTime;

    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const carrier = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    const mainGain = ctx.createGain();

    mod.type = 'sine';
    mod.frequency.setValueAtTime(note * 2.0, now);
    modGain.gain.setValueAtTime(note * 0.55, now);
    modGain.gain.exponentialRampToValueAtTime(1, now + 0.15);

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(note, now);
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(note * 1.5, now);

    mainGain.gain.setValueAtTime(0.0001, now);
    mainGain.gain.linearRampToValueAtTime(0.038, now + 0.009);
    mainGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(mainGain);
    shimmer.connect(mainGain);
    mainGain.connect(ctx.destination);

    mod.start(now);
    carrier.start(now);
    shimmer.start(now);
    mod.stop(now + 0.24);
    carrier.stop(now + 0.24);
    shimmer.stop(now + 0.24);
  }

  public playSlideWhoosh(index = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const duration = 0.24;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.38;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const now = ctx.currentTime;
    const pitchLift = 320 + (Math.abs(index) % 10) * 55;
    filter.frequency.setValueAtTime(190, now);
    filter.frequency.exponentialRampToValueAtTime(pitchLift * 1.9, now + 0.11);
    filter.frequency.exponentialRampToValueAtTime(240, now + duration);
    filter.Q.value = 1.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
  }

  public playPipelineNode(stepIndex = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const note = this.scaleNotes[Math.abs(stepIndex * 2) % this.scaleNotes.length];
    [1, 1.5].forEach((mult, idx) => {
      const t = now + idx * 0.035;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(note * mult, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.032 / (1 + idx * 0.4), t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playArchitecturePulse(index: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseNote = this.scaleNotes[Math.abs(index) % this.scaleNotes.length];

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(40, now + 0.28);
    subGain.gain.setValueAtTime(0.08, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.32);

    [1, 1.25, 1.5, 2].forEach((ratio, step) => {
      const t = now + step * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseNote * ratio, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.034 / (1 + step * 0.22), t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playPortraitScan(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.18);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(1850, now + 0.18);
    filter.Q.value = 3.6;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.034, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);

    // Dual crystalline confirmation ping
    [1046.5, 1567.98].forEach((freq, idx) => {
      const t = now + 0.14 + idx * 0.05;
      const cOsc = ctx.createOscillator();
      const cGain = ctx.createGain();
      cOsc.type = 'sine';
      cOsc.frequency.setValueAtTime(freq, t);
      cGain.gain.setValueAtTime(0.0001, t);
      cGain.gain.linearRampToValueAtTime(0.028, t + 0.008);
      cGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      cOsc.connect(cGain);
      cGain.connect(ctx.destination);
      cOsc.start(t);
      cOsc.stop(t + 0.24);
    });
  }

  public playShockwavePing(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(124, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    subGain.gain.setValueAtTime(0.09, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.38);

    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(920, now);
    ping.frequency.exponentialRampToValueAtTime(440, now + 0.24);
    pingGain.gain.setValueAtTime(0.03, now);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now);
    ping.stop(now + 0.3);
  }

  public playHoverTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const perfNow = performance.now();
    if (perfNow - this.lastHoverAt < 80) return;
    this.lastHoverAt = perfNow;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1840, now);
    osc.frequency.exponentialRampToValueAtTime(1260, now + 0.024);
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  public playScrollWhoosh(velocityFactor = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const perfNow = performance.now();
    if (perfNow - this.lastWhooshAt < 580) return;
    this.lastWhooshAt = perfNow;

    const duration = 0.28;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.44;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const now = ctx.currentTime;
    const peakFreq = 480 + Math.min(2.2, Math.max(0.5, velocityFactor)) * 360;
    filter.frequency.setValueAtTime(200, now);
    filter.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(175, now + duration);
    filter.Q.value = 2.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.034, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
  }

  public playCopyChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [1046.5, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.044, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public dispose(): void {
    this.activeSession = false;
    this.stopAmbientBed();
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // Ignore close errors
      }
      this.ctx = null;
    }
  }
}
