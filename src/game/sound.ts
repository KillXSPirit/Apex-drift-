import { AudioSettings, DEFAULT_AUDIO_SETTINGS } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineMasterGain: GainNode | null = null;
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

  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainActive = false;

  private muted = false;
  private musicOn = true;
  private unlocked = false;
  private chargeChimePlayed = false;
  private settings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
  private lastCoinSfxTs = 0;
  private lastImpactSfxTs = 0;

  // Relaxing ambient piano sequencer
  private pianoTimer: number | null = null;
  private pianoStep = 0;

  private computeMasterGain(): number {
    return this.muted ? 0 : this.settings.masterVolume * 0.78;
  }

  private computeMusicGain(): number {
    return this.musicOn ? this.settings.musicVolume * 0.28 : 0;
  }

  private computeSfxGain(): number {
    return this.settings.sfxVolume;
  }

  private computeEngineGain(): number {
    return this.settings.engineVolume;
  }

  public getAudioSettings(): AudioSettings {
    return { ...this.settings };
  }

  public setAudioSettings(next: AudioSettings): void {
    this.settings = {
      masterVolume: Math.max(0, Math.min(1, next.masterVolume)),
      engineVolume: Math.max(0, Math.min(1, next.engineVolume)),
      sfxVolume: Math.max(0, Math.min(1, next.sfxVolume)),
      musicVolume: Math.max(0, Math.min(1, next.musicVolume)),
    };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.computeMasterGain(), now, 0.04);
    this.sfxGain?.gain.setTargetAtTime(this.computeSfxGain(), now, 0.04);
    this.engineMasterGain?.gain.setTargetAtTime(this.computeEngineGain(), now, 0.05);
    this.musicGain?.gain.setTargetAtTime(this.computeMusicGain(), now, 0.08);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicOn(): boolean {
    return this.musicOn;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.computeMasterGain(), this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.computeMusicGain(), this.ctx.currentTime, 0.16);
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
      master.gain.value = this.computeMasterGain();
      master.connect(ctx.destination);
      this.masterGain = master;

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = this.computeSfxGain();
      sfxBus.connect(master);
      this.sfxGain = sfxBus;

      const engineBus = ctx.createGain();
      engineBus.gain.value = this.computeEngineGain();
      engineBus.connect(master);
      this.engineMasterGain = engineBus;

      // Soft ambient piano bus with warm felt reverb/echo delay
      const musicBus = ctx.createGain();
      musicBus.gain.value = this.computeMusicGain();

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
      screechGain.connect(sfxBus);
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
      engineGain.connect(engineBus);
      engineOsc.start();
      engineOsc2.start();

      this.engineOsc = engineOsc;
      this.engineOsc2 = engineOsc2;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      // Soft ambient rain bed (toggled via weather mode)
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = buffer;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1150;
      rainFilter.Q.value = 0.5;
      const rainGain = ctx.createGain();
      rainGain.gain.value = this.rainActive ? 0.08 : 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(sfxBus);
      rainSrc.start();
      this.rainSource = rainSrc;
      this.rainGain = rainGain;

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

    const playWarmPad = (midiNote: number, durSec: number) => {
      if (!this.ctx || !this.musicGain || this.muted || !this.musicOn) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(520, now);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.55);
      g.gain.exponentialRampToValueAtTime(0.0006, now + durSec);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + durSec + 0.08);
    };

    const stepMs = 480; // ~62 BPM soothing twilight drift pulse
    const tick = () => {
      if (!this.ctx || !this.unlocked) return;
      const chordIdx = Math.floor(this.pianoStep / 8) % chords.length;
      const beatInBar = this.pianoStep % 8;
      const chord = chords[chordIdx];

      // Lush warm pad + rolled felt-piano chord on downbeat
      if (beatInBar === 0) {
        playWarmPad(chord[0] - 12, 3.8);
        playWarmPad(chord[1], 3.5);
        playWarmPad(chord[2], 3.5);
        chord.forEach((n, i) => {
          window.setTimeout(() => this.playPianoKey(n, 2.9, 0.32), i * 70);
        });
      } else if (beatInBar === 4) {
        this.playPianoKey(chord[2], 1.8, 0.19);
        this.playPianoKey(chord[3], 1.9, 0.21);
      }

      // Floating delicate melody note
      const mel = melodies[chordIdx][beatInBar];
      if (mel !== null) {
        this.playPianoKey(mel, 1.5, 0.34);
      }

      // Soft high shimmer chime
      if (beatInBar === 6 && chordIdx % 2 === 0) {
        this.playPianoKey(mel ? mel + 12 : 84, 1.4, 0.14);
      }

      this.pianoStep += 1;
    };

    tick();
    this.pianoTimer = window.setInterval(tick, stepMs);
  }

  public setRainAmbient(active: boolean): void {
    this.rainActive = active;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(active ? 0.08 : 0, this.ctx.currentTime, 0.25);
    }
  }

  public updateContinuous(
    activeRacing: boolean,
    speedRatio: number,
    driftIntensity: number,
    driftCharged: boolean,
    boostActive: boolean,
    airborne: boolean,
    handbrakeActive = false,
    isRain = false,
  ): void {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;

    if (this.engineOsc && this.engineOsc2 && this.engineFilter && this.engineGain) {
      const targetGain = activeRacing ? 0.048 + speedRatio * 0.044 + (boostActive ? 0.024 : 0) : 0;
      const baseFreq = 64 + speedRatio * 144 + (boostActive ? 58 : 0) + (airborne ? 24 : 0);
      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.055);
      this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.055);
      this.engineFilter.frequency.setTargetAtTime(300 + speedRatio * 620 + (boostActive ? 420 : 0), now, 0.075);
      this.engineGain.gain.setTargetAtTime(targetGain, now, 0.07);
    }

    if (this.screechGain && this.screechFilter) {
      const hbBoost = handbrakeActive ? 0.35 : 0;
      const clampedDrift = activeRacing && !airborne ? Math.max(0, Math.min(1, driftIntensity + hbBoost)) : 0;
      // Wet asphalt softens rubber squeal slightly and adds pressurized water spray hiss at speed
      const wetHiss = activeRacing && !airborne && isRain ? speedRatio * 0.055 : 0;
      const targetScreech = clampedDrift > 0.08 ? clampedDrift * (isRain ? 0.085 : 0.12) + wetHiss : wetHiss;
      const targetFreq = isRain && clampedDrift <= 0.08
        ? 820 + speedRatio * 480
        : (isRain ? 1040 : 1280) + clampedDrift * 640 + (driftCharged ? 220 : 0);
      this.screechFilter.Q.setTargetAtTime(isRain ? 2.4 : 7.5, now, 0.08);
      this.screechGain.gain.setTargetAtTime(targetScreech, now, 0.04);
      this.screechFilter.frequency.setTargetAtTime(targetFreq, now, 0.055);
    }

    if (driftCharged && !this.chargeChimePlayed && activeRacing) {
      this.playBoostReady();
      this.chargeChimePlayed = true;
    } else if (!driftCharged) {
      this.chargeChimePlayed = false;
    }
  }

  private get sfxOut(): AudioNode | null {
    return this.sfxGain ?? this.masterGain;
  }

  public playCoin(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCoinSfxTs < 0.045) return;
    this.lastCoinSfxTs = now;
    const o1 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(987.77, now);
    o1.frequency.setValueAtTime(1318.51, now + 0.055);
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.15, now + 0.01);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    o1.connect(g1);
    g1.connect(this.sfxOut);
    o1.start(now);
    o1.stop(now + 0.24);
  }

  public playClick(pitch = 1): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(420 * pitch, now);
    o.frequency.exponentialRampToValueAtTime(640 * pitch, now + 0.055);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    o.connect(g);
    g.connect(this.sfxOut);
    o.start(now);
    o.stop(now + 0.1);
  }

  public playPurchase(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      if (!this.ctx || !this.sfxOut) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const t = now + i * 0.06;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      o.connect(g);
      g.connect(this.sfxOut);
      o.start(t);
      o.stop(t + 0.34);
    });
  }

  public playCrateTick(pitch = 1): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(680 * pitch, now);
    o.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.032);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    o.connect(g);
    g.connect(this.sfxOut);
    o.start(now);
    o.stop(now + 0.045);
  }

  public playCrateOpen(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    // Low punch + rising shimmer swell as the crate cracks open
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.35);
    subG.gain.setValueAtTime(0.28, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(subG);
    subG.connect(this.sfxOut);
    sub.start(now);
    sub.stop(now + 0.4);

    [330, 495, 660].forEach((f, i) => {
      if (!this.ctx || !this.sfxOut) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const t = now + 0.14 + i * 0.08;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.45);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      o.connect(g);
      g.connect(this.sfxOut);
      o.start(t);
      o.stop(t + 0.5);
    });
  }

  public playTurboPop(): void {
    if (!this.ctx || !this.sfxOut || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(2400, now);
    filt.frequency.exponentialRampToValueAtTime(900, now + 0.16);
    filt.Q.value = 3.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxOut);
    src.start(now);
    src.stop(now + 0.2);
  }

  public playRarityReveal(rarity: 'common' | 'turbo' | 'plasma' | 'mythic' | 'celestial'): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    if (rarity === 'common' || rarity === 'turbo') {
      this.playClick(rarity === 'turbo' ? 1.25 : 0.95);
      return;
    }
    const notes =
      rarity === 'celestial'
        ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98]
        : rarity === 'mythic'
          ? [392.0, 493.88, 587.33, 783.99, 987.77]
          : [440.0, 554.37, 659.25, 880.0];
    const step = rarity === 'celestial' ? 0.085 : rarity === 'mythic' ? 0.075 : 0.06;
    const dur = rarity === 'celestial' ? 1.25 : rarity === 'mythic' ? 0.85 : 0.48;
    notes.forEach((f, i) => {
      if (!this.ctx || !this.sfxOut) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = rarity === 'celestial' ? 'sine' : 'triangle';
      const t = now + i * step;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(rarity === 'celestial' ? 0.2 : 0.17, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.sfxOut);
      o.start(t);
      o.stop(t + dur + 0.04);
    });
  }

  public playBoostReady(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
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
    gain.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playBoostWhoosh(): void {
    if (!this.ctx || !this.sfxOut || !this.noiseBuffer || this.muted) return;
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
    gain.connect(this.sfxOut);
    src.start(now);
    src.stop(now + 0.78);
  }

  public playHyperSnap(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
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
    gain.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playSkyFling(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, now);
    o.frequency.exponentialRampToValueAtTime(1240, now + 0.34);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    o.connect(g);
    g.connect(this.sfxOut);
    o.start(now);
    o.stop(now + 0.44);
  }

  public playTrimLaunch(chain = 1, isPro = false): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    const pitchMult = Math.pow(1.09, Math.min(7, Math.max(0, chain - 1)));
    // Punchy upward rebound whoosh
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = isPro ? 'sawtooth' : 'sine';
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1400 * pitchMult, now);
    o.frequency.setValueAtTime(210 * pitchMult, now);
    o.frequency.exponentialRampToValueAtTime((isPro ? 1480 : 1220) * pitchMult, now + 0.28);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isPro ? 0.22 : 0.2, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    o.connect(filt);
    filt.connect(g);
    g.connect(this.sfxOut);
    o.start(now);
    o.stop(now + 0.38);

    // Ascending Evade chain chime shimmer
    const chimeNotes = isPro ? [659.25, 987.77, 1318.5] : [587.33, 880.0];
    chimeNotes.forEach((f, idx) => {
      if (!this.ctx || !this.sfxOut) return;
      const co = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      co.type = 'triangle';
      const t = now + idx * 0.04;
      co.frequency.setValueAtTime(f * pitchMult, t);
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.14, t + 0.012);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      co.connect(cg);
      cg.connect(this.sfxOut);
      co.start(t);
      co.stop(t + 0.3);
    });
  }

  public playTrimSlam(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(520, now);
    o.frequency.exponentialRampToValueAtTime(92, now + 0.22);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    o.connect(g);
    g.connect(this.sfxOut);
    o.start(now);
    o.stop(now + 0.27);
  }

  public playPhaseBlink(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    [920, 460, 1380].forEach((f, idx) => {
      if (!this.ctx || !this.sfxOut) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const t = now + idx * 0.04;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.09);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g);
      g.connect(this.sfxOut);
      o.start(t);
      o.stop(t + 0.15);
    });
  }

  public playMegaHop(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(150, now);
    o.frequency.exponentialRampToValueAtTime(580, now + 0.16);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    o.connect(g);
    g.connect(this.sfxOut);
    o.start(now);
    o.stop(now + 0.24);
  }

  public playCurbLaunch(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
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
    gain.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playTrickSuccess(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 783.99, 1174.66].forEach((f, idx) => {
      if (!this.ctx || !this.sfxOut) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const t = now + idx * 0.055;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g);
      g.connect(this.sfxOut);
      o.start(t);
      o.stop(t + 0.32);
    });
  }

  public playImpact(strength = 1): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastImpactSfxTs < 0.07) return;
    this.lastImpactSfxTs = now;
    const s = Math.max(0.3, Math.min(1.5, strength));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 * s, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    gain.gain.setValueAtTime(0.3 * s, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playTakedown(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    this.playImpact(1.3);
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxOut) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxOut);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playJump(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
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
    gain.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playVictory(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxOut) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(this.sfxOut);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  public playWipeout(): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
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
    gain.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  public playAbility(pitch = 1): void {
    if (!this.ctx || !this.sfxOut || this.muted) return;
    const now = this.ctx.currentTime;
    [392 * pitch, 587.33 * pitch, 783.99 * pitch].forEach((freq, i) => {
      if (!this.ctx || !this.sfxOut) return;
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
      g.connect(this.sfxOut);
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
      this.rainSource?.stop();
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
