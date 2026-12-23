/* Procedural noise, atmosphere, volumetric clouds */
const VS_FULL = `out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const GLSL_HASH = `
uvec3 pcg3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h33(ivec3 p){return vec3(pcg3(uvec3(p+ivec3(32768))))/4294967295.;}
vec3 hash3(vec3 p){return h33(ivec3(floor(p)));}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;
const FS_NOISE3 = GLSL_HASH + `in vec2 vUv;out vec4 o;uniform float uZ;
float worley(vec3 p,int f){p*=float(f);ivec3 i=ivec3(floor(p));vec3 r=fract(p);float d=1.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 g=ivec3(x,y,z);ivec3 c=(i+g+f*4)%f;vec3 q=vec3(g)+h33(c+f*17)-r;d=min(d,dot(q,q));}return 1.-sqrt(d);}
vec3 gr(ivec3 c,int f){c=(c+f*4)%f;return normalize(h33(c+f*31)*2.-1.);}
float perlin(vec3 p,int f){p*=float(f);ivec3 i=ivec3(floor(p));vec3 r=fract(p),u=r*r*r*(r*(r*6.-15.)+10.);
 float s=0.;for(int k=0;k<8;k++){ivec3 g=ivec3(k&1,(k>>1)&1,(k>>2)&1);vec3 w=mix(1.-u,u,vec3(g));s+=w.x*w.y*w.z*dot(gr(i+g,f),r-vec3(g));}return s;}
void main(){vec3 p=vec3(vUv,uZ);
 float pf=0.,a=.5;int f=4;for(int i=0;i<5;i++){pf+=a*perlin(p,f);a*=.55;f*=2;}pf=clamp(pf*.95+.5,0.,1.);
 float w0=worley(p,4),w1=worley(p,8),w2=worley(p,16),w3=worley(p,32);
 float wf=w0*.6+w1*.27+w2*.13;float pw=clamp((pf-(wf-1.))/(1.-(wf-1.)),0.,1.);
 o=vec4(pw,w1*.62+w2*.26+w3*.12,w2*.7+w3*.3,pf);}`;
const FS_FOAMTEX = GLSL_HASH + `in vec2 vUv;out vec4 o;
vec2 wor(vec2 p,int f,float j){p*=float(f);ivec2 i=ivec2(floor(p));vec2 r=fract(p);float a=9.,b=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ivec2 g=ivec2(x,y);ivec2 c=(i+g+f*4)%f;vec2 q=vec2(g)+.5+(h33(ivec3(c,f)).xy-.5)*j-r;float d=length(q);if(d<a){b=a;a=d;}else b=min(b,d);}return vec2(a,b);}
float pn(vec2 p,int f){p*=float(f);ivec2 i=ivec2(floor(p));vec2 r=fract(p),u=r*r*(3.-2.*r);float s=0.;for(int k=0;k<4;k++){ivec2 g=ivec2(k&1,k>>1);vec2 w=mix(1.-u,u,vec2(g));s+=w.x*w.y*h33(ivec3((i+g+f*4)%f,f*7)).x;}return s;}
float fb(vec2 p,int f){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*pn(p,f);a*=.5;f*=2;}return s;}
void main(){vec2 p=vUv;vec2 w=vec2(fb(p,5),fb(p+.37,5))-.5;vec2 q=p+w*.085;
 vec2 a=wor(q,7,1.),b=wor(q+w*.03,17,1.),c=wor(p+w*.02,43,1.),d=wor(p,96,.9);
 float l0=1.-smoothstep(0.,.34,a.y-a.x),l1=1.-smoothstep(0.,.38,b.y-b.x),l2=1.-smoothstep(0.,.45,c.y-c.x),l3=1.-smoothstep(0.,.6,d.y-d.x);
 float n=fb(p+.7,6);float lace=max(l0*(.55+.6*l2),l1*.72*(.4+.8*l2))*.72+l2*.2+l3*.12;
 o=vec4(clamp(lace*(.55+n*.9),0.,1.),l3*.5+l2*.5,n,1.-d.x);}`;

const GLSL_ATMO = `
const float PI=3.14159265;
uniform vec3 uSun;uniform float uHaze;
const float RE=6371e3,RA=6461e3;const vec3 BR=vec3(5.8,13.3,33.1)*1e-6;const vec3 BO=vec3(.65,1.88,.085)*1e-6;
vec2 rs(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(-1.);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25e3)/15e3));}
vec3 ext(vec3 d){float BM=4.4e-6*uHaze;return exp(-(BR*d.x+BM*1.1*d.y+BO*d.z));}
vec3 lightT(vec3 p){vec2 g=rs(p,uSun,RE-3000.);if(g.x>0.)return vec3(0.);float t=rs(p,uSun,RA).y,s=t/8.;vec3 d=vec3(0.);for(int i=0;i<8;i++){d+=dens(length(p+uSun*(float(i)+.5)*s)-RE)*s;}return ext(d);}
float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(4.*PI*k*sqrt(k));}
vec3 atmos(vec3 rd,float tmax,out vec3 T){rd.y=max(rd.y,.0008);rd=normalize(rd);vec3 ro=vec3(0.,RE+60.,0.);float t=min(tmax,rs(ro,rd,RA).y);float BM=4.4e-6*uHaze;
 float mu=dot(rd,uSun),pr=3./(16.*PI)*(1.+mu*mu),pm=mix(hg(mu,.76),hg(mu,.93),.12);vec3 sum=vec3(0.),od=vec3(0.);const int N=28;float prev=0.;
 float up=smoothstep(-.12,.25,uSun.y);
 for(int i=0;i<N;i++){float f=(float(i)+1.)/float(N);float x=t*f*f;float s=x-prev;vec3 p=ro+rd*(prev+s*.5);prev=x;vec3 d=dens(length(p)-RE);od+=d*s*.5;vec3 tv=ext(od);vec3 tl=lightT(p);
  vec3 sc=BR*d.x*pr+BM*d.y*pm;vec3 ms=(BR*d.x+BM*d.y)*(.045*up+.035*tl)*vec3(.8,.93,1.1);
  sum+=tv*(sc*tl+ms)*s;od+=d*s*.5;}
 T=ext(od);return sum*22.;}
`;
const FS_SKY = GLSL_HASH + GLSL_ATMO + `in vec2 vUv;out vec4 o;uniform sampler3D uN3;uniform float uCT,uCover,uDense,uCirrus,uBase,uThick;
float wx(vec2 p){float a=texture(uN3,vec3(p/61000.+uCT*.00006,.31)).a,b=texture(uN3,vec3(p/15000.+.4,.77)).a;return a*.62+b*.38;}
float den(vec3 p,float h,bool hi){
 float w=wx(p.xz);float cov=smoothstep(.62-uCover*.36,.80-uCover*.30,w);if(cov<.01)return 0.;
 float top=.35+.65*smoothstep(.1,.9,cov);
 float hg_=smoothstep(0.,.09,h)*smoothstep(top,top*.35,h);
 vec3 q=p+vec3(uCT*9.,0.,uCT*4.);float n=texture(uN3,q/9800.).r;float lo=texture(uN3,q/3100.+.3).g;
 float d=clamp((n*.66+lo*.34)*hg_-(1.-cov*.78),0.,1.)/(cov*.78);if(d<=0.)return 0.;
 if(hi){vec3 e=texture(uN3,q/1150.+vec3(0.,uCT*.002,0.)).gba;float er=mix(1.-e.x,e.x,clamp(h*4.,0.,1.));d=clamp((d-er*.42*(1.-d*.5))/(1.-er*.42),0.,1.);float f=texture(uN3,q/310.).g;d=clamp(d-(1.-f)*.16*(1.-d),0.,1.);}
 return d*(.55+h*.9);}
void main(){float az=(vUv.x-.5)*2.*PI,el=vUv.y*vUv.y*PI*.5;vec3 rd=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el));vec3 Tv;vec3 sky=atmos(rd,1e9,Tv);float mu=dot(rd,uSun);
 vec3 ro=vec3(0.,RE+3.,0.);
 // high cirrus
 {float t=rs(ro,rd,RE+9000.).y;vec2 p=(rd*t).xz;vec2 q=p/30000.+vec2(uCT*.0004,0.);vec3 wv=texture(uN3,vec3(q*.7,.1)).rga-.5;q+=wv.xy*.16;
  float s=texture(uN3,vec3(q.x*.75+q.y*.25,q.y*2.6,.52)).a*.6+texture(uN3,vec3(q.x*2.2,q.y*7.5,.2)).a*.28+texture(uN3,vec3(q.x*6.,q.y*17.,.7)).a*.14;
  float m=smoothstep(.40,.72,texture(uN3,vec3(q*.33+.2,.9)).a+uCirrus*.22);
  float c=smoothstep(.50,.80,s)*m*uCirrus;c*=exp(-t/170000.)*smoothstep(.01,.12,rd.y);
  vec3 tl=lightT(ro+rd*t);vec3 col=22.*tl*(hg(mu,.72)*.75+.045)+sky*.35;vec3 Ta=exp(-t*vec3(4.,7.,13.)*1e-6*(.4+uHaze*.12));sky=mix(sky,col*Ta+sky*(1.-Ta),c*.8);}
 // volumetric cumulus
 float t0=rs(ro,rd,RE+uBase).y,t1=rs(ro,rd,RE+uBase+uThick).y;float Tc=1.;
 if(t0<140000.){float L=min(t1-t0,15000.);const int N=200;float dt=L/float(N);float j=h33(ivec3(gl_FragCoord.xy,int(uCT*10.))).x*.95;vec3 acc=vec3(0.);float tw=0.,ws=0.;
  vec3 sunT=lightT(ro+rd*t0+vec3(0.,uBase,0.))*22.;
  vec3 ambT=(sky*.35+vec3(.10,.15,.23)*length(sunT)*.040+vec3(.012,.018,.03));vec3 ambB=ambT*.55+sunT*.012;
  float ph=mix(hg(mu,.80),hg(mu,-.2),.35),ph2=mix(hg(mu,.45),hg(mu,-.1),.4),ph3=.08;
  for(int i=0;i<N;i++){float t=t0+(float(i)+j)*dt;vec3 p=ro+rd*t;float alt=length(p)-RE;float h=(alt-uBase)/uThick;p.y=alt;float d=den(p,h,true);
   if(d>.003){float od=0.;float ls=70.;vec3 lp=p;for(int k=0;k<6;k++){lp+=uSun*ls;float lh=(lp.y-uBase)/uThick;if(lh>1.)break;od+=den(lp,max(lh,0.),k<3)*ls;ls*=1.75;}
    od*=uDense;float be=exp(-od),b2=exp(-od*.28)*.62,b3=exp(-od*.07)*.34;float pw=1.-.55*exp(-d*uDense*160.);
    vec3 S=sunT*(be*ph+b2*ph2+b3*ph3)*pw*1.25+mix(ambB,ambT,h);float s=d*uDense;float tr=exp(-s*dt);acc+=Tc*S*(1.-tr);tw+=Tc*(1.-tr)*t;ws+=Tc*(1.-tr);Tc*=tr;if(Tc<.012){Tc=0.;break;}}
  }
  if(ws>0.){float td=tw/ws;vec3 Ta=exp(-td*vec3(5.,9.,17.)*1e-6*(.55+uHaze*.16));sky=sky*Tc+acc*Ta+sky*(1.-Ta)*(1.-Tc);}
 }
 o=vec4(sky,Tc);}`;
// lookup shared by every surface shader
const GLSL_SKYLOOK = `
uniform sampler2D uSkyA,uSkyB;uniform float uSkyMix;
vec2 skyUv(vec3 d){return vec2(atan(d.x,d.z)/6.2831853+.5,sqrt(max(asin(clamp(d.y,-1.,1.)),0.)/1.5707963));}
vec4 skyL(vec3 d,float l){vec2 u=skyUv(d);u.y=clamp(u.y,.0015,.998);return mix(textureLod(uSkyA,u,l),textureLod(uSkyB,u,l),uSkyMix);}
`;
