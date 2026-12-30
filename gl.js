/* Small WebGL2 helper layer */
let gl;
const GLX = {
  init(canvas) {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This game needs WebGL 2, which this browser does not provide.');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This game needs floating-point render targets, which this graphics driver does not provide.');
    this.smooth = !!gl.getExtension('OES_texture_float_linear'); // many iPhones cannot smooth 32-bit textures; the one that needs it (the wave table) is then smoothed in the shader
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
  },
  prog(name, vs, fs, defs = '') {
    const mk = (type, src) => {
      const s = gl.createShader(type), full = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;precision highp sampler2DShadow;\n' + (this.smooth ? '' : '#define NO_SMOOTH\n') + defs + src;
      gl.shaderSource(s, full); gl.compileShader(s); return [s, full];
    };
    const p = gl.createProgram(), [v, vsrc] = mk(gl.VERTEX_SHADER, vs), [f, fsrc] = mk(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    const P = { p, name, u: null, check() {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const log = [gl.getShaderInfoLog(v), gl.getShaderInfoLog(f), gl.getProgramInfoLog(p)].join('\n'), m = /ERROR: \d+:(\d+)/.exec(log), src = (gl.getShaderInfoLog(v) || '').includes('ERROR') ? vsrc : fsrc;
        throw new Error('Shader ' + name + ': ' + log.slice(0, 900) + (m ? '\n> ' + src.split('\n').slice(Math.max(0, m[1] - 2), +m[1] + 1).join('\n> ') : ''));
      }
      this.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); this.u[nm] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size }; }
      return this;
    } };
    return P;
  },
  use(P, un = {}) {
    if (!P.u) P.check(); gl.useProgram(P.p); this.cur = P; this.unit = 0; this.set(G.uniforms); this.set(un);
  },
  set(un) {
    const U = this.cur.u;
    for (const k in un) {
      const u = U[k], v = un[k]; if (!u || v == null) continue;
      switch (u.t) {
        case gl.FLOAT: u.n > 1 ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(u.l, v); break; case gl.INT_VEC2: gl.uniform2iv(u.l, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.l, false, v); break;
        default: { // samplers keep a stable unit per name within a program
          if (u.unit === undefined) u.unit = this.cur.nu = (this.cur.nu ?? -1) + 1;
          gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(v.target, v.t); gl.uniform1i(u.l, u.unit);
        }
      }
    }
  },
  tex(w, h, fmt, o = {}) {
    const F = { rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], r11: [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT], depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT] }[fmt];
    const target = o.d3 ? gl.TEXTURE_3D : o.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(target, t);
    const lv = o.mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
    if (target === gl.TEXTURE_2D) gl.texStorage2D(target, lv, F[0], w, h); else gl.texStorage3D(target, lv, F[0], w, h, o.d3 || o.layers);
    if (o.data) target === gl.TEXTURE_2D ? gl.texSubImage2D(target, 0, 0, 0, w, h, F[1], F[2], o.data) : gl.texSubImage3D(target, 0, 0, 0, 0, w, h, o.d3 || o.layers, F[1], F[2], o.data);
    const fil = o.nearest || fmt === 'rgba32f' && !this.smooth ? gl.NEAREST : gl.LINEAR; gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, fil); gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : fil);
    const wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(target, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(target, gl.TEXTURE_WRAP_T, o.clampT ? gl.CLAMP_TO_EDGE : wr); if (o.d3) gl.texParameteri(target, gl.TEXTURE_WRAP_R, wr);
    if (o.aniso && this.aniso) gl.texParameterf(target, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso);
    if (o.compare) { gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    return { t, target, w, h, F, free: () => gl.deleteTexture(t) };
  },
  mips(T) { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(T.target, T.t); gl.generateMipmap(T.target); },
  fbo(cols, depth) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    cols.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.t, 0));
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.t, 0);
    gl.drawBuffers(cols.length ? cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
    return { f, w: (cols[0] || depth).w, h: (cols[0] || depth).h, tex: cols, depth };
  },
  target(F) { gl.bindFramebuffer(gl.FRAMEBUFFER, F ? F.f : null); gl.viewport(0, 0, F ? F.w : gl.drawingBufferWidth, F ? F.h : gl.drawingBufferHeight); },
  full() { gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); },
  mesh(attrs, index, inst) { // attrs: {loc:[array,size]}
    const v = gl.createVertexArray(); gl.bindVertexArray(v);
    const pi = []; const put = (o, div) => { for (const l in o) { const [a, n] = o[l], b = gl.createBuffer(); if (div) pi.push([l, n, b]); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(l, div); } };
    put(attrs, 0); let count = Object.values(attrs)[0][0].length / Object.values(attrs)[0][1], ni = 0; if (inst) { put(inst.attrs, 1); ni = inst.count; }
    if (index) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); count = index.length; }
    gl.bindVertexArray(null);
    // with plots, vp is given and only runs of plots inside the view are drawn
    const plots = inst && inst.plots, seen = (p, vp) => { for (const [r, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]]) { let d = vp[15] + s * vp[12 + r]; for (let c = 0; c < 3; c++) { const k = vp[c * 4 + 3] + s * vp[c * 4 + r]; d += k * (k > 0 ? p.hi[c] : p.lo[c]); } if (d < 0) return false; } return true; };
    return { plots, draw(many, vp) { gl.bindVertexArray(v); if (plots && vp) { const run = (at, n) => { for (const [l, w, b] of pi) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(l, w, gl.FLOAT, false, 0, at * w * 4); } gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0, n); }; let at = 0, n = 0; for (const p of plots) if (seen(p, vp)) { if (n && at + n === p.at) n += p.n; else { if (n) run(at, n); at = p.at; n = p.n; } } if (n) run(at, n); return; } if (many) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0, many); else if (index) ni ? gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0, ni) : gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0); else ni ? gl.drawArraysInstanced(gl.TRIANGLES, 0, count, ni) : gl.drawArrays(gl.TRIANGLES, 0, count); } };
  }
};
const M4 = {
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), d = 1 / (n - f); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * d, -1, 0, 0, 2 * f * n * d, 0]); },
  ortho(r, t, n, f) { return new Float32Array([1 / r, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  look(e, f, up) { // f = forward direction
    const z = V.mul(V.norm(f), -1), x = V.norm(V.cross(up, z)), y = V.cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]);
  },
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  inv(m) {
    const a = Array.from({ length: 4 }, (_, r) => [m[r], m[4 + r], m[8 + r], m[12 + r], +(r == 0), +(r == 1), +(r == 2), +(r == 3)]);
    for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;[a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; for (let c = 0; c < 8; c++) a[i][c] /= d; for (let r = 0; r < 4; r++) if (r != i) { const f = a[r][i]; for (let c = 0; c < 8; c++) a[r][c] -= f * a[i][c]; } }
    const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c]; return o;
  },
  basis(x, y, z, o) { return new Float32Array([...x, 0, ...y, 0, ...z, 0, ...o, 1]); }
};
const G = { uniforms: {} };
