/* Procedural sound: surf, wind, board hiss, tube resonance */
const Sound = {
  on: true, ctx: null,
  start() {
    if (this.ctx) { this.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(), n = c.sampleRate * 5;
    const mk = br => { const b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (br) { l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; } for (let i = 0; i < 4000; i++) { const f = i / 4000; d[i] = d[i] * f + d[n - 4000 + i] * (1 - f); } } return b; }, white = mk(0), brown = this.brown = mk(1);
    this.master = c.createGain(); this.tube = c.createBiquadFilter(); this.tube.type = 'lowpass'; this.tube.frequency.value = 18000; this.tube.Q.value = .8; const cp = c.createDynamicsCompressor(); this.tube.connect(cp); cp.connect(this.master); this.master.connect(c.destination); this.master.gain.value = 0;
    const v = (buf, type, f, q, rate = 1) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.loopEnd = 5 - 4000 / c.sampleRate; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; const p = c.createStereoPanner(); s.connect(b); b.connect(g); g.connect(p); p.connect(this.tube); s.start(0, Math.random() * 4); return { g: g.gain, f: b.frequency, p: p.pan }; };
    this.sea = v(brown, 'lowpass', 420, .3); this.rumble = v(brown, 'lowpass', 150, .8, .8); this.break = v(white, 'bandpass', 700, .35, .7); this.hiss = v(white, 'highpass', 3200, .4); this.swash = v(white, 'bandpass', 1700, .5); this.wind = v(brown, 'bandpass', 520, .7, 1.4);
  },
  set(p, v, t = .12) { p.setTargetAtTime(v, this.ctx.currentTime, t); },
  update(s) {
    if (!this.ctx) return; this.set(this.master.gain, this.on && !s.muted ? .8 : 0, .25); const n = clamp(1 - s.curl / 45, 0, 1) ** 1.6 * s.size, sp = clamp(s.speed / 16, 0, 1);
    this.set(this.sea.g, .42); this.set(this.rumble.g, .15 + 1.25 * n + s.tube * .5); this.set(this.break.g, .02 + .24 * n); this.set(this.break.f, 500 + 500 * n); this.set(this.break.p, clamp(s.pan, -.8, .8)); this.set(this.hiss.g, s.ride * (.012 + .055 * sp * sp + .13 * s.spray), .05); this.set(this.swash.g, s.ride * (.02 + .10 * sp) + s.paddle * .05, .06); this.set(this.swash.f, 900 + 2200 * sp); this.set(this.wind.g, .05 + .32 * sp * s.ride + s.air * .2); this.set(this.wind.f, 380 + 600 * sp); this.set(this.tube.frequency, lerp(18000, 850, s.tube), .15);
  },
  boom(k, pan) { // a distant thump, then the rumble rolling around the hills
    if (!this.ctx || !this.brown) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.brown; s.playbackRate.value = .7 + Math.random() * .4; f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(70, t + 1.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1 * k, t + .025); g.gain.exponentialRampToValueAtTime(.001, t + 2.8); p.pan.value = pan; s.connect(f); f.connect(g); g.connect(p); p.connect(this.tube); s.start(t, Math.random() * 1.8); s.stop(t + 3);
  },
  chirp(pan) { // small birds somewhere in the crown
    if (!this.ctx) return; const c = this.ctx, t0 = c.currentTime, p = c.createStereoPanner(), n = 1 + Math.random() * 5 | 0, f = 2300 + Math.random() * 2600, w = (Math.random() - .4) * 1500, d = .05 + Math.random() * .09, k = .006 + Math.random() * .016; p.pan.value = pan; p.connect(this.tube); for (let i = 0; i < n; i++) { const o = c.createOscillator(), g = c.createGain(), t = t0 + i * d * 1.7; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(900, f + w), t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(k, t + d * .3); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(p); o.start(t); o.stop(t + d + .02); }
  },
  shark() { // something big, coming up from below
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(90, t); f.frequency.exponentialRampToValueAtTime(520, t + 3.4); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.30, t + 3.1); g.gain.exponentialRampToValueAtTime(.0001, t + 4.2);
    for (const [q, e] of [[41, 58], [43.5, 61], [82, 110]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(q, t); o.frequency.exponentialRampToValueAtTime(e, t + 3.4); o.connect(f); o.start(t); o.stop(t + 4.3); } f.connect(g); g.connect(this.tube);
  },
  // plucked notes: one step higher with every move in a combo
  pluck(f, v, at = 0, len = .5) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at; for (const [m, k, type] of [[1, 1, 'triangle'], [2.01, .35, 'sine'], [3.98, .12, 'sine']]) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f * m; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * k, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len / Math.sqrt(m)); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + len + .05); } },
  step: i => 392 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5)),
  tick(k) { this.pluck(this.step(5 + Math.min(9, Math.floor(k * 8))), .022, 0, .12); },
  ding(combo, w) { const i = Math.min(8, combo - 1); this.pluck(this.step(i), .10 + .06 * w); this.pluck(this.step(i + 2), .08 + .06 * w, .07); if (w > .5) { this.pluck(this.step(i + 4), .12, .14, .8); this.boom(.25, 0); } },
  fanfare() { [0, 2, 3, 5, 7, 8, 10].forEach((n, i) => this.pluck(this.step(n), .13, i * .085, i > 5 ? 1.6 : .6)); this.boom(.5, 0); },
  drone(k) {
    if (!this.ctx) return; if (!this.eng) { const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0; for (const q of [62, 64.3, 93.5, 97]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = q; o.connect(f); o.start(); } f.connect(g); g.connect(this.tube); this.eng = g.gain; } this.set(this.eng, .055 * k * k, .5);
  },
  splash(k = 1) { if (!this.ctx) return; for (const [p, v] of [[this.break.g, .7], [this.rumble.g, 1.6]]) { p.cancelScheduledValues(this.ctx.currentTime); p.setValueAtTime(v * k, this.ctx.currentTime); p.setTargetAtTime(.1, this.ctx.currentTime + .1, .5); } }
};
