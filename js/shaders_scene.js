/* Coast, vegetation, surfer, sky dome and film post-processing */
const VS_TERRAIN = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aD;uniform mat4 uVP;out vec3 vP,vN;out float vD;void main(){vP=aP;vN=aN;vD=aD;gl_Position=uVP*vec4(aP,1.);}`;
const FS_TERRAIN = GLSL_COAST + GLSL_LIGHT + GLSL_BURN + GLSL_SAND + `in vec3 vP,vN;in float vD;out vec4 o;uniform sampler3D uN3;
void main(){vec3 N=normalize(vN);float dist=distance(uCam,vP);vec3 V=normalize(uCam-vP);
 vec4 a=texture(uN3,vP*vec3(.0063,.0063,.0063)),b=texture(uN3,vP*.031),c=texture(uN3,vP*.17);
 float beach=1.-ss(44.,70.,vD+(b.a-.5)*40.);float slope=1.-N.y;
 vec3 sand=sandAlb(vP.xz,uN3);float wet=ss(5.5+2.*(b.a-.5)*6.,1.2,vD);
 float rp=texture(uN3,vec3(vP.x*.10,vP.z*.55,.2)).a;vec3 n1=N;n1.xz+=(vec2(texture(uN3,vec3(vP.xz*.35,.8)).a,texture(uN3,vec3(vP.zx*.35,.15)).a)-.5)*.9*(1.-wet)*ss(300.,10.,dist)+vec2(0.,rp-.5)*.35*(1.-wet);
 vec3 grass=mix(vec3(.20,.24,.075),vec3(.40,.37,.17),b.a)*(.7+.6*c.a);
 vec3 jungle=mix(vec3(.022,.050,.014),vec3(.075,.115,.030),ss(.25,.75,c.r*.6+b.g*.5))*(.6+.75*a.a);
 vec3 rock=mix(vec3(.115,.085,.065),vec3(.24,.18,.135),texture(uN3,vec3(vP.xz*.01,vP.y*.05)).a)*(.6+.8*c.a);
 float hd=ss(330.,520.,abs(vP.x+60.));vec3 veg=mix(grass,jungle,max(ss(75.,130.,vD+(a.a-.5)*70.),hd*ss(.35,.55,a.a+b.a*.3)));float rk=ss(.40,.62,slope+(b.a-.5)*.35)+ss(9.,1.,vP.y)*ss(330.,520.,abs(vP.x+60.));veg=mix(veg,rock,clamp(rk,0.,1.));
 vec3 th=vec3(0.);if(uEden>.5){ // paradise: wetter greens, drifts of flowers, and threads of light running through the ground
  veg=mix(veg,veg*vec3(.85,1.45,.75)+vec3(.0,.014,.0),.85*(1.-clamp(rk,0.,1.)*.7));float fm=ss(.52,.66,texture(uN3,vP*.011+.4).a)*ss(.42,.62,c.g)*(1.-clamp(rk,0.,1.));vec3 fc=mix(vec3(.62,.26,.42),vec3(.72,.58,.16),ss(.45,.55,texture(uN3,vP*.004+.7).a));veg=mix(veg,fc,fm*.75);
  float ln=abs(texture(uN3,vec3(vP.xz*.0075,.55)).a-.5);th=vec3(.25,.95,.85)*ss(.010,.001,ln)*(.45+.55*sin(uTime*.6+vP.x*.03+vP.z*.02))*ss(.35,.65,b.a)*.9;}
 // canopy relief on the hills
 vec3 cn=vec3(b.g-texture(uN3,vP*.031+vec3(.012,0,0)).g,0.,b.g-texture(uN3,vP*.031+vec3(0,0,.012)).g);vec3 n2=normalize(N+cn*2.6*(1.-rk*.5)+vec3(c.r-.5,0.,c.g-.5)*.8);
 float headland=ss(330.,520.,abs(vP.x+60.));float bm=beach*(1.-headland*.85);
 vec3 alb=mix(veg,sand*mix(1.,.40,wet),bm);n1=normalize(mix(n2,n1,bm));
 float ao=mix(.45+.75*b.g,1.,bm);float wrap=mix(.18,0.,bm);float nl=max((dot(n1,uSun)+wrap)/(1.+wrap),0.);
 vec3 col=alb*(uSunE*nl/3.14159+mix(uAmbLo,uAmb,n1.y*.5+.5)*ao);
 float F=(.02+.7*pow(1.-max(dot(N,V),0.),5.))*wet*bm;col=mix(col,skyL(normalize(reflect(-V,normalize(N+vec3(0,2,0)))),3.).rgb,F);
 float bk=pow(max(dot(-V,uSun),0.),3.);col+=veg*uSunE*bk*.12*(1.-bm)*(1.-rk*.8);
 vec4 bu=burning(vP,uN3)*(1.-bm);col=mix(col,col*.12,bu.a)+alb*boom(vP,n1)+bu.rgb*(.4+b.g)+max(th,0.)*(1.-bm);
 o=vec4(aerial(col,vP),1.);}`;
const VS_VEG = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aT;layout(location=4)in vec4 aI;layout(location=5)in vec4 aJ;uniform mat4 uVP;uniform float uTime;uniform vec3 uCam;out vec3 vP,vN,vT,vL;
void main(){float c=cos(aJ.x),s=sin(aJ.x);vec3 p=aP;float sw=(sin(uTime*1.3+aI.x*.2+aI.z*.1)+.5*sin(uTime*2.9+aI.x))*.012*p.y*step(.5,aT.z);if(aT.z<.5&&aT.z>-.5){float w=sin(p.x*3.1+aI.x)*sin(p.z*2.7+aI.z)*sin(p.y*3.3+aI.x*.7);p*=1.+.38*w;p.y*=.72+.5*fract(aI.x*.37);}p.x+=sw*p.y*.35+aJ.y*p.y*p.y*.02;if(aT.z>1.5)p.y+=sin(uTime*3.1+aP.x*2.+aI.x)*.09*length(aP.xz);
 p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)*aI.w;vN=vec3(c*aN.x+s*aN.z,aN.y,-s*aN.x+c*aN.z);vP=p+aI.xyz;vL=aP;vT=vec3(aT.xy,aT.z+aJ.z*.001);gl_Position=uVP*vec4(vP,1.);}`;
const FS_VEG = GLSL_LIGHT + GLSL_BURN + `in vec3 vP,vN,vT,vL;out vec4 o;uniform sampler3D uN3;
void main(){vec3 N=normalize(vN);vec3 V=normalize(uCam-vP);float k=vT.z;vec3 alb;float ao=1.,tr=0.;
 if(k>1.5){float u=vT.x,v=vT.y;float lf=fract(v*30.+abs(u)*2.2);if(abs(u)>.07&&lf>.66-.2*(1.-v))discard;alb=mix(vec3(.075,.13,.025),vec3(.20,.22,.06),v*.6+.25*lf);tr=1.;if(dot(N,V)<0.)N=-N;}
 else if(k>.5){alb=vec3(.20,.155,.11)*(.7+.5*step(.5,fract(vT.y*26.)));}
 else if(k>-.5){vec4 n=texture(uN3,vL*.21+vP*.01),m=texture(uN3,vL*.9+vP*.02);if(abs(dot(N,V))<(.62-m.g*.75-n.g*.35))discard;N=normalize(N+vec3(m.r-.5,m.g-.4,m.a-.5)*1.5);float h=clamp(vL.y*.55+.5,0.,1.);ao=.28+.72*h*(.4+m.g);alb=mix(vec3(.034,.066,.016),vec3(.115,.145,.036),n.a*.7+m.r*.35)*mix(.85,1.25,fract(vP.x*.013+vP.z*.017));tr=.5;if(uEden>.5){alb*=vec3(1.0,1.35,.9);float f=smoothstep(.42,.56,texture(uN3,vP*.013+.3).a)*smoothstep(.43,.56,texture(uN3,vP*.11+.2).a*.6+texture(uN3,vP*.37).g*.4);float q=texture(uN3,vP*.006+.8).g;alb=mix(alb,q>.52?vec3(.62,.25,.40):q>.44?vec3(.66,.60,.52):vec3(.62,.42,.10),f*.8);}}
 else alb=vT;
 float nl=max(dot(N,uSun)*.8+.2*tr,0.);vec3 col=alb*(uSunE*nl/3.14159*ao+mix(uAmbLo,uAmb,N.y*.5+.5)*ao);col+=alb*vec3(1.1,1.2,.5)*uSunE*pow(max(dot(-V,uSun),0.),4.)*.22*tr*ao;if(k<.5&&k>-.5){vec4 bu=burning(vP,uN3);col=mix(col,col*.10,bu.a)+bu.rgb*(1.-ao*.7);}col+=alb*boom(vP,N);o=vec4(aerial(col,vP),1.);}`;
const VS_PROP = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;uniform mat4 uVP;out vec3 vP,vN,vC;void main(){vP=aP;vN=aN;vC=aC;gl_Position=uVP*vec4(aP,1.);}`;
const FS_PROP = GLSL_LIGHT + `in vec3 vP,vN,vC;out vec4 o;void main(){vec3 N=normalize(vN);float nl=max(dot(N,uSun),0.);o=vec4(aerial(vC*(uSunE*nl/3.14159+mix(uAmbLo,uAmb,N.y*.5+.5)),vP),1.);}`;

const VS_SKIN = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aB;layout(location=3)in vec4 aW;layout(location=6)in float aM;layout(location=7)in float aF;uniform mat4 uBones[24];uniform mat4 uVP;uniform float uShells;out vec3 vP,vN,vR,vRN;out float vM,vS;
void main(){float s=uShells>0.?float(gl_InstanceID)/uShells:0.;vS=s;vR=aP;vM=aM;vRN=aN;vP=vN=vec3(0.);if(s>0.&&aM>.5&&aM<4.5){gl_Position=vec4(2.,2.,2.,1.);return;}
 mat4 m=uBones[int(aB.x)]*aW.x+uBones[int(aB.y)]*aW.y+uBones[int(aB.z)]*aW.z+uBones[int(aB.w)]*aW.w;
 float sd=sign(aP.x+1e-5);vec3 cb=aM>4.5?vec3(0.,0.,-1.):aM>.15?vec3(sd*.5,-.25,-1.):aP.y<.34?vec3(0.,-1.,-.15):vec3(0.,-.40,-1.);cb-=aN*dot(cb,aN);
 vec3 q=aP+(aN*(s-.12*s*s)+cb*.75*s*s)*aF;if(aF<.0005)q-=aN*.003*s;vec4 p=m*vec4(q,1.);vP=p.xyz;vN=mat3(m)*normalize(aN+cb*.35*s);gl_Position=uVP*p;}`;
const FS_DEPTH = `void main(){}`;
const FS_SKIN = GLSL_LIGHT + `in vec3 vP,vN,vR,vRN;in float vM,vS;out vec4 o;uniform sampler3D uN3;uniform vec3 uTint;uniform float uTube;
float box(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));}
vec3 hs(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);if(dot(N,V)<0.)N=-N;vec3 p=vR;vec3 alb;float gl=.35,sss=0.,fur=0.,glow=0.;float ax=abs(p.x);
 if(vM<.5){
  // orange tabby: warm base, darker bands, cream front, socks and muzzle
  fur=1.;gl=.12;vec4 nz=texture(uN3,p*1.7);float wn=(nz.a-.5),fi=texture(uN3,p*vec3(9.,3.,9.)).a;vec3 org=mix(vec3(.50,.205,.055),vec3(.66,.33,.115),fi),dk=vec3(.225,.070,.016),cr=vec3(.80,.69,.55);bool head=vM>.15;vec3 b0=p;if(head){p=vec3(b0.x,b0.y-.745,b0.z-.53)/.86+vec3(0.,1.712,0.);ax=abs(p.x);}float band,cm;
  if(head){float fr=smoothstep(.02,.08,p.z);float m1=sin(ax*150.+wn*5.)*smoothstep(1.735,1.765,p.y);float ck=sin((p.y-ax*.55)*135.+wn*7.)*smoothstep(.075,.10,ax)*step(p.y,1.74);band=smoothstep(.15,.6,max(m1,ck))*(p.y>1.835?0.:1.);if(p.z<-.03)band=smoothstep(.1,.6,sin(p.y*95.+wn*8.));cm=smoothstep(1.15,.85,length(vec2(ax,p.y-1.650)/vec2(.066,.040)))*fr+smoothstep(1.625,1.595,p.y)*smoothstep(-.03,.05,p.z);cm=max(cm,.75*fr*(1.-smoothstep(.030,.043,length(vec2(ax-.057,p.y-1.722)/vec2(1.,.95)))));}
  else{float lg=smoothstep(.37,.31,p.y);float bt=smoothstep(.05,.6,sin(p.z*46.+p.y*5.+wn*9.)),bl=smoothstep(.1,.6,sin(p.y*62.+wn*8.+p.z*8.));band=mix(bt,bl,lg);band=max(band,(1.-smoothstep(.012,.026,ax+wn*.02))*smoothstep(.52,.56,p.y));cm=mix(smoothstep(.405,.355,p.y+wn*.07),smoothstep(.115,.085,p.y+wn*.05),lg);cm=max(cm,smoothstep(.315,.350,p.z-ax*.25+wn*.05)*smoothstep(.62,.55,p.y));cm=max(cm,lg*smoothstep(.066,.050,ax)*.8);}
  cm=clamp(cm,0.,1.);alb=mix(mix(org,dk,band*.82),cr*(.85+.25*fi),cm);
  if(head){ // ears, eyes, nose, mouth
   float er=smoothstep(1.800,1.822,p.y)*step(.05,ax);if(er>0.&&vRN.z>.15){alb=mix(alb,vec3(.62,.30,.25),er*(1.-smoothstep(.020,.030,abs(ax-.103-(p.y-1.842)*.25))));}
   vec2 e=vec2(ax-.057,p.y-1.722);float el=length(e/vec2(.0290,.0250)*vec2(1.,1.+.25*step(0.,e.y)));if(p.z>.05&&el<1.22){float dn=1.-smoothstep(1.,1.22,el);alb=mix(alb,vec3(.02,.012,.01),dn);if(el<1.){float ir=length(e)/.0250;alb=mix(vec3(.62,.60,.10),vec3(.16,.36,.09),smoothstep(.2,.9,ir))*(.75+.5*texture(uN3,vec3(atan(e.y,e.x)*1.4,ir*.2,.3)).a);alb*=1.-.75*smoothstep(.72,1.,el);float pu=length(e/vec2(.0095,.0205));alb=mix(vec3(.004),alb,smoothstep(.85,1.05,pu));vec2 c=vec2(p.x-sign(p.x)*.057+.007,p.y-1.731);glow=(1.-smoothstep(.0028,.0042,length(c)))*.9;fur=0.;gl=.97;}}
   vec2 q=vec2(ax,p.y-1.688);if(p.z>.12){float no=1.-smoothstep(.85,1.1,length(vec2(q.x/(.0125+max(q.y,-.012)*.45),q.y/.0105)));alb=mix(alb,vec3(.60,.235,.20),no);if(no>.5){fur=0.;gl=.6;}}
   if(p.z>.09){float mo=(1.-smoothstep(.0012,.0028,ax))*box(p.y,1.655,1.678,.002);float cv=(1.-smoothstep(.0014,.0032,abs(p.y-1.654+.013*sin(clamp(ax/.034,0.,1.)*3.14))))*step(ax,.034);alb=mix(alb,vec3(.10,.045,.035),max(mo,cv)*.85);}}
  // street life: grime on legs, belly and flanks, greasy dark patches, and an old scar over one eye
  float dn=texture(uN3,b0*3.1+.37).a,dm=texture(uN3,b0*7.3+.11).g;float dirt=head?.28+.55*smoothstep(.47,.58,dn):max(smoothstep(.46,.10,b0.y+(dn-.5)*.55),.22+.78*smoothstep(.46,.56,dn));dirt*=.55+.6*dm;if(fur>.5){alb=mix(alb,vec3(dot(alb,vec3(.35,.5,.15)))*vec3(1.,.90,.76),.38);alb=mix(alb,vec3(.085,.062,.042),clamp(dirt,0.,.86));}
  if(head&&p.z>.04){float sx=p.x+.057-(p.y-1.722)*.35;float sc=(1.-smoothstep(.0022,.0055,abs(sx)))*(box(p.y,1.750,1.792,.004)+box(p.y,1.672,1.693,.004));alb=mix(alb,vec3(.55,.25,.21),sc*.9);if(sc>.6)fur=0.;}
 }else if(vM<2.5){float w=ax/.245;float z=p.z;alb=vec3(.82,.80,.74);
   if(vM<1.5){float st=smoothstep(.0035,.002,ax);float bn=box(z,.34,.62,.003);alb=mix(alb,uTint*1.05,bn);alb=mix(alb,vec3(.86,.42,.16),box(z,.30,.325,.002));alb=mix(alb,vec3(.03,.035,.04),box(z,-.80,-.52,.004)*step(ax,.15));alb=mix(alb,vec3(.30,.19,.10),st);float wax=texture(uN3,vec3(p.x*3.,z*3.,.5)).g;alb=mix(alb,vec3(.9),box(z,-.5,.3,.05)*(1.-smoothstep(.12,.19,ax))*smoothstep(.45,.7,wax)*.5);}
   else{alb=mix(alb,uTint,smoothstep(-.18,-.2,z-ax*1.4));alb=mix(alb,vec3(.86,.42,.16),box(z-ax*1.4,-.18,-.15,.002));}gl=.9;}
 else if(vM<3.5){alb=vec3(.025,.03,.035);gl=.8;}
 else if(vM<4.5){alb=vec3(.85,.82,.76);gl=.3;}
 else{float u=-p.z-.085;fur=1.;gl=.12;float wn=texture(uN3,p*1.7).a-.5,fi=texture(uN3,p*vec3(9.,9.,3.)).a;alb=mix(mix(vec3(.50,.205,.055),vec3(.66,.33,.115),fi),vec3(.225,.070,.016),smoothstep(.0,.5,sin(u*62.+wn*6.))*.85);alb=mix(alb,vec3(.20,.062,.015),smoothstep(.66,.70,u));alb=mix(alb,vec3(.085,.062,.042),.25+.45*smoothstep(.45,.6,texture(uN3,p*3.1+.37).a));}
 float cov=1.;if(fur>.5){float px=distance(vP,uCam)*.0011;vec3 mt=texture(uN3,vR*6.5+.2).rga-.5;vec3 c=(vR+mt*.085*vS*vS)*250.;vec3 h=hs(floor(c)+vec3(61.,17.,133.));float ds=length(fract(c)-.5-(h-.5)*.35);float tl=(.40+.60*h.z)*(.42+1.10*smoothstep(.36,.60,texture(uN3,vR*8.5+.6).a));float w=.66*(1.-vS/tl);float na=smoothstep(w+.10,w-.10,ds);float cl=texture(uN3,vR*2.6).g;float fa=clamp((1.-vS)*1.5-.25-(1.-cl)*.5*vS,0.,1.);cov=vS>0.?mix(na,fa,smoothstep(.45,1.5,px*265.)):1.;if(cov<.06)discard;alb*=mix(.42,1.18,sqrt(vS))*(.82+.36*h.x*(1.-smoothstep(.45,1.5,px*265.))+.18*smoothstep(.45,1.5,px*265.));sss=.7;}
 else if(vS>0.)discard;
 float sh=mix(1.,surferShadow(vP+N*.02),.92)*(1.-uTube*.72);float nl=dot(N,uSun);float d=max(nl,0.);if(vM>3.5&&vM<4.5)d=.6;vec3 dif=uSunE*mix(vec3(d),vec3(max((nl+.35)/1.35,0.),max((nl+.15)/1.15,0.),d),sss*.6)/3.14159*sh;
 vec3 amb=mix(uAmbLo*1.1+vec3(.0,.02,.022)*uSunE*.12,uAmb,N.y*.5+.5)*(1.-uTube*.35);
 vec3 col=alb*(dif+amb);float nv=max(dot(N,V),.02);float F=.04+.96*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
 col+=skyL(normalize(R),mix(6.,2.,gl)).rgb*F*gl*(1.-uTube*.4);col+=alb*uSunE*fur*sh*pow(1.-nv,2.5)*(.05+.55*pow(max(dot(-V,uSun),0.),3.))*vS;col+=vec3(1.)*(uAmb+uSunE*.12)*glow;vec3 H=normalize(V+uSun);float a=mix(.45,.09,gl),a2=a*a;float nh=max(dot(N,H),0.);col+=min(uSunE*a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.))*F*d*sh*.3/max(nv,.2),vec3(30.));
 o=vec4(aerial(col,vP),cov);}`;

const FS_DOME = GLSL_SKYLOOK + GLSL_UW + `uniform float uUnder;uniform vec3 uAmb,uSunW;in vec2 vUv;out vec4 o;uniform mat4 uIVP;uniform vec3 uCam,uSun,uSunE;void main(){vec4 q=uIVP*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-uCam);if(uUnder>.5){o=vec4(uwIn(d,uSunE,uAmb,uSunW),1.);return;}vec2 e=vec2(.00085,0.);vec4 s=(skyL(d,0.)*2.+skyL(d+vec3(e.x,e.x*.5,-e.x),0.)+skyL(d+vec3(-e.x,-e.x*.5,e.x),0.)+skyL(d+vec3(-e.x*.6,e.x,-e.x*.6),0.)+skyL(d+vec3(e.x*.6,-e.x,e.x*.6),0.))/6.;
 float a=acos(clamp(dot(d,uSun),-1.,1.));float r=a/.0056;float disc=(1.-smoothstep(.9,1.05,r))*(.45+.55*sqrt(max(1.-r*r,0.)));vec3 c=s.rgb+uSunE*disc*42.*s.a*s.a*smoothstep(-.002,.002,d.y);c+=uSunE*s.a*(.030*exp(-a*20.)+.9*exp(-a*90.));o=vec4(c,1.);}`;
const FS_DOWN = `in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uFirst;void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<13;i++){vec2 k=i<4?vec2(i%2,i/2)*2.-1.:i<13?vec2((i-4)%3-1,(i-4)/3-1)*2.:vec2(0);vec3 c=texture(uT,vUv+k*uPx).rgb;if(uFirst>.5)c=min(c,vec3(14.));float q=i<4?.125:.055;if(uFirst>.5){q/=1.+dot(c,vec3(.25));}s+=c*q;w+=q;}o=vec4(s/w,1.);}`;
const FS_UP = `in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(uT,vUv+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(s/16.*uK,1.);}`;
const FS_FINAL = GLSL_HASH + `in vec2 vUv;out vec4 o;uniform sampler2D uT,uB;uniform float uExp,uTime,uAspect,uFade,uWhite,uTubeV,uSat;uniform vec2 uPx,uSunS;uniform vec4 uGrade;uniform float uDrops;uniform float uShaft;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
vec2 drops(vec2 p,float k,out float m){vec2 q=vec2(p.x*uAspect,p.y);vec2 off=vec2(0.);m=0.;for(int l=0;l<2;l++){float s=l==0?7.:15.;vec2 g=q*s;vec2 i=floor(g);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);float h=h12(c+float(l)*31.),h2=h12(c+7.7);if(h>.30)continue;vec2 ce=c+vec2(h2,fract(h2*17.))*.8+.1;vec2 r=(g-ce)*vec2(1.,.82);float R=(.05+.20*pow(fract(h2*91.),2.))*smoothstep(h2*.6,h2*.6+.35,k);if(R<.01)continue;float d=length(r)/R;if(d<1.){off+=-r/R*(.35+.65*d*d)*.045*smoothstep(1.,.72,d);m=max(m,1.-d*d);}}}return off;}
void main(){vec2 uv=vUv;float dm=0.;if(uDrops>.01)uv+=drops(vUv,uDrops,dm);vec2 c=vUv-.5;float r2=dot(c*vec2(uAspect,1.),c*vec2(uAspect,1.));
 vec2 ca=c*r2*.0035;vec3 col=vec3(texture(uT,uv+ca).r,texture(uT,uv).g,texture(uT,uv-ca).b);
 // gentle unsharp keeps ripples crisp after MSAA resolve
 vec3 bl=(texture(uT,uv+vec2(uPx.x,0)).rgb+texture(uT,uv-vec2(uPx.x,0)).rgb+texture(uT,uv+vec2(0,uPx.y)).rgb+texture(uT,uv-vec2(0,uPx.y)).rgb)*.25;col=max(col+clamp(col-bl,-.25*min(bl,col),.25*bl)*.45,0.);
 vec3 b=texture(uB,uv).rgb;col=mix(col,b,.042)+b*.006;
 if(uShaft>.001){vec2 d=(uSunS-vUv)/20.;vec3 s=vec3(0.);float w=1.;vec2 u=vUv+d*h12(gl_FragCoord.xy);for(int i=0;i<18;i++){s+=max(texture(uB,u).rgb-1.2,0.)*w;w*=.92;u+=d;}col+=s*.0065*uShaft;}
 col*=uExp*(1.-r2*.34);col=aces(col*1.12);float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,uSat);col=mix(col*uGrade.rgb,col,l);col=pow(max(col,0.),vec3(1./2.2));col=mix(col,col*col*(3.-2.*col),uGrade.w);
 col+=(h12(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.010;col=mix(col,vec3(.90,.96,.97),uWhite);col*=uFade;o=vec4(col,1.);}`;
