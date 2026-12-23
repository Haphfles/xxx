/* The boards. One plain surfboard to start with, then pieces of each world shaped into boards and earned with points.
   Every one keeps the same deck height and rocker, so paws, belly and claws land where they should */
const VS_BOARD = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in float aM;uniform mat4 uM,uVP;out vec3 vP,vN,vR,vC;flat out int vM;void main(){vR=aP;vC=aC;vM=int(aM+.5);vec4 p=uM*vec4(aP,1.);vP=p.xyz;vN=mat3(uM)*aN;gl_Position=uVP*p;}`;
const FS_BOARD = GLSL_LIGHT + `in vec3 vP,vN,vR,vC;flat in int vM;out vec4 o;uniform sampler3D uN3;uniform vec3 uTint;uniform float uTube,uLock;
float box(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);if(dot(N,V)<0.)N=-N;vec3 p=vR,alb=vC,em=vec3(0.);float gl=.5,met=0.,tr=0.,ax=abs(p.x),z=p.z;int k=vM;vec4 a=texture(uN3,p*1.7+.13),b=texture(uN3,p*6.3+.4);
 if(k<3){alb=vec3(.82,.80,.74); // the old board
  if(k==1){float st=smoothstep(.0035,.002,ax);alb=mix(alb,uTint*1.05,box(z,.34,.62,.003));alb=mix(alb,vec3(.86,.42,.16),box(z,.30,.325,.002));alb=mix(alb,vec3(.03,.035,.04),box(z,-.80,-.52,.004)*step(ax,.15));alb=mix(alb,vec3(.30,.19,.10),st);float wax=texture(uN3,vec3(p.x*3.,z*3.,.5)).g;alb=mix(alb,vec3(.9),box(z,-.5,.3,.05)*(1.-smoothstep(.12,.19,ax))*smoothstep(.45,.7,wax)*.5);}
  else{alb=mix(alb,uTint,smoothstep(-.18,-.2,z-ax*1.4));alb=mix(alb,vec3(.86,.42,.16),box(z-ax*1.4,-.18,-.15,.002));}gl=.9;}
 else if(k==3){gl=.8;}
 else if(k==4){ // aircraft skin: panels, rivets, scorched where it tore off
  vec2 q=vec2(p.x+z*.10,z)*vec2(6.2,3.6),g=abs(fract(q)-.5);float ln=max(smoothstep(.484,.494,g.x),smoothstep(.489,.496,g.y));float rv=max(smoothstep(.45,.46,g.x)*smoothstep(.478,.47,g.x)*step(.55,sin(z*230.)),smoothstep(.465,.472,g.y)*smoothstep(.487,.48,g.y)*step(.55,sin(p.x*230.)));
  float bare=smoothstep(.56,.62,a.a*.6+b.a*.4+.05*smoothstep(-.3,-.9,z));alb*=.86+.22*a.g;alb=mix(alb,vec3(.50,.52,.54),bare);met=bare*.7;alb*=1.-.75*ln;alb*=1.-.35*rv;
  alb=mix(alb,vec3(.02,.018,.016),smoothstep(-.36,-.92,z+(a.g-.5)*.75)*.93);alb*=1.-.35*smoothstep(.5,.75,b.g)*smoothstep(.4,.7,a.r);gl=.65;}
 else if(k==5){ // painted armour, chipped and grimy
  float ch=smoothstep(.62,.65,b.a*.35+a.a*.65);alb=mix(alb*(.80+.3*a.g),vec3(.10,.10,.105),ch);alb=mix(alb,vec3(.10,.075,.05),.55*smoothstep(.50,.80,a.r*.85+b.g*.15));gl=.6;}
 else if(k==6){em=alb*2.6*(.85+.15*sin(uTime*2.3+z*4.));alb*=.3;gl=.9;}
 else if(k==7){em=alb*(.25+5.*step(.86,fract(uTime*.85+p.x*.4)));alb*=.4;gl=.9;}
 else if(k==8){float st=step(.5,fract((p.x+z)*9.));alb=mix(vec3(.02),vec3(.70,.46,.02),st)*(.6+.6*a.a);alb=mix(alb,vec3(.12),smoothstep(.60,.64,b.a));}
 else if(k==9){ // radar black, cut in flat planes
  alb*=.75+.5*a.g;vec2 g=abs(fract(vec2(p.x*3.1+z*1.2,p.x*3.1-z*1.2))-.5);alb*=1.-.6*smoothstep(.484,.494,max(g.x,g.y));alb+=vec3(.05,.05,.052)*smoothstep(.58,.70,b.a);gl=.42;met=.15;}
 else if(k==10||k==17){ // the dud: army green, a yellow band, and someone's paintbrush
  alb*=.72+.5*a.g;alb=mix(alb,vec3(.72,.50,.05),box(z,.655,.70,.002)+box(z,.72,.733,.002));alb=mix(alb,vec3(.16,.07,.03),smoothstep(.56,.72,a.a*.6+b.a*.4)*.8);
  if(k==17){vec2 q=vec2(p.x,z-.42)+(b.rg-.5)*.016;float r=length(q),d=abs(r-.115);d=min(d,seg(q,vec2(0.,-.115),vec2(0.,.115)));d=min(d,seg(vec2(abs(q.x),q.y),vec2(0.),vec2(.081,-.081)));if(r>.13)d=1.;
   vec2 h=(vec2(p.x,z+.56)+(b.rg-.5)*.012)/.19;h.x=abs(h.x);float hd=(h.x+h.y>1.?length(h-vec2(.25,.75))-.35355:min(length(h-vec2(0.,1.)),length(h-.5*max(h.x+h.y,0.)))*sign(h.x-h.y));hd=abs(hd)*.19;
   float ink=smoothstep(.014,.009,min(d,hd))*smoothstep(.30,.42,b.a);alb=mix(alb,vec3(.86,.84,.78),ink);}gl=.45;met=.1;}
 else if(k==11){ // living leaf, its veins still lit
  float vn=min(ax*1.3,abs(fract(z*6.5-ax*4.6)-.5)*.16);alb=mix(alb*(.55+.8*a.g),alb*vec3(1.6,1.25,.8),smoothstep(.3,.75,b.a)*.5);alb=mix(vec3(.40,.50,.20),alb,smoothstep(.003,.011,vn));em=vec3(.12,.75,.55)*.42*smoothstep(.013,.0,vn)*(.55+.45*sin(uTime*1.4-z*7.));alb=mix(alb,vec3(.19,.12,.04),smoothstep(.60,.74,a.a)*.6);gl=.85;tr=.5;}
 else if(k==12||k==13){ // driftwood, silver on top, moss where nobody stands
  float g=texture(uN3,vec3(p.x*7.+a.g*.5,p.y*7.,z*.55)).a,ri=.5+.5*sin(p.x*95.+a.a*22.+z*3.);alb*=.55+.55*g+.28*ri;if(k==13)alb*=.6+.5*b.g;alb=mix(alb,vec3(.05,.03,.02),smoothstep(.66,.74,texture(uN3,vec3(p.x*9.,p.y*9.,z*.8)+.7).a));
  float m=smoothstep(.50,.66,a.a*.55+b.a*.25+.32*smoothstep(.35,.85,abs(z+.05))+.22*smoothstep(.13,.22,ax)-.10);alb=mix(alb,mix(vec3(.05,.095,.02),vec3(.17,.23,.05),b.g),m*(k==12?.95:.6));gl=mix(.35,.05,m);}
 else if(k==14){ // sailcloth petal, stitched to its frame
  float se=abs(fract(z*4.2-ax*1.5)-.5);alb*=.82+.25*a.g;alb*=mix(.62,1.,smoothstep(.006,.022,se))*mix(1.,.72,smoothstep(.022,.026,se)*smoothstep(.040,.036,se)*step(0.,sin(ax*260.)));alb=mix(alb,vec3(.42,.36,.24),smoothstep(.56,.75,a.a*.6+b.a*.4)*.4);tr=1.;gl=.2;}
 else if(k==15){ // lantern glass
  vec2 q=vec2(p.x,z)*9.5;vec2 r=vec2(1.,1.7320508),h=r*.5,c1=mod(q,r)-h,c2=mod(q-h,r)-h,c=dot(c1,c1)<dot(c2,c2)?c1:c2;vec2 id=q-c,ac=abs(c);float e=.5-max(dot(ac,normalize(r)),ac.x);float fr=smoothstep(.075,.045,e);float hue=fract(sin(dot(id,vec2(12.9,78.2)))*43758.5);vec3 gc=mix(vec3(1.,.40,.06),vec3(1.,.72,.22),hue);gc=mix(gc,vec3(.25,.75,.55),step(.86,hue));
  alb=mix(gc*.35,vec3(.20,.12,.06)*(.6+.7*b.g),fr);em=gc*(.55+.35*sin(uTime*.9+hue*20.))*(1.-fr)*(.6+.8*smoothstep(.45,.05,e)*a.g);gl=mix(1.,.3,fr);tr=.5*(1.-fr);}
 else if(k==16){alb*=.6+.8*b.g;gl=.05;}
 if(uLock>.5){alb=vec3(.012);em=vec3(0.);gl=.35;met=0.;tr=0.;}
 float sh=mix(1.,surferShadow(vP+N*.02),.92)*(1.-uTube*.72);float nl=dot(N,uSun),d=max(nl,0.)+tr*.35*max(-nl,0.);vec3 dif=uSunE*d/3.14159*sh;
 vec3 amb=mix(uAmbLo*1.1+vec3(.0,.02,.022)*uSunE*.12,uAmb,N.y*.5+.5)*(1.-uTube*.35);
 vec3 col=alb*(dif+amb)*(1.-met*.6);float nv=max(dot(N,V),.02);float F=.04+.96*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
 col+=skyL(normalize(R),mix(6.,2.,gl)).rgb*mix(vec3(F*gl),alb*1.2+F*gl,met)*(1.-uTube*.4);vec3 H=normalize(V+uSun);float r_=mix(.45,.09,gl),a2=r_*r_;float nh=max(dot(N,H),0.);col+=min(uSunE*a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.))*mix(F,.5,met)*max(nl,0.)*sh*.3/max(nv,.2),vec3(30.));
 o=vec4(aerial(col+em,vP),1.);}`;

const Boards = (() => {
  const BL = .94, rocker = z => z > 0 ? .135 * Math.pow(z / BL, 2.5) : .055 * Math.pow(-z / BL, 2.2); // half length: a 6'2" shortboard
  const outline = t => { const u = t < .5 ? 1 - t / .5 : (t - .5) / .5; return t > .5 ? .243 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.35)), .62) : .243 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.9) * .955), .72) * (t < .012 ? .92 : 1); };
  const S = Wave.ss, noise = (x, k = 0) => Math.sin(x * 12.9 + k) * .5 + Math.sin(x * 31.7 + k * 2.3) * .3 + Math.sin(x * 71.3 + k * .7) * .2;

  // ---------- building bricks. A shape is a list of [material, colour, a, b, c] triangles
  const tri = (o, m, c, a, b, d) => o.push([m, c, a, b, d]), quad = (o, m, c, a, b, d, e) => { tri(o, m, c, a, b, d); tri(o, m, c, a, d, e); };
  // w(t) gives the left and right edge, t running 0 to 1 from tail to nose. cut(x) roughens a blunt end
  function slab(o, { w, th = () => 1, y = rocker, nu = 40, nr = 20, ex = .62, ey = .8, top, bot, z0 = -BL, z1 = BL, cut, cap, under = .027, ease = 1 }) {
    const pt = (i, k) => { const u = i / nu, t = ease ? .5 - .5 * Math.cos(u * Math.PI) : u, [l, r] = w(t), a = k / nr * 6.28318, c = Math.cos(a), s = Math.sin(a), x = (l + r) / 2 + Math.sign(c) * Math.pow(Math.abs(c), ex) * (r - l) / 2, z = lerp(z0 + (cut ? cut(x) : 0), z1, t); return [x, y(z) + .035 + Math.sign(s) * Math.pow(Math.abs(s), ey) * (s > 0 ? .032 : under) * th(t) + (s > 0 ? .004 : -.004), z]; };
    for (let i = 0; i < nu; i++) for (let k = 0; k < nr; k++) { const f = k < nr / 2 ? top : bot; quad(o, f[0], f[1], pt(i, k), pt(i + 1, k), pt(i + 1, k + 1), pt(i, k + 1)); }
    if (cap) for (const i of cap[2] || [0]) for (let k = 1; k < nr - 1; k++) tri(o, cap[0], cap[1], pt(i, 0), pt(i, k), pt(i, k + 1));
  }
  // flat outline [[u, v], ...] given a thickness, placed by at(u, v, side)
  function cutout(o, m, c, pts, h, at) { const n = pts.length, q = pts.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]); for (let i = 0; i < n; i++) { const p = pts[i], r = pts[(i + 1) % n]; tri(o, m, c, at(...q, h), at(...p, h), at(...r, h)); tri(o, m, c, at(...q, -h), at(...r, -h), at(...p, -h)); quad(o, m, c, at(...p, h), at(...p, -h), at(...r, -h), at(...r, h)); } }
  const block = (o, m, c, p, h) => cutout(o, m, c, [[-h[0], -h[2]], [h[0], -h[2]], [h[0], h[2]], [-h[0], h[2]]], h[1], (u, v, s) => [p[0] + u, p[1] + s, p[2] + v]);
  function rod(o, m, c, line, r, n = 8) { const R = Array.isArray(r) ? r : line.map(() => r), rings = line.map((p, i) => { const d = V.norm(V.sub(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)])), x = V.norm(V.cross(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), y = V.cross(d, x); return Array.from({ length: n }, (_, k) => V.add(V.add(p, x, Math.cos(k / n * 6.28318) * R[i]), y, Math.sin(k / n * 6.28318) * R[i])); });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) quad(o, m, c, rings[i][k], rings[i + 1][k], rings[i + 1][(k + 1) % n], rings[i][(k + 1) % n]); for (const g of [rings[0], rings[rings.length - 1]]) for (let k = 1; k < n - 1; k++) tri(o, m, c, g[0], g[k], g[k + 1]); }
  // the usual three fins, or any blade in their place
  const fin = (o, m, c, x, z, cant = 0, k = 1, shape = [[.055, 0], [.012, -.055], [-.07, -.112], [-.095, -.108], [-.05, 0]]) => cutout(o, m, c, shape, .004, (u, v, s) => [x + s + v * cant * k, rocker(z) + .014 + v * k, z + u * k]);
  const thruster = (o, m, c, k = 1, shape) => { fin(o, m, c, 0, -.80, 0, k, shape); fin(o, m, c, .15, -.62, -.12, k, shape); fin(o, m, c, -.15, -.62, .12, k, shape); };
  const even = f => t => { const w = Math.max(f(t), .002); return [-w, w]; }, thin = t => Math.pow(Math.max(.02, 1 - Math.pow(Math.abs(t * 2 - 1), 3)), .6);
  // straight lines between [t, width] corners, for anything cut from metal
  const corners = L => t => { for (let i = 1; i < L.length; i++) if (t <= L[i][0]) return lerp(L[i - 1][1], L[i][1], (t - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1][1]; };

  const WHITE = [.62, .62, .60], BLACK = [.03, .032, .036], RED = [1, .06, .03], WOOD = [.40, .32, .22], BARK = [.17, .115, .07];
  const make = {
    old(o) { slab(o, { w: even(outline), th: thin, top: [1, WHITE], bot: [2, WHITE] }); thruster(o, 3, [.025, .03, .035]); },
    // the outer end of the cargo jet's wing: winglet for a nose, torn ribs for a tail, flap fairings for fins
    wing(o) {
      const tip = z => rocker(z) + .17 * Math.pow(clamp((z - .66) / .28, 0, 1), 1.8), w = t => [-lerp(.215, .15, t * t) * (t > .8 ? 1 - .62 * S(.8, 1, t) : 1), lerp(.255, .20, t) * (t > .8 ? 1 - .50 * S(.8, 1, t) : 1)], P = [.60, .615, .625];
      slab(o, { w, y: tip, ex: .45, ey: .62, nu: 48, nr: 28, th: t => 1 - .45 * S(.72, 1, t), top: [4, P], bot: [4, [.46, .48, .50]], cut: x => .045 * noise(x * 3, 1) + .06 * Math.abs(noise(x * 1.4, 4)), cap: [3, BLACK, [0, 48]] });
      for (const [x, l, a] of [[-.15, .13, .1], [-.05, .19, -.12], [.07, .10, .2], [.17, .17, -.05]]) cutout(o, 4, [.30, .31, .32], [[0, -.022], [0, .022], [-l * .7, .014], [-l, .004], [-l * .8, -.016]], .004, (u, v, s) => [x + s + u * a, rocker(-.9) + .036 + v, -.82 + u]);
      for (const [x, c] of [[-.10, [.35, .06, .03]], [.12, [.04, .10, .22]]]) rod(o, 3, c, [[x, .085, -.80], [x + .02, .10, -.96], [x + .05, .07, -1.05]], .005, 5);
      for (const x of [-.12, .13]) { rod(o, 4, [.52, .53, .54], [[x, .012, .02], [x, -.012, -.12], [x, -.022, -.34], [x, .000, -.60], [x, .03, -.76]], [.004, .026, .036, .026, .005], 10); fin(o, 4, [.52, .53, .54], x, -.56, 0, .9); }
      rod(o, 6, RED, [[-.05, tip(.93) + .045, .925], [.10, tip(.93) + .045, .925]], .013, 8); cutout(o, 5, [.55, .07, .04], [[-.20, .30], [.235, .30], [.232, .36], [-.196, .36]], .0015, (u, v, s) => [u * .93, rocker(v) + .0715 + s, v]);
    },
    // chest plate of one of the robots it carried
    plate(o) {
      const w = corners([[0, .15], [.05, .19], [.22, .245], [.62, .245], [.80, .19], [.93, .105], [1, .07]]); slab(o, { w: even(w), ease: 0, nu: 40, nr: 16, ex: .30, ey: .42, th: t => t > .9 ? 1 - 3 * (t - .9) : 1, top: [5, WHITE], bot: [5, [.10, .10, .11]], cap: [5, BLACK, [0, 40]] });
      const on = (z, h = 0) => rocker(z) + .070 + h, bl = (m, c, x, z, a, b, h = .004) => cutout(o, m, c, [[-a, -b], [a, -b], [a, b], [-a, b]], h, (u, v, s) => [x + u, on(z + v) + s, z + v]);
      bl(5, BLACK, 0, .50, .085, .055, .006); bl(6, RED, 0, .50, .058, .016, .010); bl(8, WHITE, 0, -.66, .15, .028); for (let i = 0; i < 3; i++) bl(5, BLACK, 0, .32 - i * .05, .10 - i * .012, .008, .003); for (const x of [-1, 1]) { bl(5, BLACK, x * .185, 0, .010, .34, .003); for (const z of [-.72, -.40, .40, .56]) rod(o, 5, [.16, .16, .17], [[x * (z > .5 ? .135 : .165), on(z, -.004), z], [x * (z > .5 ? .135 : .165), on(z, .007), z]], .013, 6);
        rod(o, 5, BLACK, [[x * .20, .012, .42], [x * .215, -.008, .2], [x * .215, -.008, -.4], [x * .17, .015, -.66]], .017, 8); rod(o, 5, [.55, .56, .58], [[x * .215, -.008, .12], [x * .215, -.008, -.22]], .010, 8); }
      const B = [[.07, 0], [.03, -.07], [-.05, -.11], [-.085, -.11], [-.06, 0]]; thruster(o, 5, BLACK, 1, B); fin(o, 8, WHITE, 0, -.80, 0, 1.02, B.map(([u, v]) => [u * .55 - .012, v * .5 - .045]));
    },
    // one of the spy drones, with the wings folded in
    drone(o) {
      const w = corners([[0, .10], [.03, .215], [.20, .275], [.34, .262], [1, .004]]); slab(o, { w: even(w), ease: 0, nu: 40, nr: 8, ex: 1.15, ey: .85, th: t => t > .85 ? 1 - 4.5 * (t - .85) : 1, top: [9, [.030, .031, .034]], bot: [9, [.022, .023, .025]], cut: x => .16 * (1 - Math.min(1, Math.abs(Math.abs(x) - .15) / .15)) * -1 + .10, cap: [9, BLACK] });
      slab(o, { w: even(t => w(t) * .62), ease: 0, nu: 30, nr: 8, ex: .8, ey: .6, z0: -.72, z1: .80, y: z => rocker(z) + .006, th: () => .92, top: [9, [.040, .042, .046]], bot: [9, BLACK] });
      for (const x of [-1, 1]) { rod(o, 6, [1, .42, .04], [[x * .235, .038, -.38], [x * .262, .036, -.56], [x * .262, .037, -.62]], .0045, 5); rod(o, 7, [1, .30, .05], [[x * .205, .052, -.86], [x * .205, .072, -.87]], .012, 6); cutout(o, 9, [.03, .031, .034], [[.10, 0], [-.07, 0], [-.13, -.12], [-.06, -.13]], .005, (u, v, s) => [x * (.13 - v * .55) + s, .022 + v, -.70 + u]); }
      rod(o, 5, BLACK, [[0, .02, .52], [0, -.012, .52]], [.045, .034], 10); rod(o, 6, [1, .10, .04], [[0, -.010, .52], [0, -.018, .52]], .017, 8);
    },
    // a bomb that never went off. Somebody painted it
    dud(o) {
      const w = t => t > .74 ? .205 * Math.sqrt(Math.max(0, 1 - Math.pow((t - .74) / .26, 2))) : t < .24 ? lerp(.115, .205, S(0, .24, t)) : .205, G = [.105, .125, .055];
      slab(o, { w: even(w), nu: 44, nr: 28, ex: .85, ey: .55, under: .098, th: t => t < .5 ? 1 : 1 - .65 * S(.72, 1, t), top: [17, G], bot: [10, G], cap: [3, BLACK] }); // flat deck, round belly
      rod(o, 5, [.33, .33, .34], [[0, rocker(.9) + .030, .90], [0, rocker(.94) + .034, .985], [0, rocker(.94) + .036, 1.01]], [.045, .024, .012], 12); const F = [[.13, 0], [-.10, 0], [-.14, .13], [.02, .13]];
      for (const s of [-1, 1]) cutout(o, 5, G, F, .005, (u, v, h) => [s * (.115 + v), .05 + h, -.82 + u]); cutout(o, 5, G, F, .005, (u, v, h) => [h, -.02 - v, -.82 + u]); cutout(o, 5, G, F.map(([u, v]) => [u, v * .8]), .005, (u, v, h) => [h, .11 + v, -.86 + u]);
      rod(o, 5, [.55, .38, .04], Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 6.28318; return [Math.cos(a) * .19, .035 + Math.sin(a) * (Math.sin(a) > 0 ? .13 : .16), -.955]; }), .010, 6); for (const z of [-.12, .12]) rod(o, 5, BLACK, [[-.02, rocker(z) + .069, z], [-.012, rocker(z) + .080, z], [.012, rocker(z) + .080, z], [.02, rocker(z) + .069, z]], .005, 6);
    },
    // a leaf off the tree city, stalk and all
    leaf(o) {
      const w = t => .252 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), .86)), .72) * (1 - .055 * Math.abs(Math.sin(t * 50))) + .003, y = z => rocker(z) + .10 * Math.pow(clamp((z - .70) / .24, 0, 1), 2), G = [.075, .17, .035];
      slab(o, { w: even(w), y, nu: 90, nr: 16, ex: .8, ey: .5, th: t => .35 + .65 * thin(t), under: .016, top: [11, G], bot: [11, [.10, .20, .06]] });
      rod(o, 13, [.20, .22, .07], [[0, .030, .62], [0, .008, .2], [0, .006, -.3], [0, .040, -.80], [.02, .085, -.98], [.06, .12, -1.10]], [.006, .012, .017, .020, .017, .021], 8); const L = [[.09, 0], [.05, -.06], [-.05, -.125], [-.085, -.125], [-.085, -.06], [-.05, 0]];
      thruster(o, 11, [.09, .22, .05], .95, L);
      for (const [x, z, r] of [[.12, .52, .012], [.05, .66, .009], [-.13, .44, .010], [-.05, -.70, .010]]) rod(o, 6, [.35, .95, .75], [[x, y(z) + .060, z], [x, y(z) + .060 + r, z]], [r, r * .4], 7); // dew
    },
    // an old plank the garden moved into
    drift(o) {
      const w = t => { const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), 5)), .5), k = e * .222 + .012; return [-k * (1 + .10 * noise(t * .55, 2)), k * (1 + .10 * noise(t * .6, 5))]; };
      slab(o, { w, nu: 56, nr: 18, ex: .5, ey: .6, th: thin, top: [12, WOOD], bot: [13, BARK], cut: x => .13 * Math.exp(-Math.pow((x - .03) / .035, 2)) + .02 * noise(x * 2, 3) });
      for (const s of [-1, 1]) rod(o, 13, BARK, Array.from({ length: 15 }, (_, i) => { const t = .12 + i / 14 * .74, z = lerp(-BL, BL, t); return [w(t)[s < 0 ? 0 : 1] * .97, rocker(z) + .028, z]; }), Array.from({ length: 15 }, (_, i) => .020 + .008 * Math.sin(i * 2.1 + s)), 7);
      thruster(o, 12, [.30, .22, .14], 1, [[.06, 0], [.03, -.05], [-.03, -.09], [-.06, -.12], [-.085, -.10], [-.055, 0]]);
      for (const [x, z, h, r] of [[.105, .66, .060, .030], [.140, .59, .038, .020], [.075, .72, .034, .018], [-.14, -.74, .05, .026], [-.105, -.80, .032, .018]]) { const y = rocker(z) + .055; rod(o, 16, [.70, .64, .52], [[x, y, z], [x + .004, y + h, z]], [r * .3, r * .22], 7); rod(o, 16, [.75, .16, .07], [[x + .004, y + h - .004, z], [x + .004, y + h + r * .35, z], [x + .004, y + h + r * .7, z]], [r, r * .8, r * .15], 10); }
      for (const [x, z, c] of [[-.10, .70, [.85, .40, .60]], [-.135, .62, [.90, .75, .20]], [-.07, .77, [.85, .80, .85]], [.12, -.72, [.85, .40, .60]]]) for (let i = 0; i < 5; i++) { const a = i * 1.2566, y = rocker(z) + .080; tri(o, 16, c, [x, y - .004, z], [x + Math.cos(a - .5) * .022, y + .004, z + Math.sin(a - .5) * .022], [x + Math.cos(a + .5) * .022, y + .004, z + Math.sin(a + .5) * .022]); }
    },
    // sailcloth petal from a flower windmill
    petal(o) {
      const w = t => Math.max(.004, .262 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.18)), .68) * (.42 + .58 * S(0, .55, t)) + .012 * (1 - t)), N = 30, edge = s => Array.from({ length: N + 1 }, (_, i) => { const t = .015 + i / N * .97, z = lerp(-BL, BL, t); return [s * w(t), rocker(z) + .040, z]; });
      const pk = t => V.mix([.80, .34, .42], [.86, .80, .66], S(.0, .6, t)); const pre = []; slab(pre, { w: even(w), nu: 60, nr: 14, ex: .7, ey: .5, th: t => .5 + .5 * thin(t), under: .012, top: [14, WHITE], bot: [14, WHITE] }); for (const f of pre) o.push([14, pk((f[2][2] + BL) / (2 * BL)), f[2], f[3], f[4]]);
      for (const s of [-1, 1]) rod(o, 12, WOOD, edge(s), .015, 8); rod(o, 12, WOOD, [[0, rocker(.9) + .035, .92], [0, .012, .4], [0, .008, -.4], [0, rocker(-.9) + .03, -.92]], [.010, .016, .020, .022], 8); for (const z of [-.45, -.05, .35, .65]) for (const s of [-1, 1]) rod(o, 12, WOOD, [[0, rocker(z) + .010, z], [s * w((z + .10 + BL) / (2 * BL)) * .98, rocker(z + .1) + .032, z + .10]], [.012, .008], 6);
      rod(o, 5, [.42, .28, .12], [[0, .050, -.90], [0, .058, -.99]], [.034, .040], 12); fin(o, 12, WOOD, 0, -.78); for (const s of [-1, 1]) fin(o, 12, WOOD, s * .085, -.50, s * -.12);
    },
    // a pane of the tree city's lanterns, lit from within
    glass(o) {
      slab(o, { w: even(t => outline(t) * .95), th: t => .9 * thin(t), nu: 48, nr: 20, ex: .5, ey: .5, top: [15, WHITE], bot: [15, WHITE] }); const N = 40;
      for (const s of [-1, 1]) rod(o, 12, [.26, .16, .08], Array.from({ length: N + 1 }, (_, i) => { const t = .004 + i / N * .992, z = lerp(-BL, BL, t); return [s * outline(t) * .97, rocker(z) + .036, z]; }), .017, 8);
      thruster(o, 6, [.55, .24, .05]); rod(o, 12, [.26, .16, .08], [[-.05, rocker(.93) + .036, .925], [0, rocker(.94) + .062, .965], [.05, rocker(.93) + .036, .925]], .012, 7);
    }
  };
  // normals: smooth over gentle bends, sharp over creases
  function mesh(o) {
    const n = o.length * 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), M = new Float32Array(n), at = new Map(), F = []; o.forEach(([m, c, ...v], i) => { const f = V.cross(V.sub(v[1], v[0]), V.sub(v[2], v[0])), l = V.len(f); F.push([f, l > 1e-12 ? V.mul(f, 1 / l) : [0, 0, 0]]); v.forEach((p, k) => { const j = i * 3 + k; P.set(p, j * 3); C.set(c, j * 3); M[j] = m; const h = p.map(x => Math.round(x * 2e4)).join(); at.has(h) ? at.get(h).push(i) : at.set(h, [i]); }); });
    o.forEach((t, i) => { for (let k = 0; k < 3; k++) { let s = [0, 0, 0]; for (const j of at.get(t[2 + k].map(x => Math.round(x * 2e4)).join())) if (V.dot(F[i][1], F[j][1]) > .72) s = V.add(s, F[j][0]); N.set(V.len(s) > 1e-14 ? V.norm(s) : [0, 1, 0], (i * 3 + k) * 3); } });
    return GLX.mesh({ 0: [P, 3], 1: [N, 3], 2: [C, 3], 3: [M, 1] });
  }
  // at: points earned in that world before it is yours
  const list = [
    { id: 'old', name: 'Old board', at: 0, i: 'M12 2.500c4 4 4.500 12.500 2.500 18.800-1.700.4-3.400.4-5 0C7.500 15 8 6.500 12 2.500zM12 5.500c.2 5-.1 10.500 0 15.500' },
    { id: 'wing', w: 'war', name: 'Broken wing', at: 1000, say: 'Torn off the cargo jet', i: 'M9.500 3.500c2-1 4-1 5.500-.5.8 5.500 1.500 11 1.800 16.500l-2-1-1.800 2.500-2-2-2 2-1.500-2.500c.2-5 1-10 2-15zM8.800 9h7M8 14.500h8.300' },
    { id: 'plate', w: 'war', name: 'Robot chest', at: 4000, say: 'Armour from a robot that lost', i: 'M9 3h6l2.500 3.500v11L15 21H9l-2.500-3.500v-11zM10 7.500h4.200M9.500 13.500h5M9.500 16.500h5' },
    { id: 'drone', w: 'war', name: 'Spy drone', at: 10000, say: 'It still thinks it is flying', i: 'M12 2.500l6 12.500-1.500 6-4.500-3-4.500 3L6 15zM12 7l2.500 7h-5z' },
    { id: 'dud', w: 'war', name: 'The dud', at: 22000, say: 'It never went off. Probably fine', i: 'M12 2.500c3 2.500 3.500 5.500 3.300 9v6l3 3.500H5.700l3-3.500v-6C8.500 8 9 5 12 2.500zM8.700 9.500h6.600M12 17v4' },
    { id: 'leaf', w: 'eden', name: 'Big leaf', at: 1000, say: 'Fell from the tree city', i: 'M12 2.500c5.500 5 5.500 11.500 0 16.500-5.500-5-5.500-11.500 0-16.500zM12 6v15.500M12 10l2.800-2M12 10 9.200 8M12 14.500l3-2.200M12 14.500l-3-2.200' },
    { id: 'drift', w: 'eden', name: 'Driftwood', at: 4000, say: 'The mushrooms come free', i: 'M10 3c2.500-1 4.500 0 5 2.500-.5 2 1 4 .5 7s.3 5-1 8.500L12 18.500 9.500 21C8 18 9 15.500 8.300 12.500S9 6 10 3zM11 6c.5 3-.5 6 .3 9.500M13.200 8.500c-.3 2 .3 4-.1 6' },
    { id: 'petal', w: 'eden', name: 'Windmill petal', at: 10000, say: 'It misses the wind', i: 'M12 21.500C9.500 17 6 12.500 7 7.500 8 3.500 10.500 2.500 12 4c1.500-1.500 4-.5 5 3.500 1 5-2.500 9.500-5 14zM12 4.500v16.500M8 10.500l4 3.500 4-3.500' },
    { id: 'glass', w: 'eden', name: 'Lantern glass', at: 22000, say: 'Somebody left the light on', i: 'M12 2.500c4 4 4.500 12.500 2.500 18.800h-5C7.500 15 8 6.500 12 2.500zM8.500 9l3.500 3 3.500-3M8.300 16l3.700-4 3.700 4M12 12V3M12 21l-3.700-5M12 21l3.700-5' }
  ];
  return { BL, rocker, list, of: w => list.filter(b => !b.w || b.w === w), init() { for (const b of list) { const o = []; make[b.id](o); b.mesh = mesh(o); } } };
})();
