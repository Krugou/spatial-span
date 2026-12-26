// Two octaves and a bit of a major pentatonic scale: any order of taps sounds calm.
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];
const BASE = 220;

export const DEFAULT_VOLUME = 0.7;
/** Slider position (0 to 1) to gain, squared to match how loudness is heard. The default gives 1. */
export const volumeGain = (volume: number) => (volume / DEFAULT_VOLUME) ** 2;

export class Sound {
  enabled = true;
  private volume = DEFAULT_VOLUME;
  private master?: GainNode;
  private ctx?: AudioContext;
  private out?: AudioNode;

  /** Must be called from a user gesture so browsers allow playback. */
  unlock(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      const limiter = this.ctx.createDynamicsCompressor();
      this.master = this.ctx.createGain();
      this.master.gain.value = volumeGain(this.volume);
      filter.connect(limiter).connect(this.master).connect(this.ctx.destination);
      this.out = filter;
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
    return this.ctx;
  }

  setVolume(volume: number) {
    this.volume = volume;
    if (this.ctx) this.master?.gain.setTargetAtTime(volumeGain(volume), this.ctx.currentTime, 0.02);
  }

  /** Silences everything, music included, while the page is in the background. */
  pause(on: boolean) {
    void (on ? this.ctx?.suspend() : this.ctx?.resume());
  }

  private note(freq: number, delay: number, length: number, gain: number, type: OscillatorType = 'sine') {
    if (!this.enabled || !this.ctx || !this.out) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(amp).connect(this.out);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  block(index: number) {
    const freq = BASE * 2 ** (STEPS[index % STEPS.length]! / 12);
    this.note(freq, 0, 0.55, 0.22);
    this.note(freq * 2, 0, 0.22, 0.05, 'triangle');
  }

  hiccup() {
    this.note(520, 0, 0.09, 0.1);
    this.note(860, 0.06, 0.1, 0.09);
  }

  success() {
    this.note(BASE * 3, 0, 0.3, 0.07);
    this.note(BASE * 4, 0.1, 0.45, 0.07);
  }

  miss() {
    this.note(124, 0, 0.32, 0.2, 'triangle');
    this.note(110, 0.09, 0.4, 0.2, 'triangle');
  }
}
