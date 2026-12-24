/* Swell generator + surfer dynamics.
   The board is a planing hull held on the moving water surface: gravity pulls it down the face,
   the water flowing up the face drags against it, the rail/fins convert slip into turning force. */
const V = {
  add: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  rot: (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = V.dot(k, v) * (1 - c), x = V.cross(k, v); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; }
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;

class Swell {
  constructor(H, hollow, rnd = Math.random) { this.rnd = rnd; this.waves = []; this.t = 0; this.n = 0; this.set(H, hollow); }
  set(H, hollow) {
    this.H = H; this.hollow = hollow; this.c = Math.sqrt(9.81 * (H * 1.75 + .5)); this.gap = Math.max(84, 16.5 * H + 14); this.gen = H; this.left = 3;
    this.zBreak = this.zBreak0 = this.zN = -Math.max(this.vary ? 290 : 235, 27 * this.c + 60); this.zSpawn = this.zBreak - Math.max(330, this.gap * 3.4);
    this.waves = []; this.n = 0; this.zT = null; Wave.coast = 0;
    for (let z = -30; z > this.zSpawn; z -= this.gap) this.waves.push(this.make(z));
    for (const w of this.waves) if (w.zc > this.zBreak) { const T = (w.zc - this.zBreak) / this.c; for (let t = 0; t < T; t += .1) this.peel(w, .1, this.zBreak + t * this.c); }
    this.shape();
  }
  make(zc) {
    const r = this.rnd, k = this.n++;
    if (this.vary && this.left-- <= 0) { // a new set arrives: mostly fun, sometimes small, now and then something serious
      const u = r(), o = this.gen; this.left = 2 + Math.floor(r() * 4); this.gen = u < .28 ? 1.1 + r() * .6 : u < .70 ? 1.8 + r() * 1.0 : u < .93 ? 2.9 + r() * 1.2 : 4.4 + r() * 1.3; this.hollow = lerp(.35, .90, Wave.ss(1, 5, this.gen)); this.gap = Math.max(84, 16.5 * Math.max(o, this.gen) + 14);
    } const c = this.vary ? Math.sqrt(9.81 * (this.gen * 1.75 + .5)) : this.c;
    const f = [1, .82, 1.12, .92, 1.2, .78][k % 6] * (.95 + r() * .1); // sets: bigger waves in the middle
    const w = { zc, B: this.gen, H: this.gen * f, x0: (r() - .5) * 60, Rl: 0, Rr: 0, hollow: clamp(this.hollow + (r() - .5) * .3, 0, 1), seed: r() * 6.28, amp: 1, foam: 1, id: k, vr: c * (.74 + r() * .16), vl: c * (.74 + r() * .16), dRl: 0, dRr: 0 };
    const pre = -(this.zBreak - zc) * .75; if (pre < 0) w.Rl = w.Rr = pre; return w;
  }
  peel(w, dt, zc) {
    const zb = w.xt != null && this.zT != null ? Math.max(this.zBreak, this.zT) : this.zBreak;
    if (zc < zb) { // not breaking here. A wave that had started to break backs off as it meets deeper water
      const pre = -(zb - zc) * .75; for (const k of ['Rl', 'Rr']) { const o = w[k]; w[k] = o > pre + 1 ? Math.max(pre, o - 75 * dt) : pre; w['d' + k] = this.c * .75; }
    }
    else {
      const T = (zc - this.zBreak) / this.c, close = 1 + 5 * Wave.ss(-105, -55, zc - Wave.coast);
      w.dRl = w.vl * (1 + .22 * Math.sin(T * .62 + w.seed)) * close; w.dRr = w.vr * (1 + .22 * Math.sin(T * .55 + w.seed * 2)) * close;
      w.Rl += w.dRl * dt; w.Rr += w.dRr * dt;
    }
  }
  shape() {
    for (const w of this.waves) {
      w.amp = Wave.ss(this.zSpawn, this.zSpawn + 90, w.zc) * lerp(.62, 1, Wave.ss(this.zSpawn + 60, this.zBreak - 10, w.zc)) * (1 - .97 * (w.dk = Math.max(w.dk || 0, Wave.ss(-75, 4, w.zc - Wave.coast))));
    }
  }
  step(dt) {
    this.t += dt; if (this.vary && this.near) { this.H += (this.near.B - this.H) * (1 - Math.exp(-dt * .35)); this.c = Math.sqrt(9.81 * (this.H * 1.75 + .5)); } // the sea settles to the pace of the wave he is waiting for
    if (this.zT != null) { const d = this.zT - this.zBreak; this.shift(clamp(d * .9, -30, 34) * dt); }
    Wave.coast = this.zBreak - this.zBreak0; this.zSpawn = this.zBreak - Math.max(330, this.gap * 3.4);
    for (const w of this.waves) { if (w.xt != null && w.zc < this.zBreak - 2) w.x0 += clamp((w.xt - w.x0) * 2.5, -60, 60) * dt; w.zc += this.c * dt; this.peel(w, dt, w.zc); }
    this.waves = this.waves.filter(w => w.zc < 12 + Wave.coast);
    const last = this.waves[this.waves.length - 1];
    if (!last || last.zc > this.zSpawn + this.gap) this.waves.push(this.make((last ? last.zc : this.zSpawn + this.gap) - this.gap));
    this.shape();
  }
  // move the place where waves break. Going out, the land stays and the ride in gets longer; coming in, that extra room is used up before the land eases back
  shift(dz) { this.zBreak += dz; if (dz < 0) this.zBreak0 = Math.max(this.zN - 170, this.zBreak0 + dz); else if (this.zBreak0 < this.zN) this.zBreak0 = Math.min(this.zN, this.zBreak0 + dz); }
  ahead(e) { return this.waves.map(w => ({ ...w, zc: w.zc + this.c * e, Rl: w.Rl + w.dRl * e, Rr: w.Rr + w.dRr * e })); }
}

const LIP_Z = (() => { // horizontal reach of the lip tip vs a
  const st = (() => { let best = 0, bi = 0; for (let i = 90; i < 220; i++) { const z = Wave.tables[0][(Math.round(Wave.vOfA(-.9) * 255) * 256 + i) * 4]; if (z > best && i < 190) { best = z; bi = i; } if (z < best - .3) break; } return bi / 255; })();
  const o = [0, 0]; return v => { Wave.tab(Wave.tables[0], st, v, o); return o; };
})();

class Surfer {
  constructor(swell) { this.sw = swell; this.reset(); }
  reset() {
    const sw = this.sw; // next wave with enough time to get ready
    this.bd = this.bh = this.swimAt = null; this.recall = this.free = this.roam = this.hold = false; this.safe = this.tum = 0; this.thr = null; this.dep = this.dv = this.vy = 0; this.sink = 0; this.mom = 1; this.caught = false; this.str = 0; this.nose = this.noseT = this.sup = this.grb = this.flipA = 0;
    if (Wave.coast || sw.zT != null || sw.zBreak0 !== sw.zN) sw.set(sw.H, sw.hollow);
    const zs = w => sw.zBreak - 2.4 * w.H - 4; let w = null; // roll time forward until the previous wave has just gone by
    for (let i = 0; i < 1200 && !w; i++) { w = sw.waves.find((o, k) => k > 0 && Math.abs(zs(o) + 7.5 * sw.waves[k - 1].H - sw.waves[k - 1].zc) < sw.c * .04); if (!w) sw.step(.05); }
    w = w || sw.waves[sw.waves.length - 1];
    if (w.vr < w.vl) [w.vr, w.vl] = [w.vl, w.vr]; // the first ride always runs towards the crash site
    this.wave = w; this.x = w.x0 + (w.vr < w.vl ? 1 : -1) * (5.5 + w.H * .8); this.z = sw.zBreak - 2.4 * w.H - 4 + Wave.bend(this.x);
    this.lineup = sw.zBreak - 2.4 * w.H - 4; this.v = [0, 0, 0]; this.h = [0, 0, 1]; this.n = [0, 1, 0]; this.mode = 'prone'; this.lean = 0; this.weight = 0; this.crouch = 0; this.stand = 0; this.air = 0; this.t = 0;
    this.barrel = 0; this.barrelT = 0; this.stall = 0; this.slip = 0; this.spray = 0; this.u0 = null; this.turn = 0; this.wipe = null; this.boost = 0; this.wob = 0; this.P = [this.x, 0, this.z]; this.rel = 0; this.done = 0; this.airSpin = 0; this.a = 9; this.Y = 0; this.q = 9; this.paddle = 0; this.gforce = 1; this.foam = 0; this.dir = Math.sign(this.x - w.x0); this.events = []; this.catchT = 0;
  }
  frame(waves, x, z) {
    const e = .04, o = {}, a = {}, b = {}; Wave.surf(waves, x, z, o);
    Wave.surf(waves, x + e, z, a); Wave.surf(waves, x - e, z, b); const Tx = [(a.x - b.x) / (2 * e), (a.y - b.y) / (2 * e), (a.z - b.z) / (2 * e)];
    Wave.surf(waves, x, z + e, a); Wave.surf(waves, x, z - e, b); const Tz = [0, (a.y - b.y) / (2 * e), (a.z - b.z) / (2 * e)];
    return { o, P: [o.x, o.y, o.z], Tx, Tz, n: V.norm(V.cross(Tz, Tx)) };
  }
  step(dt, inp) {
    const sw = this.sw, W = sw.waves; this.t += dt; this.safe = Math.max(0, this.safe - dt); this.events.length = 0;
    this.lean += (inp.lean - this.lean) * (1 - Math.exp(-dt * 7)); this.weight += (inp.weight - this.weight) * (1 - Math.exp(-dt * 6));
    const cr = inp.crouch ? 1 : 0; const wasC = this.crouch; this.crouch += (cr - this.crouch) * (1 - Math.exp(-dt * (cr ? 6 : 11)));
    this.boost = Math.max(0, this.boost - dt * 2.4); const tap = inp.sup && !this.pS; this.pS = !!inp.sup;
    if (this.free) { this.stepFree(dt, inp, tap); return; } if (tap && this.mode === 'prone' && this.flow && this.t > .4 && !this.canPop) { this.toFree(); return; }
    if (this.mode === 'prone' && this.flow && !this.roam && !this.canPop) { const t = this.threat(this.wave); if (t && t.eta < 2.8) this.toRoam(true); }
    if (this.roam) { this.stepRoam(dt, inp); return; } if (this.mode === 'prone' && this.flow && this.farOut && !this.canPop && this.h[2] < .74 && Math.abs(inp.lean) > .4) { this.toRoam(); this.stepRoam(dt, inp); return; }
    if (this.mode === 'wipe') { this.stepWipe(dt); return; }
    if (this.mode === 'swim') { this.stepSwim(dt, inp); return; }
    const F = this.frame(W, this.x, this.z), e = .02, f2 = {}; Wave.surf(sw.ahead(e), this.x, this.z, f2);
    let u = [0, (f2.y - F.P[1]) / e, (f2.z - F.P[2]) / e]; const ul = V.len(u), um = sw.c * 1.6; if (ul > um) u = V.mul(u, um / ul);
    const L = F.o.L; this.a = L ? L.a : 9; this.Y = L ? F.o.Y : 0; this.Zq = L ? F.o.Z : 9; this.q = F.o.q; this.hl = L ? L.hl : 0; this.w = F.o.w; this.A = L ? L.A : 99; this.hLoc = L ? L.h : 0;

    if (this.mode === 'air') return this.stepAir(dt, inp);

    // --- on the water. A pitching lip accelerates violently: let the board ride along with most of that
    if (this.u0) { const du = V.sub(u, this.u0), m = V.len(du), mx = 26 * dt; if (m > mx && m < 14) this.v = V.add(this.v, du, 1 - mx / m); } this.u0 = u;
    let v = this.v, n = F.n, h = V.norm(V.add(this.h, n, -V.dot(this.h, n)));
    v = V.add(v, [0, -9.81 * dt, 0]);
    let w = V.sub(v, u), wn = V.dot(w, n);
    const speed = V.len(w), an = wn / dt;
    this.gforce += (clamp(-an / 9.81, 0, 4) - this.gforce) * dt * 6;
    // lift-off: surface drops away faster than suction can hold the board
    const stick = this.mode === 'prone' ? 60 : (this.pop > 0 ? 1 : 28);
    if (this.pop > 0) this.pop -= dt;
    if (this.mode === 'stand' && ((an > stick && speed > 5 && v[1] > 1.4) || n[1] < -.12)) {
      this.v = v; this.P = [...F.P]; this.thrown = !(this.pop > 0); this.takeY = this.Y; this.mode = 'air'; this.air = 0; this.airSpin = 0; this.airTop = F.P[1]; this.n0 = n; this.n = n; this.h = h; this.takeH = F.P[1]; this.events.push('launch'); return;
    }
    w = V.add(w, n, -wn);
    const slope = 1 - n[1];
    let k, sp = V.len(w), dirw = sp > .01 ? V.mul(w, 1 / sp) : h;
    const side = V.cross(h, n); // right-hand side of the board
    const slipv = V.dot(w, side); this.slip = sp > .5 ? slipv / sp : 0;
    if (this.mode === 'prone') {
      k = .034; this.paddle += (inp.paddle - this.paddle) * dt * 5;
      const along = V.dot(w, h), zu = this.z - Wave.bend(this.x), far = this.w !== this.wave && this.q > 2.2 || zu - this.wave.zc > 1.3 * this.wave.H + 1.0 * sw.c; w = V.add(w, h, this.paddle * 3.4 * Math.max(0, 1 - along / 3.2) * (far ? 0 : 1) * dt);
      if (this.flow) { if (far) { const er = Math.atan2(V.dot(V.cross(h, [0, 0, 1]), n), h[2]); h = V.rot(h, n, clamp(er * 1.6, -1.3, 1.3) * (1 - Math.min(1, Math.abs(this.lean))) * dt); } this.follow(); }
      this.farOut = far; this.stroke = (this.stroke || 0) + dt * (2.2 + 4.2 * this.paddle);
      if (far) w = V.add(w, h, (this.paddle * (1.75 + .45 * Math.sin(2 * (this.stroke || 0) - .6)) - along) * Math.min(1, (this.paddle > .2 ? 4 : 1.2) * dt));
      if (L && (!this.flow || this.w === this.wave) && this.paddle > .3 && F.o.q > -1.3 && F.o.q < 3.4 && this.a > -.8) { // the wave picks you up
this.catchT += dt; const zt = V.norm(F.Tz), want = sw.c * V.len(F.Tz) * (1 + clamp((this.Y - .62) * 1.25, -.68, .5)) - V.dot(w, zt); w = V.add(w, zt, clamp(want, -3, 2.5) * this.paddle * 5 * dt);
      }
      h = V.rot(h, n, -this.lean * 1.3 * dt);
      w = V.add(w, side, -slipv * Math.min(1, 3 * dt));
      this.canPop = (!this.flow || this.w === this.wave) && v[2] > sw.c * .62 && this.Y > .3 && F.o.q > -.9;
      this.late = this.canPop ? (this.late || 0) + dt : Math.max(0, (this.late || 0) - dt); if (this.flow && this.late > 2.4 && !inp.pop) { this.late = 0; this.crash('too late to stand up', V.add(v, [0, 0, sw.c * .3])); return; }
      if (inp.pop && this.t > .3) { // your call: too early and the board sinks under you, at the right moment you're away
        this.mom = this.canPop ? 1 : clamp(v[2] / (sw.c * .55), 0, 1); this.caught = this.canPop; this.sink = 0; this.lieT = 0; this.straight = 0; this.wFresh = false; this.mode = 'stand'; this.popT = 0; this.rideT = 0; this.startX = this.x; this.x00 = this.x; this.maxS = 0; this.events.push('popup'); if (this.caught) w = V.add(w, h, 1.4); }
      if (this.w === this.wave && this.q < -2.2 && this.t > 2) { if (this.flow) { this.events.push('missed'); this.nextWave(); } else this.done = this.done || 1; } // wave passed underneath
      if (L && this.a < -.8 && F.o.q > .2 && F.o.q < 1.7 && !this.safe) this.crash(this.flow ? 'the wave broke on you' : 'caught inside', v);
    } else {
      this.popT += dt; this.rideT += dt;
      if (!this.caught) {
        this.mom *= Math.exp(-dt / 3.2); if (v[2] > sw.c * .62 && (this.Y > .22 || this.a < -.7) || sp > 5) { this.caught = true; this.rideT = 0; this.events.push('caught'); }
        else { // standing on slack water
          if (L && this.w && F.o.q > -1.3 && F.o.q < 3.4 && this.a > -.8) { const zt = V.norm(F.Tz), want = sw.c * V.len(F.Tz) * (1 + clamp((this.Y - .62) * 1.25, -.68, .5)) - V.dot(w, zt); w = V.add(w, zt, clamp(want, 0, 2.5) * this.mom * 5 * dt); }
          if (this.flow) { if (this.w && this.w === this.wave && F.o.q < -2) { this.events.push('missed'); this.nextWave(); this.mom = 0; } else if (this.w !== this.wave) this.follow(); }
          this.lieT = inp.weight < -.6 ? this.lieT + dt : 0; if (this.lieT > .25) { this.mode = 'prone'; this.t = 0; this.sink = 0; this.weight = 0; this.canPop = false; this.events.push('lie'); }
        }
      } else this.mom = 1;
      this.sink += (clamp((4.6 - sp) / 3.4, 0, 1) * (this.caught && this.w ? .10 : .34) - this.sink) * Math.min(1, dt * (sp > 4 ? 5 : 1.5)); w = V.mul(w, 1 - Math.min(.5, this.sink * (this.caught ? 1.6 : 1.6 + 16 * (1 - this.mom)) * dt));
      // going straight: point her at the beach, or lean on the front foot, and the board runs out ahead of the wave
      if (inp.weight < .2) this.wFresh = true; if (h[2] < .62) this.straight = 0; else if (this.popT > 1 && (Math.abs(this.lean) > .4 && h[2] > .8 || this.wFresh && !inp.line && inp.weight > .5 && h[2] > .7)) this.straight = 1;
      this.str = (this.str || 0) + (this.straight - (this.str || 0)) * Math.min(1, dt * 5); const str = this.str;
      if (str > .05 && L && this.w && this.a > -2.2 && F.o.q < 2.6 && V.dot(w, h) < sw.c * 1.5) w = V.add(w, h, str * (3.2 + 1.2 * sw.H) * dt); // the drop turns into speed
      const back = Math.max(0, -this.weight), front = Math.max(0, this.weight), up = clamp(this.popT / .7, 0, 1);
      k = .0225 + .072 * back - .005 * front + (slope < .03 ? .010 : 0) - .006 * this.boost + .030 * Wave.ss(3, 11, this.a) * Math.max(0, 1 - Math.abs(inp.lean) * 1.5) * (1 - front) * (1 - str); k *= 1 - .5 * str * (1 - back);
      // rail turn: lean sets the radius, back foot tightens it, extra compression drives it
      const walk = inp.weight > .7 && Math.abs(inp.lean) < .35 && !inp.crouch && !this.inTube && this.w && this.caught && !this.straight && h[1] > -.5 && this.popT > 1; this.noseT = walk ? (this.noseT || 0) + dt : 0; this.nose = clamp((this.nose || 0) + (this.noseT > .9 ? .9 : -2.6) * dt, 0, 1); this.sup = this.grb = 0;
      const R = lerp(7.2, 3.1, clamp(back * 1.1 + .25, 0, 1)) * (.62 + sp / 26) * (1 + .2 * front) * (.85 + .1 * sw.H / 2);
      let yaw = -this.lean * Math.min(4.2, Math.max(sp, 3) / R) * up;
      // natural trim: hands off, the board settles into the line that holds its height on the face
      if (L && this.w && this.a > -3 && F.o.q > -.9 && F.o.q < 3) {
        if (Math.abs(h[0]) > .3) this.dir = Math.sign(h[0]);
        const lz = V.len(F.Tz), tgtY = lerp(.34, .5, Wave.ss(.2, 1.3, this.a)) - .06 * this.crouch - .28 * front, zd = clamp(sw.c + (this.Y - tgtY) * 9 + front * 1.2 - back * .8, sw.c * .45, sw.c * 1.6), comp = Math.min(zd * lz, sp * .93);
        const tgt = V.norm(V.add(V.mul(V.norm(F.Tx), this.dir * Math.sqrt(Math.max(.01, sp * sp - comp * comp))), V.norm(F.Tz), comp));
        const hands = inp.aim ? 0 : Math.max(0, 1 - Math.abs(inp.lean) * 1.6), er = Math.atan2(V.dot(V.cross(h, tgt), n), V.dot(h, tgt)); yaw += clamp(er * 2.6, -1.9, 1.9) * hands * up * (1 - str) * (this.caught ? 1 : 0);
      }
      h = V.rot(h, n, yaw * dt); this.turn += (yaw - this.turn) * dt * 8;
      if (this.popT < 1 && L && F.o.q > -1.3) { const zt = V.norm(F.Tz), want = sw.c * V.len(F.Tz) * (1 + clamp((this.Y - .4) * 1.2, -.1, .6)) - V.dot(w, zt); w = V.add(w, zt, clamp(want, 0, 3) * 6 * this.mom * dt); } // momentum from the drop
      const s2 = V.cross(h, n), sl = V.dot(w, s2) / Math.max(sp, .5), fw = V.dot(w, h);
      const grip = lerp(7.5, 4.2, back) * (fw > 0 ? 1 : .3); // fins turn slip into direction change
      const perp = V.norm(V.add(s2, dirw, -V.dot(s2, dirw)));
      w = V.add(w, perp, -sl * sp * Math.min(1, grip * dt)); w = V.mul(w, 1 - Math.min(.5, .55 * sl * sl * dt * (1 + 1.6 * back)));
      // top of the wave: the lip throws you back down the face unless you launch or drive over it
      if (L && this.w && this.Y > lerp(.62, .34, back) && F.o.q > -1.2 && this.popT > .5 && !(this.pop > 0) && front < .6) {
        const zt = V.norm(F.Tz), lz = V.len(F.Tz), up = sw.c * lz * lerp(.3, 1.06, Wave.ss(lerp(.62, .34, back), lerp(.93, .60, back), this.Y)) - V.dot(w, zt);
        if (up > 0) { w = V.add(w, zt, Math.min(up, 6) * 9 * this.mom * dt); this.lipHit = Math.min(1, up / 5); }
      } else this.lipHit = 0;
      // pumping: compress low, extend as the board climbs
      if (!inp.crouch && this.prevC && wasC > .28) {
        const climb = clamp(V.dot(w, [0, 1, 0]) / Math.max(sp, 1) + .45, .15, 1) * wasC; w = V.add(w, h, 1.9 * climb * (1 - Math.min(1, this.boost) * .7) * (sp < 17 ? 1 : .2)); this.boost = Math.min(1.5, this.boost + climb);
        this.pop = .28; this.events.push('pump');
        if (!this.inTube && up > .8 && this.caught) { // knees extend: he and the board leave the water together
          const j = 2.3 + 2.9 * wasC, d = V.norm(V.mix(n, [0, 1, 0], .55)); w = V.add(w, d, j); this.v = V.add(w, u); this.P = [...F.P]; this.thrown = false; this.mode = 'air'; this.air = 0; this.airSpin = 0; this.airTop = F.P[1]; this.takeY = L ? this.Y : 0; this.n = n; this.h = h; this.takeH = F.P[1]; this.prevC = false; this.inTube = false; this.events.push('launch', 'jump'); return;
        }
      }
      this.prevC = inp.crouch && this.popT > .6;
      // whitewater: shoves you shoreward and shakes the board
      const onFoam = L && this.a < -.7 && F.o.q > -.6 && F.o.q < 1.2 && n[1] > 0; this.foam += ((onFoam ? 1 : 0) - this.foam) * dt * 5;
      const lost = L && this.a < -1 && this.caught && [.35, .7, 1.05].some(y => Wave.under(W, F.P[0], F.P[1] + y, F.P[2])); this.lostT = Math.max(0, (this.lostT || 0) + (lost ? dt : -.4 * dt)); if (lost) { w[2] += Math.max(0, sw.c * 1.8 - v[2]) * 6 * dt; if (this.lostT > .8) { this.lostT = 0; this.crash('lost it in the whitewater', v); } } // swallowed by the wall of foam: it spits him out in front, or it takes him
      if (onFoam) { w[2] += (sw.c * 1.02 - v[2]) * 2.2 * dt; this.wob += dt * (.35 + .35 * Math.abs(this.lean)); } else this.wob = Math.max(0, this.wob - dt * .5);
      // tube
      const lip = L ? LIP_Z(L.v) : [0, 0], cov = L && this.hl > .45 && this.a < .7 && this.a > -4 && this.Zq < lip[0] - .02 && this.Zq > -.4 && this.Y < .72 && F.o.q > -.35;
      this.inTube = cov; this.barrel += ((cov ? 1 : 0) - this.barrel) * dt * 6; if (cov) this.barrelT += dt;
      if (cov && this.a < -.5 && this.Zq > lip[0] - .3 && lip[1] < .5) this.crash('lip on the head', v);
      else if (cov && this.a < -3.1) this.crash('swallowed by the foam ball', v);
      else if (!cov && L && this.a < -.55 && this.a > -1.7 && this.hl > .4 && F.o.q > .5 && this.Zq > lip[0] - .25 && this.Zq < lip[0] + .35 && this.Y < .25) this.crash('hit by the lip', v);
      if (this.wob > 2.6) this.crash('lost it in the whitewater', v);
      // pearling: weight forward, dropping straight down into the flat
      if (front > .75 && h[1] < -.8 && this.Y < .3 && sp > 7) this.crash('nose dive', v);
      if (this.caught && sp < 2.2 && this.popT > 1) this.stall += dt; else this.stall = Math.max(0, this.stall - dt);
      if (this.stall > 1.6 || (this.caught && this.w == null && this.popT > 2.5 && sp < 2.6)) this.finish(2);
      if (this.caught && this.w && F.o.q < -1.9 && this.popT > 1) this.finish(3);
      if (this.P[2] > Wave.shoreZ(this.x) - (this.flow ? 48 : 26)) this.finish(4);
      this.spray = clamp(Math.abs(this.slip) * 2.2 + Math.abs(this.turn) * .22 - .16, 0, 1) * clamp((sp - 4) / 7, 0, 1);
    }
    sp = V.len(w); w = V.mul(w, 1 / (1 + k * sp * (1 + (sp / 17) ** 4) * dt));
    if (this.mode !== 'prone' && L) { // rocker of the wave face under the hull: lift the board so nose and tail clear a concave face
      const m = (V.dot(h, F.Tx)), q = V.dot(h, F.Tz), A = V.dot(F.Tx, F.Tx), B = V.dot(F.Tx, F.Tz), C = V.dot(F.Tz, F.Tz) + .02, dd = A * C - B * B || 1, px = (m * C - q * B) / dd * .7, pz = (q * A - m * B) / dd * .7, p1 = {}, p2 = {};
      Wave.surf(W, this.x + px, this.z + pz, p1); Wave.surf(W, this.x - px, this.z - pz, p2); const e = ((p1.x + p2.x - 2 * F.P[0]) * n[0] + (p1.y + p2.y - 2 * F.P[1]) * n[1] + (p1.z + p2.z - 2 * F.P[2]) * n[2]) / 2; this.lift = (this.lift || 0) + (clamp(e * .5, 0, .2) - (this.lift || 0)) * Math.min(1, dt * 10);
    } else this.lift = 0;
    // integrate in material coordinates
    const a11 = V.dot(F.Tx, F.Tx), a12 = V.dot(F.Tx, F.Tz), a22 = V.dot(F.Tz, F.Tz) + .02, b1 = V.dot(w, F.Tx), b2 = V.dot(w, F.Tz), D = a11 * a22 - a12 * a12 || 1;
    const zu0 = this.z - Wave.bend(this.x); this.x += (b1 * a22 - b2 * a12) / D * dt; this.z += (b2 * a11 - b1 * a12) / D * dt;
    if (this.farOut && this.mode === 'prone') { const dz = clamp(this.z - Wave.bend(this.x) - zu0, -.05, .05); this.lineup += dz; sw.shift(dz); if (sw.zT != null) sw.zT += dz; } // the peak shifts in with you, so paddling early never costs you the wave
    this.v = V.add(w, u); this.rel = sp; this.h = h; this.n = V.norm(V.mix(this.n, n, 1 - Math.exp(-dt * 26))); this.nT = n; this.w3 = w;
    if (this.mode !== 'wipe') this.P = F.P; this.rideX = this.x;
  }
  stepAir(dt, inp) {
    if (this.air === 0) { this.sup = this.grb = this.flipA = this.flipT = this.supT = this.grbT = this.flips = this.nose = this.noseT = 0; this.prevA = inp.crouch; }
    this.weight *= Math.exp(-dt * 12); // front and back foot become tricks up here, so you land neutral
    this.air += dt; this.u0 = null; this.v[2] += clamp(this.sw.c * 1.03 - this.v[2], -4, 8) * 2.4 * dt; this.v = V.add(this.v, [0, -(this.thrown ? 9.81 : 8.4) * dt, 0]); this.P = V.add(this.P, this.v, dt); this.airTop = Math.max(this.airTop, this.P[1]); this.spray *= .9;
    const r = -this.lean * 5.6 * dt; this.airSpin += r; this.h = V.rot(this.h, [0, 1, 0], r); this.n = V.norm(V.mix(this.n, [0, 1, .15], dt * 2.5)); this.h = V.norm(V.add(this.h, this.n, -V.dot(this.h, this.n)));
    const g = Wave.heightAt(this.sw.waves, this.P[0], this.P[2]);
    this.x = this.P[0]; this.z = g.z0; this.barrel *= .95;
    // tricks: stretched out while held, and he always pulls back in before the water arrives
    const vy = this.v[1], hgt = Math.max(0, this.P[1] - g.y), tl = this.tl = (vy + Math.sqrt(Math.max(0, vy * vy + 16.8 * hgt))) / 8.4, room = tl > .22, W = !this.thrown && room && this.air > .06;
    const sw_ = W && inp.sup && !(this.flipT > 0), gr = W && inp.weight < -.5 && !(this.flipT > 0); this.sup = clamp(this.sup + (sw_ ? 6 : -6.5) * dt, 0, 1); this.grb = clamp(this.grb + (gr ? 7 : -7) * dt, 0, 1);
    if (this.sup > .5) this.supT += dt; if (this.grb > .5) this.grbT += dt;
    if (inp.crouch && !this.prevA && W && tl > .3 && !(this.flipT > 0)) { this.flipT = this.flipD = Math.min(.46, tl - .1); } this.prevA = inp.crouch;
    if (this.flipT > 0) { this.flipT -= dt; const e = clamp(1 - this.flipT / this.flipD, 0, 1); this.flipA = 6.2832 * e * e * (3 - 2 * e); if (this.flipT <= 0) { this.flips++; this.flipA = 0; } }
    if (tl < .34 && vy < 0) { const t = V.norm([this.v[0], 0, this.v[2] * .35]), hh = V.norm([this.h[0], 0, this.h[2]]); let er = Math.atan2(V.cross(hh, t)[1], V.dot(hh, t)); if (Math.abs(er) < 1.4) this.h = V.rot(this.h, [0, 1, 0], clamp(er * 7, -4.5, 4.5) * (1 - .6 * Math.abs(inp.lean)) * dt); } // eyes on the landing, if he is nearly round
    if (this.P[1] <= g.y && this.air > .06) {
      const F = this.frame(this.sw.waves, this.x, this.z), f2 = {}; Wave.surf(this.sw.ahead(.02), this.x, this.z, f2); let u = [0, (f2.y - F.P[1]) / .02, (f2.z - F.P[2]) / .02];
      const w = V.sub(this.v, u), imp = -V.dot(w, F.n), wt = V.add(w, F.n, imp), al = V.dot(V.norm(wt), V.norm(V.add(this.h, F.n, -V.dot(this.h, F.n))));
      const big = this.air > .35; this.landQ = clamp(al, 0, 1) * clamp(1.4 - imp / 14, 0, 1); this.P = F.P;
      if (al < .42 && V.len(wt) > 2.5 && !this.thrown) { this.crash(al < -.5 ? 'landed backwards' : 'landed sideways', V.add(V.mul([this.v[0], 0, this.v[2]], 1.2), [0, 1, 0], 4.6)); return; } // the board bites across his path and stops. He does not
      if ((big && al < .3) || imp > 12.5 || (F.o.q < -1 && imp > 9)) { this.crash(this.thrown ? 'over the falls' : 'missed the landing', this.v); return; }
      this.mode = 'stand'; this.landAt = this.popT; this.flipA = this.flipT = 0; this.v = V.add(V.mul(wt, .94), u); this.land = 1; this.pop = 0; this.events.push('land'); this.h = V.norm(V.add(this.h, F.n, -V.dot(this.h, F.n)));
    }
    if (this.air > 4) this.crash('gone', this.v);
  }
  crash(why, v) { if (this.mode === 'wipe') return; this.mode = 'wipe'; this.roam = this.hold = false; this.dep = this.dv = this.vy = 0; this.nose = this.noseT = this.sup = this.grb = this.flipA = 0; this.wipe = { why, t: 0, v: [...v] }; this.spray = 0; this.inTube = false; this.events.push('wipe'); }
  stepWipe(dt) {
    const w = this.wipe; w.t += dt; w.v = V.mul(w.v, 1 - 1.6 * dt); w.v[1] = 0; this.x += w.v[0] * dt; this.z += w.v[2] * dt * .4;
    const o = {}; Wave.surf(this.sw.waves, this.x, this.z, o); this.P = [o.x, o.y, o.z]; this.v = w.v; this.barrel *= .96; this.rel = V.len(w.v);
    if (this.flow) { if (w.t > (this.recall ? .9 : 2.3)) this.toSwim(); } else if (w.t > 3.4) this.done = this.done || 5;
  }
  // ---- one long session: each ride flows into the next
  finish(code) { if (!this.flow) { this.done = this.done || code; return; } if (this.mode !== 'stand') return; if (code === 2 && this.landQ < .5 && this.popT - (this.landAt ?? -9) < 1.6) { this.crash('missed the landing', this.v); return; } this.end = code; this.events.push('rideEnd'); this.toProne(); }
  toProne() { this.mode = 'prone'; this.roam = this.hold = false; this.safe = 6; this.late = 0; this.tum = this.rolled = this.under = 0; this.sink = 0; this.str = 0; this.recall = false; this.nose = this.noseT = 0; this.paddle = 0; this.lean = this.weight = 0; this.crouch = 0; this.prevC = false; this.stall = this.wob = this.foam = 0; this.inTube = false; this.spray = 0; this.canPop = false; this.t = 0; this.pop = 0; this.nextWave(); }
  nextWave() { // the next wave with time to get set; its peak is steered to where you are waiting
    const sw = this.sw, zu = this.z - Wave.bend(this.x), need = Math.abs(zu - sw.zBreak) > 60 ? 8 : 5.5; for (const w of sw.waves) w.xt = null;
    let w = sw.waves.find(w => zu - w.zc > 1.3 * w.H + need * sw.c); if (!w) { const l = sw.waves[sw.waves.length - 1]; w = sw.make(Math.min(l.zc, zu) - sw.gap); sw.waves.push(w); }
    this.wave = w; this.dir = this.x > -60 ? -1 : 1; this.t = 0; this.follow();
  }
  follow() {
    const sw = this.sw, w = this.wave, zu = this.z - Wave.bend(this.x), left = zu - w.zc - 1.3 * w.H; if (left < -3.4 * w.H) return this.nextWave();
    if (left > 1.6 * sw.c) { w.xt = this.x - this.dir * (5.5 + w.H * .8); this.lineup = zu; sw.zT = zu + 2.4 * w.H + 4; }
  }
  toSwim() { // surfaced: the board is floating somewhere nearby
    if (this.swimAt) [this.x, this.z] = this.swimAt; this.mode = 'swim'; this.paddle = 0; this.stroke = 0; if (!this.bd) this.bd = [this.x + 4, this.z + 5]; const d = [this.bd[0] - this.x, this.bd[1] - this.z], l = Math.hypot(...d) || 1, k = clamp(l, 6.5, 12) / l; this.bd = [this.x + d[0] * k, this.z + d[1] * k]; this.v = [0, 0, 0]; this.n = [0, 1, 0]; this.h = V.norm([this.h[0], 0, this.h[2] + .01]); this.bh = this.bh || [...this.h]; this.t = 0; this.nextWave(); this.events.push('swim');
  }
  // ---- off the board to swim wherever you like: the island holds still, and the board waits where you left it
  toFree() {
    const s = V.norm([this.h[2], 0, -this.h[0]]); this.bd = [this.P[0], this.P[2]]; this.bh = V.norm([this.h[0], 0, this.h[2] + .001]); this.x = this.P[0] + s[0] * .9; this.z = this.P[2] + s[2] * .9; this.free = true; this.roam = false; this.sw.zT = null; this.mode = 'swim'; this.canPop = this.recall = false; this.sy = this.P[1]; this.dep = this.dv = this.tv = this.vy = this.edge = this.tum = 0; this.safe = 3; this.under = 0; this.lean = this.weight = this.paddle = 0; this.stroke = 0; this.v = [0, 0, 0]; this.n = [0, 1, 0]; this.h = [...this.bh]; this.t = 0; for (const w of this.sw.waves) w.xt = null; this.events.push('swim', 'free');
  }
  toBoard() { // back on it, facing the beach, with the next wave on its way
    this.free = false; this.x = this.bd[0]; this.z = this.bd[1]; this.h = V.norm([this.bh[0], 0, this.bh[2]]); this.v = [0, 0, 0]; this.u0 = null; this.bd = this.bh = this.swimAt = null; this.dep = this.dv = this.vy = 0; this.toProne(); const F = this.frame(this.sw.waves, this.x, this.z); this.P = F.P; if (this.h[2] < .74 || this.z - Wave.shoreZ(this.x) > -150) this.toRoam();
  }
  // the edge of the bay: a current that gets stronger the further out you push
  current(dt) {
    const d = this.z - Wave.shoreZ(this.x), ex = Math.abs(this.x + 60) - 250, ez = -425 - d; this.edge = ex > 0 || ez > 0 ? 1 : 0; if (ex > 0) this.x -= Math.sign(this.x + 60) * Math.min(7, ex * .5) * dt; if (ez > 0) this.z += Math.min(7, ez * .5) * dt; this.z = Math.min(this.z, Wave.shoreZ(this.x) - 13);
  }
  // the next wave that will already be breaking when it gets here, and how many seconds away it is
  threat(skip) {
    const sw = this.sw, zu = this.z - Wave.bend(this.x); let b = null; for (const w of sw.waves) { if (w === skip || (w.dk || 0) > .6) continue; const r = zu - w.zc, eta = (r - 1.3 * w.H) / sw.c, g = Math.max(0, eta), l = w.Rl + w.dRl * g, k = w.Rr + w.dRr * g; if (eta < 3.2 && r > -1.1 * w.H && Math.max(l, k) > 0 && this.x > w.x0 - l - 1.5 && this.x < w.x0 + k + 1.5 && (!b || eta < b.eta)) b = { eta, w }; }
    return this.thr = b;
  }
  // broken water right on top of him
  struck(o) { return !!(o.L && o.L.h > .35 && o.L.a < -.35 && o.q > -.45 && o.q < 1.25); }
  // ---- turned away from the beach: the board goes wherever it points, until it is turned back in for a wave
  toRoam(hold) { this.roam = true; this.hold = !!hold; this.under = 0; this.x = this.P[0]; this.z = this.P[2]; this.sy = this.P[1]; this.h = V.norm([this.h[0], 0, this.h[2]]); this.dep = this.dv = this.vy = this.edge = this.inT = this.lift = this.roamT = this.shallow = 0; this.tv = -this.lean * 1.3; this.canPop = this.farOut = false; if (!hold) this.unline(); }
  unline() { this.hold = false; this.sw.zT = null; for (const w of this.sw.waves) w.xt = null; }
  // holding Space pushes him down. Coming up behind a wave that broke overhead counts as a clean dive
  sound(dt, want, mx, up) { const d0 = this.dep; this.dv += ((want ? (mx - this.dep) * 2.8 : this.dep > 0 ? up : 0) - this.dv) * Math.min(1, dt * 4); this.dep = clamp(this.dep + this.dv * dt, 0, mx); if (this.dep === 0) { if (d0 > 0 && this.dv < -.4) { this.events.push('surface'); if (this.under && !this.rolled) this.events.push('dived'); this.under = this.rolled = 0; } this.dv = Math.max(0, this.dv); } this.vy = (d0 - this.dep) / dt; }
  stepRoam(dt, inp) {
    const sw = this.sw, W = sw.waves; this.roamT += dt; this.paddle += (Math.max(0, inp.weight) - this.paddle) * Math.min(1, dt * 4); this.stroke = (this.stroke || 0) + dt * (2.2 + 4.2 * this.paddle); this.tv += (-inp.lean * 1.35 - this.tv) * Math.min(1, dt * 3.5); this.h = V.norm(V.rot(this.h, [0, 1, 0], this.tv * dt));
    const T = this.threat(this.hold ? this.wave : null), d = this.z - Wave.shoreZ(this.x), mx = clamp(4.3 * (1 - Math.exp(Math.min(0, d * .05) / 4.3)) - .8, 0, 1.7); this.sound(dt, inp.crouch || this.safe > 0 && T && T.eta < 1.3, mx, -1.3); // board and all, nose first
    if (this.hold) { if (this.h[2] < .74 && Math.abs(inp.lean) > .4) this.unline(); else { this.follow(); if (!inp.lean) this.h = V.norm(V.mix(this.h, [0, 0, 1], dt * .8)); } }
    const sp = this.paddle * (3.3 + .45 * Math.sin(2 * this.stroke - .6)) + Math.min(0, inp.weight) * .9; this.v = V.mix(this.v, V.mul(this.h, sp), Math.min(1, dt * 1.8)); this.v[1] = 0; this.x += this.v[0] * dt; this.z += this.v[2] * dt; this.current(dt);
    const F = this.frame(W, this.x, this.z), k = Math.exp(-this.dep * .8); if (this.struck(F.o)) { if (this.dep > .5) this.under = 1; else if (mx > .3 && !this.safe) { this.P = F.P; this.crash('the wave broke on you', V.add(this.v, [0, 0, sw.c * .9])); return; } } this.sy += (F.P[1] - this.sy) * Math.min(1, dt * 9); this.P = [this.x, this.sy * k - this.dep, this.z]; const pt = clamp(Math.atan2(this.vy, 2 + V.len(this.v)), -.75, .55); this.n = V.norm(V.mix(this.n, V.norm(V.add(V.mix([0, 1, 0], F.n[1] > .5 ? F.n : [0, 1, 0], .9 * k), this.h, -Math.tan(pt))), 1 - Math.exp(-dt * 7))); this.nT = this.n; this.rel = V.len(this.v); this.a = 9; this.Y = 0; this.q = 9; this.w = null; this.A = 99; this.barrel *= .95; this.spray = 0; this.u0 = null; this.turn = 0; this.gforce += (1 - this.gforce) * dt * 6;
    const face = this.h[2] > .85 && Math.abs(inp.lean) < .35; this.shallow = face && d > -150 ? 1 : 0; if (this.hold && !T && this.dep === 0) { this.roam = this.hold = false; this.x = this.P[0]; this.z = this.P[2]; this.t = Math.max(this.t, 1); this.follow(); return; } this.inT = face && !this.hold && !T && this.dep === 0 && !this.shallow ? this.inT + dt : 0; if (this.inT > .35) { this.roam = false; this.toProne(); this.safe = 0; this.x = this.P[0]; this.z = this.P[2]; this.events.push('lineup'); }
  }
  stepFree(dt, inp, tap) {
    const sw = this.sw, W = sw.waves; this.bdist = Math.hypot(this.bd[0] - this.x, this.bd[1] - this.z); if ((tap || this.recall) && this.t > .4) { this.recall = false; if (this.bdist < 3.2 && this.dep < .6) { this.toBoard(); this.events.push('board'); } else this.events.push('home'); return; }
    this.paddle += (Math.max(0, inp.weight) - this.paddle) * Math.min(1, dt * 4); this.stroke += dt * (1.6 + 4.6 * this.paddle); this.tv += (-inp.lean * 1.75 - this.tv) * Math.min(1, dt * 4.5); this.h = V.norm(V.rot(this.h, [0, 1, 0], this.tv * dt));
    const T = this.threat(), d = this.z - Wave.shoreZ(this.x), mx = Math.max(0, 4.3 * (1 - Math.exp(Math.min(0, d * .05) / 4.3)) - 1.35), o = {}; Wave.surf(W, this.x, this.z, o);
    if (this.struck(o)) { if (this.dep > .5) this.under = 1; else if (mx > .3 && !this.safe && !this.tum) { this.tum = 1.5; this.rolled = 1; this.events.push('tumble'); } } this.tum = Math.max(0, this.tum - dt); // missed the dive: over and over in the white water, then up again
    this.sound(dt, inp.crouch || this.tum > .7 || this.safe > 0 && T && T.eta < 1.3, this.tum ? Math.min(mx, 1) : mx, -1.45);
    const sp = (this.paddle * (3.9 + .35 * Math.sin(2 * this.stroke)) + Math.min(0, inp.weight) * 1.1) * (this.dep > .5 ? 1.15 : 1); this.v = V.mix(this.v, this.tum ? [this.v[0], 0, sw.c * .8] : V.mul(this.h, sp), Math.min(1, dt * (this.tum ? 6 : 2.2))); this.x += this.v[0] * dt; this.z += this.v[2] * dt;
    this.current(dt);
    const g = Wave.heightAt(W, this.x, this.z), k = Math.exp(-this.dep * .8); this.sy += (g.y - this.sy) * Math.min(1, dt * 9); this.P = [this.x, this.sy * k - this.dep, this.z]; this.rel = V.len(this.v); this.a = 9; this.Y = 0; this.q = 9; this.w = null; this.A = 99; this.barrel *= .95; this.spray = 0; this.u0 = null; this.turn = 0;
  }
  stepSwim(dt, inp) {
    const sw = this.sw, o = {}, W = sw.waves; this.paddle += (inp.paddle - this.paddle) * Math.min(1, dt * 5); this.stroke += dt * (1.6 + 5 * this.paddle);
    const to = [this.bd[0] - this.x, 0, this.bd[1] - this.z], D = Math.hypot(to[0], to[2]); this.bdist = D;
    let yaw = -this.lean * .9 * clamp((D - 2.5) / 3, .15, 1); { const t = V.norm(to), er = Math.atan2(V.cross(this.h, t)[1], V.dot(this.h, t)); yaw += clamp(er * 3, -2.6, 2.6) * this.paddle; } // steering bends his path, but he always makes for the board
    this.h = V.rot(this.h, [0, 1, 0], yaw * dt); const sp = this.paddle * (1.75 + .3 * Math.sin(2 * this.stroke)); this.v = V.mix(this.v, V.mul(this.h, sp), Math.min(1, dt * 2.5));
    if (this.recall || D > 14) { const k = Math.min(D, (this.recall ? 10 : 3) * dt) / D; this.bd[0] -= to[0] * k; this.bd[1] -= to[2] * k; } else if (D > 1) { this.bd[0] -= to[0] / D * .35 * dt; this.bd[1] -= to[2] / D * .35 * dt; }
    const push = (x, z) => { Wave.surf(W, x, z, o); return o.L && o.L.a < -.7 && o.q > -.6 && o.q < 1.4 ? sw.c * .55 : 0; };
    this.x += this.v[0] * dt; this.z += (this.v[2] + push(this.x, this.z)) * dt; this.bd[1] += push(...this.bd) * dt; Wave.surf(W, this.x, this.z, o); this.P = [o.x, o.y, o.z]; this.rel = V.len(this.v); this.a = o.L ? o.L.a : 9; this.Y = o.L ? o.Y : 0; this.q = o.q; this.w = o.w; this.barrel *= .95; this.spray = 0; this.u0 = null; this.follow();
    if (D < 2.2 && this.t > .35) { // within arm's reach of any part of the board, facing any way
       this.x = this.bd[0]; this.z = this.bd[1]; this.h = V.norm([this.bh[0], 0, this.bh[2]]); this.v = [0, 0, 0]; this.bd = this.bh = null; this.events.push('board'); this.toProne(); }
  }
}
if (typeof module !== 'undefined') module.exports = { V, Swell, Surfer, clamp, lerp };
