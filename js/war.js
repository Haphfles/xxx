/* The island at war: burning hills, black smoke, bombers, falling bombs, flak. Everything lives in the land's own frame */
const GLSL_BURN = `uniform vec4 uFire[16];uniform vec4 uBoom;uniform float uEden;
vec4 burning(vec3 p,sampler3D n3){float n=texture(n3,vec3(p.xz*.0053,.37)).a*.6+texture(n3,vec3(p.xz*.021,.71)).a*.4;float m=-1.;for(int i=0;i<16;i++)m=max(m,1.-distance(p.xz,uFire[i].xy)/uFire[i].z);m+=(n-.5)*1.5;
 float ch=smoothstep(.02,.22,m);float fl=texture(n3,vec3(p.xz*.045,uTime*.09)).g*.6+texture(n3,vec3(p.xz*.13,uTime*.21)).g*.4;float ln=smoothstep(-.03,.06,m)*smoothstep(.34,.10,m);float em=ln*smoothstep(.40,.72,fl)+.35*ch*smoothstep(.62,.80,fl);return vec4(vec3(1.,.30,.055)*em*22.,ch);}
vec3 boom(vec3 p,vec3 N){vec3 d=uBoom.xyz-p;float r2=dot(d,d);return vec3(1.,.46,.15)*uBoom.w*max(.25+dot(N,d)/sqrt(r2+1.),0.)/(1.+r2/1600.);}
`;
const VS_WAR = `layout(location=0)in vec4 aI;layout(location=1)in vec4 aJ;uniform mat4 uVP;uniform vec3 uCam;out vec2 vQ;out vec3 vPw;out float vD;out vec2 vM;flat out vec4 vJ;flat out vec4 vI;flat out vec3 vR;
void main(){int s=gl_VertexID/6,k=gl_VertexID%6;float x=(k==1||k==2||k==4)?1.:-1.,y=(float(s)+((k==2||k==4||k==5)?1.:0.))/12.*2.-1.;vQ=vec2(x,y);vJ=aJ;vI=aI;float ty=aJ.x,sz=aI.w;vec3 to=uCam-aI.xyz;vec3 R=normalize(vec3(to.z,0.,-to.x)),U=vec3(0,1,0);float v=y*.5+.5;vec3 p;
 if(ty<.5){float H=sz*aJ.w,w=sz*(.16+.95*pow(v,.75));p=aI.xyz+U*H*v+vec3(.62,0.,-.20)*H*pow(v,1.45)*.75;vM=vec2(x*w,v*H);p+=R*x*w;}
 else if(ty<1.5){float w=sz*.62,H=sz*aJ.w;vM=vec2(x*w,v*H);p=aI.xyz+R*x*w+U*(v*H-.12*sz)+vec3(.35,0,0)*H*v*v;}
 else if(ty<3.5||ty>4.5&&ty<5.5){U=normalize(cross(to,R));if(U.y<0.)U=-U;vM=vec2(x,y)*sz;p=aI.xyz+(R*x+U*y)*sz;}
 else if(ty<4.5){vec3 d=normalize(vec3(aJ.y,aJ.z,aJ.w));vec3 sd=normalize(cross(d,to));float L=length(to);p=aI.xyz+d*y*sz+sd*x*max(.35,L*.0011);vM=vec2(0.);}
 else{p=aI.xyz+vec3(x*sz,y*sz*aJ.w,0.);vM=vec2(x*sz,y*sz*aJ.w);}
 vR=R;vPw=p;gl_Position=uVP*vec4(p,1.);vD=gl_Position.w;}`;
const FS_WAR = GLSL_LIGHT + `in vec2 vQ;in vec3 vPw;in float vD;in vec2 vM;flat in vec4 vJ;flat in vec4 vI;flat in vec3 vR;out vec4 o;uniform sampler2D uDepth;uniform sampler3D uN3;uniform vec2 uNF;uniform vec4 uBoom;
float bl(vec3 p){return texture(uN3,p).g*.55+texture(uN3,p*2.7+.31).g*.30+texture(uN3,p*6.1+.17).g*.15;}
vec3 fire(float h){h=clamp(h,0.,1.);return vec3(1.,.36*h+.10,.03+.16*h*h)*h*h*34.;}
void main(){float ty=vJ.x,sd=vJ.y;float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r*2.-1.;float ld=2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));float df=ld-vD;if(df<0.)discard;
 float a=0.;vec3 e=vec3(0.),col=vec3(0.);vec3 sl=vec3(dot(uSun,vR),uSun.y,0.);sl=sl/(length(sl.xy)+.2);float v=vQ.y*.5+.5;
 vec3 bm=vec3(1.,.42,.13)*uBoom.w/(1.+dot(uBoom.xyz-vPw,uBoom.xyz-vPw)/9000.)*.28;
 if(ty<.5){ // a column of black smoke, boiling upward
  float S=vI.w,t=uTime*14.;vec3 c=vec3(vM.x,vM.y-t,sd*400.+uTime*2.)/S;float w=texture(uN3,c*.10+.5).a+.5*texture(uN3,c*.23).a-.75;float x=vQ.x+w*1.15*(.35+v);if(abs(x)>1.25)discard;vec3 q=c*vec3(.22,.17,.22);q.x+=w*.12;float n=bl(q);float ed=1.-x*x;float d=ed*1.15-(1.-n)*1.25;a=smoothstep(-.10,.22,d)*smoothstep(1.,.50,v+.25*(n-.5))*smoothstep(0.,.025,v)*.96;if(a<.004)discard;
  float n2=bl(q+vec3(sl.xy,0.)*.050);float l=clamp(.42+(n-n2)*2.6+x*sl.x*.32,0.,1.);float up=clamp(.35+n*.9-.2*ed,0.,1.);vec3 al=mix(vec3(.012,.011,.011),vec3(.050,.047,.046),smoothstep(.1,1.,v));col=al*(uSunE*l*.42+uAmb*up*1.1);
  e=vec3(1.,.30,.06)*(5.*exp(-v*24.)*(.25+n*n*2.)+.16*exp(-v*7.)*n)*(.8+.2*sin(uTime*7.+sd*40.));e+=bm*n*.22;}
 else if(ty<1.5){float S=vI.w;vec3 c=vec3(vM.x,vM.y-uTime*26.,sd*300.)/S;float n=bl(c*vec3(.42,.24,.4)),w=texture(uN3,c*.3+.2).a-.5;float x=vQ.x+w*1.5*v;float d=(1.-abs(x)/(1.-.72*v))*1.1+n*1.25-1.05-v*.75;a=smoothstep(0.,.35,d);if(a<.004)discard;e=fire(.32+d*.85)*(.8+.3*sin(uTime*11.+sd*90.));a*=.55;}
 else if(ty<2.5){ // fireball rolling over into smoke
  float t=vJ.z,S=vI.w;vec2 p=vQ;float r=length(p*vec2(1.,1.+.25*smoothstep(1.,4.,t)*step(p.y,0.)));vec3 c=vec3(p*.24,sd*7.+t*.03);c.y-=t*.03;float n=bl(c);float g=.20+.62*(1.-exp(-t*2.4))+.16*smoothstep(1.,8.,t);float d=g*1.25-r-(1.-n)*.62;a=smoothstep(0.,.16,d)*smoothstep(9.,3.5,t+n*2.);
  float ht=clamp(1.25*exp(-t*.95)+(n-.5)*1.5-.22*smoothstep(.5,2.5,t)-r*.35,0.,1.);float n2=bl(c+vec3(sl.xy,0.)*.045);col=vec3(.045,.040,.037)*(uSunE*clamp(.45+(n-n2)*2.6,0.,1.)*.42+uAmb*1.);e=fire(ht)*step(t,5.)*(1.+2.*exp(-t*9.));
  float an=atan(p.y,p.x)*9.,rk=fract(sin(floor(an)*12.99+sd*578.2)*43758.5),rr=(.35+.6*rk)*(1.-exp(-t*2.2));vec2 sq=vec2(cos((floor(an)+.5)/9.),sin((floor(an)+.5)/9.))*rr;sq.y+=.35*t*step(0.,sq.y)-.42*t*t;float sp=smoothstep(.022,.004,length(p-sq))*step(.35,rk)*smoothstep(1.8,.2,t);e+=vec3(1.,.55,.2)*sp*40.*(1.-a);
  float gl=exp(-dot(p,p)*5.)*exp(-t*3.2);if(a<.003&&sp<.01&&gl<.004)discard;o=vec4(aerial(col,vPw)*a+(e*max(a,sp)+vec3(1.,.5,.2)*gl*9.*(1.-smoothstep(.7,1.,length(p)))),a);o*=clamp(df/12.,0.,1.);return;}
 else if(ty<3.5){float t=vJ.z;float n=bl(vec3(vQ*.42,sd*9.+t*.04));float d=.35+.5*(1.-exp(-t*5.))-length(vQ)*.95-(1.-n)*.45;a=smoothstep(0.,.2,d+.1)*smoothstep(5.,1.,t)*.85;if(a<.004)discard;col=vec3(.035)*(uSunE*n*.4+uAmb);e=vec3(1.,.55,.22)*30.*exp(-t*16.);}
 else if(ty<4.5){float f=(1.-abs(vQ.x))*(1.-vQ.y*vQ.y);o=vec4(vec3(1.,.42,.14)*f*22.,0.);return;}
 else if(ty<5.5){float r=length(vQ);float g=pow(max(1.-r,0.),2.2)*vJ.z*(.85+.15*sin(uTime*5.+sd*50.));o=vec4(vec3(1.,.36,.09)*g*clamp(df/40.,0.,1.),0.);return;}
 else{ // the pall hanging over the whole coast
  vec3 c=vec3(vM.x-uTime*5.,vM.y*2.1,sd*300.)/2600.;float n=bl(c*.9)*.7+texture(uN3,c*.35).a*.45;a=smoothstep(.36,.74,n+.12-.20*vQ.y*vQ.y)*smoothstep(1.,.35,abs(vQ.x))*smoothstep(1.,.25,vQ.y)*smoothstep(-1.,-.35,vQ.y)*.86;if(a<.004)discard;float n2=bl((c+vec3(sl.xy,0.)*.05)*.9);col=vec3(.060,.050,.045)*(uSunE*clamp(.4+(n-n2)*2.,0.,1.)*.5+uAmb*.9);e=vec3(1.,.27,.055)*.9*smoothstep(.35,-.8,vQ.y)*n+bm*.12;}
 a*=clamp(df/(ty<1.5?9.:5.),0.,1.);o=vec4(aerial(col,vPw)*a+e*a*exp(-vD*uFog),a);}`;
const VS_PLANE = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;uniform mat4 uVP,uM;out vec3 vP,vN,vC;void main(){vec4 p=uM*vec4(aP,1.);vP=p.xyz;vN=mat3(uM)*aN;vC=aC;gl_Position=uVP*p;}`;

const War = {
  t: 0, sites: [], booms: [], bombs: [], planes: [], tracers: [], fx: null, n: 0, MAX: 420, next: 2, nextF: 5, light: [0, 0, 0, 0], heard: [],
  loft(o, rings, ax, col) { // ellipse rings along an axis -> smooth hull. ring: [along, u, v, ru, rv]
    const [A, U, W] = ax === 'z' ? [[0, 0, 1], [1, 0, 0], [0, 1, 0]] : ax === 'x' ? [[1, 0, 0], [0, 0, 1], [0, 1, 0]] : [[0, 1, 0], [0, 0, 1], [1, 0, 0]], n = 14, b = o.P.length / 3;
    rings.forEach((r, j) => { for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a); o.P.push(...V.add(V.add(V.mul(A, r[0]), U, r[1] + c * r[3]), W, r[2] + s * r[4])); o.N.push(...V.norm(V.add(V.mul(U, c / Math.max(.01, r[3])), W, s / Math.max(.01, r[4])))); o.C.push(...col); if (j && i < n) { const k = b + (j - 1) * (n + 1) + i; o.I.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } } });
  },
  // angular, tailless and grey: aircraft of 2030
  facet(o, pts, ridge, col) { // half outline [x, z] from nose to tail, mirrored; ridge: [z, top, bottom] along the centre
    const T = (a, b, c) => { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))), i = o.P.length / 3; o.P.push(...a, ...b, ...c); for (let q = 0; q < 3; q++) { o.N.push(...n); o.C.push(...col); } o.I.push(i, i + 1, i + 2); }, at = (z, k) => { let a = ridge[0], b = a; for (const r of ridge) { if (r[0] >= z) a = r; if (r[0] <= z) { b = r; break; } } const t = a[0] === b[0] ? 0 : (a[0] - z) / (a[0] - b[0]); return [0, a[k] + (b[k] - a[k]) * t, z]; };
    for (const s of [1, -1]) for (let i = 0; i < pts.length - 1; i++) { const a = [pts[i][0] * s, pts[i][2] || 0, pts[i][1]], b = [pts[i + 1][0] * s, pts[i + 1][2] || 0, pts[i + 1][1]], zl = ridge[ridge.length - 1][0], cl = z => clamp(z, zl, ridge[0][0]); for (const k of [1, 2]) { const p = at(cl(a[2]), k), q = at(cl(b[2]), k); if ((s > 0) === (k === 1)) { T(a, p, b); T(b, p, q); } else { T(a, b, p); T(b, q, p); } } }
  },
  bomber() {
    const o = { P: [], N: [], C: [], I: [] }, g = [.075, .08, .09], d = [.03, .032, .036]; this.facet(o, [[0, 10], [2.2, 7.4], [7, 2.5], [20, -7.6, .3], [19.2, -9.6, .3], [11, -5.4], [7.4, -9.4], [3.6, -6.4], [0, -9.6]], [[10, 0, 0], [6, 1.25, -.7], [0, 2.0, -1.1], [-6, 1.0, -.7], [-9.6, .05, -.05]], g); for (const s of [1, -1]) this.loft(o, [[3.6, s * 3.6, .75, .3, .1], [2.2, s * 3.6, .95, 1.0, .45], [-3.6, s * 3.6, .7, 1.0, .45], [-5.4, s * 3.6, .35, .7, .1]], 'z', d); return this.mk(o);
  },
  fighter() {
    const o = { P: [], N: [], C: [], I: [] }, g = [.085, .09, .10], d = [.02, .022, .026]; this.facet(o, [[0, 7.2], [.9, 3.6], [1.7, 1.6], [5.2, -2.6], [5.0, -3.9], [2.2, -3.5], [2.4, -5.0], [.8, -4.6], [0, -5.0]], [[7.2, 0, 0], [3.5, .75, -.45], [0, .85, -.6], [-3.5, .55, -.4], [-5, .15, -.1]], g); this.loft(o, [[4.4, 0, .5, .05, .05], [3.0, 0, .75, .38, .36], [1.0, 0, .8, .35, .25], [.2, 0, .8, .05, .05]], 'z', d);
    for (const s of [1, -1]) { const a = [s * 1.1, .4, -2.0], b = [s * 1.1, .4, -4.4], c = [s * 2.3, 2.3, -5.0], e = [s * 2.2, 2.2, -3.9]; for (const [p, q, r] of [[a, b, c], [a, c, e], [a, c, b], [a, e, c]]) { const n = V.norm(V.cross(V.sub(q, p), V.sub(r, p))), i = o.P.length / 3; o.P.push(...p, ...q, ...r); for (let k = 0; k < 3; k++) { o.N.push(...n); o.C.push(...g); } o.I.push(i, i + 1, i + 2); } } return this.mk(o);
  },
  bombMesh() { const o = { P: [], N: [], C: [], I: [] }; this.loft(o, [[-1.6, 0, 0, .5, .06], [-1.2, 0, 0, .15, .15], [0, 0, 0, .42, .42], [1, 0, 0, .38, .38], [1.5, 0, 0, .04, .04]], 'z', [.03, .03, .03]); return this.mk(o); },
  mk(o) { return GLX.mesh({ 0: [new Float32Array(o.P), 3], 1: [new Float32Array(o.N), 3], 2: [new Float32Array(o.C), 3] }, new Uint32Array(o.I)); },
  init() {
    let sd = 77; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    this.mB = this.bomber(); this.mF = this.fighter(); this.mX = this.bombMesh(); const N = 16; this.fires = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { const x = -1500 + 2900 * (i + .2 + .6 * r()) / N, far = i % 3 === 0, d = far ? 520 + r() * 420 : 130 + r() * 260, y = Coast.height(x, d), z = d + Wave.shore0(x), rad = 38 + r() * 50 + (far ? 30 : 0); this.sites.push({ p: [x, y, z], r: rad, s: r(), w: 34 + r() * 34 + (far ? 24 : 0), h: 7.5 + r() * 5, fl: Array.from({ length: 7 }, () => { const a = r() * 6.28, q = rad * Math.sqrt(r()) * .75, fx = x + Math.cos(a) * q, fz = z + Math.sin(a) * q; return [fx, Coast.height(fx, fz - Wave.shore0(fx)) - 1, fz, 11 + r() * 20, r(), .9 + r() * .9]; }) }); this.fires.set([x, z, rad, r()], i * 4); }
    this.crash = Drift.fires(); { const c = this.crash.col, i = 7, x = c[0], z = c[2]; this.fires.set([x, z, 30, .4], i * 4); this.sites[i].gone = 1; }
    this.vao = gl.createVertexArray(); this.vbo = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, this.MAX * 32, gl.DYNAMIC_DRAW); for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); this.buf = new Float32Array(this.MAX * 8);
    for (let i = 0; i < 3; i++) this.wave(-900 + i * 1100); this.fly();
  },
  ground(x, z) { return Coast.height(x, z - Wave.shore0(x)); },
  wave(x0) { // a formation of heavy bombers running along the island
    const s = Math.random() < .5 ? 1 : -1, d = 170 + Math.random() * 380, y = 235 + Math.random() * 130, x = x0 ?? -s * 2300, n = 5; for (let i = 0; i < n; i++) { const k = Math.ceil(i / 2), side = i % 2 ? 1 : -1; this.planes.push({ m: 0, p: [x - s * k * 48, y + k * 7 * (i % 2 ? 1 : -.6), d + side * k * 42 + Wave.shore0(0)], v: [s * 74, 0, 0], sc: 1.5, ph: Math.random() * 6, drop: 1 + Math.random() * 6, load: 5 }); }
  },
  fly() { // a pair of fighters coming in low
    const s = Math.random() < .5 ? 1 : -1, d = 60 + Math.random() * 260, y = 85 + Math.random() * 70; for (const k of [0, 1]) this.planes.push({ m: 1, p: [-s * (2000 + k * 45), y + k * 9, d + k * 26], v: [s * 128, 0, 0], sc: 1.6, ph: Math.random() * 6, drop: 1e9, load: 0 });
  },
  boom(p, s) { this.booms.push({ p, s, t: 0, r: Math.random(), k: 2 }); if (this.booms.length > 46) this.booms.shift(); },
  update(dt, cam, quiet) {
    this.t += dt; const L = Wave.coast; if ((this.next -= dt) < 0) { if (this.planes.length < 22) this.wave(); this.next = 13 + Math.random() * 9; } if ((this.nextF -= dt) < 0) { this.fly(); this.nextF = 16 + Math.random() * 14; }
    let near = 1e9; for (const q of this.planes) { q.p = V.add(q.p, q.v, dt); q.bank = q.m ? .5 * Math.sin(this.t * .55 + q.ph) : .03 * Math.sin(this.t * .4 + q.ph); q.p[1] += Math.sin(this.t * .7 + q.ph) * dt * (q.m ? 5 : 1); if (q.m) q.p[2] += q.bank * dt * 26; else q.p[1] = Math.max(q.p[1], this.ground(q.p[0], q.p[2]) + 70); near = Math.min(near, V.len(V.sub([q.p[0], q.p[1], q.p[2] + L], cam)));
      if (!q.m && Math.abs(q.p[0]) < 1500 && (q.drop -= dt) < 0) { if (q.load-- > 0) { this.bombs.push({ p: V.add(q.p, [0, -4, 0]), v: [q.v[0] * .72, 0, (Math.random() - .5) * 5] }); q.drop = .32; } else { q.load = 5; q.drop = 4 + Math.random() * 7; } }
      if (!q.m && Math.random() < dt * .35 && Math.abs(q.p[0]) < 1800) this.booms.push({ p: V.add(q.p, [(Math.random() - .5) * 130, (Math.random() - .5) * 70, (Math.random() - .5) * 130]), s: 9 + Math.random() * 7, t: 0, r: Math.random(), k: 3 }); }
    this.planes = this.planes.filter(q => Math.abs(q.p[0]) < 2500);
    for (const b of this.bombs) { b.v[1] -= 13 * dt; b.p = V.add(b.p, b.v, dt); const y = this.ground(b.p[0], b.p[2]); if (b.p[1] < y) { b.dead = 1; const s = 20 + Math.random() * 22, p = [b.p[0], y + s * .30, b.p[2]]; this.boom(p, s); this.heard.push({ t: V.len(V.sub([p[0], p[1], p[2] + L], cam)) / 420, k: s / 60, pan: clamp((p[0] - cam[0]) / 700, -.8, .8) }); } } this.bombs = this.bombs.filter(b => !b.dead);
    for (const b of this.booms) { b.t += dt; if (b.k === 2) b.p[1] += dt * (9 + 5 * Math.exp(-b.t)); } this.booms = this.booms.filter(b => b.t < (b.k === 2 ? 9 : 5));
    // anti-aircraft fire from the hills, in bursts
    if (Math.random() < dt * 1.1) { const f = this.sites[Math.random() * 16 | 0], q = this.planes[Math.random() * this.planes.length | 0]; if (q) this.gun = { p: V.add(f.p, [30, 4, 0]), d: V.norm(V.sub(V.add(q.p, q.v, 1.2), f.p)), n: 14, t: 0 }; }
    if (this.gun && (this.gun.t -= dt) < 0 && this.gun.n-- > 0) { this.gun.t = .085; const j = () => (Math.random() - .5) * .05; this.tracers.push({ p: [...this.gun.p], v: V.mul(V.norm(V.add(this.gun.d, [j(), j(), j()])), 330), t: 0 }); } for (const q of this.tracers) { q.t += dt; q.v[1] -= 9 * dt; q.p = V.add(q.p, q.v, dt); } this.tracers = this.tracers.filter(q => q.t < 2.4);
    this.light = [0, -500, 0, 0]; for (const b of this.booms) if (b.k === 2) { const w = 95 * Math.exp(-b.t * 2.6) * b.s / 50; if (w > this.light[3]) this.light = [...b.p, w]; }
    for (const h of this.heard) if ((h.t -= dt) < 0 && !h.d) { h.d = 1; if (!quiet) Sound.boom(h.k, h.pan); } this.heard = this.heard.filter(h => !h.d); Sound.drone(quiet ? 0 : clamp(1 - near / 1100, 0, 1));
  },
  uniforms() { if (Drift.eden) return { uFire: this.calm = this.calm || new Float32Array(64).map((_, i) => i % 4 < 2 ? 1e6 : 1), uBoom: [0, -500, 0, 0], uEden: 1 }; return { uEden: 0, uFire: this.fires, uBoom: this.light }; },
  solid(P, cv, cc) { // aircraft and bombs, drawn with the land
    const D = (mesh, p, f, bank, sc) => { const z = V.norm(f), x0 = V.norm(V.cross([0, 1, 0], z)), x = V.rot(x0, z, bank), y = V.cross(z, x); GLX.set({ uM: M4.basis(V.mul(x, sc), V.mul(y, sc), V.mul(z, sc), p) }); mesh.draw(); };
    GLX.use(P.plane, { uVP: cv, uCam: cc }); for (const q of this.planes) D(q.m ? this.mF : this.mB, q.p, q.v, -q.bank * Math.sign(q.v[0]), q.sc); for (const b of this.bombs) D(this.mX, b.p, b.v, 0, 2.2);
  },
  smoke(P, cv, cc, dep, nf, lite) {
    const A = []; A.push([[0, 520, 1250], 2600, 6, .31, 0, .20, 9e9], [[-500, 380, 900], 1900, 6, .77, 0, .16, 8e9]); const dz = p => (p[0] - cc[0]) ** 2 + (p[2] - cc[2]) ** 2;
    { const c = this.crash, d = dz(c.col); A.push([c.col, 26, 0, .37, 0, 9.5, d + 60]); A.push([V.add(c.col, [0, 2, 0]), 46, 5, .6, .8, 0, d - 1]); c.fl.forEach((f, i) => A.push([f, f[3], 1, .13 + i * .17, 0, 1.3, dz(f)])); }
    this.sites.forEach((s, i) => { if (s.gone) return; const d = dz(s.p); if (!(lite && i % 2)) A.push([s.p, s.w, 0, s.s, 0, s.h, d + 900]); A.push([V.add(s.p, [0, 14, 0]), s.r * 2.6, 5, s.s, .9, 0, d - 1]); for (const f of lite ? s.fl.slice(0, 4) : s.fl) A.push([f, f[3], 1, f[4], 0, f[5], dz(f)]); });
    for (const b of this.booms) A.push([b.p, b.s * (b.k === 2 ? 1.25 + .16 * b.t : 1), b.k, b.r, b.t, 0, dz(b.p)]); for (const q of this.tracers) { const v = V.norm(q.v); A.push([q.p, 7, 4, v[0], v[1], v[2], dz(q.p)]); }
    A.sort((a, b) => b[6] - a[6]); const n = Math.min(this.MAX, A.length), f = this.buf; for (let i = 0; i < n; i++) { const a = A[i + A.length - n]; f.set([a[0][0], a[0][1], a[0][2], a[1], a[2], a[3], a[4], a[5]], i * 8); }
    GLX.use(P.war, { uVP: cv, uCam: cc, uDepth: dep, uNF: nf }); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f, 0, n * 8); gl.drawArraysInstanced(gl.TRIANGLES, 0, 72, n);
  }
};
