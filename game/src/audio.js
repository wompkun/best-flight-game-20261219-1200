// Procedural WebAudio: engine drone tied to throttle, wind, rain, chimes, thumps. No files.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx || this.muted) return;
    try {
      const C = new (window.AudioContext || window.webkitAudioContext)();
      this.ctx = C;
      this.master = C.createGain(); this.master.gain.value = 0.5; this.master.connect(C.destination);
      // engine: two detuned saws through a lowpass
      this.engGain = C.createGain(); this.engGain.gain.value = 0;
      const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620;
      this.osc1 = C.createOscillator(); this.osc1.type = 'sawtooth';
      this.osc2 = C.createOscillator(); this.osc2.type = 'square';
      this.osc1.connect(lp); this.osc2.connect(lp); lp.connect(this.engGain); this.engGain.connect(this.master);
      this.osc1.start(); this.osc2.start();
      // wind/rain: filtered noise loop
      const len = C.sampleRate * 2, buf = C.createBuffer(1, len, C.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const noise = C.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
      this.windGain = C.createGain(); this.windGain.gain.value = 0;
      noise.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.master);
      noise.start();
    } catch { this.muted = true; }
  }
  update(throttle, speedKt, rain, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 42 + throttle * 88 : 0;
    this.osc1.frequency.setTargetAtTime(rpm, t, 0.08);
    this.osc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    this.engGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.11 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.16, speedKt / 900 + rain * 0.07) : 0, t, 0.15);
  }
  blip(freq, dur = 0.14, type = 'sine', gain = 0.16, slide = 0) {
    if (!this.ctx) return;
    const C = this.ctx, o = C.createOscillator(), g = C.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), C.currentTime + dur);
    g.gain.setValueAtTime(gain, C.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, C.currentTime + dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(C.currentTime + dur);
  }
  ring() { this.blip(880, 0.16); setTimeout(() => this.blip(1318, 0.22), 90); }
  thump(hard) { this.blip(hard ? 70 : 110, 0.3, 'sine', 0.3, -40); }
  alarm() { this.blip(1175, 0.12, 'square', 0.07); }
  cash() { this.blip(988, 0.1); setTimeout(() => this.blip(1568, 0.18), 80); }
  thunder() { this.blip(55, 0.9, 'sawtooth', 0.12, -25); }
}
