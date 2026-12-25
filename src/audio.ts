// Two octaves and a bit of a major pentatonic scale: any order of taps sounds calm.
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];
const BASE = 220;

export class Sound {
  enabled = true;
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
      filter.connect(limiter).connect(this.ctx.destination);
      this.out = filter;
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
    return this.ctx;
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

  success() {
    this.note(BASE * 3, 0, 0.3, 0.07);
    this.note(BASE * 4, 0.1, 0.45, 0.07);
  }

  miss() {
    this.note(124, 0, 0.32, 0.2, 'triangle');
    this.note(110, 0.09, 0.4, 0.2, 'triangle');
  }
}
