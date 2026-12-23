/* Breaking-wave model.
   A wave is a family of 2D cross-sections indexed by s (along the surface, back -> front)
   and a (distance ahead of the curl, in wave heights; negative = already broken).
   Two families are baked: plunging (barrels) and spilling (mushy). The very same table is
   sampled by the GPU for rendering and by the CPU for surf physics, so what you see is what you ride. */
const Wave = (() => {
  const NS = 256, NA = 256, A_LO = Math.asinh(28 / 2), A_HI = Math.asinh(12 / 2);
  const QMIN = -9, QMAX = 6;
  const vOfA = a => (Math.asinh(a / 2) + A_LO) / (A_LO + A_HI);
  const aOfV = v => 2 * Math.sinh(v * (A_LO + A_HI) - A_LO);
  const back = (s = 1) => [[-9, 0], [-6, .06 * s], [-3.7, .27 * s], [-2.1, .6 * s]];

  // control points: [z, y] in wave heights, z positive toward shore
  const plunge = {
    '1.7': [...back(1), [-1.05, .87], [-.45, .98], [-.12, 1], [.03, .985], [.11, .955], [.155, .915], [.17, .865], [.175, .8], [.19, .71], [.23, .58], [.32, .41], [.5, .225], [.9, .06], [1.65, -.02], [3, -.02], [6, 0]],
    '0.9': [...back(1), [-1.03, .87], [-.42, .98], [-.06, 1.01], [.17, .985], [.33, .915], [.43, .81], [.385, .80], [.32, .80], [.22, .745], [.14, .60], [.16, .39], [.32, .185], [.75, .03], [1.6, -.035], [3, -.02], [6, 0]],
    '0.2': [...back(.98), [-1.0, .85], [-.4, .965], [0, 1.0], [.33, .955], [.62, .80], [.80, .56], [.70, .62], [.55, .715], [.35, .755], [.11, .65], [.03, .42], [.12, .19], [.5, .015], [1.5, -.045], [3, -.02], [6, 0]],
    '-0.9': [...back(.95), [-1.0, .81], [-.4, .93], [.05, .97], [.5, .89], [.95, .58], [1.24, .02], [1.07, .30], [.83, .56], [.5, .735], [.13, .70], [-.06, .45], [-.01, .2], [.32, .015], [1.45, -.05], [3, -.02], [6, 0]],
    '-2.6': [...back(.88), [-1.0, .73], [-.38, .855], [.13, .9], [.62, .83], [1.1, .54], [1.44, -.03], [1.22, .2], [.97, .44], [.62, .61], [.24, .57], [.04, .36], [.09, .16], [.42, .0], [1.6, -.06], [3, -.02], [6, 0]],
    '-4.8': [...back(.75), [-1.05, .57], [-.4, .69], [.2, .745], [.75, .69], [1.28, .44], [1.68, -.05], [1.42, .06], [1.12, .2], [.8, .29], [.5, .27], [.35, .15], [.45, .03], [.85, -.06], [1.95, -.07], [3.2, -.02], [6, 0]],
  };
  const spill = {
    '1.7': [...back(1), [-1.05, .86], [-.45, .97], [-.1, .99], [.08, .965], [.19, .92], [.27, .86], [.3, .81], [.325, .755], [.36, .67], [.42, .55], [.53, .39], [.74, .21], [1.15, .06], [1.9, -.02], [3.1, -.02], [6, 0]],
    '0.9': [...back(1), [-1.03, .86], [-.42, .965], [-.05, .99], [.16, .95], [.31, .87], [.41, .765], [.42, .735], [.425, .70], [.44, .63], [.48, .52], [.57, .37], [.76, .2], [1.15, .055], [1.9, -.02], [3.1, -.02], [6, 0]],
    '0.2': [...back(.97), [-1.0, .83], [-.4, .93], [.02, .96], [.3, .89], [.52, .74], [.67, .53], [.665, .50], [.655, .47], [.65, .43], [.655, .36], [.70, .27], [.84, .15], [1.18, .045], [1.9, -.025], [3.1, -.02], [6, 0]],
    '-0.9': [...back(.92), [-1.0, .77], [-.4, .875], [.08, .905], [.46, .82], [.8, .57], [1.02, .19], [.98, .2], [.93, .21], [.88, .21], [.83, .19], [.82, .14], [.92, .08], [1.22, .02], [1.9, -.035], [3.1, -.02], [6, 0]],
    '-2.6': [...back(.84), [-1.0, .68], [-.4, .79], [.12, .83], [.58, .755], [1.02, .5], [1.35, .0], [1.22, .05], [1.05, .1], [.88, .12], [.75, .1], [.72, .05], [.85, .0], [1.2, -.03], [1.9, -.05], [3.1, -.02], [6, 0]],
    '-4.8': null,
  };
  const bore = (h, r) => [...back(h * .95), [-1.1, .74 * h], [-.45, .92 * h], [.18, 1.0 * h], [.78, .92 * h], [1.35, .58 * h], [1.78 + r, -.05], [1.55 + r * .8, -.01], [1.3, .06 * h], [1.05, .1 * h], [.8, .1 * h], [.7, .05 * h], [.8, 0], [1.15, -.05], [2.2, -.06], [3.4, -.02], [6, 0]];
  spill['-4.8'] = plunge['-4.8'];
  for (const f of [plunge, spill]) { f['-9'] = bore(.56, 0); f['-16'] = bore(.42, .05); f['-28'] = bore(.27, .1); }

  // smooth monotone-ish cubic through non-uniform knots
  function hermite(xs, ys, x) {
    const n = xs.length; let i = 0;
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    while (x > xs[i + 1]) i++;
    const d = j => (ys[j + 1] - ys[j]) / (xs[j + 1] - xs[j]);
    const tan = j => {
      if (j <= 0) return d(0); if (j >= n - 1) return d(n - 2);
      const h0 = xs[j] - xs[j - 1], h1 = xs[j + 1] - xs[j];
      return (d(j - 1) * h1 + d(j) * h0) / (h0 + h1);
    };
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return ys[i] * (2 * t3 - 3 * t2 + 1) + ys[i + 1] * (3 * t2 - 2 * t3) + h * (tan(i) * (t3 - 2 * t2 + t) + tan(i + 1) * (t3 - t2));
  }

  // arc-length parametrisation from the pitching profile
  const ref = plunge['0.9'], K = ref.length, arc = [0];
  for (let k = 1; k < K; k++) arc[k] = arc[k - 1] + Math.hypot(ref[k][0] - ref[k - 1][0], ref[k][1] - ref[k - 1][1]);
  const Qk = arc.map(l => QMIN + (QMAX - QMIN) * l / arc[K - 1]);
  // vertex density: plenty of rows on the lip and face
  const sk = [0];
  for (let k = 1; k < K; k++) {
    const w = k <= 3 ? .34 : k <= 5 ? .8 : k <= 16 ? 2.3 : k == 17 ? 1.0 : .4;
    sk[k] = sk[k - 1] + Math.max(.045, (arc[k] - arc[k - 1])) * w + .06;
  }
  for (let k = 0; k < K; k++) sk[k] /= sk[K - 1];
  const Q = new Float32Array(NS);
  for (let i = 0; i < NS; i++) Q[i] = hermite(sk, Qk, i / (NS - 1));
  for (let i = 1; i < NS; i++) if (Q[i] <= Q[i - 1]) Q[i] = Q[i - 1] + 1e-4;

  // unbroken swell: symmetrical far out, steepening as it nears the peak
  const swell = (h, wb, wf, lean) => Qk.map((q, k) => {
    const c = Qk[6], z0 = q - c * Math.exp(-(((q - c) / 3.2) ** 2));
    const u = z0 / (z0 < 0 ? wb : wf);
    let y = h / Math.cosh(u) ** 2;
    const edge = Math.min(1, (z0 + 9) / 3, (6 - z0) / 2.5); y *= Math.max(0, edge);
    if (z0 > 1.2) y -= .02 * Math.exp(-(((z0 - 2.6) / 1.2) ** 2));
    return [z0 + lean * y * y, y];
  });
  for (const f of [plunge, spill]) {
    f['12'] = swell(.72, 3.0, 2.3, 0);
    f['7'] = swell(.86, 2.7, 1.55, .02);
    f['3.6'] = swell(.97, 2.45, .98, .08);
  }

  function bake(fam) {
    const as = Object.keys(fam).map(Number).sort((x, y) => x - y);
    const vs = as.map(vOfA), keys = as.map(a => fam[String(a)] || fam[a.toFixed(1)]);
    const T = new Float32Array(NS * NA * 4);
    for (let j = 0; j < NA; j++) {
      const v = j / (NA - 1), P = [];
      for (let k = 0; k < K; k++) P.push([hermite(vs, keys.map(q => q[k][0]), v), hermite(vs, keys.map(q => q[k][1]), v)]);
      const zs = P.map(p => p[0]), ys = P.map(p => p[1]);
      for (let i = 0; i < NS; i++) {
        const s = i / (NS - 1), o = (j * NS + i) * 4;
        T[o] = hermite(sk, zs, s); T[o + 1] = hermite(sk, ys, s);
      }
    }
    // light smoothing in s removes control-point kinks
    for (let j = 0; j < NA; j++) for (let pass = 0; pass < 3; pass++) for (let c = 0; c < 2; c++) {
      let prev = T[(j * NS) * 4 + c];
      for (let i = 1; i < NS - 1; i++) { const o = (j * NS + i) * 4 + c, cur = T[o]; T[o] = .25 * prev + .5 * cur + .25 * T[o + 4]; prev = cur; }
    }
    // thickness (how much water light crosses) and sky visibility, on a coarse grid then upsampled
    const si = 4, sj = 4, ni = NS / si, nj = NA / sj, th = new Float32Array(ni * nj), ao = new Float32Array(ni * nj);
    for (let j = 0; j < nj; j++) {
      const row = Math.min(NA - 1, j * sj + 1), X = [], Y = [];
      for (let i = 0; i < NS; i += 3) { X.push(T[(row * NS + i) * 4]); Y.push(T[(row * NS + i) * 4 + 1]); }
      const hit = (px, py, dx, dy, max) => {
        let best = max;
        for (let i = 0; i < X.length - 1; i++) {
          const ex = X[i + 1] - X[i], ey = Y[i + 1] - Y[i], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
          const rx = X[i] - px, ry = Y[i] - py, t = (rx * ey - ry * ex) / den, u = (rx * dy - ry * dx) / den;
          if (t > .012 && t < best && u >= 0 && u <= 1) best = t;
        } return best;
      };
      for (let i = 0; i < ni; i++) {
        const c = Math.min(NS - 2, Math.max(1, i * si + 1)), o = (row * NS + c) * 4;
        const tx = T[o + 4] - T[o - 4], ty = T[o + 5] - T[o - 3], l = Math.hypot(tx, ty) || 1;
        const nx = -ty / l, ny = tx / l, px = T[o] + nx * .006, py = T[o + 1] + ny * .006;
        // average thickness over a small inward cone
        let tt = 0; for (const r of [-.5, 0, .5]) tt += hit(T[o] - nx * .006, T[o + 1] - ny * .006, -nx * Math.cos(r) + ny * Math.sin(r), -ny * Math.cos(r) - nx * Math.sin(r), 4);
        th[j * ni + i] = tt / 3;
        let sum = 0, wt = 0;
        for (let r = -7; r <= 7; r++) {
          const g = r / 7.5 * Math.PI / 2, dx = nx * Math.cos(g) - ny * Math.sin(g), dy = ny * Math.cos(g) + nx * Math.sin(g), w = Math.cos(g);
          wt += w; if (dy > -.02 && hit(px, py, dx, dy, 30) >= 30) sum += w;
        }
        ao[j * ni + i] = sum / wt;
      }
    }
    const samp = (A, x, y) => {
      x = Math.max(0, Math.min(ni - 1.001, x)); y = Math.max(0, Math.min(nj - 1.001, y)); const i = x | 0, j = y | 0, f = x - i, g = y - j;
      return (A[j * ni + i] * (1 - f) + A[j * ni + i + 1] * f) * (1 - g) + (A[(j + 1) * ni + i] * (1 - f) + A[(j + 1) * ni + i + 1] * f) * g;
    };
    for (let j = 0; j < NA; j++) for (let i = 0; i < NS; i++) {
      const o = (j * NS + i) * 4; T[o + 2] = samp(th, i / si, j / sj); T[o + 3] = samp(ao, i / si, j / sj);
    }
    return T;
  }
  const tables = [bake(plunge), bake(spill)];
  // stacked: [plunge | spill] as a 2-layer array
  const data = new Float32Array(NS * NA * 8); data.set(tables[0], 0); data.set(tables[1], NS * NA * 4);

  function sOfQ(q) { // inverse of Q
    if (q <= Q[0]) return 0; if (q >= Q[NS - 1]) return 1;
    let lo = 0, hi = NS - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (Q[m] <= q) lo = m; else hi = m; }
    return (lo + (q - Q[lo]) / (Q[hi] - Q[lo])) / (NS - 1);
  }
  function tab(T, s, v, out) {
    const x = Math.min(NS - 1.0001, Math.max(0, s * (NS - 1))), y = Math.min(NA - 1.0001, Math.max(0, v * (NA - 1)));
    const i = x | 0, j = y | 0, f = x - i, g = y - j, o = (j * NS + i) * 4, p = o + NS * 4;
    const w0 = (1 - f) * (1 - g), w1 = f * (1 - g), w2 = (1 - f) * g, w3 = f * g;
    out[0] = T[o] * w0 + T[o + 4] * w1 + T[p] * w2 + T[p + 4] * w3;
    out[1] = T[o + 1] * w0 + T[o + 5] * w1 + T[p + 1] * w2 + T[p + 5] * w3;
    return out;
  }
  const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // refraction bend shared by every crest (mirrored in GLSL)
  const bend = x => -46 * (1 - Math.exp(-x * x / 90000)) + 1.6 * Math.sin(x * .021 + .6) + .8 * Math.sin(x * .047 + 2.);
  const shore0 = x => bend(x) * .5 + 4 * Math.sin(x * .011 + 1.) + 1.5 * Math.sin(x * .037) - 620 * ss(420, 1250, Math.abs(x + 60));

  const shoreZ = x => shore0(x) + API.coast; // the waterline eases back between rides so a session never runs out of sea

  /* wave = {zc,H,x0,Rl,Rr,hollow,seed,amp,foam} */
  function local(w, x) {
    const dx = x - w.x0, R = w.Rl + (w.Rr - w.Rl) * ss(-15, 15, dx);
    const A = Math.sqrt(dx * dx + 16) - 4 - R, a = A / w.H;
    const h = w.H * w.amp * (1 - .5 * ss(6, 34, a)) * (1 + .06 * Math.sin(x * .05 + w.seed));
    const hl = Math.min(1, Math.max(0, w.hollow + .3 * Math.sin(x * .031 + w.seed * 3.)));
    return { A, a, v: vOfA(Math.min(12, Math.max(-28, a))), h, hl };
  }
  const _p = [0, 0], _q = [0, 0];
  function surf(waves, x, z, out) { // (x,z): undisplaced position -> displaced position
    const zr = z - bend(x); out.x = x; out.y = 0; out.z = z; out.w = null; out.q = 0;
    for (const w of waves) {
      const q = (zr - w.zc) / w.H; if (q <= QMIN || q >= QMAX) continue;
      const L = local(w, x), s = sOfQ(q); tab(tables[0], s, L.v, _p); tab(tables[1], s, L.v, _q);
      const Z = _q[0] + (_p[0] - _q[0]) * L.hl, Y = _q[1] + (_p[1] - _q[1]) * L.hl;
      out.z = w.zc + bend(x) + Z * w.H; out.y = Y * L.h; out.w = w; out.q = q; out.L = L; out.Z = Z; out.Y = Y; out.s = s; break;
    }
    return out;
  }
  // highest water height above a world point (cameras, landings). Returns undisplaced z too.
  function heightAt(waves, x, z) {
    const zr = z - bend(x);
    for (const w of waves) {
      const t = (zr - w.zc) / w.H; if (t <= QMIN || t >= QMAX) continue;
      const L = local(w, x); let best = -9, bs = 0, pz = null, py;
      for (let i = 0; i < NS; i += 2) {
        const s = i / (NS - 1); tab(tables[0], s, L.v, _p); tab(tables[1], s, L.v, _q);
        const Z = _q[0] + (_p[0] - _q[0]) * L.hl, Y = _q[1] + (_p[1] - _q[1]) * L.hl;
        if (pz !== null && (pz - t) * (Z - t) <= 0 && Math.abs(Z - pz) > 1e-7) {
          const f = (t - pz) / (Z - pz), y = py + (Y - py) * f; if (y > best) { best = y; bs = s - (1 - f) * 2 / (NS - 1); }
        } pz = Z; py = Y;
      }
      if (best > -9) { const k = Math.min(NS - 1, Math.max(0, Math.round(bs * (NS - 1)))); return { y: best * L.h, z0: w.zc + bend(x) + Q[k] * w.H, w }; }
    }
    return { y: 0, z0: z, w: null };
  }
  // is this point inside the water? Counts how often the surface passes overhead, so the open barrel counts as air
  function under(waves, x, y, z) {
    const zr = z - bend(x); for (const w of waves) { const t = (zr - w.zc) / w.H; if (t <= QMIN || t >= QMAX) continue; const L = local(w, x); let n = 0, pz = null, py = 0; for (let i = 0; i < NS; i++) { const s = i / (NS - 1); tab(tables[0], s, L.v, _p); tab(tables[1], s, L.v, _q); const Z = _q[0] + (_p[0] - _q[0]) * L.hl, Y = (_q[1] + (_p[1] - _q[1]) * L.hl) * L.h; if (pz !== null && (pz <= t) !== (Z <= t) && py + (Y - py) * (t - pz) / (Z - pz) > y) n++; pz = Z; py = Y; } return n % 2 === 1; } return y < 0;
  }
  // open space under the lip at x: centre of the barrel, or null when there is no room for a camera
  function cavity(w, x) {
    const L = local(w, x), i0 = Math.round(sOfQ(Qk[9]) * (NS - 1)), i1 = Math.round(sOfQ(Qk[16]) * (NS - 1)); let top = -9, wall = 9, tz = 0, ty = 0;
    for (let i = i0; i <= i1; i++) { tab(tables[0], i / (NS - 1), L.v, _p); tab(tables[1], i / (NS - 1), L.v, _q); const Z = _q[0] + (_p[0] - _q[0]) * L.hl, Y = _q[1] + (_p[1] - _q[1]) * L.hl; if (i === i0) { tz = Z; ty = Y; } top = Math.max(top, Y); if (Y > .15) wall = Math.min(wall, Z); }
    if (top < .5 || tz - wall < .34) return null; return { y: top * .54 * L.h, z: w.zc + bend(x) + (wall + Math.min(.95, tz - wall) * .56) * w.H, h: L.h };
  }
  const API = { coast: 0, shore0, cavity, Qk, NS, NA, A_LO, A_HI, QMIN, QMAX, Q, data, tables, vOfA, aOfV, sOfQ, tab, bend, shoreZ, local, surf, heightAt, under, ss, hermite };
  return API;
})();
if (typeof module !== 'undefined') module.exports = Wave;
