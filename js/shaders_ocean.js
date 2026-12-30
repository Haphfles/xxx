/* Ocean: FFT chop, breaking-wave geometry, wake simulation, shading, spray */
const f1 = x => { const s = x.toFixed(5); return s; };
const GLSL_COAST = `
uniform float uCoast;
float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float bendX(float x){return -46.*(1.-exp(-x*x/90000.))+1.6*sin(x*.021+.6)+.8*sin(x*.047+2.);}
float shoreZ(float x){return bendX(x)*.5+4.*sin(x*.011+1.)+1.5*sin(x*.037)-620.*ss(420.,1250.,abs(x+60.))+uCoast;}
float seabed(float d){return d<0.?max(d*.05-d*d*.00006,-26.):d*.062;}
`;
const GLSL_WAVE = GLSL_COAST + `
uniform sampler2DArray uWT;uniform vec4 uW0[8];uniform vec4 uW1[8];uniform int uNW;uniform float uC;
const float QCREST=${f1(Wave.Qk[6])},QTIP=${f1(Wave.Qk[9])},QWALL=${f1(Wave.Qk[13])},QLAND=${f1(Wave.Qk[16] * .2 + Wave.Qk[17] * .8)};
struct WL{float A,a,v,h,hl,H;};
WL wLocal(int i,float x){vec4 w=uW0[i],q=uW1[i];WL o;float dx=x-w.z;float R=mix(q.x,q.y,ss(-15.,15.,dx));o.A=sqrt(dx*dx+16.)-4.-R;o.H=w.y;o.a=o.A/w.y;
 o.h=w.y*q.z*(1.-.5*ss(6.,34.,o.a))*(1.+.06*sin(x*.05+q.w));o.hl=clamp(w.w+.3*sin(x*.031+q.w*3.),0.,1.);
 o.v=(asinh(clamp(o.a,-28.,12.)*.5)+${f1(Wave.A_LO)})/${f1(Wave.A_LO + Wave.A_HI)};return o;}
#ifdef NO_SMOOTH
vec4 wT1(vec2 u,int l){vec2 q=clamp(u,0.,1.)*255.,f=fract(q);ivec2 i=ivec2(q),j=min(i+1,ivec2(255));return mix(mix(texelFetch(uWT,ivec3(i,l),0),texelFetch(uWT,ivec3(j.x,i.y,l),0),f.x),mix(texelFetch(uWT,ivec3(i.x,j.y,l),0),texelFetch(uWT,ivec3(j,l),0),f.x),f.y);}
vec4 wTab(float s,WL w){return mix(wT1(vec2(s,w.v),1),wT1(vec2(s,w.v),0),w.hl);}
#else
vec4 wTab(float s,WL w){vec2 u=(vec2(s,w.v)*255.+.5)/256.;return mix(textureLod(uWT,vec3(u,1.),0.),textureLod(uWT,vec3(u,0.),0.),w.hl);}
#endif
`;
const FS_SPEC = `in vec2 vUv;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uH0,uH1,uH2;uniform float uTime;uniform vec3 uLs;
vec2 im(vec2 a){return vec2(-a.y,a.x);}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);int q=c.x>>8;c.x&=255;float uL=uLs[q];vec2 n=vec2(c);n-=step(128.,n)*256.;vec2 k=n*6.2831853/uL;float kl=max(length(k),1e-5);vec4 h0=q==0?texelFetch(uH0,c,0):q==1?texelFetch(uH1,c,0):texelFetch(uH2,c,0);
 float w=sqrt(9.81*kl+.000074*kl*kl*kl)*uTime;vec2 e=vec2(cos(w),sin(w));vec2 h=vec2(h0.x*e.x-h0.y*e.y,h0.x*e.y+h0.y*e.x)+vec2(h0.z*e.x+h0.w*e.y,-h0.z*e.y+h0.w*e.x);
 vec2 ih=im(h),kh=k/kl;vec2 Dx=ih*kh.x,Dz=ih*kh.y,Dxz=-h*k.x*kh.y,sx=ih*k.x,sz=ih*k.y,Dxx=-h*k.x*kh.x,Dzz=-h*k.y*kh.y;
 o0=vec4(Dx+im(Dz),h+im(Dxz));o1=vec4(sx+im(sz),Dxx+im(Dzz));}`;
const FS_FFT = `in vec2 vUv;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uA,uB;uniform int uNs,uDir;
vec4 cm(vec4 a,vec2 w){return vec4(a.x*w.x-a.y*w.y,a.x*w.y+a.y*w.x,a.z*w.x-a.w*w.y,a.z*w.y+a.w*w.x);}
// radix-4 Stockham, three cascades side by side in one 768x256 target
void main(){ivec2 c=ivec2(gl_FragCoord.xy);int ox=c.x&~255;int i=uDir==0?(c.x&255):c.y;int j=i%(4*uNs);int b=(i/(4*uNs))*uNs+(i%uNs);ivec2 e=uDir==0?ivec2(ox+b,c.y):ivec2(c.x,b),d=uDir==0?ivec2(64,0):ivec2(0,64);
 float a=6.2831853*float(j)/float(4*uNs);vec2 w=vec2(cos(a),sin(a)),w2=vec2(w.x*w.x-w.y*w.y,2.*w.x*w.y),w3=vec2(w2.x*w.x-w2.y*w.y,w2.x*w.y+w2.y*w.x);
 o0=texelFetch(uA,e,0)+cm(texelFetch(uA,e+d,0),w)+cm(texelFetch(uA,e+2*d,0),w2)+cm(texelFetch(uA,e+3*d,0),w3);o1=texelFetch(uB,e,0)+cm(texelFetch(uB,e+d,0),w)+cm(texelFetch(uB,e+2*d,0),w2)+cm(texelFetch(uB,e+3*d,0),w3);}`;
const FS_FFTOUT = `in vec2 vUv;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uA,uB;uniform int uOx;const float L=1.15;
void main(){ivec2 c=ivec2(gl_FragCoord.xy)+ivec2(uOx,0);vec4 a=texelFetch(uA,c,0),b=texelFetch(uB,c,0);float jx=1.+L*b.z,jz=1.+L*b.w,J=jx*jz-L*L*a.w*a.w;
 vec2 s=b.xy/max(vec2(jx,jz),.35);o0=vec4(a.x*L,a.z,a.y*L,J);o1=vec4(s,dot(s,s),clamp((.55-J)*1.6,0.,1.));}`;

/* Interactive wake: a small wave equation plus foam, living on the undisplaced water plane */
const FS_SIM = `in vec2 vUv;out vec4 o;uniform sampler2D uS;uniform vec2 uCen,uPrev;uniform float uSize,uDt;uniform vec4 uSegA,uSegB;uniform vec4 uImp;uniform float uImpR;
void main(){float px=1./1024.;vec2 w=uCen+(fract(vUv-uCen/uSize+.5)-.5)*uSize,wp=uPrev+(fract(vUv-uPrev/uSize+.5)-.5)*uSize;
 vec4 s=texture(uS,vUv);if(distance(w,wp)>1.)s=vec4(0.);
 float l=texture(uS,vUv+vec2(px,0)).x+texture(uS,vUv-vec2(px,0)).x+texture(uS,vUv+vec2(0,px)).x+texture(uS,vUv-vec2(0,px)).x-4.*s.x;
 s.y+=l*uImp.w;s.y*=exp(-uDt*1.1);s.x+=s.y*uDt*60.;s.x*=exp(-uDt*.55);
 vec2 e=abs(w-uCen)/uSize*2.;s.xy*=1.-smoothstep(.9,1.,max(e.x,e.y));
 s.z*=exp(-uDt*(.16+.7*s.z*s.z));s.w*=exp(-uDt*1.6);
 // board segment A->B : pressure trough, foam line, side spray
 vec2 ab=uSegB.xy-uSegA.xy;float t=clamp(dot(w-uSegA.xy,ab)/max(dot(ab,ab),1e-5),0.,1.);vec2 q=w-(uSegA.xy+ab*t);float d=length(q);
 float g=exp(-d*d/(uSegA.z*uSegA.z));s.y-=g*uSegA.w*uDt*60.;s.x=clamp(s.x,-.5,.5);s.y=clamp(s.y,-.2,.2);
 float n=fract(sin(dot(floor(w*9.),vec2(12.9,78.2)))*43758.5);
 s.z=min(1.,s.z+exp(-d*d/(uSegB.z*uSegB.z))*uSegB.w*uDt*(5.+6.*n));s.w=min(1.,s.w+exp(-d*d/(uSegB.z*uSegB.z*.4))*uSegB.w*uDt*9.);
 float di=length(w-uImp.xy);s.z=min(1.,s.z+uImp.z*exp(-di*di*uImpR)*(.5+n));s.y-=uImp.z*.02*exp(-di*di*uImpR*3.);
 o=s;}`;

/* One texel per mesh vertex: evaluates the full displaced ocean surface */
const FS_GEO = GLSL_WAVE + `layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;
uniform sampler2D uRows,uCols,uD0,uD1,uSim;uniform sampler3D uN3;uniform float uTime,uL0,uL1,uSize;uniform vec3 uBoard,uSun,uCam;uniform vec2 uCen;uniform vec4 uRates[8];
void main(){ivec2 ij=ivec2(gl_FragCoord.xy);float x=texelFetch(uCols,ivec2(ij.x,0),0).x;vec4 r=texelFetch(uRows,ivec2(ij.y,0),0);
 vec2 U=vec2(x,r.x+bendX(x));vec3 P=vec3(U.x,0.,U.y),n=vec3(0,1,0);float ww=0.,th=9.,ao=1.,sh=0.,face=0.,trail=0.,a=30.,hh=0.;
 int wi=int(r.y+.5)-1;float d=U.y-shoreZ(x);float calm=1.-.85*ss(-70.,-6.,d);
 float dist=distance(uCam.xz,U);
 if(wi>=0){WL w=wLocal(wi,x);float s=r.z,q=r.w;vec4 T=wTab(s,w),Ta=wTab(max(0.,s-1./255.),w),Tb=wTab(min(1.,s+1./255.),w);
  P.z=uW0[wi].x+bendX(x)+T.x*w.H;P.y=T.y*w.h;vec2 t=vec2((Tb.x-Ta.x)*w.H,(Tb.y-Ta.y)*w.h);t/=max(length(t),1e-5);n=vec3(0.,t.x,-t.y);
  th=T.z*mix(w.H,w.h,.5);ao=T.w;a=w.a;hh=w.h;float aa=a-.75*(1.-w.hl);float live=ss(.03,.25,uW1[wi].z);
  float nz=texture(uN3,vec3(x*.045,q*.21*w.H,uTime*.07+uW1[wi].w)).r;
  float jag=(nz-.55)*1.3;
  float outer=ss(QCREST-.35,QCREST+.12,q+jag*.12)*(1.-ss(QTIP-.01,QTIP+.05,q));
  float tip=ss(QTIP-.24,QTIP-.03,q+jag*.09)*(1.-ss(QTIP-.005,QTIP+.04,q));
  ww=outer*ss(.0,-1.1,aa+jag*.5)+tip*ss(1.7,.55,aa+jag*.6);
  ww+=ss(QTIP,QTIP+.06,q)*(1.-ss(QLAND-.1,QLAND+.1,q))*ss(-2.3,-3.7,aa+jag*.6);
  float fr=1.-ss(QLAND+.35,QLAND+1.0,q+jag*.45);ww+=ss(QLAND-.22,QLAND+.02,q)*fr*ss(-.75,-1.5,aa+jag*.4);
  ww+=(1.-ss(QCREST-.4,QCREST,q))*ss(QCREST-2.6,QCREST-.3,q+jag*.8)*ss(-1.6,-3.6,aa+jag)*.75;
  ww=clamp(ww,0.,1.)*live;
  face=ss(.12,.45,T.y)*ss(QCREST-.3,QTIP,q)*live;
  // billowing foam volume, rolling down the front
  vec3 np=vec3(x*.105,q*w.H*.105-uTime*.17,uTime*.045+uW1[wi].w*.3);float b1=1.-texture(uN3,np).g,b2=1.-texture(uN3,np*2.7+.3).g;
  float fall=ss(-26.,-4.,a)*.75+.25;float amp=ww*(.24*w.h*fall+.05)*ss(-.5,-1.8,aa);
  P+=(n*.8+vec3(0,.45,.0))*((1.-b1)*.80+(1.-b2)*.42-.42)*amp*.95;
  P+=n*(b2-.5)*.10*w.h*tip*ss(1.2,.0,aa);
  // splash curtain where the lip lands
  float curt=exp(-pow((q-QLAND-.12)*3.2,2.))*ss(-.75,-1.3,aa)*ss(-4.6,-2.,aa)*w.hl;P.y+=curt*w.h*(.05+.17*(1.-b1)*(1.-b2)*1.6);ww=max(ww,min(1.,curt*2.2));
  ao*=mix(1.,.80+.32*(1.-b1),ww);
  // the crest shadows whatever the low sun can not reach
  float top=max(wTab(${f1(Wave.sOfQ(Wave.Qk[6]))},w).y*w.h,.01),zc=uW0[wi].x+bendX(x);float sl=abs(uSun.y)/max(abs(uSun.z),.02);
  float dz=(P.z-(zc+.1*w.H))*(uSun.z<0.?1.:-1.);sh=ss(-.10*top,.22*top,top-dz*sl-P.y)*ss(-.05*w.H,.12*w.H,dz)*live;
 }
 for(int i=0;i<uNW;i++){float back=uW0[i].x-r.x;if(back<=0.)continue;float age=back/uC;WL w=wLocal(i,x);float at=w.a+uC*.85*age/w.H;at=min(at,w.a+30.);
  float z=uW0[i].x-back;float f=ss(.3,-1.6,at-.75*(1.-w.hl))*(exp(-age*.21)*1.05)*ss(-430.-uC*20.,-300.,z-uCoast);trail=max(trail,f*ss(.0,.2,uW1[i].z+.2));}
 trail=max(trail,ss(-26.,-3.,d)*.42);
 // wind chop
 float bd=length(U-uBoard.xy);float k0=calm*(1.-.72*face)*(1.-ww*.6)*mix(.12,1.,ss(3.,16.,bd)),k1=calm*(1.-.6*face)*(1.-ww*.6)*mix(.08,1.,ss(.8,5.,bd));
 float l0=max(0.,log2(dist/220.)),l1=max(0.,log2(dist/45.));vec4 D0=textureLod(uD0,U/uL0,l0),D1=textureLod(uD1,U/uL1,l1);k0*=1.-ss(1500.,5000.,dist);k1*=1.-ss(120.,420.,dist);
 vec3 D=D0.xyz*k0+D1.xyz*k1;P+=vec3(D.x,0,D.z)*(1.-face*.8)+n*D.y;
 vec2 sc=abs(U-uCen)/uSize*2.;if(max(sc.x,sc.y)<.98)P+=n*texture(uSim,U/uSize).x;
 P.y+=ss(-70.,2.,d)*(.10*sin(uTime*.55+x*.017)+.06*sin(uTime*.83+x*.041+2.)+.05);
 if(d>-30.)P.y=max(P.y,-.35);
 o0=vec4(P,trail);o1=vec4(ww,th,ao,sh);o2=vec4(face,a,hh,min(1.,max(0.,.5-D0.w)*k0+max(0.,.45-D1.w)*k1));}`;
const VS_WATER = GLSL_COAST + `layout(location=0)in vec2 aO;uniform sampler2D uG0,uG1,uG2,uRows,uCols;uniform mat4 uVP;uniform int uNC,uNR;
out vec3 vP,vN,vTx,vTz;out vec2 vU;out vec4 vA,vB;out float vTr;
// the sea is drawn in tiles of 16 x 16 cells, so neighbouring triangles share their corners
void main(){ivec2 m=ivec2(uNC-1,uNR-1),c=min(ivec2(aO)+ivec2(gl_VertexID%17,gl_VertexID/17),m);int i=c.x,j=c.y;
 vec4 g=texelFetch(uG0,c,0);vP=g.xyz;vTr=g.w;vA=texelFetch(uG1,c,0);vB=texelFetch(uG2,c,0);
 vec3 x1=texelFetch(uG0,min(c+ivec2(1,0),m),0).xyz,x0=texelFetch(uG0,max(c-ivec2(1,0),ivec2(0)),0).xyz,z1=texelFetch(uG0,min(c+ivec2(0,1),m),0).xyz,z0=texelFetch(uG0,max(c-ivec2(0,1),ivec2(0)),0).xyz;
 vec3 a=normalize(x1-x0),b=normalize(z1-z0+vec3(0,0,1e-5));vN=normalize(cross(b,a));vTx=a;vTz=b;
 float x=texelFetch(uCols,ivec2(i,0),0).x;vU=vec2(x,texelFetch(uRows,ivec2(j,0),0).x+bendX(x));gl_Position=uVP*vec4(vP,1.);}`;

const GLSL_UW = `vec3 uwIn(vec3 v,vec3 E,vec3 A,vec3 S){float u=smoothstep(-.75,.95,v.y);E=mix(E,vec3(dot(E,vec3(.3,.5,.2))),.8);A=mix(A,vec3(dot(A,vec3(.3,.5,.2))),.5);return (E*.16+A*.55)*mix(vec3(.005,.050,.110),vec3(.035,.23,.36),u*u)+E*vec3(.01,.08,.12)*pow(max(dot(v,S),0.),5.);}
`;
const GLSL_LIGHT = GLSL_SKYLOOK + GLSL_UW + `
uniform vec3 uCam,uSun,uSunE,uAmb,uAmbLo;uniform float uTime,uFog;uniform sampler2DShadow uShadow;uniform mat4 uShM;
float surferShadow(vec3 p){vec4 q=uShM*vec4(p,1.);q.xyz=q.xyz*.5+.5;if(any(lessThan(q.xyz,vec3(0.)))||any(greaterThan(q.xyz,vec3(1.))))return 1.;float s=0.;for(int i=0;i<9;i++){vec2 o=vec2(i%3-1,i/3-1)/900.;s+=texture(uShadow,vec3(q.xy+o,q.z-.004));}return s/9.;}
uniform float uUnder;uniform vec3 uSunW;
vec3 aerial(vec3 c,vec3 p){vec3 v=p-uCam;float d=length(v);v/=d;if(uUnder>.5){vec3 e=exp(-vec3(.105,.040,.032)*d);return c*e+uwIn(v,uSunE,uAmb,uSunW)*(1.-e);}vec3 e=exp(-d*uFog*vec3(.75,.95,1.35));vec3 h=vec3(v.x,max(v.y,.0)+.012,v.z);vec3 s=skyL(normalize(h),5.).rgb;return c*e+s*(1.-e)*.94;}
`;
const GLSL_SAND = `
vec3 sandAlb(vec2 p,sampler3D n3){float n=texture(n3,vec3(p*.021,.3)).a,m=texture(n3,vec3(p*.31,.6)).a,g=texture(n3,vec3(p*2.9,.1)).a;return vec3(.72,.585,.415)*(.80+.24*n+.16*(m-.5)+.26*(g-.5));}
`;
const FS_WATER = GLSL_COAST + GLSL_LIGHT + GLSL_SAND + `in vec3 vP,vN,vTx,vTz;in vec2 vU;in vec4 vA,vB;in float vTr;out vec4 o;
uniform sampler2D uS0,uS1,uS2,uFoamT,uSim;uniform sampler3D uN3;uniform float uL0,uL1,uL2,uSize,uC;uniform vec2 uCen;uniform vec3 uDeep;uniform vec3 uBoard;uniform vec3 uBoardP,uBoardF;
float hgp(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(k*sqrt(k))*.0795775;}
float lmp(vec3 p){return texture(uN3,p).g*.50+texture(uN3,p*3.1+.4).g*.32+texture(uN3,p*8.3+.1).g*.18;}
uniform vec4 uShark;uniform vec3 uSharkF;
void main(){vec3 V=uCam-vP;float dist=length(V);V/=dist;float ww=vA.x,th=vA.y,ao=vA.z,shw=vA.w,face=vB.x,a=vB.y,hh=vB.z;vec3 N0=normalize(vN),Tx=normalize(vTx),Tz=normalize(vTz);
 float d=vU.y-shoreZ(vU.x);if(d>26.)discard;float calm=1.-.6*ss(-70.,-6.,d);
 // --- normals from the three FFT cascades + board wake
 vec4 a0=texture(uS0,vU/uL0),a1=texture(uS1,vU/uL1),a2=texture(uS2,vU/uL2);float bd=length(vU-uBoard.xy);float nb=mix(.25,1.,ss(.6,5.,bd));
 float gust=.55+.9*texture(uN3,vec3(vU*.0016,uTime*.002)).a;
 float k0=calm*mix(1.,.45,face),k1=calm*mix(1.,.55,face)*nb*gust,k2=mix(1.,.75,face)*(.55+.45*calm)*nb*gust;
 vec2 s=a0.xy*k0+a1.xy*k1+a2.xy*k2;float var=max(a0.z-dot(a0.xy,a0.xy),0.)*k0*k0+max(a1.z-dot(a1.xy,a1.xy),0.)*k1*k1+max(a2.z-dot(a2.xy,a2.xy),0.)*k2*k2;
 vec4 sim=vec4(0.);vec2 sc=abs(vU-uCen)/uSize*2.;if(max(sc.x,sc.y)<.98){vec2 u=vU/uSize;float e=1./1024.;sim=texture(uSim,u);s+=vec2(texture(uSim,u+vec2(e,0)).x-texture(uSim,u-vec2(e,0)).x,texture(uSim,u+vec2(0,e)).x-texture(uSim,u-vec2(0,e)).x)/(2.*uSize*e)*.9;}
 vec3 N=normalize(N0-Tx*s.x-Tz*s.y);float nv=dot(N,V);if(nv<.02){N=normalize(N+V*(.02-nv));nv=.02;}
  if(uUnder>.5&&dot(N0,V)<.02){ // the surface seen from below: a bright window straight up, a mirror of the deep around it
  vec3 n=-normalize(N0-Tx*s.x*1.25-Tz*s.y*1.25);if(dot(n,V)<.03)n=normalize(n+V*(.05-dot(n,V)));vec3 rd=refract(-V,n,1.333),rf=reflect(-V,n);rf.y=min(rf.y,-.03);float bt=max(vP.y+4.,.1)/-rf.y;vec3 tir=uwIn(rf,uSunE,uAmb,uSunW)*1.15;tir=mix(tir,sandAlb(vP.xz+rf.xz*bt,uN3)*(uSunE*.10+uAmb*.35)*vec3(.30,.70,.90),exp(-bt*.10)*.6);
  float F=1.;vec3 sk=vec3(0.);if(dot(rd,rd)>.01){float ct=max(dot(rd,-n),0.);F=.02+.98*pow(1.-ct,5.);vec3 q=normalize(vec3(rd.x,max(rd.y,.02),rd.z));sk=skyL(q,2.5).rgb*1.15+uSunE*(pow(max(dot(q,uSun),0.),900.)*14.+pow(max(dot(q,uSun),0.),30.)*.12);}
  vec3 c=mix(sk,tir,F);vec2 fu=vU+a0.xy*.8;float lc=texture(uFoamT,fu/10.7).r*.6+texture(uFoamT,fu.yx/4.1+.37).r*.4;float tv=clamp(vTr*.9+sim.z*1.1,0.,1.);float fo=max(ss(1.-tv*.98,1.3-tv*.75,lc*1.2)*ss(0.,.12,tv),ss(.10,.8,ww*(.6+.8*lc)));float cl=texture(uN3,vec3(vP.xz*.22,uTime*.09)).g;
  c=mix(c,(uSunE*(.05+.12*cl)+uAmb*(.30+.35*cl))*vec3(.50,.86,.92),fo*.9);
  vec3 q=vP-uBoardP;float al=dot(q,uBoardF),pe=length(q-uBoardF*al);float bo=ss(1.04,.93,length(vec2(al/.95,pe/.25)));c=mix(c,(uAmb*.12+uSunE*.012)*vec3(.45,.72,.85)*(1.-.35*ss(.02,.0,abs(pe-.0))),bo);
  o=vec4(max(aerial(c,vP),0.),1.);return;}
 // --- reflection
 vec3 R=reflect(-V,N);float under=ss(.02,-.28,R.y);R.y=abs(R.y)+.004;R=normalize(R);
 float rough=sqrt(.0004+var*1.1);vec3 env=skyL(R,clamp(log2(rough*220.),0.,7.)).rgb;
 float land=ss(.0,.35,R.z)*ss(.13,.03,R.y);env=mix(env,(uAmb*.20+uSunE*.010)*vec3(.55,.78,.70),land*.55);
 float F=.02+.98*pow(1.-nv,5.);F=mix(F,.02+.45*pow(1.-nv,3.),clamp(var*6.,0.,.75));
 // --- light inside the water
 float sun=1.-shw;float bs=surferShadow(vP);vec3 E=uSunE;vec3 Ew=mix(E,vec3(dot(E,vec3(.25,.6,.15))),.62);
 vec3 sig=vec3(.50,.098,.074);
 float ny=max(dot(N0,uSun),0.);
 vec3 amb=uAmb*mix(.35,1.,ao);
 vec3 turq=vec3(.016,.140,.158),deep=uDeep;float shallow=ss(-230.,-30.,d);
 vec3 alb=mix(deep,deep*1.25+turq*.18,shallow);float lift=clamp(vP.y/3.2,0.,1.);alb=mix(alb,turq*.55,clamp(lift*.75+face*.35,0.,.9)*mix(.45,1.,ss(6.,.5,th)));
 vec3 body=alb*(Ew*(.30+.70*max(uSun.y,0.))*mix(.45,1.,sun)*bs/3.14159+amb);
 // forward-scattered sunlight through the thin top of the wave
 float cosT=dot(-V,uSun);float te=min(th,2.6*max(hh,.6)*(1.15-ss(.0,1.,vP.y/max(hh,.3))));vec3 Tr=exp(-sig*(te*1.5+.15));float ph=hgp(cosT,.62)*2.6+.085;float backlit=ss(.28,-.35,dot(N0,uSun));
 vec3 thin=(Ew*ph*mix(.22,1.,backlit)*(.5+.5*bs)+uAmb*.32)*Tr*vec3(.20,.70,.74)*(1.-exp(-th*1.9))*ss(.02,.5,vP.y+.12);body+=thin*.40*mix(.55,1.,ss(3.,.2,th))*max(face,ss(2.,.3,th));
 // sea floor
 float wd=max(vP.y-seabed(d),0.);vec3 rr=refract(-V,N,.752);float path=wd/max(-rr.y,.3);vec2 bp=vP.xz+rr.xz*path;
 if(wd<16.){float reef=ss(.50,.60,texture(uN3,vec3(bp*.0075,.4)).a)*ss(-28.,-75.,d);vec3 bot=mix(sandAlb(bp,uN3),vec3(.075,.085,.055)*(.5+texture(uN3,vec3(bp*.11,.8)).a),reef*.93);
  float cl=clamp(log2(dist/18.),0.,6.);float c1=textureLod(uFoamT,bp/7.3+vec2(uTime*.021,uTime*.013),cl).a,c2=textureLod(uFoamT,bp.yx/6.1-vec2(uTime*.017,-uTime*.019),cl).a;float ca=.62+2.3*pow(clamp(1.-max(c1,c2)*1.05,0.,1.),2.)*ss(12.,1.,wd);
  vec3 lit=bot*(E*max(uSun.y,.06)*.95/3.14159*ca*bs*mix(.5,1.,sun)+uAmb*.9);vec3 Tb=exp(-vec3(.40,.066,.050)*(path+wd));body=mix(body,lit,Tb*(1.-ss(9.,16.,wd)));}
 vec3 col=mix(body,mix(body*.8,env,mix(ao,1.,.12)*(1.-under*.72)),F);
 // a long dark shape under the surface
 if(uShark.w>.01){vec3 q=vP-uShark.xyz;float al=dot(q,uSharkF);float pe=length(q-uSharkF*al);al/=1.28;pe/=1.28;float bw=.62*sqrt(max(1.-pow(abs(al-.15)/1.95,2.),0.))+.02;col*=1.-.80*uShark.w*ss(bw,bw*.35,pe)*ss(2.1,1.5,abs(al));}
 // --- sun glitter
 {vec3 H=normalize(V+uSun);float nh=max(dot(N,H),0.),al=clamp(.018+rough*.85,.018,.6);float a2_=al*al;float D=a2_/(3.14159*pow(nh*nh*(a2_-1.)+1.,2.));float nl=max(dot(N,uSun),0.);float vis=.25/max(mix(nv,1.,al)*mix(nl,1.,al),.02);float fh=.02+.98*pow(1.-max(dot(V,H),0.),5.);
  col+=min(E*D*vis*fh*nl,vec3(70.))*sun*bs;}
 // --- foam
 vec3 Ef0=mix(E,vec3(dot(E,vec3(.3,.55,.15))),.45);
 float lod=0.;vec2 fu=vU+a0.xy*.8;vec4 p1=texture(uFoamT,fu/10.7),p2=texture(uFoamT,fu.yx/4.1+.37),p3=texture(uFoamT,fu/1.55+.11);
 float lace=p1.r*.62+p2.r*.38;float drift=texture(uN3,vec3(vU*.011,.5)).a;
 float tr=vTr*(.55+.9*drift);tr=max(tr,face*.10*ss(6.,1.,a));tr=max(tr,.20*ss(.50,.66,drift)*ss(-420.,-330.,d));
 float f=clamp(tr*1.05+vB.w*.8,0.,1.);float cov=ss(1.-f*.98,1.32-f*.75,lace*1.18+.10*p3.r)*ss(0.,.12,f);
 float ed=ss(.16,.0,wd)*ss(-20.,-1.,d);cov=max(cov,ed*ss(.25,.75,p2.r+p1.b*.5+.12));
 float wk=sim.z;cov=max(cov,ss(1.-wk*1.05,1.35-wk*.9,p2.r*.7+p3.r*.45+.15)*ss(.02,.2,wk));
 // whitewater: lumpy aerated volume moving with the wave
 float wc=0.,dens=0.,lump=.5;vec3 np=vec3(vP.x,vP.y*.8+uTime*.35,vP.z-uTime*(uC+.45))*.52;if(ww>.02){lump=lmp(np);float net=p1.r*.55+p2.r*.45;float steep=1.-ss(.25,.75,abs(N0.y));
 // falling water hangs in soft streaks, settled foam gathers in drifting clouds
 float st1=texture(uN3,vec3(vP.x*.42,vP.y*.075+uTime*.21,vP.z*.05+uTime*.02)).g,st2=texture(uN3,vec3(vP.x*1.35+.3,vP.y*.20+uTime*.52,vP.z*.12)).r;float strk=st1*.6+st2*.4;
 float cl1=texture(uN3,vec3(vP.x*.16,vP.y*.10+uTime*.03,(vP.z-uTime*uC*.9)*.16)).r;float form=mix(cl1*.55+lump*.45,strk,steep*.85);
 dens=ww*.90+(form-.47)*mix(1.2,2.1,ww)+(net-.42)*mix(.85,.34,ww);wc=ss(.30,1.02,dens)*ss(.02,.25,ww);}
 float det=1.-ss(25.,170.,dist);vec3 Nf=N0;if(ww>.02&&det>.01){float e=.012+.012*ss(4.,40.,dist);vec2 gr=vec2(lmp(np+Tx*e),lmp(np+Tz*e))-lump;gr/=e;Nf=normalize(N0-(Tx*gr.x+Tz*gr.y)*.06*det*wc);Nf=normalize(mix(Nf,vec3(0.,1.,0.),.30*wc));}
 // water between the streaks is full of bubbles: pale and milky, not clear
 vec3 milk=vec3(.20,.42,.45)*(Ef0*(.30+.45*max(dot(N0,uSun),0.)*sun)*bs/3.14159+amb*.75);col=mix(col,milk,.72*ss(.35,1.,ww));
 float cv=clamp(max(cov*(1.-.6*ww),wc),0.,1.);if(cv>.003){float wrap=clamp((dot(Nf,uSun)+.70)/1.70,0.,1.);float cav=1.-.42*wc*(1.-ss(.55,1.35,dens));vec3 Ef=mix(E,vec3(dot(E,vec3(.3,.55,.15))),.45);
  float trans=(.24*ss(3.,.1,th)+.05)*hgp(cosT,.45)*12.+.13*ww;
  vec3 fl=vec3(.80,.83,.84)*(Ef*(wrap*mix(.22,1.,sun)+trans)*bs/3.14159*(.55+.45*cav)+amb*(.42+.62*cav)*(.75+.25*Nf.y));
  fl=mix(fl,fl*vec3(.72,.93,.96)+body*.35,(1.-cav)*.5*wc);fl+=body*.6*(1.-wc);float thick=mix(ss(.0,.7,cov)*.88,1.,wc);col=mix(col,fl,cv*thick);}
 // aerated water glows pale beneath fresh foam
 col+=vec3(.02,.075,.075)*(E*.10+amb*.5)*(1.-cv)*clamp(tr*1.1+ww+sim.w*.8,0.,1.);
 col*=mix(.55,1.,ss(.05,.75,length(cross(vP-uBoardP,uBoardF))+max(0.,abs(dot(vP-uBoardP,uBoardF))-.8)));
 col=aerial(col,vP);o=vec4(max(col,0.),1.);}`;

/* GPU spray */
const FS_PUPD = GLSL_HASH + GLSL_WAVE + `layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uPos,uVel;uniform float uDt,uTime,uWind;uniform int uFrame;uniform vec3 uFocus;uniform vec4 uSprP,uSprV;uniform vec3 uSprF;uniform float uBurst;
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 p=texelFetch(uPos,c,0),v=texelFetch(uVel,c,0);vec3 r=h33(ivec3(c,uFrame)),r2=h33(ivec3(c.yx,uFrame+977)),id=h33(ivec3(c,7));float g=(float(c.y)+.5)/160.;
 if(p.w<1.){float mist=step(.8,id.x);p.w+=uDt/max(v.w,.05);float drag=mix(.35,2.2,mist);v.xyz+=(vec3(0.,-9.81*mix(1.,.22,mist),0.)+(vec3(0.,0.,-uWind)-v.xyz)*vec3(1.,.4,1.)*drag*mix(.4,.6,mist))*uDt;p.xyz+=v.xyz*uDt;if(p.y<-.25)p.w=2.;}
 else{p.w=2.;
  if(g>.74){if(r.x<uSprP.w*.42&&(id.x<.8||uSprP.w>.24)){vec3 f=normalize(uSprF);p.xyz=uSprP.xyz+f*(r.y-.75)*1.0+(r2-.5)*vec3(.16,.10,.16);float k=pow(r.z,1.6);v.xyz=uSprV.xyz*(.25+.95*k)+(r2-.5)*vec3(2.6,2.4,2.6)*(.4+uSprP.w);v.y+=r2.x*1.6*uSprP.w;v.w=.45+r2.y*.75;p.w=r2.z*.06;}
   else if(r.x<uBurst){p.xyz=uFocus+(r2-.5)*vec3(1.6,.3,1.6);v.xyz=vec3((r.y-.5)*7.,2.+r.z*6.,(r2.x-.5)*7.+uC*.3);v.w=.6+r2.y;p.w=0.;}}
  else{int i=int(r.x*r.x*2.999);if(i<uNW){float x=uFocus.x+(r.y-.5)*(r2.z<.6?70.:190.);
    if(g>.44){float sd=r.y<.5?-1.:1.;float R=sd<0.?uW1[i].x:uW1[i].y;float A=(-2.6+4.1*r2.x)*uW0[i].y;float k=A+R+4.;if(k>4.)x=uW0[i].z+sd*sqrt(k*k-16.);}
    WL w=wLocal(i,x);float live=ss(.05,.3,uW1[i].z);float aa=w.a-.75*(1.-w.hl);
    if(g>.44){ // spindrift torn off the lip by the offshore wind
     if(aa<1.6&&aa>-3.5&&r2.y<live*.55){float q=mix(QCREST+.05,QTIP,r.z*r.z);float s=${f1(Wave.sOfQ(Wave.Qk[6]))}+(${f1(Wave.sOfQ(Wave.Qk[9]))}-${f1(Wave.sOfQ(Wave.Qk[6]))})*r.z;vec4 T=wTab(s,w);p.xyz=vec3(x,T.y*w.h+.03,uW0[i].x+bendX(x)+T.x*w.H);
      v.xyz=vec3((r2.x-.5)*1.6,.9+r2.z*2.2*sqrt(w.h*.5),uC*(.62+.35*r2.y*2.));v.w=.8+r.x*1.6;p.w=0.;}}
    else if(aa<-.65&&r2.y<live*mix(1.,.10,ss(-3.,-20.,aa))){bool im=aa>-3.4;float s=im?${f1(Wave.sOfQ(Wave.Qk[9]))}:mix(${f1(Wave.sOfQ(Wave.Qk[6]))},${f1(Wave.sOfQ(Wave.Qk[9]))},r.z);vec4 T=wTab(s,w);p.xyz=vec3(x,max(T.y*w.h,0.)+.1+(im?r.z*.3*w.h:.12*w.h*r2.x),uW0[i].x+bendX(x)+T.x*w.H+(r2.x-.3)*.35*w.H);
      float e=sqrt(w.h*.5);v.xyz=im?vec3((r2.z-.5)*3.6,(1.6+5.2*pow(r2.x,1.7))*e,uC*(.75+.45*r.x)+(r2.x-.4)*2.4*e):vec3((r2.z-.5)*2.,(.6+2.6*r2.x*r2.x)*e,uC*(.95+.25*r.x));v.w=im?.6+r.x*1.0:.45+r.x*.7;p.w=0.;}}}
 }
 o0=p;o1=v;}`;
const VS_PART = GLSL_HASH + `uniform sampler2D uPos,uVel;uniform mat4 uVP;uniform vec3 uCamR,uCamU,uCam;out vec2 vQ;out vec4 vC;out float vD;out vec3 vPw;flat out float vS;
void main(){ivec2 c=ivec2(gl_InstanceID%256,gl_InstanceID/256);vec4 p=texelFetch(uPos,c,0);if(p.w>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}vec4 v=texelFetch(uVel,c,0);vec3 id=h33(ivec3(c,7));
 vec2 q=vec2(gl_VertexID<2?1.:-1.,(gl_VertexID&1)==1?1.:-1.);vQ=q;vS=id.z;
 float mist=step(.8,id.x),clump=step(.55,id.x)*(1.-mist);bool brd=float(c.y)/160.>.74;float sz=mix(mix(.005+.009*id.y*id.y,.010+.020*id.y*id.y,clump),(.28+.75*id.y)*(.45+1.5*p.w),mist)*(brd?mix(.8,.55,mist):1.);
 float d=distance(uCam,p.xyz);if(mist<.5)sz=min(sz,d*.0019);sz=max(sz,d*.0007);float al=mix(mix(.9,.6,clump),brd?.07:.095,mist)*(1.-p.w)*smoothstep(0.,.06,p.w+.02)*min(1.,(mist>.5?1.:(.012+.02*id.y)/max(d*.0007,.001)));al*=smoothstep(.8,mix(4.5,6.,clump+mist),d)*mix(.72,1.,mist);
 vec3 R=uCamR,U=uCamU;if(mist<.5){vec3 w=v.xyz*.018*(1.-clump*.5);vec2 s=vec2(dot(w,uCamR),dot(w,uCamU));float l=length(s);if(l>1e-4){vec2 e=s/l;R=uCamR*e.y-uCamU*e.x;U=(uCamR*e.x+uCamU*e.y)*(1.+min(l/sz*.7,mix(2.2,.45,clump)));}}
 vPw=p.xyz+(R*q.x+U*q.y)*sz;vC=vec4(mist,clump,p.w,al);gl_Position=uVP*vec4(vPw,1.);vD=gl_Position.w;}`;
const FS_PART = GLSL_LIGHT + `in vec2 vQ;in vec4 vC;in float vD;in vec3 vPw;flat in float vS;out vec4 o;uniform sampler2D uDepth;uniform sampler3D uN3;uniform vec2 uNF;
void main(){float r=dot(vQ,vQ);if(r>1.)discard;float a=vC.w*(vC.x>.5?pow(1.-r,1.4):vC.y>.5?(1.-r):1.-r*r);
 float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r*2.-1.;float ld=2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));float df=ld-vD;if(df<0.)discard;a*=clamp(df/(vC.x>.5?.5:.06),0.,1.);
 if(vC.x+vC.y>.5){float n=texture(uN3,vec3(vQ*.13+vS*7.,vS+vC.z*.12)).r;float m=texture(uN3,vec3(vQ*(vC.y>.5?.24:.33)+vS*3.,vS*.7)).g;a*=smoothstep(.34,.85,n*.6+m*.62-r*.30);}
 vec3 v=normalize(vPw-uCam);float c=dot(v,uSun);float g=.6;float k=1.+g*g-2.*g*c;float ph=(1.-g*g)/(k*sqrt(k))*.0796;
 vec3 col=uSunE*(ph*.85+.10)+uAmb*.80;col=aerial(col,vPw);o=vec4(col*a,a);}`;
