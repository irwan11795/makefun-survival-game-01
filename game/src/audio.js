// Sagebrush Forest — procedural sound. One job: every sound the game
// makes, synthesised in WebAudio, no audio files. Silent until the first
// user gesture (browsers demand it); shot mode never calls ensure().
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
  }
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }
  tone(freq, dur, type = 'sine', gain = 0.5, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  noise(dur, filterFreq = 800, gain = 0.4, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  }
  draw() { this.tone(140, 0.5, 'sawtooth', 0.08, 220); }
  release() { this.noise(0.12, 2400, 0.5); this.tone(90, 0.18, 'sine', 0.5, 50); }
  gather() { this.tone(660, 0.09, 'triangle', 0.3); this.tone(880, 0.12, 'triangle', 0.25, null, 0.07); }
  chop() { this.noise(0.08, 500, 0.5); this.tone(160, 0.1, 'square', 0.2, 90); }
  craft() { this.tone(520, 0.08, 'triangle', 0.3); this.tone(780, 0.1, 'triangle', 0.25, null, 0.06); }
  deerFall() { this.noise(0.3, 300, 0.6); this.tone(70, 0.35, 'sine', 0.5, 40); }
  bite() { this.tone(900, 0.12, 'sawtooth', 0.4, 300); this.noise(0.1, 1200, 0.4); }
  coyoteHowl() {
    this.tone(620, 0.7, 'sine', 0.16, 880);
    this.tone(620, 0.6, 'sine', 0.12, 760, 0.8);
  }
  dawn() { this.tone(523, 0.3, 'triangle', 0.25); this.tone(659, 0.3, 'triangle', 0.25, null, 0.15); this.tone(784, 0.5, 'triangle', 0.25, null, 0.3); }
  nightfall() { this.tone(110, 0.9, 'sine', 0.3, 82); this.tone(165, 0.9, 'sine', 0.15, 123, 0.1); }
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.3, null, i * 0.14));
  }
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.3, null, i * 0.18));
  }
}
