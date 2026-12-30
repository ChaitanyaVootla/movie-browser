/**
 * The block: a cube of clear glass, cut true, its edges finely bevelled and polished. It is followed as light goes: in
 * through a face, bent, off the inner faces, and out on the other side to what of the page lies there. In it hangs a small
 * white core in deep blue; wisps of light curl round it on shells, so that they pass over each other when it turns.
 * Its shape is worked out exactly (13 pairs of planes) and nothing is marched.
 */
import { HEAD } from "./scene.glsl";

export const SPARKS = 6;
const SHELLS = 5;
export const CUBE_FRAG = `${HEAD}
uniform vec4 uBoltAt[2];     // where it was struck, how far the crack has run
uniform vec4 uBoltPlane[2];  // the plane it runs in, how bright it still is
uniform vec4 uSpark[${SPARKS}];
uniform vec4 uHeart;         // charge, frost, solid, swell
const float EYE=7., IOR=1.17, E=1.935, K=2.845;

vec3 flat3(vec3 lo, float t){ return vec3(lo.x==t,lo.y==t,lo.z==t); }
// Where the ray d from q0 enters and leaves the block.
void block(vec3 q0, vec3 d, out float tn, out vec3 nn, out float tf, out vec3 nf){
  vec3 i=1./d, a=(-1.-q0)*i, b=(1.-q0)*i, lo=min(a,b), hi=max(a,b);
  tn=max(lo.x,max(lo.y,lo.z)); nn=-sign(d)*flat3(lo,tn);
  tf=min(hi.x,min(hi.y,hi.z)); nf=sign(d)*flat3(hi,tf);
  float t; vec3 f;
  vec3 o1=q0+q0.yzx, d1=d+d.yzx, o2=q0-q0.yzx, d2=d-d.yzx;
  i=1./d1; a=(-E-o1)*i; b=(E-o1)*i; lo=min(a,b); hi=max(a,b);
  t=max(lo.x,max(lo.y,lo.z)); if(t>tn){ tn=t; f=flat3(lo,t)*-sign(d1); nn=vec3(f.x+f.z,f.x+f.y,f.y+f.z)*.7071; }
  t=min(hi.x,min(hi.y,hi.z)); if(t<tf){ tf=t; f=flat3(hi,t)*sign(d1); nf=vec3(f.x+f.z,f.x+f.y,f.y+f.z)*.7071; }
  i=1./d2; a=(-E-o2)*i; b=(E-o2)*i; lo=min(a,b); hi=max(a,b);
  t=max(lo.x,max(lo.y,lo.z)); if(t>tn){ tn=t; f=flat3(lo,t)*-sign(d2); nn=vec3(f.x-f.z,f.y-f.x,f.z-f.y)*.7071; }
  t=min(hi.x,min(hi.y,hi.z)); if(t<tf){ tf=t; f=flat3(hi,t)*sign(d2); nf=vec3(f.x-f.z,f.y-f.x,f.z-f.y)*.7071; }
  vec4 o4=vec4(q0.x+q0.y+q0.z,q0.x+q0.y-q0.z,q0.x-q0.y+q0.z,-q0.x+q0.y+q0.z), d4=vec4(d.x+d.y+d.z,d.x+d.y-d.z,d.x-d.y+d.z,-d.x+d.y+d.z);
  vec4 j=1./d4, A=(-K-o4)*j, B=(K-o4)*j, L=min(A,B), H=max(A,B);
  t=max(max(L.x,L.y),max(L.z,L.w)); if(t>tn){ tn=t; vec4 g=vec4(L.x==t,L.y==t,L.z==t,L.w==t)*-sign(d4); nn=vec3(g.x+g.y+g.z-g.w,g.x+g.y-g.z+g.w,g.x-g.y+g.z+g.w)*.57735; }
  t=min(min(H.x,H.y),min(H.z,H.w)); if(t<tf){ tf=t; vec4 g=vec4(H.x==t,H.y==t,H.z==t,H.w==t)*sign(d4); nf=vec3(g.x+g.y+g.z-g.w,g.x+g.y-g.z+g.w,g.x-g.y+g.z+g.w)*.57735; }
}
// Leaving the block at pe in the direction dv (room): the page behind it, or the room before it.
vec3 beyond(vec3 pe, vec3 dv, vec3 spread){
  vec3 P=uTurn*pe, c=vec3(0.);
  for (int i=ZERO;i<3;i++){
    vec3 r=dv+spread*float(1-i);
    vec2 to=r.xy/max(-r.z,.16)*3.3;
    to*=min(1.,5.6/max(length(to),.001));
    c+=vec3(i==0,i==1,i==2)*lin(page(uBlock.xy+vec2(P.x+to.x,-(P.y+to.y))*uBlock.z,0.));
  }
  return mix(around(dv,.25)*.22,c*2.1,soft(-.02,-.24,dv.z));
}
// Wisps that curl round the core. Each lies on its own shell and is drawn out along its way round.
vec3 wisps(vec3 q, vec3 d, float len, float fine){
  vec3 sum=vec3(0.); float b=dot(q,d), c=dot(q,q);
  for (int i=ZERO;i<${SHELLS};i++){
    float g=float(i), R=.33+.15*g, h=b*b-c+R*R; if(h<=0.) continue; h=sqrt(h);
    float ct=cos(.6+g*1.9), st=sin(.6+g*1.9), limb=soft(.12,.6,h/R);
    for (int s=ZERO;s<2;s++){
      float t=s==0?-b-h:-b+h; if(t<0.||t>len) continue;
      vec3 u=q+d*t; u=vec3(ct*u.x+st*u.y,ct*u.y-st*u.x,u.z);
      // What is nearer to its poles runs ahead: so it winds up.
      float an=uClock*(.30-.045*g)*(i%2==0?1.:-1.)+u.y/R*1.7, ca=cos(an), sa=sin(an);
      u=vec3(ca*u.x+sa*u.z,u.y,ca*u.z-sa*u.x);
      vec3 w=n3(u*.10+g*.31).xyz-.5;
      vec4 n=n3s(vec3(u.x*.075,u.y*.24,u.z*.075)+w*.10+vec3(g*.37,g*.11,uClock*.004));
      float wd=.011*fine;
      float hair=exp(-pow((n.x-.5)/wd,2.))*soft(.44,.60,n.y)+.7*exp(-pow((n.z-.5)/wd,2.))*soft(.46,.62,n.w);
      float veil=pow(1.-abs(n.x*2.-1.),5.)*soft(.36,.66,n.y);
      sum+=mix(vec3(.62,.93,1.),vec3(.10,.50,1.),g/${(SHELLS - 1).toFixed(1)})*(hair*1.5+veil*.12)*limb*(s==0?1.:.55)*(.34+.62*R-.10*g*R);
    }
  }
  return sum;
}

// A second cube hangs in the first one: only its edges catch the light, and far ones pass behind near ones.
vec3 within(vec3 q, vec3 d, float one){
  const float A=.47;
  vec3 i=1./d, a=(-A-q)*i, b=(A-q)*i, lo=min(a,b), hi=max(a,b);
  float t0=max(lo.x,max(lo.y,lo.z)), t1=min(hi.x,min(hi.y,hi.z)); vec3 sum=vec3(0.);
  if (t0>t1||t0<0.) return sum;
  for (int k=ZERO;k<2;k++){
    vec3 p=q+d*(k==0?t0:t1), e=abs(p); float h=max(e.x,max(e.y,e.z)), l=min(e.x,min(e.y,e.z)), w=A-(e.x+e.y+e.z-h-l);
    float line=exp(-pow(w/max(.011,one*.9),2.))+.10*exp(-w*22.);
    sum+=(vec3(.42,.88,1.)*line*(.25+1.2*soft(.30,.72,n3(p*.36+vec3(0.,uClock*.004,.7)).x))+vec3(.0,.05,.16)*exp(-w*5.))*(k==0?1.:.6);
  }
  return sum;
}

vec4 trace(vec2 px){
  vec2 s=vec2(px.x-uBlock.x,uBlock.y-px.y)/uBlock.z;
  vec3 dv=normalize(vec3(s,-EYE)), q=vec3(0.,0.,EYE)*uTurn, d=dv*uTurn+1e-5;
  float tn,tf; vec3 n,nf;
  block(q,d,tn,n,tf,nf);
  if (tf<=tn) return vec4(0.);
  float one=1./(uBlock.z*uDpr), cover=soft(0.,one*2.5,tf-tn);
  vec3 p=q+d*tn, a=abs(p);
  float hi=max(a.x,max(a.y,a.z)), lo=min(a.x,min(a.y,a.z)), mid=a.x+a.y+a.z-hi-lo;
  vec3 an=abs(n);
  float face=step(.99,max(an.x,max(an.y,an.z))), corner=step(lo,2.)*step(.3,min(an.x,min(an.y,an.z)));
  float rim=(1.-mid)/(2.-E);                               // on a face: 1 at its bevel, more inwards
  // Polished: the bevel is a little round, so a light runs along it as a line. off: from its middle (0) to the faces (1).
  vec3 nb=n; float off=min(1.,(hi-mid)/(2.-E));
  if (face<.5) nb=normalize(n+sign(p)*step(vec3(.5),a)*(a-E*.5)*7.);
  vec3 V=-dv, N=uTurn*n, NB=uTurn*nb;
  float nv=sat(dot(NB,V)), F=.045+.955*pow(1.-nv,5.);

  // The light inside. It is bent less than the page behind, so the core stays one core.
  vec3 dl=refract(d,n,1./1.06);
  vec3 to=(sign(dl)-p)/dl; float len=max(min(to.x,min(to.y,to.z)),.001);
  float b=dot(p,d), rr=max(dot(p,p)-b*b,0.), S=sqrt(.34+rr);
  float body=(atan((len+b)/S)-atan(b/S))/S, big=1.+.9*uHeart.x+.45*uHeart.w;
  float fine=max(1.,1.15*one/.010), rest=1.-.68*sat(max(uBoltPlane[0].w,uBoltPlane[1].w)*1.3);
  vec3 light=vec3(.0,.008,.050)+vec3(.002,.040,.40)*body*.52+vec3(.01,.24,1.)*.46*big/(1.+rr*10.)+vec3(.06,.52,1.)*.40*big*exp(-rr*16./big)+vec3(.50,.90,1.)*.34*exp(-rr*110./big)+vec3(.95,1.,1.)*6.*exp(-rr*620./big);
  light+=within(p,dl,one)*(.8+.6*uHeart.w);
  light+=wisps(p,dl,len,fine)*(1.15+.8*uHeart.x+.5*uHeart.w);
  light*=rest;
  for (int i=ZERO;i<${SPARKS};i++){
    vec3 g=uSpark[i].xyz-p; float t=clamp(dot(g,dl),0.,len), l=length(g-dl*t)/max(.010,one*1.0);
    light+=vec3(.75,.94,1.)*uSpark[i].w*(exp(-l*l)*1.8+.04/(1.+l*l*.14));
  }
  // A blow: a crack of light runs from where it was struck.
  float shade=1.;
  for (int i=ZERO;i<2;i++){
    vec4 B4=uBoltPlane[i]; if(B4.w<=0.) continue;
    float dn=dot(dl,B4.xyz), t=dot(uBoltAt[i].xyz-p,B4.xyz)/dn; if(t<0.||t>len) continue;
    vec3 r3=p+dl*t-uBoltAt[i].xyz; float r=length(r3);
    vec3 ux=normalize(cross(B4.xyz,vec3(.31,.77,.55))), uy=cross(B4.xyz,ux);
    float at=atan(dot(r3,uy),dot(r3,ux)), line=0.;
    for (int k=ZERO;k<5;k++){
      float own=float(k)*.19+float(i)*.31, bend=n3(vec3(r*.22,own,.5)).x-.5, jag=n3(vec3(r*.95,.4,own)).y-.5;
      float go=float(k)*1.2566+.4+bend*2.1+jag*.55, dd=abs(mod(at-go+3.14159,6.28318)-3.14159)*r, ww=max(.012,one*1.2)*(1.7-.5*r);
      line+=exp(-pow(dd/ww,2.))+.13*exp(-dd/(ww*8.));
    }
    float front=uBoltAt[i].w, in3=soft(front,front-.12,r);
    light+=vec3(.81,.93,1.)*line*in3*(.55+1.8*exp(-pow((r-front+.1)/.16,2.)))*B4.w*5.5; shade*=1.-.45*B4.w*in3;
  }

  float alive=.30+1.15*n3(p*.19+vec3(0.,uClock*.006,.3)).y;

  // The page behind it, bent, off the inner faces until it finds its way out; the edges on the far side are lines of light.
  vec3 di=refract(d,nb,1./IOR), qi=p, through=vec3(.34,.70,1.10)*shade*.85, seen=vec3(0.), lines=vec3(0.);
  for (int j=ZERO;j<3;j++){
    float t0,l1; vec3 m0,m1;
    block(qi,di,t0,m0,l1,m1);
    l1=max(l1,.001);
    through*=exp(-l1*vec3(2.3,.80,.16));
    vec3 pe=qi+di*l1, ae=abs(pe);
    float eh=max(ae.x,max(ae.y,ae.z)), el=min(ae.x,min(ae.y,ae.z)), em=ae.x+ae.y+ae.z-eh-el;
    float ew=max(1.-em,0.), edge=exp(-pow(ew/max(.026,one*1.4),2.))+.13*exp(-ew*9.);
    lines+=through*vec3(.95,1.5,1.45)*edge*(.70+.6*n3(pe*.21+.3).x)*(j==0?1.:.5);
    if (j==0){ // its light lies on the far faces like light under water
      vec4 w=n3s(pe*.21+vec3(0.,uClock*.009,uClock*.006)); w=n3s(pe*.30+w.xyz*.16+.4);
      lines+=through*vec3(.10,.70,1.15)*(pow(1.-abs(w.x*2.-1.),9.)+.6*pow(1.-abs(w.z*2.-1.),12.))*.32*soft(1.75,1.0,length(pe));
    }
    vec3 out_=refract(di,-m1,IOR);
    if (dot(out_,out_)>.25){
      seen+=through*beyond(pe,uTurn*out_,uTurn*(di-out_)*.02)*(1.-.04-.96*pow(1.-sat(dot(di,m1)),5.));
      break;
    }
    di=reflect(di,m1); qi=pe-m1*.002;
    // A face that throws it back shows the light within once more, deeper and dimmer.
    float bb=dot(qi,di), r2=max(dot(qi,qi)-bb*bb,0.)*step(bb,0.)+dot(qi,qi)*step(0.,bb);
    seen+=through*(vec3(.02,.18,.70)*.55/(1.+r2*6.)+vec3(.40,.95,1.1)*1.1*exp(-r2*40.)+within(qi,di,one)*1.6)*uGlow;
  }

  // Three faces, three depths: the sky lies on the upper one, the one to the street goes dark.
  float up=soft(.15,.85,N.y), side=soft(.15,.80,N.x);
  vec3 c=seen*(1.-.55*side)+(light+lines*(.55+.45*uGlow))*uGlow*(1.+.22*up-.48*side);
  vec3 R=reflect(dv,NB);
  if (face>.5){
    // What stands in a polished face slides over it when it turns.
    float g=dot(R,normalize(vec3(.42,.86,-.28))), k=dot(R,normalize(vec3(-.80,.15,-.58)));
    c+=vec3(.05,.36,.78)*(up*(.04+.34*soft(.30,1.,g))+.30*exp(-pow((k-.62)/.045,2.))+.16*exp(-pow((k-.50)/.018,2.)));
    c=c*(1.-F)+around(R,.05)*vec3(.35,.8,1.)*(F*.8+.005);
    vec3 m=sign(p)*step(abs(a-mid),vec3(1e-4)); float turned=soft(.06,-.10,dot(uTurn*m,V));
    c*=1.-.30*(1.-turned)*exp(-pow((rim-1.5)/.55,2.));      // the cut throws a fine shadow into the face
    // Where the block ends against the page, the edge behind shines through as a thin line.
    c+=(vec3(.40,.90,1.)*exp(-pow((rim-1.)/max(.34,one*18.),2.))*alive*1.15+vec3(.02,.24,.85)*exp(-(rim-1.)*.42)*.30)*turned*uGlow;
  } else {
    // The bevel: lines of light, each edge as bright as it lies to the core, the sky and the fire.
    vec3 H=vec3(-.30,.62,.72), G=vec3(.66,.28,.70);
    float sky=pow(sat(dot(NB,normalize(H))),7.), room=pow(sat(dot(NB,normalize(G))),9.), fire=sat(-NB.y*.9+NB.z*.1);
    float own=pow(1.5/(dot(p,p)-.75),1.35), line=exp(-off*off*22.);
    c=c*.40+vec3(.05,.42,1.)*uGlow*own*(.42+.20*uHeart.w);
    c+=mix(vec3(.30,.80,1.),vec3(.92,1.,1.),line)*line*(uGlow*own*1.05*alive+.85*sky+.35*room+.60*pow(1.-nv,2.));
    float far=soft(.86,.40,nv);                            // an edge against the sky glows along its whole depth
    c+=(vec3(.04,.40,1.)*.45+vec3(.42,.90,1.)*exp(-off*off*4.)*alive*.95)*far*uGlow;
    c+=vec3(1.,.44,.12)*.40*fire*fire+corner*vec3(.55,.90,1.)*.6;
  }
  // The second blow lets the frost out, for a moment.
  if (uHeart.y>.01){
    vec4 f1=n3(p*.33+.7), f2=n3s(normalize(p)*1.05+p*.16+f1.xyz*.09), f3=n3s(normalize(p)*2.3+p*.22+f1.zxy*.12);
    float need=pow(1.-abs(f2.x*2.-1.),6.)*.75+pow(1.-abs(f3.y*2.-1.),5.)*.7, y=uHeart.y;
    float frost=soft(1.42-.50*y,1.60-.42*y,mid*.75+lo*.62+(f1.w-.5)*.8)*sat(.2+1.2*need)*y;
    c=mix(c,vec3(.45,.74,1.)*(.25+1.2*need),frost*.8);
  }
  c=1.-exp(-c*c/(c+.035)*1.6);
  return vec4(sqrt(c)*cover,cover)*uHeart.z;
}
uniform float uSamples;
void main(){
  vec2 p=here(); vec4 s=vec4(0.); int n=int(uSamples);
  for (int i=ZERO;i<n;i++){ vec2 k=n==1?vec2(0.):n==2?vec2(.25,-.25)*(i==0?1.:-1.):vec2(i==0||i==3?-1.:1.,i<2?-1.:1.)*vec2(.27,.27)+vec2(i<2?.1:-.1,0.); s+=trace(p+k/uDpr); }
  o=s/float(n);
}`;
