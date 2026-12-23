/* Coastline geometry: beach, dunes, jungle hills, palms and a few beach props */
const Coast = (() => {
  const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10); return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g; };
  const fbm = (x, y, o = 5) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y);[x, y] = [1.6 * x + 1.2 * y + 3.1, -1.2 * x + 1.6 * y + 7.7]; a *= .5; } return s; };
  const ridge = (x, y, o = 6) => { let a = .5, s = 0, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(vn(x, y) * 2 - 1); n *= n * w; w = Math.min(1, n * 1.8); s += a * n;[x, y] = [1.6 * x + 1.2 * y + 5.3, -1.2 * x + 1.6 * y + 1.7]; a *= .5; } return s; };
  const ss = Wave.ss;
  function height(x, d) { // d = distance inland from the waterline
    if (d < 0) return Math.max(d * .05 - d * d * .00006, -26);
    const z = d + Wave.shore0(x), hl = ss(360, 620, Math.abs(x + 60)); let y = Math.min(d, 52) * .062;
    y += ss(46, 85, d) * (1.2 + 3.4 * fbm(x * .03, z * .03, 4)) * (1 - hl);
    const st = lerp(100, 6, hl), len = lerp(620, 190, hl), r = ridge(x * .0021 + 3, z * .0021 + 1), r2 = ridge(x * .00085 + 9.3, z * .00085 + 4);
    y += ss(st, st + len, d) * (18 + 250 * r * lerp(.75, .85, hl)) * lerp(.62 + .38 * ss(500, 1300, d), .8, hl) + ss(500, 2100, d) * 720 * r2 * r2;
    y += (fbm(x * .02, z * .02, 4) - .5) * 14 * ss(90, 220, d) + hl * ss(0, 30, d) * 9 * fbm(x * .05, z * .05, 4);
    return y;
  }
  function terrain() {
    const nx = 560, nz = 300, P = new Float32Array(nx * nz * 3), N = new Float32Array(nx * nz * 3), D = new Float32Array(nx * nz);
    const X = [], DD = []; for (let i = 0; i < nx; i++) { const u = i / (nx - 1) * 2 - 1; X.push(3600 * (u * .16 + .84 * u * Math.abs(u) ** 1.6)); }
    for (let j = 0; j < nz; j++) { const u = j / (nz - 1); DD.push(-46 + 3600 * (u * .035 + .965 * u ** 2.7)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, y = height(X[i], DD[j]); P[k * 3] = X[i]; P[k * 3 + 1] = y; P[k * 3 + 2] = DD[j] + Wave.shore0(X[i]); D[k] = DD[j]; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, a = j * nx + Math.max(0, i - 1), b = j * nx + Math.min(nx - 1, i + 1), c = Math.max(0, j - 1) * nx + i, d = Math.min(nz - 1, j + 1) * nx + i, g = (p, q) => [P[q * 3] - P[p * 3], P[q * 3 + 1] - P[p * 3 + 1], P[q * 3 + 2] - P[p * 3 + 2]];
      const n = V.norm(V.cross(g(c, d), g(a, b))); N.set(n, k * 3);
    }
    const I = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; I.set([k, k + nx, k + 1, k + 1, k + nx, k + nx + 1], q); q += 6; }
    return GLX.mesh({ 0: [P, 3], 1: [N, 3], 2: [D, 1] }, I);
  }
  function palms(rnd) {
    const P = [], N = [], T = [], I = []; const put = (p, n, t) => { P.push(...p); N.push(...n); T.push(...t); return P.length / 3 - 1; };
    const cx = y => .55 * Math.sin(y / 9 * 1.5), H = 9; // trunk
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 6; i++) { const y = j / 8 * H, a = i / 6 * 6.283, r = .17 - .008 * y + .12 * Math.exp(-y * 2.2); put([cx(y) + Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], [i / 6, j / 8, 1]); if (j < 8 && i < 6) { const k = j * 7 + i; I.push(k, k + 7, k + 1, k + 1, k + 7, k + 8); } }
    for (let f = 0; f < 17; f++) {
      const a = f * 2.399, up = 1.05 - f / 17 * 1.35, L = 3.5 + rnd() * .9, dx = Math.cos(a), dz = Math.sin(a), base = P.length / 3; let x = 0, y = 0, an = up;
      for (let j = 0; j <= 8; j++) { const v = j / 8, w = .62 * Math.sin(Math.min(1, v * 1.15 + .08) * Math.PI) ** .7 + .03; const px = cx(H) + dx * x, py = H + y, pz = dz * x, nn = V.norm([-dx * Math.sin(an), Math.cos(an), -dz * Math.sin(an)]);
        for (const u of [-1, 0, 1]) put([px - dz * u * w, py - Math.abs(u) * w * .42, pz + dx * u * w], V.norm([nn[0] - dz * u * .5, nn[1], nn[2] + dx * u * .5]), [u, v, 2]);
        x += Math.cos(an) * L / 8; y += Math.sin(an) * L / 8; an -= .26 + .09 * v; if (j < 8) for (const o of [0, 1]) { const k = base + j * 3 + o; I.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); } }
    }
    const A = [], B = []; let n = 0; for (let t = 0; t < 4000 && n < 420; t++) { const x = (rnd() - .5) * 900 - 60, d = 50 + rnd() ** 1.7 * 95; if (vn(x * .018, d * .03) < .42) continue; if (Math.abs(x + 60) > 400) continue; const s = .65 + rnd() * .75; A.push(x, height(x, d) - .15, d + Wave.shore0(x), s); B.push(rnd() * 6.28, rnd() * 1.3, 0, 0); n++; }
    return grove(P, N, T, I, A, B, n, 16);
  }
  // plants sorted into plots of land, so that only the plots in view are drawn. reach: how far a plant of size 1 extends
  function grove(P, N, T, I, A, B, n, reach) {
    const by = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(A[i * 4] / 110) * 1000 + Math.floor(A[i * 4 + 2] / 110); by.has(k) ? by.get(k).push(i) : by.set(k, [i]); }
    const A2 = [], B2 = [], plots = []; for (const l of by.values()) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], at = A2.length / 4; for (const i of l) { const s = A[i * 4 + 3] * reach; for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], A[i * 4 + c] - s); hi[c] = Math.max(hi[c], A[i * 4 + c] + s); } A2.push(...A.slice(i * 4, i * 4 + 4)); B2.push(...B.slice(i * 4, i * 4 + 4)); } plots.push({ at, n: l.length, lo, hi }); }
    return GLX.mesh({ 0: [new Float32Array(P), 3], 1: [new Float32Array(N), 3], 2: [new Float32Array(T), 3] }, new Uint32Array(I), { count: n, plots, attrs: { 4: [new Float32Array(A2), 4], 5: [new Float32Array(B2), 4] } });
  }
  function trees(rnd, list) {
    const P = [], N = [], T = [], I = [], nu = 9, nv = 6; let base = 0;
    for (const [ox, oy, oz, os] of [[0, .25, 0, .78], [.62, -.12, .25, .56], [-.48, -.08, .46, .60], [-.12, -.2, -.62, .55]]) { base = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 6.2832, b = j / nv * Math.PI, d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], wi = i % nu, r = .74 + .52 * fbm(ox * 9 + Math.cos(wi / nu * 6.28) * 2 + 5, Math.sin(wi / nu * 6.28) * 2 + b * 1.7, 3); P.push(ox + d[0] * r * os, oy + d[1] * r * .9 * os, oz + d[2] * r * os); N.push(...d); T.push(0, 0, 0); if (j < nv && i < nu) { const k = base + j * (nu + 1) + i; I.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } }
    const A = [], B = []; let n = 0; if (list) for (const c of list) { A.push(...c); B.push(rnd() * 6.28, 0, 0, 0); n++; } else for (let t = 0; t < 30000 && n < 9000; t++) { const x = (rnd() - .5) * 2200 - 60, hl = Math.abs(x + 60) > 420, d = (hl ? 20 : 66) + rnd() ** 1.6 * 420; if (vn(x * .02 + 9, d * .02) < .34 && d < 160) continue; const y = height(x, d), sl = Math.abs(height(x + 4, d) - y) + Math.abs(height(x, d + 4) - y); if (sl > 5.2) continue; const s = d < 95 ? .7 + rnd() * 1.4 : 2.0 + rnd() * rnd() * 5; A.push(x, y + s * .35, d + Wave.shore0(x), s); B.push(rnd() * 6.28, 0, 0, 0); n++; }
    return grove(P, N, T, I, A, B, n, 2.6);
  }
  function props(rnd) {
    const P = [], N = [], C = []; const tri = (a, b, c, col) => { let n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); P.push(...a, ...b, ...c); N.push(...n, ...n, ...n); C.push(...col, ...col, ...col); };
    const quad = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
    const box = (o, s, r, col) => { const c = Math.cos(r), k = Math.sin(r), v = (x, y, z) => { x *= s[0]; y *= s[1]; z *= s[2]; return [o[0] + c * x + k * z, o[1] + y, o[2] - k * x + c * z]; };
      quad(v(-1, 0, 1), v(1, 0, 1), v(1, 1, 1), v(-1, 1, 1), col); quad(v(1, 0, -1), v(-1, 0, -1), v(-1, 1, -1), v(1, 1, -1), col); quad(v(1, 0, 1), v(1, 0, -1), v(1, 1, -1), v(1, 1, 1), col); quad(v(-1, 0, -1), v(-1, 0, 1), v(-1, 1, 1), v(-1, 1, -1), col); quad(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), col); };
    const at = (x, d) => [x, height(x, d), d + Wave.shore0(x)];
    for (const x of [-70, 130]) { const o = at(x, 34), w = [.72, .70, .64], up = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z]; for (const [a, b] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) box(up(o, a, -.4, b), [.09, 3, .09], 0, w); box(up(o, 0, 2.4, 0), [2, .14, 2], 0, w); box(up(o, 0, 2.55, .3), [1.4, 1.9, 1.3], 0, [.80, .30, .17]); box(up(o, 0, 2.95, -1.02), [1.1, .85, .04], 0, [.05, .07, .09]); box(up(o, 0, 4.42, .15), [1.9, .13, 1.9], 0, [.82, .80, .74]); }
    const cols = [[.80, .22, .14], [.85, .62, .14], [.10, .38, .48], [.82, .80, .74], [.78, .36, .30]];
    for (let i = 0; i < 26; i++) { const x = (rnd() - .5) * 420 - 10, o = at(x, 17 + rnd() * 24), c = cols[i % 5]; box([o[0], o[1] - .2, o[2]], [.025, 2.3, .025], 0, [.7, .7, .7]); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, b = (k + 1) / 8 * 6.283, t = [o[0], o[1] + 2.35, o[2]], p = q => [o[0] + Math.cos(q) * 1.25, o[1] + 1.85, o[2] + Math.sin(q) * 1.25]; tri(t, p(b), p(a), k % 2 ? c : cols[3]); } box([o[0] + 1.1, o[1] + .01, o[2] - .2], [.4, .03, .95], rnd(), cols[(i + 2) % 5]); }
    return GLX.mesh({ 0: [new Float32Array(P), 3], 1: [new Float32Array(N), 3], 2: [new Float32Array(C), 3] });
  }
  const clumps = list => { let sd = 91; return trees(() => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, list); }; // the same foliage, wherever it is wanted
  return { clumps, height, terrain, palms, trees, props, fbm, vn };
})();
