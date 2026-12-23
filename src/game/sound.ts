export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicDelay: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private muted = false;
  private musicOn = true;
  private unlocked = false;
  private chargeChimePlayed = false;

  // Relaxing ambient piano sequencer
  private pianoTimer: number | null = null;
  private pianoStep = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicOn(): boolean {
    return this.musicOn;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicOn ? 0.24 : 0, this.ctx.currentTime, 0.16);
    }
    return this.musicOn;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.72;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Soft ambient piano bus with warm felt reverb/echo delay
      const musicBus = ctx.createGain();
      musicBus.gain.value = this.musicOn ? 0.24 : 0;

      const pianoLp = ctx.createBiquadFilter();
      pianoLp.type = 'lowpass';
      pianoLp.frequency.value = 1850;
      pianoLp.Q.value = 0.7;

      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.36;
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.32;
      const delayWet = ctx.createGain();
      delayWet.gain.value = 0.34;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1200;

      musicBus.connect(pianoLp);
      pianoLp.connect(master);
      pianoLp.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(delay);
      delayFilter.connect(delayWet);
      delayWet.connect(master);

      this.musicGain = musicBus;
      this.musicDelay = delay;

      // Build white noise buffer
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.06 * white) / 1.06;
        data[i] = white * 0.72 + last * 0.9;
      }
      this.noiseBuffer = buffer;

      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = buffer;
      screechSrc.loop = true;

      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1480;
      screechFilter.Q.value = 7.5;

      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;

      screechSrc.connect(screechFilter);
      screechFilter.connect(screechGain);
      screechGain.connect(master);
      screechSrc.start();

      this.screechSource = screechSrc;
      this.screechFilter = screechFilter;
      this.screechGain = screechGain;

      const engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 72;

      const engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'triangle';
      engineOsc2.frequency.value = 144;

      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 340;
      engineFilter.Q.value = 2.0;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();

      this.engineOsc = engineOsc;
      this.engineOsc2 = engineOsc2;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      this.unlocked = true;
      this.startRelaxingPianoLoop();
    } catch {
      // Ignore audio errors
    }
  }

  private playPianoKey(midiNote: number, durationSec: number, velocity = 0.55): void {
    if (!this.ctx || !this.musicGain || this.muted || !this.musicOn) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const freq = 440 * Math.pow(2, (midiNote - 69) / 12);

    // Warm felt piano = soft fundamental sine + delicate triangle harmonic + gentle decay
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.002, now);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.16, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.65, durationSec * 0.5));

    const peak = 0.28 * velocity;
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.022);
    gain.gain.exponentialRampToValueAtTime(peak * 0.42, now + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

    osc1.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(this.musicGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.06);
    osc2.stop(now + durationSec + 0.06);
  }

  private startRelaxingPianoLoop(): void {
    if (this.pianoTimer !== null) return;

    // Dreamy serene sunset chord progression: Fmaj7 -> Em7 -> Dm9 -> Cmaj7
    const chords = [
      [53, 60, 64, 69], // Fmaj7
      [52, 59, 62, 67], // Em7
      [50, 57, 60, 64], // Dm9
      [48, 55, 59, 64], // Cmaj7
    ];
    const melodies = [
      [76, null, 72, 74, 76, null, 72, null],
      [74, null, 71, 69, 71, null, 67, null],
      [72, null, 69, 72, 74, null, 76, null],
      [72, null, 67, 64, 67, null, 72, null],
    ];

    const stepMs = 460; // ~65 BPM soothing pulse
    const tick = () => {
      if (!this.ctx || !this.unlocked) return;
      const chordIdx = Math.floor(this.pianoStep / 8) % chords.length;
      const beatInBar = this.pianoStep % 8;
      const chord = chords[chordIdx];

      // Lush rolled arpeggio chord on downbeat
      if (beatInBar === 0) {
        chord.forEach((n, i) => {
          window.setTimeout(() => this.playPianoKey(n, 2.9, 0.34), i * 65);
        });
      } else if (beatInBar === 4) {
        // Gentle mid-bar upper chord kiss
        this.playPianoKey(chord[2], 1.7, 0.2);
        this.playPianoKey(chord[3], 1.8, 0.22);
      }

      // Floating delicate melody note
      const mel = melodies[chordIdx][beatInBar];
      if (mel !== null) {
        this.playPianoKey(mel, 1.45, 0.38);
      }

      // Occasional soft high sparkle harmonic
      if (beatInBar === 6 && chordIdx % 2 === 0) {
        this.playPianoKey(mel ? mel + 12 : 84, 1.2, 0.16);
      }

      this.pianoStep += 1;
    };

    tick();
    this.pianoTimer = window.setInterval(tick, stepMs);
  }

  public updateContinuous(
    activeRacing: boolean,
    speedRatio: number,
    driftIntensity: number,
    driftCharged: boolean,
    boostActive: boolean,
    airborne: boolean,
  ): void {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;

    if (this.engineOsc && this.engineOsc2 && this.engineFilter && this.engineGain) {
      const targetGain = activeRacing ? 0.042 + speedRatio * 0.036 + (boostActive ? 0.02 : 0) : 0;
      const baseFreq = 68 + speedRatio * 132 + (boostActive ? 54 : 0) + (airborne ? 22 : 0);
      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
      this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(280 + speedRatio * 520 + (boostActive ? 360 : 0), now, 0.08);
      this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
    }

    if (this.screechGain && this.screechFilter) {
      const clampedDrift = activeRacing && !airborne ? Math.max(0, Math.min(1, driftIntensity)) : 0;
      const targetScreech = clampedDrift > 0.08 ? clampedDrift * 0.1 : 0;
      const targetFreq = 1280 + clampedDrift * 580 + (driftCharged ? 220 : 0);
      this.screechGain.gain.setTargetAtTime(targetScreech, now, 0.045);
      this.screechFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);
    }

    if (driftCharged && !this.chargeChimePlayed && activeRacing) {
      this.playBoostReady();
      this.chargeChimePlayed = true;
    } else if (!driftCharged) {
      this.chargeChimePlayed = false;
    }
  }

  public playCoin(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const o1 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(987.77, now);
    o1.frequency.setValueAtTime(1318.51, now + 0.055);
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.15, now + 0.01);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    o1.connect(g1);
    g1.connect(this.masterGain);
    o1.start(now);
    o1.stop(now + 0.24);
  }

  public playClick(pitch = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(420 * pitch, now);
    o.frequency.exponentialRampToValueAtTime(640 * pitch, now + 0.055);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    o.connect(g);
    g.connect(this.masterGain);
    o.start(now);
    o.stop(now + 0.1);
  }

  public playPurchase(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const t = now + i * 0.06;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.34);
    });
  }

  public playBoostReady(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(990, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playBoostWhoosh(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(2100, now + 0.16);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.72);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.78);
  }

  public playHyperSnap(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playBoostWhoosh();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(1080, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.34);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 920;
    f.Q.value = 2.5;
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(f);
    f.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playSkyFling(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, now);
    o.frequency.exponentialRampToValueAtTime(1240, now + 0.34);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    o.connect(g);
    g.connect(this.masterGain);
    o.start(now);
    o.stop(now + 0.44);
  }

  public playPhaseBlink(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [920, 460, 1380].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const t = now + idx * 0.04;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.09);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.15);
    });
  }

  public playMegaHop(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(150, now);
    o.frequency.exponentialRampToValueAtTime(580, now + 0.16);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    o.connect(g);
    g.connect(this.masterGain);
    o.start(now);
    o.stop(now + 0.24);
  }

  public playCurbLaunch(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.22);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1100;
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(f);
    f.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playTrickSuccess(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 783.99, 1174.66].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const t = now + idx * 0.055;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.32);
    });
  }

  public playImpact(strength = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.max(0.3, Math.min(1.5, strength));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 * s, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    gain.gain.setValueAtTime(0.3 * s, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playTakedown(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playImpact(1.3);
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  public playWipeout(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.72);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  public playAbility(pitch = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392 * pitch, 587.33 * pitch, 783.99 * pitch].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i === 0 ? 'sawtooth' : 'triangle';
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(1600, now + i * 0.035);
      const t = now + i * 0.035;
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.16);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.26);
    });
  }

  public dispose(): void {
    if (this.pianoTimer !== null) {
      window.clearInterval(this.pianoTimer);
      this.pianoTimer = null;
    }
    try {
      this.screechSource?.stop();
      this.engineOsc?.stop();
      this.engineOsc2?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup issues
    }
    this.ctx = null;
    this.unlocked = false;
  }
}
