import { DEFAULT_VOLUME, volumeGain } from './audio.ts';
import type { Mode } from './store.ts';

// Semitones from A2. Both loops share the blocks' A major key, so cues never clash.
const CHORDS = [
  [0, 16, 19, 23],
  [-3, 12, 16, 19],
  [5, 12, 16, 21],
  [-5, 14, 19, 21],
] as const;
const hz = (semitone: number) => 110 * 2 ** (semitone / 12);

const LEVEL = 0.5;
/** Quieter while a sequence plays, so the block tones stay in front. */
const DUCKED = 0.2;
const LOOKAHEAD = 0.7;

/** Generated background music: slow pads for Classic, a light groove for Color chain. */
export class Music {
  private ctx?: AudioContext;
  private master?: GainNode;
  private bus?: GainNode;
  private noise?: AudioBuffer;
  private next = 0;
  private step = 0;
  private enabled: boolean;
  private mode: Mode;
  private ducked = false;
  private volume = DEFAULT_VOLUME;

  constructor(enabled: boolean, mode: Mode) {
    this.enabled = enabled;
    this.mode = mode;
  }

  attach(ctx: AudioContext) {
    if (this.ctx) return;
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.newBus();
    this.level();
    setInterval(() => this.pump(), 150);
    this.pump();
  }

  setEnabled(on: boolean) {
    if (on === this.enabled) return;
    this.enabled = on;
    if (on) this.newBus();
    this.level();
    this.pump();
  }

  setMode(mode: Mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.newBus();
    this.pump();
  }

  setVolume(volume: number) {
    this.volume = volume;
    this.level(0.05);
  }

  duck(on: boolean) {
    if (on === this.ducked) return;
    this.ducked = on;
    this.level();
  }

  private level(ease = 0.25) {
    if (!this.ctx || !this.master) return;
    const target = !this.enabled ? 0 : this.ducked ? DUCKED : LEVEL;
    this.master.gain.setTargetAtTime(target * volumeGain(this.volume), this.ctx.currentTime, ease);
  }

  /** Fades out whatever is still ringing and restarts the loop on a fresh channel. */
  private newBus() {
    if (!this.ctx || !this.master) return;
    const old = this.bus;
    if (old) {
      old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      setTimeout(() => old.disconnect(), 1500);
    }
    this.bus = this.ctx.createGain();
    this.bus.connect(this.master);
    this.step = 0;
    this.next = this.ctx.currentTime + 0.1;
  }

  private pump() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + 0.05;
    while (this.next < now + LOOKAHEAD) {
      this.next += this.mode === 'color' ? this.groove(this.next) : this.pad(this.next);
      this.step++;
    }
  }

  private voice(type: OscillatorType, freq: number, t: number, attack: number, length: number, gain: number, cutoff = 900) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain, t + attack);
    amp.gain.linearRampToValueAtTime(0, t + length);
    osc.connect(filter).connect(amp).connect(this.bus!);
    osc.start(t);
    osc.stop(t + length + 0.05);
    return osc;
  }

  private hit(t: number, length: number, gain: number, cutoff: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    src.buffer = this.noise!;
    filter.type = 'highpass';
    filter.frequency.value = cutoff;
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter).connect(amp).connect(this.bus!);
    src.start(t);
    src.stop(t + length);
  }

  /** One overlapping chord every 8 seconds. */
  private pad(t: number) {
    const chord = CHORDS[this.step % CHORDS.length]!;
    chord.forEach((n, i) => {
      for (const detune of [-4, 4]) {
        this.voice('triangle', hz(n), t + i * 0.35, 3.5, 11, i ? 0.045 : 0.08, 700).detune.value = detune;
      }
    });
    return 8;
  }

  /** One eighth note at 108 bpm; the chord changes every bar. */
  private groove(t: number) {
    const beat = this.step % 8;
    const chord = CHORDS[Math.floor(this.step / 8) % CHORDS.length]!;
    if (beat === 0 || beat === 4) {
      this.voice('sine', 120, t, 0.004, 0.22, 0.34).frequency.exponentialRampToValueAtTime(45, t + 0.12);
    }
    if (beat === 2 || beat === 6) this.hit(t, 0.13, 0.07, 1500);
    if (beat % 2) this.hit(t, 0.04, 0.05, 7000);
    if (beat === 0 || beat === 3 || beat === 6) this.voice('triangle', hz(chord[0]), t, 0.01, 0.3, 0.2, 500);
    if (beat === 1 || beat === 4 || beat === 7) {
      for (const n of chord.slice(1)) this.voice('sawtooth', hz(n), t, 0.01, 0.2, 0.035, 1300);
    }
    return 60 / 108 / 2;
  }
}
