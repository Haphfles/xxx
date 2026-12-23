/* Frame graph: sky tiles -> FFT -> wake -> geometry -> scene (MSAA) -> spray -> film */
const SKIES = {
  golden: { name: 'Golden hour', el: 9, az: 213, haze: 1.5, cover: .46, dense: .060, cirrus: .95, base: 1150, thick: 1700, exp: 1.0, fog: 1 / 10500, wind: 3.6, grade: [1.05, .995, .93, .22], sat: 1.10, deep: [.0052, .042, .062] },
  midday: { name: 'Trade-wind noon', el: 46, az: 142, haze: .75, cover: .36, dense: .062, cirrus: .5, base: 1000, thick: 1400, exp: 1.0, fog: 1 / 17000, wind: 4.4, grade: [1.0, 1.0, .985, .20], sat: 1.12, deep: [.0050, .062, .092] },
  sunset: { name: 'Last light', el: 2.6, az: 222, haze: 1.9, cover: .44, dense: .055, cirrus: 1.25, base: 1500, thick: 1600, exp: 1.0, fog: 1 / 9000, wind: 3.2, grade: [1.07, .97, .95, .24], sat: 1.12, deep: [.0052, .040, .062] },
  storm: { name: 'Storm light', el: 21, az: 200, haze: 2.4, cover: .86, dense: .07, cirrus: .8, base: 800, thick: 2400, exp: .86, fog: 1 / 6000, wind: 6.4, grade: [.97, 1.0, 1.03, .26], sat: .92, deep: [.0065, .046, .056] },
};
const R = {
  mp: 1.7, NC: 512, ST: 512 + 16, stride: 1, Ls: [211, 47, 11.3], skyTile: 0, skyT: 40, simPrev: [0, 0], burst: 0, frame: 0,
  init(canvas, q) {
    GLX.init(canvas); this.canvas = canvas; this.q = q; if (q === 'low') { this.NC = 400; this.stride = 2; } this.NR = 2700;
    const T = GLX.tex.bind(GLX), d = this;
    d.P = {}; const pr = (n, v, f) => d.P[n] = GLX.prog(n, v, f);
    pr('n3', VS_FULL, FS_NOISE3); pr('foam', VS_FULL, FS_FOAMTEX); pr('sky', VS_FULL, FS_SKY); pr('spec', VS_FULL, FS_SPEC); pr('fft', VS_FULL, FS_FFT); pr('fftout', VS_FULL, FS_FFTOUT); pr('sim', VS_FULL, FS_SIM); pr('geo', VS_FULL, FS_GEO); pr('water', VS_WATER, FS_WATER);
    pr('pupd', VS_FULL, FS_PUPD); pr('part', VS_PART, FS_PART); pr('terr', VS_TERRAIN, FS_TERRAIN); pr('veg', VS_VEG, FS_VEG); pr('prop', VS_PROP, FS_PROP); pr('plane', VS_PLANE, FS_PROP); pr('war', VS_WAR, FS_WAR); pr('bed', VS_BED, FS_BED); pr('life', VS_LIFE, FS_LIFE); pr('rays', VS_FULL, FS_RAYS); pr('drift', VS_DRIFT, FS_DRIFT); pr('puff', VS_PUFF, FS_PUFF); pr('bub', VS_BUB, FS_BUB); pr('skin', VS_SKIN, FS_SKIN); pr('depth', VS_SKIN, FS_DEPTH); pr('board', VS_BOARD, FS_BOARD); pr('bdepth', VS_BOARD, FS_DEPTH);
    pr('dome', `out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,1.,1.);}`, FS_DOME); pr('down', VS_FULL, FS_DOWN); pr('up', VS_FULL, FS_UP); pr('final', VS_FULL, FS_FINAL);
    pr('blur', VS_FULL, `in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;void main(){vec4 c=textureLod(uT,vUv,0.),s=c*.16;float w=.16;for(int i=0;i<12;i++){float a=float(i)*2.39996,r=.7+sqrt(float(i)+.5)*.62;vec4 q=textureLod(uT,vUv+vec2(cos(a)*1.3,sin(a))*r*uPx,0.);float k=.09*exp(-r*r*.16)/(1.+4.*abs(q.a-c.a));s+=q*k;w+=k;}o=s/w;}`);
    pr('copy', VS_FULL, `in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform float uLod;void main(){o=textureLod(uT,vUv,uLod);}`);
  },
  *load() { // generator so the page can show progress
    const T = GLX.tex.bind(GLX), P = this.P; for (const k in P) { P[k].check(); yield 'Compiling water and light'; }
    const n3 = this.n3 = T(128, 128, 'rgba8', { d3: 128, mip: 1, repeat: 1 }), f = gl.createFramebuffer(); GLX.use(P.n3);
    for (let z = 0; z < 128; z++) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, n3.t, 0, z); gl.viewport(0, 0, 128, 128); GLX.set({ uZ: (z + .5) / 128 }); GLX.full(); if (z % 32 == 31) { yield 'Growing clouds'; GLX.use(P.n3); } }
    GLX.mips(n3); this.foam = T(1024, 1024, 'rgba8', { mip: 1, repeat: 1, aniso: 8 }); GLX.target(GLX.fbo([this.foam])); GLX.use(P.foam); GLX.full(); GLX.mips(this.foam); yield 'Whipping up foam';
    this.wt = T(256, 256, 'rgba32f', { layers: 2, data: Wave.data });
    const sw = this.q === 'low' ? 2048 : 4096, sh = sw / 4; this.sky = [0, 1, 2].map(() => { const t = T(sw, sh, 'rgba16f', { mip: 1, repeat: 1, clampT: 1 }); return { t, f: GLX.fbo([t]) }; }); { const t = T(sw, sh, 'rgba16f', { repeat: 1, clampT: 1 }); this.skyRaw = { t, f: GLX.fbo([t]) }; } this.amb = GLX.fbo([T(32, 16, 'rgba32f', { nearest: 1 })]);
    this.pp = [0, 1].map(() => GLX.fbo([T(768, 256, 'rgba32f', { nearest: 1 }), T(768, 256, 'rgba32f', { nearest: 1 })]));
    this.casc = this.Ls.map(() => GLX.fbo([T(256, 256, 'rgba16f', { mip: 1, repeat: 1 }), T(256, 256, 'rgba16f', { mip: 1, repeat: 1, aniso: 8 })])); this.h0 = this.Ls.map(() => null);
    this.sim = [0, 1].map(() => GLX.fbo([T(1024, 1024, 'rgba16f', { repeat: 1 })]));
    this.rows = T(this.NR, 1, 'rgba32f', { nearest: 1 }); this.cols = T(this.NC, 1, 'rgba32f', { nearest: 1 }); this.rowD = new Float32Array(this.NR * 4); this.colD = new Float32Array(this.NC * 4);
    this.geo = GLX.fbo([T(this.NC, this.NR, 'rgba32f', { nearest: 1 }), T(this.NC, this.NR, 'rgba16f', { nearest: 1 }), T(this.NC, this.NR, 'rgba16f', { nearest: 1 })]);
    { // the sea: one tile of 16 x 16 cells, repeated at the places worked out each frame
      const I = []; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const a = j * 17 + i; I.push(a, a + 17, a + 1, a + 17, a + 1, a + 18); } this.tileO = new Float32Array(Math.ceil(this.NC / 16) * Math.ceil(this.NR / 16) * 2);
      this.tileV = gl.createVertexArray(); gl.bindVertexArray(this.tileV); this.tileB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.tileB); gl.bufferData(gl.ARRAY_BUFFER, this.tileO.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); gl.bindVertexArray(null);
    }
    this.part = [0, 1].map(() => GLX.fbo([T(256, 160, 'rgba32f', { nearest: 1 }), T(256, 160, 'rgba32f', { nearest: 1 })])); for (const p of this.part) { GLX.target(p); gl.clearBufferfv(gl.COLOR, 0, [0, -9, 0, 2]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 1]); }
    this.shT = T(1024, 1024, 'depth', { compare: 1 }); this.shF = GLX.fbo([], this.shT); yield 'Raising the coastline';
    let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    this.terr = Coast.terrain(); yield 'Planting palms'; this.palms = Coast.palms(rnd); this.trees = Coast.trees(rnd); this.props = Coast.props(rnd); War.init(); yield 'Stocking the reef'; Life.init(); yield 'Feeding the shark'; Drift.init(); yield 'Combing the cat'; this.body = Body.build(); yield 'Waxing the boards'; Boards.init(); yield 'Waxing the boards';
    this.resize();
  },
  setSky(key) {
    const S = this.S = SKIES[key], e = S.el * Math.PI / 180, a = S.az * Math.PI / 180; this.sun = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; this.skyKey = key; { const k = 1 / 1.333, x = this.sun[0] * k, z = this.sun[2] * k; this.sunW = [x, Math.sqrt(1 - x * x - z * z), z]; }
    // sunlight reaching sea level through the same atmosphere the sky uses
    const RE = 6371e3, RA = 6461e3, o = [0, RE + 40, 0], b = V.dot(o, this.sun), t = -b + Math.sqrt(b * b - V.dot(o, o) + RA * RA), n = 200, od = [0, 0, 0];
    for (let i = 0; i < n; i++) { const f0 = (i / n) ** 2, f1_ = ((i + 1) / n) ** 2, m = (f0 + f1_) / 2 * t, s = (f1_ - f0) * t, h = V.len(V.add(o, this.sun, m)) - RE; od[0] += Math.exp(-h / 8000) * s; od[1] += Math.exp(-h / 1300) * s; od[2] += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * s; }
    const BM = 4.4e-6 * S.haze * 1.1; this.sunE = [5.8, 13.3, 33.1].map((r, i) => 22 * Math.exp(-(r * 1e-6 * od[0] + BM * od[1] + [.65, 1.88, .085][i] * 1e-6 * od[2])));
    if (key === 'storm') this.sunE = V.mul(this.sunE, .55);
    this.Ls.forEach((L, i) => { const d = this.spectrum(L, i, S.wind); if (this.h0[i]) this.h0[i].free(); this.h0[i] = GLX.tex(256, 256, 'rgba32f', { nearest: 1, data: d }); });
  },
  spectrum(L, idx, U) {
    let sd = 1234 + idx * 77; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, ga = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2831853 * rnd());
    const N = 256, H = new Float32Array(N * N * 2), out = new Float32Array(N * N * 4), dk = 2 * Math.PI / L, kp = 9.81 / (U * 1.25) ** 2, lo = idx === 0 ? 0 : 2 * Math.PI / this.Ls[idx] * 4, hi = idx === 2 ? 1e9 : 2 * Math.PI / this.Ls[idx + 1] * 4;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const kx = (i < N / 2 ? i : i - N) * dk, kz = (j < N / 2 ? j : j - N) * dk, k = Math.hypot(kx, kz), o = (j * N + i) * 2; const a = ga(), b = ga(); if (k < 1e-6 || k < lo || k >= hi) continue;
      const cs = (kz * .93 + kx * .37) / k, D = (.35 + 1.3 * cs * cs) * (cs > 0 ? 1.25 : .75) / (2 * Math.PI), S = .0081 / (2 * k ** 4) * Math.exp(-1.25 * (kp / k) ** 2) * D * Math.exp(-((k / 260) ** 2)) * (idx === 2 ? 1.5 : 1), A = Math.sqrt(S * dk * dk / 2) * .7071 * 1.15; H[o] = a * A; H[o + 1] = b * A; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i), m = ((N - j) % N) * N + (N - i) % N; out[o * 4] = H[o * 2]; out[o * 4 + 1] = H[o * 2 + 1]; out[o * 4 + 2] = H[m * 2]; out[o * 4 + 3] = -H[m * 2 + 1]; }
    return out;
  },
  skyStep(n) { // render n tiles of the next panorama; crossfade while it builds
    const S = this.S, TX = 32, TY = 16, N = this.skyRaw, quick = n > 1; GLX.target(N.f); GLX.use(this.P.sky, { uSun: this.sun, uHaze: S.haze, uN3: this.n3, uCT: this.skyT, uCover: S.cover, uDense: S.dense, uCirrus: S.cirrus, uBase: S.base, uThick: S.thick }); gl.enable(gl.SCISSOR_TEST);
    const w = N.t.w / TX, h = N.t.h / TY; for (n *= quick ? 2 : 1; n > 0 && this.skyTile < TX * TY; n--, this.skyTile++) { const k = this.skyTile; gl.scissor((k % TX) * w, Math.floor(k / TX) * h, w, h); GLX.full(); }
    // the softening pass is spread over 16 frames too, so finishing a sky never costs one long frame
    if (n > 0 && this.skyTile >= TX * TY) { const D = this.sky[2], bh = N.t.h / 16; GLX.target(D.f); GLX.use(this.P.blur, { uT: N.t, uPx: [1 / N.t.w, 1 / N.t.h] }); for (; n > 0 && this.skyTile < this.ST; n--, this.skyTile++) { gl.scissor(0, (this.skyTile - TX * TY) * bh, N.t.w, bh); GLX.full(); } }
    gl.disable(gl.SCISSOR_TEST);
    if (this.skyTile >= this.ST) { const D = this.sky[2]; GLX.mips(D.t); this.sky = [this.sky[1], this.sky[2], this.sky[0]]; this.skyTile = 0; this.skyT += 8.6; this.measure(quick); return true; }
  },
  measure(now) { // average sky light, for ambient colour and exposure. In play it is read back without waiting for the GPU
    GLX.target(this.amb); GLX.use(this.P.copy, { uT: this.sky[1].t, uLod: Math.log2(this.sky[1].t.w / 32) }); GLX.full(); const b = new Float32Array(32 * 16 * 4); if (now) { gl.readPixels(0, 0, 32, 16, gl.RGBA, gl.FLOAT, b); this.light(b, true); return; }
    if (this.fence) return; this.pbo = this.pbo || gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, b.byteLength, gl.STREAM_READ); gl.readPixels(0, 0, 32, 16, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  },
  settle(dt) {
    if (this.fence) { const r = gl.clientWaitSync(this.fence, 0, 0); if (r === gl.ALREADY_SIGNALED || r === gl.CONDITION_SATISFIED) { gl.deleteSync(this.fence); this.fence = null; const b = new Float32Array(2048); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, b); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.light(b, false); } }
    const T = this.lightT; if (T) { const k = 1 - Math.exp(-dt * .6); this.uAmb = V.mix(this.uAmb, T.a, k); this.uAmbLo = V.mix(this.uAmbLo, T.lo, k); this.exposure += (T.e - this.exposure) * k; }
  },
  light(b, now) {
    let s = [0, 0, 0], w = 0, sc = 0, sw = 0; for (let j = 0; j < 16; j++) for (let i = 0; i < 32; i++) { const v = (j + .5) / 16, e = v * v * Math.PI / 2, dv = v * Math.cos(e), q = dv * Math.sin(e), o = (j * 32 + i) * 4; for (let c = 0; c < 3; c++) s[c] += b[o + c] * q; w += q; }
    const a = s.map(x => x / w), E = this.sunE, lo = [0, 1, 2].map(i => (a[i] * .5 + E[i] * Math.max(this.sun[1], .05) / 3.14 * .5) * [.16, .22, .25][i] + a[i] * .12);
    const lf = [0, 1, 2].reduce((q, i) => q + [.25, .65, .1][i] * (E[i] * .42 / 3.14 + a[i]), 0) * .9; const e = .92 / lf * this.S.exp; this.lightT = { a, lo, e }; if (now) { this.uAmb = a; this.uAmbLo = lo; this.exposure = e; }
  },
  buildSkyNow() { this.skyTile = 0; },
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, Math.sqrt(this.mp * 1e6 / Math.max(1, innerWidth * innerHeight))), w = Math.max(320, Math.round(innerWidth * dpr)), h = Math.max(200, Math.round(innerHeight * dpr)); if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h;
    if (this.ms) { gl.deleteFramebuffer(this.ms); gl.deleteRenderbuffer(this.rc); gl.deleteRenderbuffer(this.rd); this.hdr.tex[0].free(); this.dep.tex; this.depT.free(); gl.deleteFramebuffer(this.hdr.f); gl.deleteFramebuffer(this.dep.f); for (const b of this.bloom) { b.tex[0].free(); gl.deleteFramebuffer(b.f); } }
    const sm = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); this.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); this.rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sm, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rc);
    this.rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sm, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rd);
    this.depT = GLX.tex(w, h, 'depth', { nearest: 1 }); this.hdr = GLX.fbo([GLX.tex(w, h, 'rgba16f')]); this.dep = GLX.fbo([], this.depT);
    this.bloom = []; let bw = w >> 1, bh = h >> 1; for (let i = 0; i < 6 && Math.min(bw, bh) > 6; i++) { this.bloom.push(GLX.fbo([GLX.tex(bw, bh, 'rgba16f')])); bw >>= 1; bh >>= 1; }
  },
  ocean(t) {
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    GLX.target(this.pp[0]); GLX.use(this.P.spec, { uH0: this.h0[0], uH1: this.h0[1], uH2: this.h0[2], uTime: t, uLs: this.Ls }); GLX.full(); let s = 0; GLX.use(this.P.fft);
    for (const dir of [0, 1]) for (let ns = 1; ns < 256; ns *= 4) { GLX.target(this.pp[1 - s]); GLX.set({ uA: this.pp[s].tex[0], uB: this.pp[s].tex[1], uNs: ns, uDir: dir }); GLX.full(); s = 1 - s; }
    this.casc.forEach((c, i) => { GLX.target(c); GLX.use(this.P.fftout, { uA: this.pp[s].tex[0], uB: this.pp[s].tex[1], uOx: i * 256 }); GLX.full(); if (i < 2) GLX.mips(c.tex[0]); GLX.mips(c.tex[1]); });
  },
  grid(sw, cx) {
    const r = this.rowD, NR = this.NR, st = this.stride; let n = 0, last = -1e9; const put = (z, i, s, q) => { if (z <= last + 1e-4 || n >= NR) return; last = z; r[n * 4] = z; r[n * 4 + 1] = i; r[n * 4 + 2] = s; r[n * 4 + 3] = q; n++; };
    const ws = sw.waves.slice(0, 8), far = ws[ws.length - 1].zc - 9 * ws[ws.length - 1].H, NF = 150; for (let k = 0; k < NF; k++) { const u = 1 - k / NF; put(far - 1.3 * (Math.exp(u * 8.9) - 1), 0, 0, 0); }
    for (let k = ws.length - 1; k >= 0; k--) { const w = ws[k], z0 = w.zc - 9 * w.H; const g = z0 - last; if (g > 1) { const m = Math.min(70, Math.ceil(g / .9)), a = last; for (let i = 1; i < m; i++) put(a + g * i / m, 0, 0, 0); } const dz = Math.abs(w.zc - this.fz), sk = dz > 150 ? Math.max(3, st) : dz > 42 ? 2 : st; for (let i = 0; i < 256; i += sk) put(w.zc + Wave.Q[i] * w.H, k + 1, i / 255, Wave.Q[i]); }
    for (let z = last + .8; z < 58 + Wave.coast; z += clamp(Math.abs(z - this.fz) * .02, .8, 2.2)) put(z, 0, 0, 0); this.nr = n; for (let k = n; k < NR; k++) { r[k * 4] = last + k - n; r[k * 4 + 1] = 0; }
    gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, this.rows.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NR, 1, gl.RGBA, gl.FLOAT, r);
    const c = this.colD, NC = this.NC, kk = 6.9, D = 5200, sh = Math.sinh(kk); for (let i = 0; i < NC; i++) c[i * 4] = cx + D * Math.sinh(kk * (i / (NC - 1) * 2 - 1)) / sh; gl.bindTexture(gl.TEXTURE_2D, this.cols.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NC, 1, gl.RGBA, gl.FLOAT, c);
    const a = this.w0 = new Float32Array(32), b = this.w1 = new Float32Array(32); ws.forEach((w, i) => { a.set([w.zc, w.H, w.x0, w.hollow], i * 4); b.set([w.Rl, w.Rr, w.amp, w.seed], i * 4); }); this.nw = ws.length;
  },
  // tiles of sea that can be in view, nearest rows first so hidden water is never shaded
  tiles(vp, cam, I0, I1, J0, J1, H) {
    const c = this.colD, q = this.rowD, o = this.tileO, m = 10 + 3 * H, y0 = -4 - H, y1 = 4 + 2 * H, pl = [], b = x => -46 * (1 - Math.exp(-x * x / 90000)); for (const [r, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]]) { const p = [0, 1, 2, 3].map(k => vp[k * 4 + 3] + s * vp[k * 4 + r]); p[3] += Math.max(p[1] * y0, p[1] * y1); pl.push(p); }
    const a0 = I0 >> 4, a1 = Math.max(0, I1 - 1) >> 4, b0 = J0 >> 4, b1 = Math.max(0, J1 - 1) >> 4, back = cam.f[2] < 0; let n = 0;
    for (let k = 0; k <= b1 - b0; k++) { const j = (back ? b1 - k : b0 + k) * 16, z0 = q[j * 4] - m - 2.5, z1 = q[Math.min(this.nr - 1, j + 16) * 4] + m + 2.5;
      for (let a = a0; a <= a1; a++) { const i = a * 16, x0 = c[i * 4], x1 = c[Math.min(this.NC - 1, i + 16) * 4], e0 = b(x0), e1 = b(x1), lo = z0 + Math.min(e0, e1), hi = z1 + (x0 <= 0 && x1 >= 0 ? 0 : Math.max(e0, e1)); let ok = true;
        for (const p of pl) if (Math.max(p[0] * (x0 - m), p[0] * (x1 + m)) + Math.max(p[2] * lo, p[2] * hi) + p[3] < 0) { ok = false; break; } if (ok) { o[n * 2] = i; o[n * 2 + 1] = j; n++; } } }
    gl.bindVertexArray(this.tileV); gl.bindBuffer(gl.ARRAY_BUFFER, this.tileB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o, 0, n * 2); return this.drawn = n;
  },
  /* s: {swell, cam:{p,f,u,fov}, time, dt, board:{...}, bones, spray, fade, ...} */
  render(s) {
    const S = this.S, P = this.P, cam = s.cam, dt = Math.min(s.dt, .05), asp = this.w / this.h; this.frame++; this.resize();
    const near = .12, far = 12000, vp = M4.mul(M4.persp(cam.fov, asp, near, far), M4.look(cam.p, cam.f, cam.u)); G.uniforms = {};
    this.settle(dt); this.skyStep(s.skyTiles || 1); this.ocean(s.time); this.fz = s.focus[2]; this.grid(s.swell, s.focus[0]);
    const cen = [Math.round(s.boardU[0] * 4) / 4, Math.round(s.boardU[1] * 4) / 4], SZ = 96; const Lz = this.Ls;
    { const a = this.sim[this.frame & 1], b = this.sim[1 - (this.frame & 1)]; const st = s.dt > 0 ? 1 : 0; if (st) { GLX.target(b); GLX.use(P.sim, { uS: a.tex[0], uCen: cen, uPrev: this.simPrev, uSize: SZ, uDt: dt, uSegA: [...(this.segPrev || s.boardU), .34, s.wake.push], uSegB: [...s.boardU, s.wake.r, s.wake.foam], uImpR: s.wake.hand && !(s.wake.burst > 0) ? 16 : .5, uImp: [...(s.wake.hand && !(s.wake.burst > 0) ? s.wake.hand.p : s.boardU), s.wake.burst || (s.wake.hand ? s.wake.hand.k : 0), .17 * Math.min(1, (dt * 60) ** 2)] }); GLX.full(); this.simT = b.tex[0]; this.simPrev = cen; } else { this.frame--; this.simT = this.simT || a.tex[0]; } this.segPrev = [...s.boardU]; }
    G.uniforms = { uCoast: Wave.coast, uTime: s.time, uCam: cam.p, uSun: this.sun, uSunE: this.sunE, uAmb: this.uAmb, uAmbLo: this.uAmbLo, uFog: S.fog, uN3: this.n3, uSkyA: this.sky[0].t, uSkyB: this.sky[1].t, uSkyMix: Math.min(1, this.skyTile / 512), uWT: this.wt, uW0: this.w0, uW1: this.w1, uNW: this.nw, uC: s.swell.c, uL0: Lz[0], uL1: Lz[1], uL2: Lz[2], uSize: SZ, uCen: cen, uSim: this.simT, uRows: this.rows, uCols: this.cols, uBoard: [...s.boardU, 0], uShadow: this.shT, ...War.uniforms(), ...Drift.uniforms(), uUnder: s.under ? 1 : 0, uSunW: this.sunW };
    // only the part of the sea inside the view is built and drawn
    let I0 = this.NC, I1 = 0, J0 = this.nr, J1 = 0; { const r = V.norm(V.cross(cam.f, cam.u)), up = V.cross(r, cam.f), tv = Math.tan(cam.fov / 2) * 1.04, th = tv * asp; let x0 = cam.p[0], x1 = x0, z0 = cam.p[2], z1 = z0; for (const a of [-1, 1]) for (const b of [-1, 1]) { const d = V.add(V.add(cam.f, r, a * th), up, b * tv), x = cam.p[0] + d[0] * 1e4, z = cam.p[2] + d[2] * 1e4; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const m = 10 + 3 * s.swell.H, c = this.colD, q = this.rowD; for (let i = 0; i < this.NC; i++) { const x = c[i * 4]; if (x > x0 - m && x < x1 + m) { I0 = Math.min(I0, i); I1 = i; } } for (let j = 0; j < this.nr; j++) { const z = q[j * 4]; if (z > z0 - m - 6 && z < z1 + m + 52) { J0 = Math.min(J0, j); J1 = j; } } I0 = Math.max(0, I0 - 2) & ~15; J0 = Math.max(0, J0 - 2) & ~15; I1 = Math.min(this.NC - 1, (I1 + 17) & ~15); J1 = Math.min(this.nr - 1, (J1 + 17) & ~15); } // whole tiles, or their edges would show points left over from another view
    GLX.target(this.geo); gl.viewport(0, 0, this.NC, this.nr); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, I0 - 1), Math.max(0, J0 - 1), I1 - I0 + 3, J1 - J0 + 3); GLX.use(P.geo, { uD0: this.casc[0].tex[0], uD1: this.casc[1].tex[0] }); GLX.full(); gl.disable(gl.SCISSOR_TEST);
    // surfer shadow map
    const L = this.sun, sm = M4.mul(M4.ortho(2.4, 2.4, .1, 24), M4.look(V.add(s.bodyC, L, 12), V.mul(L, -1), [0, 1, .01])); G.uniforms.uShM = sm; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); GLX.target(this.shF); gl.clear(gl.DEPTH_BUFFER_BIT); if (s.bones) { GLX.use(P.depth, { uVP: sm, uBones: s.bones }); this.body.draw(); GLX.use(P.bdepth, { uVP: sm, uM: s.bones.subarray(208, 224) }); s.boardM.draw(); }
    // --- main pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (s.bones) { GLX.use(P.skin, { uVP: vp, uBones: s.bones, uTint: s.tint, uTube: s.tube, uShells: this.mp < 1 ? 9 : 17 }); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (s.under && s.wet) gl.depthRange(0, .99); /* floating: from below, the surface must not cut his head off */ this.body.draw(this.mp < 1 ? 10 : 18); gl.depthRange(0, 1); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
    if (s.bones || s.show) { GLX.use(P.board, { uVP: vp, uM: s.show ? s.show.m : s.bones.subarray(208, 224), uTint: s.tint, uTube: s.tube, uLock: s.show && s.show.lock ? 1 : 0 }); if (s.show) gl.depthRange(0, .01); else if (s.under && s.wet) gl.depthRange(0, .99); (s.show ? s.show.mesh : s.boardM).draw(); gl.depthRange(0, 1); }
    GLX.use(P.water, { uVP: vp, uNC: this.NC, uNR: this.nr, uG0: this.geo.tex[0], uG1: this.geo.tex[1], uG2: this.geo.tex[2], uS0: this.casc[0].tex[1], uS1: this.casc[1].tex[1], uS2: this.casc[2].tex[1], uFoamT: this.foam, uDeep: S.deep, uBoardP: s.boardP, uBoardF: s.boardF }); if (I1 > I0 && J1 > J0) { const n = this.tiles(vp, cam, I0, I1, J0, J1, Math.max(...s.swell.waves.map(w => w.H))); if (n) gl.drawElementsInstanced(gl.TRIANGLES, 1536, gl.UNSIGNED_SHORT, 0, n); }
    const cv = M4.mul(vp, M4.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, Wave.coast])), cc = [cam.p[0], cam.p[1], cam.p[2] - Wave.coast]; // land is drawn in its own frame
    GLX.use(P.terr, { uVP: cv, uCam: cc }); this.terr.draw(); GLX.use(P.prop, { uVP: cv, uCam: cc }); this.props.draw(); GLX.use(P.veg, { uVP: cv, uCam: cc }); this.trees.draw(0, cv); this.palms.draw(0, cv); if (Drift.eden) { GLX.set({ uVP: cv, uCam: cc }); Eden.crown.draw(0, cv); } if (s.under) Life.solid(P, vp, this.foam); else if (!Drift.eden) War.solid(P, cv, cc);
    Drift.solid(P, vp, this.foam); GLX.use(P.dome, { uIVP: M4.inv(vp) }); gl.depthMask(false); GLX.full();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdr.f); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.dep.f); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);
    // --- spray
    const pa = this.part[this.pi = (this.pi || 0)], pb = this.part[1 - this.pi]; if (s.dt > 0) { GLX.target(pb); GLX.use(P.pupd, { uPos: pa.tex[0], uVel: pa.tex[1], uDt: dt, uWind: 5.5, uFrame: this.frame, uFocus: s.focus, uSprP: [...s.spray.p, s.spray.k], uSprV: [...s.spray.v, 0], uSprF: s.spray.f, uBurst: s.spray.burst || 0 }); GLX.full(); this.pi = 1 - this.pi; } const pc = this.part[this.pi];
    GLX.target(this.hdr); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const rt = V.norm(V.cross(cam.f, cam.u)); if (s.under) Life.glow(P, vp, cam.p, this.depT, [near, far], this.foam, rt, V.cross(rt, cam.f)); else { if (!Drift.eden) War.smoke(P, cv, cc, this.depT, [near, far], this.mp < 1); Drift.puffs(P, vp, this.depT, cam.p, rt, V.cross(rt, cam.f)); } GLX.use(P.part, { uVP: vp, uPos: pc.tex[0], uVel: pc.tex[1], uCamR: rt, uCamU: V.cross(rt, cam.f), uDepth: this.depT, uNF: [near, far] }); gl.bindVertexArray(GLX.vao); if (!s.under) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 256 * 160); gl.disable(gl.BLEND);
    // --- film
    let src = this.hdr; this.bloom.forEach((b, i) => { GLX.target(b); GLX.use(P.down, { uT: src.tex[0], uPx: [1 / src.w, 1 / src.h], uFirst: i === 0 ? 1 : 0 }); GLX.full(); src = b; }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = this.bloom.length - 1; i > 0; i--) { GLX.target(this.bloom[i - 1]); GLX.use(P.up, { uT: this.bloom[i].tex[0], uPx: [1 / this.bloom[i].w, 1 / this.bloom[i].h], uK: .9 }); GLX.full(); } gl.disable(gl.BLEND);
    const sp = V.add(cam.p, this.sun, 1000), c = [0, 1, 2, 3].map(r => vp[r] * sp[0] + vp[4 + r] * sp[1] + vp[8 + r] * sp[2] + vp[12 + r]), ss_ = [c[0] / c[3] * .5 + .5, c[1] / c[3] * .5 + .5], vis = c[3] > 0 ? Math.max(0, 1 - Math.max(0, Math.hypot(ss_[0] - .5, ss_[1] - .5) - .5) * 2) : 0;
    GLX.target(null); gl.viewport(0, 0, this.w, this.h); GLX.use(P.final, { uT: this.hdr.tex[0], uB: this.bloom[0].tex[0], uExp: this.exposure * (s.exp || 1) * (1 - .34 * Math.max(0, V.dot(cam.f, this.sun)) ** 3), uAspect: asp, uFade: s.fade, uWhite: s.white || 0, uSat: S.sat, uPx: [1 / this.w, 1 / this.h], uSunS: ss_, uShaft: s.under ? 0 : vis * .28, uGrade: S.grade, uDrops: s.under ? 0 : s.drops || 0 }); GLX.full();
  }
};
