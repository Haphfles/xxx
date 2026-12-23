/* The cat: signed-distance sculpt -> mesh -> four-legged skeleton with real cat joints, plus board, poses and ragdoll */
const Body = (() => {
  // rest pose, standing square on all fours. +X left, +Y up, +Z nose. Elbows point back, knees forward, hocks back
  const J = { P: [0, .50, -.36], M: [0, .53, -.06], C: [0, .50, .24], H: [0, .735, .52] };
  for (const [n, s] of [['L', 1], ['R', -1]]) Object.assign(J, { ['sh' + n]: [.082 * s, .42, .29], ['el' + n]: [.088 * s, .285, .205], ['wr' + n]: [.080 * s, .075, .235], ['pf' + n]: [.080 * s, .028, .265], ['tf' + n]: [.080 * s, .022, .335], ['hip' + n]: [.072 * s, .475, -.37], ['kn' + n]: [.100 * s, .315, -.245], ['an' + n]: [.086 * s, .165, -.445], ['pb' + n]: [.086 * s, .028, -.385], ['tb' + n]: [.086 * s, .022, -.315] });
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const cone = (p, a, b, r0, r1) => { const ba = V.sub(b, a), pa = V.sub(p, a), h = clamp(V.dot(pa, ba) / V.dot(ba, ba), 0, 1); return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - (r0 + (r1 - r0) * h); };
  const ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = Math.hypot(x, y, z), g = Math.hypot(x / r[0], y / r[1], z / r[2]); return k < 1e-4 ? -Math.min(...r) : k * (k - 1) / g; };
  const sm = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const L = { s1: len(J.P, J.M), s2: len(J.M, J.C), nk: len(J.C, J.H), ua: len(J.shL, J.elL), fa: len(J.elL, J.wrL), pa: len(J.wrL, J.pfL), th: len(J.hipL, J.knL), sk: len(J.knL, J.anL), mt: len(J.anL, J.pbL), toe: .07 };
  const NC = [0, .615, .395], NA = [0, .7071, .7071], HC = [0, .745, .53], HS = .86, EAR = [.088, 1.79, -.004], TIP = [.128, 1.925, -.012];
  const toHead = p => [p[0] / HS, (p[1] - HC[1]) / HS + 1.712, (p[2] - HC[2]) / HS], fromHead = p => [p[0] * HS, (p[1] - 1.712) * HS + HC[1], p[2] * HS + HC[2]];
  const skull = p => {
    let h = ell(p, [0, 1.712, .0], [.136, .116, .122]); h = sm(h, ell(p, [.070, 1.672, .045], [.066, .056, .066]), .05); h = sm(h, ell(p, [.022, 1.662, .115], [.036, .030, .040]), .03); h = sm(h, ell(p, [0, 1.636, .098], [.030, .022, .036]), .025); h = sm(h, cone(p, [0, 1.735, .095], [0, 1.688, .142], .020, .0135), .03); h = sm(h, ell(p, [.058, 1.722, .092], [.032, .030, .029]), .014);
    const eq = [p[0], p[1], (p[2] - EAR[2]) * 2.1 + EAR[2]]; let ear = cone(eq, EAR, TIP, .054, .009) * .5; ear = Math.max(ear, -ell(p, [.103, 1.842, .020], [.027, .058, .022])); return sm(h, ear, .02);
  };
  const parts = q => {
    const p = [Math.abs(q[0]), q[1], q[2]];
    let t = ell(p, [0, .47, -.375], [.100, .120, .130]); t = sm(t, ell(p, [0, .470, -.12], [.106, .118, .26]), .09); t = sm(t, ell(p, [0, .462, .15], [.110, .146, .20]), .09); t = sm(t, ell(p, [.056, .53, .215], [.040, .075, .075]), .05); t = sm(t, ell(p, [0, .435, .305], [.082, .105, .085]), .06);
    let n = cone(p, [0, .50, .27], [0, .70, .485], .112, .096);
    let h = skull(toHead(p)) * HS; if (q[0] > 0) { const e = toHead(p); h = Math.max(h, (.021 - Math.hypot(e[0] - .150, e[1] - 1.884)) * HS); }
    let a = cone(p, J.shL, J.elL, .058, .040); a = sm(a, ell(p, [.080, .395, .265], [.044, .105, .075]), .04); a = sm(a, cone(p, J.elL, J.wrL, .040, .029), .025); a = sm(a, cone(p, J.wrL, J.pfL, .029, .030), .02); a = sm(a, ell(p, [.080, .030, .278], [.038, .029, .046]), .02); for (const [x, z] of [[-.031, .308], [-.011, .322], [.011, .322], [.031, .308]]) a = sm(a, ell(p, [.080 + x, .023, z], [.0145, .021, .024]), .009);
    let l = cone(p, J.hipL, J.knL, .078, .052); l = sm(l, ell(p, [.082, .405, -.325], [.052, .135, .112]), .05); l = sm(l, cone(p, J.knL, J.anL, .050, .026), .03); l = sm(l, ell(p, [.094, .27, -.315], [.034, .075, .050]), .03); l = sm(l, cone(p, J.anL, J.pbL, .026, .027), .018); l = sm(l, ell(p, [.086, .029, -.370], [.037, .028, .046]), .02); for (const [x, z] of [[-.030, -.342], [-.011, -.328], [.011, -.328], [.030, -.342]]) l = sm(l, ell(p, [.086 + x, .022, z], [.014, .020, .024]), .009);
    return { t, n, h, a, l };
  };
  const furAt = (q, g) => { // hair length in metres, by region
    const S = Wave.ss;
    if (g.h < Math.min(g.t, g.n)) { const p = toHead(q), x = Math.abs(p[0]); if (p[2] > .05 && Math.hypot(x - .057, p[1] - 1.722) < .034 || p[2] > .125 && x < .018 && Math.abs(p[1] - 1.688) < .016) return 0; const ear = S(1.80, 1.83, p[1]) * S(.05, .07, x); return lerp(lerp(lerp(.020, .062, S(.09, .13, x) * S(1.76, 1.68, p[1])), .004, S(.03, .09, p[2])), .003, ear); }
    if (q[1] < .36 && Math.min(g.a, g.l) < g.t) return lerp(.008, .046, S(.05, .30, q[1])); return .044 + .034 * Math.max(S(.42, .33, q[1]), S(.24, .33, q[2]) * S(.60, .50, q[1])); };
  const sdf = p => { const q = parts(p); return sm(sm(sm(sm(q.t, q.n, .06), q.h, .018), q.a, .035), q.l, .045); };

  function build() {
    const h = .0095, lo = [-.209, -.025, -.565], nx = 45, ny = 108, nz = 135, F = new Float32Array(nx * ny * nz), id = (x, y, z) => (z * ny + y) * nx + x;
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) { // coarse skip along x
      for (let x = 0; x < nx; x++) { const d = sdf([lo[0] + x * h, lo[1] + y * h, lo[2] + z * h]); F[id(x, y, z)] = d; const k = Math.floor(d / h / 1.6) - 1; for (let s = 1; s <= k && x + s < nx; s++) F[id(x + s, y, z)] = d - s * h * .5; if (k > 0) x += k; } }
    const map = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], I = [];
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      let c = 0, sx = 0, sy = 0, sz = 0, m = 0; const v = []; for (let k = 0; k < 8; k++) { v[k] = F[id(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))]; if (v[k] < 0) m |= 1 << k; } if (m === 0 || m === 255) continue;
      for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + t * ((b & 1) - (a & 1)); sy += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); sz += (a >> 2) + t * ((b >> 2) - (a >> 2)); c++; }
      const p = [lo[0] + (x + sx / c) * h, lo[1] + (y + sy / c) * h, lo[2] + (z + sz / c) * h], e = .004; let n;
      for (let it = 0; it < 2; it++) { const d = sdf(p); n = V.norm([sdf([p[0] + e, p[1], p[2]]) - sdf([p[0] - e, p[1], p[2]]), sdf([p[0], p[1] + e, p[2]]) - sdf([p[0], p[1] - e, p[2]]), sdf([p[0], p[1], p[2] + e]) - sdf([p[0], p[1], p[2] - e])]); if (it == 0) { p[0] -= n[0] * d; p[1] -= n[1] * d; p[2] -= n[2] * d; } }
      map[id(x, y, z)] = P.length / 3; P.push(...p); N.push(...n);
    }
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const a = F[id(x, y, z)] < 0; const q = (A, B, C, D, f) => { const v = [A, B, C, D].map(g => map[id(...g)]); if (v.some(g => g < 0)) return; f ? I.push(v[0], v[1], v[2], v[0], v[2], v[3]) : I.push(v[0], v[2], v[1], v[0], v[3], v[2]); };
      if (a !== F[id(x + 1, y, z)] < 0) q([x, y - 1, z - 1], [x, y, z - 1], [x, y, z], [x, y - 1, z], a); if (a !== F[id(x, y + 1, z)] < 0) q([x - 1, y, z - 1], [x - 1, y, z], [x, y, z], [x, y, z - 1], a); if (a !== F[id(x, y, z + 1)] < 0) q([x - 1, y - 1, z], [x, y - 1, z], [x, y, z], [x - 1, y, z], a);
    }
    const B = [], W = [], M = [], FL = []; const S = Wave.ss, nv = P.length / 3, bend = (a, j, b) => V.norm(V.add(V.norm(V.sub(b, j)), V.norm(V.sub(j, a)))), eN = bend(J.shL, J.elL, J.wrL), wN = [0, -1, 0], kN = bend(J.hipL, J.knL, J.anL), aN = bend(J.knL, J.anL, J.pbL);
    for (let i = 0; i < nv; i++) {
      const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], sd = p[0] >= 0 ? 0 : 1, q = [Math.abs(p[0]), p[1], p[2]], g = parts(p), w = {}; const add = (b, v) => { if (v > .003) w[b] = (w[b] || 0) + v; }, past = (o, n, s) => S(-s, s, V.dot(V.sub(q, o), n));
      const body = Math.min(g.t, g.n, g.h), arm = S(.03, -.03, g.a - body) * S(.47, .33, q[1]) * (q[2] > -.02 ? 1 : 0), leg = S(.03, -.03, g.l - body) * S(.49, .35, q[1]) * (q[2] < -.02 ? 1 : 0), tor = Math.max(0, 1 - arm - leg);
      if (arm > 0) { const e = past(J.elL, eN, .035), c = past(J.wrL, wN, .018); add(3 + sd, arm * (1 - e)); add(5 + sd, arm * e * (1 - c)); add(20 + sd, arm * e * c); }
      if (leg > 0) { const k = past(J.knL, kN, .035), a = past(J.anL, aN, .025), c = S(.075, .040, q[1]); add(7 + sd, leg * (1 - k)); add(9 + sd, leg * k * (1 - a)); add(11 + sd, leg * k * a * (1 - c)); add(22 + sd, leg * k * a * c); }
      const up = S(-.28, .16, q[2]), hd = S(-.13, .085, V.dot(V.sub(q, NC), NA)) * S(.20, .32, q[2]); add(0, tor * (1 - up)); add(1, tor * up * (1 - hd)); add(2, tor * up * hd); FL.push(furAt(p, g));
      const e = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, b) => a + b[1], 0); for (let k = 0; k < 4; k++) { B.push(e[k] ? +e[k][0] : 0); W.push(e[k] ? e[k][1] / s : 0); } M.push(g.h < Math.min(g.n, g.t) ? .3 : 0);
    }
    tail(P, N, B, W, M, I, FL); while (FL.length < P.length / 3) FL.push(0); board(P, N, B, W, M, I); while (FL.length < P.length / 3) FL.push(0);
    return GLX.mesh({ 0: [new Float32Array(P), 3], 1: [new Float32Array(N), 3], 2: [new Float32Array(B), 4], 3: [new Float32Array(W), 4], 6: [new Float32Array(M), 1], 7: [new Float32Array(FL), 1] }, new Uint32Array(I));
  }
  // tail: a soft tube on five extra bones, plus whiskers fixed to the head
  const TR = [0, .520, -.465], TL = .135, NT = 5;
  function tail(P, N, B, W, M, I, FL) {
    const nr = 12, nj = 30, b = P.length / 3; for (let j = 0; j <= nj; j++) for (let i = 0; i <= nr; i++) { const u = j / nj, a = i / nr * 6.28318, rad = (  .031 - .008 * u) * Math.sqrt(Math.max(.0004, 1 - Math.max(0, (u - .93) / .07) ** 2)), z = TR[2] + .03 - u * (TL * NT + .02); P.push(TR[0] + Math.cos(a) * rad, TR[1] + Math.sin(a) * rad, z); N.push(...V.norm([Math.cos(a), Math.sin(a), u > .93 ? -(u - .93) * 14 : 0])); const f = clamp((TR[2] - z) / TL - .5, 0, NT - 1), k = Math.min(NT - 2, Math.floor(f)), e = f - k; B.push(15 + k, 16 + k, 0, 0); W.push(1 - e, e, 0, 0); M.push(5); FL.push(.030 + .040 * Math.min(1, u * 3)); if (j < nj && i < nr) { const q = b + j * (nr + 1) + i; I.push(q, q + 1, q + nr + 1, q + 1, q + nr + 2, q + nr + 1); } }
    for (const s of [1, -1]) for (let k = 0; k < 5; k++) { const a = [s * (.030 + .004 * k), 1.672 - .007 * k, .138 - .007 * k], c = [s * (.150 + .012 * (k % 2)), 1.715 - .030 * k, .125 - .012 * k], d = [s * (.225 + .012 * (k % 3)), 1.700 - .042 * k, .085 - .012 * k], o = P.length / 3; [[a, .0011], [c, .0009], [d, .0003]].forEach(([q, w]) => { const p = fromHead(q); for (const y of [w, -w]) { P.push(p[0], p[1] + y, p[2]); N.push(0, .3, .95); B.push(2, 0, 0, 0); W.push(1, 0, 0, 0); M.push(4); FL.push(0); } }); I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o + 3, o + 5, o + 4); }
  }
  const BL = .94; // half length: a 6'2" shortboard
  const outline = t => { const u = t < .5 ? 1 - t / .5 : (t - .5) / .5; return t > .5 ? .243 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.35)), .62) : .243 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.9) * .955), .72) * (t < .012 ? .92 : 1); };
  const rocker = z => z > 0 ? .135 * Math.pow(z / BL, 2.5) : .055 * Math.pow(-z / BL, 2.2);
  function board(P, N, B, W, M, I) {
    const nu = 40, nr = 20, base = P.length / 3; const pt = (i, k) => { const t = Math.min(1, Math.max(0, i / nu)), tt = .5 - .5 * Math.cos(t * Math.PI), z = (tt * 2 - 1) * BL, w = Math.max(outline(tt), .002), th = .032 * Math.pow(Math.max(.02, 1 - Math.pow(Math.abs(tt * 2 - 1), 3)), .6) + .004, a = k / nr * 6.28318, c = Math.cos(a), s = Math.sin(a), sg = Math.sign; return [sg(c) * Math.pow(Math.abs(c), .62) * w, rocker(z) + .035 + sg(s) * Math.pow(Math.abs(s), .8) * th * (s > 0 ? 1 : .85), z]; };
    for (let i = 0; i <= nu; i++) for (let k = 0; k <= nr; k++) { const p = pt(i, k), a = V.sub(pt(Math.min(nu, i + 1), k), pt(Math.max(0, i - 1), k)), b = V.sub(pt(i, k + 1), pt(i, k - 1)); let n = V.norm(V.cross(b, a)); if (n[0] * p[0] + n[1] * (p[1] - rocker(p[2]) - .035) * 6 < 0) n = V.mul(n, -1); P.push(...p); N.push(...n); B.push(13, 0, 0, 0); W.push(1, 0, 0, 0); M.push(k <= nr / 2 ? 1 : 2); if (i < nu && k < nr) { const q = base + i * (nr + 1) + k; I.push(q, q + nr + 1, q + 1, q + 1, q + nr + 1, q + nr + 2); } }
    const fin = (x, z, s, cant) => { const o = P.length / 3, y = rocker(z) + .012; for (const sd of [-1, 1]) for (const [a, b, c] of [[.055, 0, .005], [-.05, 0, .003], [-.035, -.05, .004], [-.075, -.105, .001], [-.092, -.112, .001], [.01, -.055, .004]]) { P.push(x + sd * c + b * cant * s, y + b * s, z + a * s); N.push(sd, 0, 0); B.push(13, 0, 0, 0); W.push(1, 0, 0, 0); M.push(3); } for (const q of [0, 6]) I.push(q + o, q + o + 1, q + o + 5, q + o + 1, q + o + 2, q + o + 5, q + o + 2, q + o + 3, q + o + 5, q + o + 3, q + o + 4, q + o + 5); };
    fin(0, -.80, 1, 0); fin(.15, -.62, 1, -.12); fin(-.15, -.62, 1, .12);
  }
  // ---------- skeleton
  const frame = (o, up, side) => { const y = V.norm(up), z = V.norm(V.cross(side, y)), x = V.cross(y, z); return M4.basis(x, y, z, o); };

  function ik(a, t, l1, l2, pole) { let d = V.sub(t, a), D = V.len(d); const mx = (l1 + l2) * .995; if (D > mx) { d = V.mul(d, mx / D); D = mx; } D = Math.max(D, .07); const n = V.norm(d), x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = V.norm(V.add(pole, n, -V.dot(pole, n))); return [V.add(V.add(a, n, x), p, h), V.add(a, n, D)]; }

  // bones: 0 hips 1 chest 2 head, 3-6 front legs, 7-12 hind legs, then front paws and hind paws
  const mats = S => { const hs = V.sub(S.hipL, S.hipR), ss = V.sub(S.shL, S.shR), m = [frame(S.P, V.sub(S.M, S.P), hs), frame(S.C, V.sub(S.C, S.M), ss), frame(S.H, S.look, V.cross(S.hu, S.look))];
    [['L', 0], ['R', 1]].forEach(([n, i]) => { m[3 + i] = frame(S['sh' + n], V.sub(S['sh' + n], S['el' + n]), ss); m[5 + i] = frame(S['el' + n], V.sub(S['el' + n], S['wr' + n]), ss); m[7 + i] = frame(S['hip' + n], V.sub(S['hip' + n], S['kn' + n]), hs); m[9 + i] = frame(S['kn' + n], V.sub(S['kn' + n], S['an' + n]), hs); m[11 + i] = frame(S['an' + n], V.sub(S['an' + n], S['pb' + n]), hs); m[13 + i] = frame(S['pf' + n], V.sub(S['tf' + n], S['pf' + n]), ss); m[15 + i] = frame(S['pb' + n], V.sub(S['tb' + n], S['pb' + n]), hs); }); return m; };
  const restInv = mats({ ...J, look: [0, 0, 1], hu: [0, 1, 0] }).map(M4.inv), toBones = S => { const m = mats(S).map((m, i) => M4.mul(m, restInv[i])), c = m[1];
    // front legs swing freely out of the shoulder, so turn each part the shortest way from the one above it
    [['L', 0], ['R', 1]].forEach(([n, i]) => { let R = [[c[0], c[1], c[2]], [c[4], c[5], c[6]], [c[8], c[9], c[10]]]; for (const [b, p, q] of [[3 + i, 'sh', 'el'], [5 + i, 'el', 'wr'], [13 + i, 'pf', 'tf']]) { const r = V.norm(V.sub(J[q + n], J[p + n])), v = V.norm(turn(R, r)), d = V.norm(V.sub(S[q + n], S[p + n])), k = V.cross(v, d), l = V.len(k); if (l > 1e-5) { const w = Math.atan2(l, V.dot(v, d)); R = R.map(x => V.rot(x, V.mul(k, 1 / l), w)); } m[b] = M4.basis(...R, V.sub(S[p + n], turn(R, J[p + n]))); } }); return m; };
  const turn = (R, v) => V.add(V.add(V.mul(R[0], v[0]), R[1], v[1]), R[2], v[2]);
  const spring = (o, k, to, w, z, dt) => { const v = o[k + '_v'] || 0, x = o[k] ?? to, n = v + (w * w * (to - x) - 2 * z * w * v) * dt; o[k + '_v'] = n; return o[k] = x + n * dt; };

  // hang hips and shoulders on the spine. rl: roll of the body around its own length
  function trunk(P, C, arch, side) { const S = { P, C }, f = V.norm(V.sub(C, P)), x = V.norm(V.add(side, f, -V.dot(side, f))), u = V.cross(f, x); S.M = V.add(V.mix(P, C, .5), u, .03 + arch); S.P = P; fixSpine(S); const fp = V.norm(V.sub(S.M, S.P)), fc = V.norm(V.sub(S.C, S.M)), up = V.cross(fp, x), uc = V.cross(fc, x);
    for (const [n, s] of [['L', 1], ['R', -1]]) { S['hip' + n] = V.add(V.add(V.add(S.P, x, .072 * s), up, -.025), fp, -.01); S['sh' + n] = V.add(V.add(V.add(S.C, x, .082 * s), uc, -.075), fc, .058); S['ep' + n] = V.norm(V.add(V.add(V.mul(fc, -1), x, .12 * s), uc, .1)); S['kp' + n] = V.norm(V.add(V.add(fp, x, .22 * s), up, .25)); } S.f = f; S.u = u; S.x = x; return S; }
  function fixSpine(S) { S.M = V.add(S.P, V.norm(V.sub(S.M, S.P)), L.s1); S.C = V.add(S.M, V.norm(V.sub(S.C, S.M)), L.s2); }
  // plant a paw: pt is where the pad touches, up/fw the surface under it, th how flat the hock lies
  function fore(S, n, pt, up, fw, lift) { const v = V.norm(V.add(V.mul(up, .047), fw, -.030 + (lift || 0))), [e, w] = ik(S['sh' + n], V.add(pt, v, L.pa), L.ua, L.fa, S['ep' + n]); S['el' + n] = e; S['wr' + n] = w; S['pf' + n] = V.add(w, v, -L.pa); S['tf' + n] = V.add(S['pf' + n], fw, L.toe); }
  function hind(S, n, pt, up, fw, th) { const v = V.norm(V.add(V.mul(up, Math.cos(th)), fw, -Math.sin(th))), [k, a] = ik(S['hip' + n], V.add(pt, v, L.mt), L.th, L.sk, S['kp' + n]); S['kn' + n] = k; S['an' + n] = a; S['pb' + n] = V.add(a, v, -L.mt); S['tb' + n] = V.add(S['pb' + n], fw, L.toe); }
  const head = (S, up, fw, look, hu) => { S.H = V.add(S.C, V.norm(V.add(V.mul(S.u, up), S.f, fw)), L.nk); S.look = V.norm(look); S.hu = V.norm(hu || S.u); delete S.f; delete S.u; delete S.x; return S; };
  const UP = [0, 1, 0], FW = [0, 0, 1], deck = z => .062 + rocker(z) + .028;

  /* Riding upright: hind paws across the board like a surfer, front legs out for balance. The whole body shows each move:
     it leans into turns, folds to crouch, tips to the nose for speed and to the tail to stall */
  function stance(s, upL, still) {
    const t = s.time, g = s.goofy ? -1 : 1, le = s.lean, al = Math.abs(le), c = Math.max(-.12, s.crouch - .06), cp = clamp(c, 0, 1), sh = .47 * (s.nose || 0) + .03 * s.weight, wo = s.wobble || 0, wb = .010 + .034 * wo, au = Math.max(0, s.arms || 0), n1 = Math.sin(t * 1.7) * .6 + Math.sin(t * 2.9 + 1) * .4, n2 = Math.sin(t * 1.3 + 2) * .6 + Math.sin(t * 3.7) * .4;
    const dir = a => [-g * Math.sin(a), 0, Math.cos(a)], a = .95 - .22 * le * g, F = dir(a), X = [Math.cos(a), 0, g * Math.sin(a)], u = V.norm(V.add(V.mix(UP, upL, .7), [-le * .10, 0, 0])), tl = .13 + .56 * cp - .20 * au + .5 * (s.fold || 0), wig = clamp((s.crouch - .72) * 4, 0, 1) * Math.sin(t * 15) * .014;
    const P = V.add(V.add(V.add([le * .035 + n1 * wb, deck(-.05 + sh), -.05 + sh * .96 + .07 * s.weight], u, lerp(.475, .275, cp) - Math.min(0, c) * .3 - .03 * al), F, -.02 - .20 * Math.sin(tl)), X, wig), d0 = V.norm(V.add(V.add(V.mul(u, Math.cos(tl)), F, Math.sin(tl)), [-le * .24 + n2 * wb * 2, 0, .06 + .24 * s.weight])), du = V.dot(d0, u), d = du > .76 ? d0 : V.add(V.mul(u, .76), V.norm(V.add(d0, u, -du)), .65);
    const S = trunk(P, V.add(P, d, L.s1 + L.s2), .008 + .03 * cp, X);
    for (const [n, x] of [['L', 1], ['R', -1]]) { const lead = x === g, fw = dir(lead ? a - .50 : a + .30), fz = (lead ? .20 + .03 * cp : -.30 - .04 * cp) + sh, w = V.norm(V.add(V.mul(F, 1), X, .45 * x)); S['kp' + n] = V.norm(V.add(w, UP, .15)); S['ep' + n] = V.norm([-F[0] * .4, -1, -F[2] * .4]);
      hind(S, n, [-fw[0] * .035, deck(fz), fz - fw[2] * .035], UP, fw, lerp(.35, 1.02, cp));
      const flap = wo * .45 * Math.sin(t * 9 + x * 1.3) + .07 * Math.sin(t * 1.9 + x), h = (lead ? .02 : .30 + .35 * al) + .85 * au + .5 * Math.min(0, s.arms || 0) - .12 * cp + flap; let v = V.norm(V.add(V.add(V.mul(X, x), F, lead ? .40 : .12), [-le * (lead ? .60 : -.35), h, 0])), T = V.add(S['sh' + n], v, .37);
      if (s.tube > .01 && !lead) { T = V.mix(T, [s.wallSide * .46, .62 + .03 * Math.sin(t * 9), -.30 + sh], s.tube); v = V.norm(V.sub(T, S['sh' + n])); }
      if (s.dt && !still) for (let i = 0; i < 3; i++) T[i] = spring(s, 'aw' + n + i, T[i], 15, .55, s.dt); fore(S, n, T, UP, V.norm(V.sub(T, S['sh' + n])), -.06); }
    head(S, -.24 + .30 * cp, .95, [-le * .55 + F[0] * .10 + n2 * .04, -.07 - .05 * cp + .20 * au, 1], V.norm(V.add(UP, u, .6)));
    return s.grab > .01 && !still ? fix(mixS(S, quad(s, upL), s.grab * s.grab * (3 - 2 * s.grab))) : S; // grabs: he drops onto the rail
  }
  /* All fours: getting up, and grabs. Crouch gathers him like a cat about to pounce */
  function quad(s, upL, still) {
    const t = s.time, g = s.goofy ? -1 : 1, le = s.lean, al = Math.abs(le), c = Math.max(-.12, s.crouch - .06), cp = clamp(c, 0, 1), ns = s.nose || 0, sh = .47 * ns + .03 * s.weight, wb = .010 + .028 * (s.wobble || 0), n1 = Math.sin(t * 1.7) * .6 + Math.sin(t * 2.9 + 1) * .4, n2 = Math.sin(t * 1.3 + 2) * .6 + Math.sin(t * 3.7) * .4;
    const u = V.norm(V.add(V.mix(UP, upL, .7), [-le * .10, 0, 0])), wig = clamp((s.crouch - .72) * 4, 0, 1) * Math.sin(t * 15) * .016, au = Math.max(0, s.arms || 0), squash = al * .07;
    const hp = lerp(.485, .285, cp) - Math.min(0, c) * .16 - squash + .03 * cp, hc = lerp(.490, .255, cp) - Math.min(0, c) * .20 - squash + .035 * au;
    const P = V.add([-le * .045 + n1 * wb + wig, deck(-.38 + sh) - .028, -.375 + sh * .96 + .05 * s.weight + .05 * cp], u, hp), C = V.add([-le * .105 + n2 * wb, deck(.22 + sh) - .028, .235 + sh * .98 + .06 * s.weight + .02 * cp], u, hc);
    const S = trunk(P, C, .012 + .035 * cp + .16 * (s.fold || 0) - .03 * au, V.norm(V.cross(V.norm(V.add(u, [-le * .30, 0, 0])), FW)));
    const wide = .012 + .030 * cp + .022 * al; for (const [n, x] of [['L', 1], ['R', -1]]) { const st = x * g * .045, fz = .285 + st + sh + .03 * cp, bz = -.385 - st * .8 + sh * .96 + .03 * cp; let F = [(.080 + wide) * x, deck(fz), fz], up = UP, fw = FW;
      if (s.tube > .01 && x === s.wallSide) F = V.mix(F, [x * .36, .30 + .03 * Math.sin(t * 9), .42], s.tube); // trails a paw along the wall
      if (s.grab > .01) F = V.mix(F, x === g ? [x * .16, .70 + .02 * Math.sin(t * 16), .66] : [x * .225, .085, .16], s.grab); const lf = s.grab > .01 && x === g ? s.grab : s.tube > .01 && x === s.wallSide ? s.tube * .6 : 0; if (lf) { up = V.norm([0, 1 - lf * 1.2, -lf]); fw = V.norm([0, lf, 1 - .5 * lf]); }
      if (s.dt && !still) for (let i = 0; i < 3; i++) F[i] = spring(s, 'pw' + n + i, F[i], 20, .7, s.dt); fore(S, n, F, up, fw); hind(S, n, [(.086 + wide) * x, deck(bz), bz], UP, FW, lerp(.40, 1.12, cp)); }
    return head(S, .80 - .34 * cp + .25 * au, .95 + .1 * cp, [-le * .62 + n2 * .05, -.10 - .10 * cp + .22 * au, 1], V.norm(V.add(UP, u, 1)));
  }
  // flat on his belly; front paws paddle over the rails, back legs tucked like a sphinx
  function prone(s) {
    const t = s.stroke, k = s.paddle, r = .05 * k * Math.sin(t), b = .010 * Math.sin(s.time * 2.2) * (1 - k); const S = trunk([0, .212, -.40], [.012 * k * Math.sin(t), .225 + .03 * k + b, .19], -.012, V.norm([1, r, 0]));
    for (const [n, x, ph] of [['L', 1, 0], ['R', -1, Math.PI]]) { const a = t + ph, sn = Math.sin(a), pd = [(.285 - .05 * Math.max(0, sn)) * x, .02 + .17 * sn, .36 - .23 * Math.cos(a)], pit = k * clamp(-sn, 0, 1); fore(S, n, V.mix([.085 * x, deck(.42), .42], pd, k), V.norm([0, 1 - .5 * pit, .9 * pit]), V.norm([0, -.9 * pit, 1 - .5 * pit]), 0); hind(S, n, [.135 * x, deck(-.32), -.32 + .015 * k * sn], UP, V.norm([.12 * x, 0, 1]), 1.30); }
    return head(S, .85, .82, [.10 * k * Math.sin(t), .02, 1], UP);
  }
  // getting up: front paws push the chest up, back paws gather under him, then he rises out of a crouch
  const POP = .82; function popup(s, upL, t) {
    const sit = () => { const S = trunk([0, .255, -.40], [0, .43, .15], .02, [1, 0, 0]); for (const [n, x] of [['L', 1], ['R', -1]]) { fore(S, n, [.10 * x, deck(.27), .27], UP, FW); hind(S, n, [.125 * x, deck(-.33), -.33], UP, FW, 1.28); } return head(S, .75, .8, [0, 0, 1], UP); };
    const low = () => quad(Object.assign({}, s, { crouch: .95, lean: s.lean * .4, arms: 0 }), upL, true), T = [0, .24, .50, POP], K = [() => prone(s), sit, low, () => stance(s, upL)]; let i = 0; while (i < 2 && t > T[i + 1]) i++; let v = clamp((t - T[i]) / (T[i + 1] - T[i]), 0, 1); v = v * v * (3 - 2 * v); return fix(mixS(K[i](), K[i + 1](), v));
  }
  // cat paddle: back just awash, head high, all four legs trotting under the surface (Y = 0)
  function swim(s) {
    const k = s.paddle, w = s.time * 5.5, t = lerp(0, s.stroke * 1.5, 1) + w * (1 - .55 * k), am = .6 + .4 * k, bob = .015 * Math.sin(s.time * 2.3); const S = trunk([.012 * Math.sin(t), -.20 + .07 * k + bob, -.33], [-.010 * Math.sin(t), -.075 + bob, .24], 0, V.norm([1, .07 * Math.sin(t), 0]));
    for (const [n, x, ph] of [['L', 1, 0], ['R', -1, Math.PI]]) { const a = t + ph, b = a + Math.PI * .85, pf = clamp(-Math.sin(a), 0, 1); fore(S, n, V.add(S['sh' + n], [.025 * x, -.27 + .10 * am * Math.sin(a), .07 - .17 * am * Math.cos(a)]), V.norm([0, 1, .8 * pf]), V.norm([0, -.9 * pf, 1])); hind(S, n, V.add(S['hip' + n], [.03 * x, -.36 + .07 * am * Math.sin(b), -.03 - .18 * am * Math.cos(b)]), UP, V.norm([0, -.35, 1]), .75); }
    return head(S, .95, .75, [.05 * Math.sin(s.time * .9), .10, 1], UP);
  }
  // under water: stretched out, big sweeps of the front legs and a long frog kick behind
  function dive(s) {
    const t = lerp(0, s.stroke, 1) * .9 + s.time * 1.6, S = trunk([0, -.06 + .02 * Math.sin(t * 2), -.33], [0, -.03 - .02 * Math.sin(t * 2), .24], -.01, V.norm([1, .10 * Math.sin(t), 0]));
    for (const [n, x, ph] of [['L', 1, 0], ['R', -1, Math.PI]]) { const a = t + ph, c = Math.cos(a), sn = Math.sin(a), b = a + Math.PI * .5, v = V.norm([.35 * x * (.5 - .5 * c) + .08 * x, -.42 + .35 * c - .2 * Math.max(0, sn), .72 * c + .25]); fore(S, n, V.add(S['sh' + n], v, .38), UP, v, -.05); hind(S, n, V.add(S['hip' + n], [(.05 + .06 * Math.max(0, Math.sin(b))) * x, -.17 + .15 * Math.sin(b), -.40 + .07 * Math.cos(b)]), V.norm([0, .45, 1]), V.norm([0, .1, -1]), .15); }
    return head(S, .42, .95, [0, .06, 1], UP);
  }
  // superman: claws on the rails, whole body stretched out behind the board
  function superman(s) {
    const w = Math.sin(s.time * 9) * .02, S = trunk([0, .42 + w, -1.13], [0, .37, -.55], -.03, [1, 0, 0]); for (const [n, x] of [['L', 1], ['R', -1]]) { fore(S, n, [.205 * x, .10, -.20], V.norm([0, .75, -.6]), V.norm([0, .1, 1])); hind(S, n, [.13 * x, .46 - w * 2 * x, -1.72], V.norm([0, .15, 1]), V.norm([0, .25, -1]), .1); }
    return head(S, .75, .8, [0, .08, 1], UP);
  }
  // the tail follows the hips a beat late, curls up behind and swings against each turn
  const tailInv = Array.from({ length: NT }, (_, i) => M4.inv(frame(V.add(TR, [0, 0, -1], TL * i), [0, 0, -1], [1, 0, 0])));
  const mdir = (m, v) => [0, 1, 2].map(r => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2]);
  function tailBones(T, m, dt, s) {
    const b0 = V.norm(mdir(m, [0, -.25, -1])), st = clamp(-b0[1] * 1.6 - .3, 0, 1), back = V.norm(V.mix(b0, V.norm(mdir(m, [0, 1, -.45])), st)), side = V.norm(mdir(m, [1, 0, 0])), dn = mdir(m, [0, -1, 0]), flat = clamp(back[1] * 1.4 - .3, 0, 1), t = s.time, D = clamp(dt, 0, .033); let o = V.add(mdir(m, TR), [m[12], m[13], m[14]]); const out = [];
    for (let i = 0; i < NT; i++) { const u = i / (NT - 1), up = [.05, .30, .62, .95, .55][i] * (1 - .5 * (s.sup || 0)), sw = (Math.sin(t * 2.1 - i * .75) * .20 + Math.sin(t * 5.3 - i * .9) * .05) * (.3 + u) - (s.lean || 0) * .55 * (.4 + u), g = V.norm(V.add(V.add(V.mul(back, (1 - .45 * u) * (1 - .45 * flat)), [0, 1, 0], up), V.add(V.mul(side, sw), dn, flat * [1.5, 1.25, .35, -.55, -1.5][i]), 1)); const q = T[i] || (T[i] = { d: g, v: [0, 0, 0] }), w = 15 - 1.7 * i;
      for (let k = 0; k < 2; k++) { q.v = V.add(V.mul(q.v, Math.exp(-D * .5 * w * .8)), V.sub(g, q.d), w * w * D * .5); q.d = V.norm(V.add(q.d, q.v, D * .5)); } out.push(M4.mul(frame(o, q.d, side), tailInv[i])); o = V.add(o, q.d, TL); } return out;
  }
  // blending joints shortens bones, so rebuild the spine and every leg at true length afterwards
  function fix(S) {
    const oC = S.C; fixSpine(S); const mv = V.sub(S.C, oC), pair = (a, b, w, m) => { const c = V.add(V.mix(S[a], S[b], .5), m), d = V.norm(V.sub(S[a], S[b])); S[a] = V.add(c, d, w); S[b] = V.add(c, d, -w); }; S.H = V.add(S.C, V.norm(V.sub(V.add(S.H, mv), S.C)), L.nk); pair('shL', 'shR', .082, mv); pair('hipL', 'hipR', .072, [0, 0, 0]); S.look = V.norm(S.look); S.hu = V.norm(S.hu);
    for (const n of ['L', 'R']) for (const [r, m, e, p, q, a, b, c, k] of [['sh', 'el', 'wr', 'pf', 'tf', L.ua, L.fa, L.pa, 'ep'], ['hip', 'kn', 'an', 'pb', 'tb', L.th, L.sk, L.mt, 'kp']]) { const v = V.norm(V.sub(S[e + n], S[p + n])), f = V.norm(V.sub(S[q + n], S[p + n])); [S[m + n], S[e + n]] = ik(S[r + n], V.add(S[p + n], v, c), a, b, V.norm(S[k + n])); S[p + n] = V.add(S[e + n], v, -c); S[q + n] = V.add(S[p + n], f, L.toe); } return S;
  }
  const mixS = (a, b, t) => { const o = {}; for (const k in a) o[k] = V.mix(a[k], b[k], t); return o; };
  const xform = (S, X, Y, Z, O) => { const o = {}; for (const k in S) { const p = S[k], v = V.add(V.add(V.mul(X, p[0]), Y, p[1]), Z, p[2]); o[k] = /^(look|hu|ep|kp)/.test(k) ? v : V.add(v, O); } return o; };

  // ---------- ragdoll for wipeouts
  const KEYS = Object.keys(J), LINKS = [['P', 'M'], ['M', 'C'], ['P', 'C'], ['C', 'H'], ['M', 'H'], ['shL', 'shR'], ['hipL', 'hipR'], ['shL', 'hipR'], ['shR', 'hipL'], ['shL', 'hipL'], ['shR', 'hipR'], ...['L', 'R'].flatMap(n => [['C', 'sh' + n], ['M', 'sh' + n], ['H', 'sh' + n], ['P', 'hip' + n], ['M', 'hip' + n], ['sh' + n, 'el' + n], ['el' + n, 'wr' + n], ['wr' + n, 'pf' + n], ['pf' + n, 'tf' + n], ['wr' + n, 'tf' + n], ['hip' + n, 'kn' + n], ['kn' + n, 'an' + n], ['an' + n, 'pb' + n], ['pb' + n, 'tb' + n], ['an' + n, 'tb' + n]])].map(([a, b]) => [a, b, len(J[a], J[b])]);
  class Ragdoll {
    constructor(S, v) { this.S = S; this.q = {}; this.p = {}; for (const k of KEYS) { this.p[k] = [...S[k]]; this.q[k] = V.add(S[k], V.add(v, [(Math.random() - .5) * 5, 2.2 + Math.random() * 1.5, (Math.random() - .5) * 5]), -1 / 60); } this.t = 0; }
    step(waterY, flow) {
      this.t += 1 / 60; const p = this.p, w = this.t * 3; for (const k of KEYS) { const a = p[k], b = this.q[k], y = waterY(a), sub = clamp((y - a[1]) * 4 + .3, 0, 1), dr = 1 - .055 * sub; const v = V.mul(V.sub(a, b), dr); this.q[k] = [...a]; const i = KEYS.indexOf(k); const f = V.mul([Math.sin(w * 1.7 + i * 1.3) * 26, Math.cos(w * 2.1 + i * .9) * 18, Math.sin(w * 1.3 + i * 2.1) * 26], sub * Math.max(0, 1 - this.t / 2.2)); const fl = V.mul(V.sub(flow, V.mul(v, 60)), sub * 1.6); p[k] = V.add(V.add(a, v), V.add(V.add(f, fl), [0, -9.8 + sub * 15, 0]), 1 / 3600); }
      for (let i = 0; i < 6; i++) for (const [a, b, l] of LINKS) { const d = V.sub(p[b], p[a]), D = V.len(d) || 1e-4, c = (D - l) / D * .5; p[a] = V.add(p[a], d, c); p[b] = V.add(p[b], d, -c); }
    }
    pose() { const p = this.p, S = { ...p }, f = V.norm(V.sub(p.C, p.P)), x = V.norm(V.sub(p.shL, p.shR)), u = V.norm(V.cross(f, x)); S.look = V.norm(V.add(f, V.norm(V.sub(p.H, p.C)), .35)); S.hu = u; for (const n of ['L', 'R']) { S['ep' + n] = V.mul(f, -1); S['kp' + n] = f; } return S; }
  }
  return { build, stance, prone, swim, dive, superman, popup, POP, tailBones, fix, spring, mixS, xform, toBones, Ragdoll, rocker };
})();
