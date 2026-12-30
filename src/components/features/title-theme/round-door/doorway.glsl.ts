/** Inside the ring of stones: the reveal, the jamb, the door on its hinge, the knob and the round hall behind it, all by exact intersections. */
import { COMMON, MASK } from "./common.glsl";
import { KNOB, LEAF_R } from "./leaf.glsl";
import { RING_BOX } from "./ring.glsl";

export const DOORWAY_VERT = `#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uDpr;uniform vec3 uDoor;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec2 p=uDoor.xy+q*uDoor.z*1.012;gl_Position=vec4(p*uDpr/uRes*vec2(2.,-2.)+vec2(-1.,1.),0,1);}`;

/** The slab: hinge x and z, half thickness, radius. */
export const LEAF = { hinge: 0.955, z: -0.255, half: 0.06, r: LEAF_R } as const;

/** The stones: their quad is the painted square. */
export const RING_VERT = `${COMMON}
out vec2 vQ;void main(){vQ=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*${RING_BOX.toFixed(2)};gl_Position=onScreen(uDoor.xy+vec2(vQ.x,-vQ.y)*uDoor.z);}`;
export const RING_FRAGMENT = `${COMMON}${MASK}
uniform sampler2D sRing,sRingRelief;uniform vec4 uSlab;
in vec2 vQ;out vec4 outColor;
void main(){
 vec2 t=vQ/${(2 * RING_BOX).toFixed(2)}+.5;vec4 A=texture(sRing,t),N=texture(sRingRelief,t);float r=length(vQ);vec2 p=uDoor.xy+vec2(vQ.x,-vQ.y)*uDoor.z;
 // The step lies before the lowest stones.
 vec2 k=(p-uSlab.xy)/uSlab.zw;float a=A.a*smoothstep(.985,.990,r)*(1.-smoothstep(.0,.06,p.y-uSlab.y+uSlab.w*.72)*smoothstep(1.02,.96,abs(k.x)))*(1.-man(p));if(a<.004)discard;
 vec3 c=A.rgb*A.rgb;vec3 n=vec3(N.xy*2.-1.,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));
 // The turf hangs over the upper ones and shades them; they stand in the hill's own shadow.
 float roof=smoothstep(.55,1.2,vQ.y)*smoothstep(1.02,1.24,r)*.5+.42*smoothstep(1.13,1.25,r);
 vec3 l=day(n)*(1.-roof)*N.z*(1.-.25*smoothstep(1.03,.985,r));vec2 in2=-vQ/r;float rake=max(dot(n.xy,in2),0.);
 l+=FIRE*uGlow.x*crackAt(vQ)*exp(-(r-1.)*15.)*(.12+rake)*1.1+FIRE*min(uFan.z,1.3)*(exp(-(r-1.)*5.)*(.14+1.5*rake)+.05)*N.z*2.;
 outColor=vec4(finish(c*l*shown(p))*a,a);
}`;

export const DOORWAY_FRAGMENT = `${COMMON}${MASK}
uniform sampler2D sLeaf,sLeafRelief,sCoats;
/** The door's angle, the knob's turn. Somebody inside: where (door radii), how much of him, how tall. */
uniform vec2 uLeaf;
out vec4 outColor;
const float HX=${LEAF.hinge.toFixed(3)},HZ=${LEAF.z.toFixed(3)},TH=${LEAF.half.toFixed(3)},RD=${LEAF.r.toFixed(3)},KX=${(KNOB.x * LEAF.r).toFixed(3)},KY=${(KNOB.y * LEAF.r).toFixed(3)};
const vec3 LAMP=vec3(-.12,.93,-2.75),HEARTH=vec3(.10,-.50,-6.5);
float flick(){return 1.+.16*(uGlow.y-.5);}
/** What the brass sees: the bright valley before the door, turf below, the fire when it can. */
vec3 around(vec3 d,float blur){
 vec3 sky=mix(vec3(.045,.085,.020),mix(vec3(.30,.34,.27),vec3(.80,.80,.68),smoothstep(.0,.8,d.y)),smoothstep(-.12-blur,.10+blur,d.y));
 sky*=1.-.5*smoothstep(.35,.6,abs(d.x+.1));sky+=vec3(.9,.85,.62)*smoothstep(.55-blur*.5,.95,dot(d,normalize(vec3(.55,.5,.6))));
 return sky+FIRE*(uFan.z*.9*smoothstep(-.2,.9,dot(d,normalize(vec3(-.6,-.05,-.8))))+uGlow.x*.10);}
vec3 timber(vec2 s,float id,float rough){float g=texture(sNoise,vec2(s.x*.9+id*.37,s.y*.13+id*.21)).b,f=texture(sNoise,s*vec2(2.6,.5)+id).r;
 return mix(vec3(.040,.018,.007),vec3(.21,.105,.040),g*.75+f*.35)*(.75+.35*fract(id*.618))*rough;}
vec3 lamps(vec3 P,vec3 n){vec3 a=LAMP-P,b=HEARTH-P;float da=dot(a,a),db=dot(b,b);
 return vec3(1.,.55,.21)*2.*flick()*(max(dot(n,a/sqrt(da)),0.)*.95+.05)/(.22+da)+vec3(1.,.36,.09)*5.6*flick()*(max(dot(n,b/sqrt(db)),0.)*.9+.1)/(.7+db)+vec3(.020,.008,.003);}
vec3 hall(vec3 o,vec3 d){
 const float RH=1.5,CY=.06,FY=-.97,ZE=-7.;
 vec2 e=o.xy-vec2(0,CY);float A=max(dot(d.xy,d.xy),1e-6),B=dot(e,d.xy),C=dot(e,e)-RH*RH;
 float tc=(-B+sqrt(max(B*B-A*C,0.)))/A,tf=d.y<-1e-5?(FY-o.y)/d.y:1e5,te=(ZE-o.z)/d.z;float t=min(tc,min(tf,te));vec3 P=o+d*t;vec3 c;
 if(t==tf){vec2 s=P.xz;float id=floor(s.x/.23);float u=fract(s.x/.23);vec3 w=timber(vec2(s.x*2.,s.y*1.4),id+3.,.46)*(1.-.75*smoothstep(.07,.0,min(u,1.-u)))*(.65+.7*fract(id*.377));
  // A long rug, worn down the middle.
  float rug=smoothstep(.50,.485,abs(s.x+.04))*smoothstep(-1.2,-1.24,s.y)*smoothstep(-5.6,-5.55,s.y);float band=abs(s.x+.04);float bars=step(.5,fract(s.y*1.9));
  vec3 cloth=mix(vec3(.20,.030,.018),vec3(.055,.045,.050),smoothstep(.02,.0,abs(band-.40)-.03));cloth=mix(cloth,vec3(.32,.19,.06),smoothstep(.02,.0,abs(band-.33)-.012)+.5*smoothstep(.03,.0,abs(fract(s.y*1.9)-.5)+band*.35-.12));
  cloth*=.6+.7*texture(sNoise,s*3.).r;w=mix(w,cloth,rug);
  float sheen=pow(max(dot(normalize(reflect(d,vec3(0,1,0))),normalize(HEARTH-P)),0.),14.)*(1.-rug);
  c=w*lamps(P,vec3(0,1,0))+vec3(1.,.42,.13)*sheen*.7;
 }else if(t==te){vec2 s=P.xy-vec2(.06,-.08);float r=length(s);
  // The far wall: an arch into the parlour, and its fire.
  vec3 wall=vec3(.22,.115,.042)*(.8+.3*texture(sNoise,s*.4).r);c=wall*lamps(P+vec3(0,0,.05),vec3(0,0,1))*.8;
  float ring=smoothstep(.98,.96,r)*smoothstep(.80,.82,r);c=mix(c,timber(vec2(r*3.,s.x),2.,1.3)*lamps(P+vec3(0,0,.05),vec3(0,0,1)),ring);
  float in1=smoothstep(.82,.80,r);vec3 room=vec3(.46,.165,.040)*(.50-.42*s.y)*flick()*smoothstep(.95,.35,r);
  vec2 k=s-vec2(.05,-.42);float stone=smoothstep(.02,-.02,max(abs(k.x)-.44,abs(k.y)-.40));room=mix(room,vec3(.17,.095,.05)*(.7+.6*texture(sNoise,k*1.7).r),stone);
  float hole=smoothstep(.02,-.02,max(length(vec2(k.x,max(k.y-.02,0.)*1.2))-.30,-.36-k.y));
  float wave=texture(sNoise,vec2(k.x*.7,k.y*.35-uTime*.55)).r+.5*texture(sNoise,vec2(k.x*1.7+.3,k.y*.8-uTime*1.05)).g;
  float fl=smoothstep(.12,.62,wave*.62+.30-(k.y+.34)*1.35-abs(k.x)*1.5);
  room=mix(room,mix(vec3(.16,.030,.006),mix(vec3(3.,.70,.10),vec3(4.6,2.7,.95),smoothstep(.4,.95,fl)),fl),hole);room+=vec3(1.,.36,.09)*1.1*exp(-length(k+vec2(0,.1))*3.4);
  c=mix(c,room,in1);
 }else{float a=atan(P.y-CY,P.x);float s=a*2.55;float id=floor(s);float u=fract(s);vec3 n=-normalize(vec3(P.x,P.y-CY,0.));
  float zz=-P.z-.95;float rib=abs(fract(zz/1.18)-.5)*1.18;float on=smoothstep(.115,.100,rib);
  vec3 w=timber(vec2(P.z*.55,s*.7),id,1.05)*(.6+.8*fract(id*.414));
  w*=1.-.65*smoothstep(.07,.0,min(u,1.-u));vec3 b=timber(vec2(rib*2.,s*1.7),7.+floor(zz/1.18),1.35)*(.75+.45*smoothstep(.115,.03,rib));
  w=mix(w*(1.-.55*smoothstep(.24,.10,rib)),b,on);n=normalize(mix(n,n+vec3(0,0,sign(fract(zz/1.18)-.5)*1.4),smoothstep(.085,.115,rib)*on));
  c=w*lamps(P,n);}
 // Coats, hoods and hats on pegs along the left wall.
 {float tp=(-1.17-o.x)/d.x;if(d.x<0.&&tp<t){vec3 K=o+d*tp;vec2 s=vec2((-K.z-1.45)/2.9,(K.y+.45)/1.15);if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.){vec4 k=texture(sCoats,vec2(s.x,1.-s.y));
  c=mix(c,k.rgb*k.rgb*lamps(K,normalize(vec3(1.,.05,.25)))*1.25,k.a);}}}
 // The lamp on its chain.
 {vec3 a=LAMP-o;float m=max(dot(a,d)/dot(d,d),0.);vec3 near=a-d*m;float dd=length(near);float body=smoothstep(.115,.095,length(near.xy*vec2(1.,.82)));
  float lm=length(near.xy*vec2(1.,.82));c=mix(c,mix(vec3(1.5,.56,.13),vec3(4.2,2.5,1.),smoothstep(.085,.01,lm))*flick()*(1.-.85*smoothstep(.012,.004,min(abs(abs(near.x)-.052),abs(lm-.100)))),body);c+=vec3(1.,.48,.15)*flick()*(.0075/(dd*dd+.014));
  c*=1.-.9*smoothstep(.010,.004,abs(near.x))*step(near.y,-.09);}
 return c;}

void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;vec2 q=toDoor(p);float px=1./(uDoor.z*uDpr),r=length(q);
 float cover=smoothstep(1.004+px,1.004-px,r+(texture(sNoise,q*1.3).r-.5)*.010);if(cover<=0.)discard;
 vec3 ro=uCam,rd=vec3(q-uCam.xy,-uCam.z);
 vec3 c=vec3(0.);float open=smoothstep(.0,.035,uLeaf.x);
 // Depths along the ray: t = 1 on the wall's face.
 vec3 J=ro+rd*(1.+.15/uCam.z);float rj=length(J.xy);
 // --- The reveal: the bricks' own depth, warm from the crack.
 {float t=clamp((1.-r)/max(rj-r,1e-4),0.,1.);vec3 P=ro+rd*(1.+.15*t/uCam.z);float a=atan(P.y,P.x);float f=a/6.2831853*21.+.5+.3*sin(a*7.);float id=floor(f),u=abs(fract(f)-.5);
  vec3 b=mix(vec3(.13,.115,.085),vec3(.25,.225,.18),fract(id*.618))*(.6+.7*texture(sNoise,vec2(a*2.,P.z*3.)).b);b=mix(vec3(.030,.030,.016),b,smoothstep(.5,.42,u));
  float deep=t;c=b*(vec3(.46,.50,.42)*(1.-.70*deep)*(.65-.35*P.y)+FIRE*uGlow.x*crackAt(q)*(.05+.85*deep*deep)+FIRE*uFan.z*(.5+.9*max(-P.x,0.))*.75);}
 // --- The jamb, then what is behind it.
 float inJ=smoothstep(1.+px,1.-px,rj);
 if(inJ>0.){
  vec3 wood=timber(vec2(atan(J.y,J.x)*2.6,rj*4.),1.,.95);vec3 jamb=wood*(vec3(.42,.46,.40)*(.6-.3*J.y)+FIRE*(uGlow.x*crackAt(q)*.55*smoothstep(1.,.966,rj)+uFan.z*.45));
  float mouth=smoothstep(.9685+px*.8,.9685-px*.8,rj);
  vec3 inner=vec3(0.);
  if(mouth>0.){
   // The gap round the shut door: lamplight.
   float side=crackAt(q);
   float leak=smoothstep(.40,1.10,side)*mix(.17,1.,smoothstep(.9685,.928,rj));vec3 gap=vec3(.030,.018,.009)+vec3(2.3,.98,.27)*uGlow.x*leak*leak*(.82+.36*texture(sNoise,vec2(atan(q.y,q.x)*.8,uTime*.05)).r);
   inner=gap;
   if(open>0.)inner=mix(gap,hall(ro,rd)*.74,open);
   // The slab.
   float s=sin(uLeaf.x),k=cos(uLeaf.x);vec3 ex=vec3(k,0,s),n=vec3(-s,0,k),H=vec3(HX,0.,HZ);
   vec3 o2=ro-H;vec3 lo=vec3(dot(o2,ex)+HX,o2.y,dot(o2,n)),ld=vec3(dot(rd,ex),rd.y,dot(rd,n));
   float tF=(TH-lo.z)/ld.z,tB=(-TH-lo.z)/ld.z;vec3 F=lo+ld*tF,K=lo+ld*tB;
   float w=px*1.1*tF;float hitF=ld.z<0.?smoothstep(RD+w,RD-w,length(F.xy)):0.;
   // Its edge, seen from the side it opens on.
   float a2=dot(ld.xy,ld.xy),b2=dot(lo.xy,ld.xy),c2=dot(lo.xy,lo.xy)-RD*RD;float dsc=b2*b2-a2*c2;
   if(dsc>0.){float tR=(-b2-sqrt(dsc))/a2;vec3 E=lo+ld*tR;if(abs(E.z)<TH&&tR>0.&&hitF<.99){vec3 en=ex*E.x/RD+vec3(0,E.y/RD,0);vec3 WP=ro+rd*tR;
     vec3 ew=timber(vec2(E.z*3.,atan(E.y,E.x)*2.),4.,1.2)*(vec3(.30,.33,.29)*open+lamps(WP,en)*open);inner=mix(inner,ew,smoothstep(TH,TH-.012,abs(E.z)));}}
   if(hitF>0.){vec2 l=F.xy/RD;vec4 A=texture(sLeaf,l*.5+.5),N=texture(sLeafRelief,l*.5+.5);vec3 a=A.rgb*A.rgb;float rough=A.a,metal=N.a;
    vec3 nl=vec3(N.xy*2.-1.,0.);nl.z=sqrt(max(0.,1.-dot(nl.xy,nl.xy)));vec3 nn=normalize(ex*nl.x+vec3(0,nl.y,0)+n*nl.z);vec3 WP=ro+rd*tF;vec3 v=-normalize(rd);
    // Deep in the ring: its light comes from the open valley before it, the stones shade the top.
    float shut=1.-open;float sh=1.-.62*shut*smoothstep(.72,1.02,length(l-vec2(.04,-.10)))-.25*open;
    vec3 li=day(nn)*sh*N.z;
    vec3 warm=lamps(WP,nn)*open*1.15+FIRE*uGlow.x*.22*exp(-(1.-length(l))*26.);
    vec3 R=reflect(-v,nn);vec3 f0=mix(vec3(.04),a,metal);float fr=pow(1.-max(dot(nn,v),0.),5.);vec3 sp=around(R,rough)*(f0+(1.-f0)*fr*(1.-rough)*mix(.8,.22,open))*mix(.60,1.25,metal)*sh*N.z;
    vec3 k3=normalize(normalize(LAMP-WP)+v);sp+=vec3(1.,.6,.26)*open*pow(max(dot(nn,k3),0.),mix(90.,14.,rough))*(1.-rough)*.35;
    vec2 kd=l*RD-vec2(KX+.014,KY-.050);float knob=exp(-dot(kd,kd)*210.);
    vec3 lf=a*(1.-metal*.75)*(li+warm)+sp;lf*=1.-.62*knob;
    inner=mix(inner,lf,hitF);}
   // The knob: turned brass on a short neck, polished by hands on its crown.
   {vec3 C=vec3(KX,KY,TH+.085),S=vec3(.082,.082,.058);vec3 o3=(lo-C)/S,d3=ld/S;float A3=dot(d3,d3),B3=dot(o3,d3),C3=dot(o3,o3)-1.;float D3=B3*B3-A3*C3;
    float rim=length(o3+d3*(-B3/A3));float hit=smoothstep(1.+px*13.,1.-px*13.,rim);
    if(hit>0.){float tk=(-B3-sqrt(max(D3,0.)))/A3;vec3 U=o3+d3*tk;float rho=length(U.xy);vec2 tu=mat2(cos(uLeaf.y),sin(uLeaf.y),-sin(uLeaf.y),cos(uLeaf.y))*U.xy;
     vec3 nb=normalize(U/S);nb.xy+=U.xy/max(rho,.01)*(smoothstep(.50,.56,rho)*smoothstep(.66,.60,rho)*.8-smoothstep(.22,.28,rho)*smoothstep(.38,.32,rho)*.5);nb=normalize(nb);
     vec3 nk=normalize(ex*nb.x+vec3(0,nb.y,0)+n*nb.z);vec3 v=-normalize(rd);vec3 WP=ro+rd*tk;
     float smear=texture(sNoise,tu*.35+.2).b,dirt=clamp(smoothstep(.5,.85,smear)*.35+smoothstep(.72,1.,rho)*.6+smoothstep(.50,.56,rho)*smoothstep(.62,.58,rho)*.5,0.,1.);
     float rough=mix(.12,.5,dirt);vec3 metal=mix(vec3(.80,.52,.19),vec3(.115,.090,.042),dirt);vec3 R=reflect(-v,nk);
     vec3 kc=metal*(around(R,rough*.6)*1.15+pow(max(dot(R,normalize(vec3(.42,.62,.66))),0.),mix(90.,10.,rough))*vec3(1.3,1.25,1.05));
     kc+=metal*lamps(WP,nk)*open*1.2;kc*=1.-.5*smoothstep(.85,1.,rho);
     float seen=ld.z<0.?hitF:1.;inner=mix(inner,kc,hit*max(seen,step(.0,-ld.z)));}}
  }
  c=mix(c,mix(jamb,inner,mouth),inJ);
 }
 float a=cover*(1.-man(p));
 outColor=vec4(finish(c*shown(p))*a,a);
}`;
