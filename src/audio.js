export class SoundEngine {
  constructor(save) { this.ctx = null; this.volume = save.volume; this.muted = save.mute; this.bpm = 128; this.phase = 1; this.step = 0; this.next = 0; this.playing = false; }
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination); this.applyVolume();
    const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = n;
  }
  applyVolume() { if (this.master) this.master.gain.value = this.muted ? 0 : this.volume; }
  setVolume(v) { this.volume = v; this.applyVolume(); }
  toggleMute() { this.muted = !this.muted; this.applyVolume(); return this.muted; }
  osc(type, f0, f1, dur, vol = 0.2, t = this.ctx.currentTime, dest = this.master) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol, type = 'lowpass', f0 = 1000, f1 = f0, t = this.ctx.currentTime) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur);
  }
  sfx(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'pulse': this.osc('square', 900, 220, 0.07, 0.07); break;
      case 'rail': this.osc('sine', 120, 40, 0.25, 0.35); this.osc('sawtooth', 2400, 400, 0.12, 0.08); break;
      case 'arc': this.noise(0.14, 0.25, 'bandpass', 3000, 900); break;
      case 'dash': this.noise(0.18, 0.3, 'bandpass', 800, 200); break;
      case 'parry': this.osc('sine', 880, 870, 0.6, 0.18); this.osc('sine', 1320, 1300, 0.7, 0.14); break;
      case 'telegraph': this.osc('sawtooth', 300, 900, 0.5, 0.08); break;
      case 'hit': this.noise(0.25, 0.4, 'lowpass', 900, 150); this.osc('sawtooth', 160, 50, 0.25, 0.2); break;
      case 'explode': this.osc('sine', 120, 25, 1.4, 0.5); this.noise(1.6, 0.4, 'lowpass', 1200, 80); break;
      case 'super': this.osc('sawtooth', 200, 800, 0.4, 0.15); break;
    }
  }
  setPhase(p) { this.phase = p; this.bpm = p === 1 ? 128 : 144; }
  start() { if (!this.ctx) return; this.playing = true; this.step = 0; this.next = this.ctx.currentTime + 0.1; this.setPhase(1); }
  stop() { this.playing = false; }
  // Call every frame: Web Audio lookahead scheduling (0.15s ahead) of a 16-step pattern.
  update() {
    if (!this.ctx || !this.playing) return;
    const spb = 60 / this.bpm / 4;
    while (this.next < this.ctx.currentTime + 0.15) { this.schedule(this.step, this.next); this.next += spb; this.step = (this.step + 1) % 16; }
  }
  schedule(s, t) {
    if (this.muted) return;
    const root = [55, 55, 65.4, 49][(this.step >> 2) & 3], p2 = this.phase === 2;
    if (s % 4 === 0) this.osc('sine', 150, 40, 0.18, 0.5, t);
    if (s === 4 || s === 12) this.noise(0.15, 0.25, 'highpass', 1800, 1800, t);
    if (s % 2 === 0) { // bass through a low-pass filter
      const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = root; f.type = 'lowpass'; f.frequency.value = p2 ? 900 : 500;
      g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.22);
    }
    if (p2) {
      this.osc('square', root * 4 * [1, 1.5, 2, 1.5][s & 3], root * 4 * [1, 1.5, 2, 1.5][s & 3], 0.1, 0.05, t);
      this.noise(0.04, 0.12, 'highpass', 7000, 7000, t);
    }
  }
}
