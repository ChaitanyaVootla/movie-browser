/** The Way of Water: a real sea at night runs out of the still's teal light under the title; where it breaks or is touched, it glows, and things grow in it. */
import { GARDEN } from "./garden";

/** Rings on the water that a click sends out. */
export const RINGS = 5;

export const MATERIAL = `
const float FAR=620.;
${GARDEN}/** Light nets and foam lace, 0..1. */
float netAt(vec2 p,float t){
  mat3 m=mat3(-2.,-1.,2.,3.,-2.,1.,1.,2.,2.);
  vec3 k=vec3(p,t),a=m*k*.5,b=m*a*.4,c=m*b*.3;
  float f=min(min(length(.5-fract(a)),length(.5-fract(b))),length(.5-fract(c)));
  return clamp(pow(f,7.)*26.,0.,1.);
}
/** Where on its way a wave is, there: pi / 2 = the crest, less = the side towards us. */
float phaseAt(vec2 w){
  return w.y*2.35+uSea.x+mix(.78,-1.04,uPhone)+.34*sin(w.x*1.15+.6)+.16*sin(w.x*2.7+uSea.x*.5);
}
/** Height of the sea; w = right, away from us; one unit = as high as we stand above it. \`big\` = how tall the waves are there. */
float seaAt(vec2 w,float big){
  float f=phaseAt(w),s=sin(f+.55*cos(f)),far=smoothstep(11.,4.,w.y);
  float h=pow(.5+.5*s,3.2)*big*far;
  h+=(.022*sin(w.x*2.1+w.y*3.7+uTime*.9)+.014*sin(w.x*-4.3+w.y*5.9+uTime*1.3))*far;
  return h-.05*big;
}
vec4 titleAt(vec2 p,float b){
  vec2 u=(p-uInk.xy)/uInk.zw;
  float in_=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);
  return textureLod(uLogo,clamp(u,0.,1.),log2(max(1.,b*float(textureSize(uLogo,0).x)/uInk.z)))*in_;
}
/** The light over the sea: the still's own, darker the further away from it. */
vec3 skyAt(vec2 p){
  float L=uStillAt.x,W=uStillAt.z,edge=L+.12*W;
  vec3 c=still(vec2(p.x<edge?edge+(edge-p.x)*.12:p.x,clamp(p.y,2.,uShore.x+.16*uStillAt.w)),mix(34.,3.,smoothstep(edge,edge+160.,p.x)));
  return c*mix(1.,mix(.07,1.,smoothstep(-.05*W,.85*W,p.x)),uShore.w);
}
/** Living light, from its edge to its heart. */
vec3 glowOf(float e){
  return vec3(.0,.105,.40)*min(e,1.)+vec3(.0,.42,.62)*smoothstep(.15,1.1,e)*min(e,1.6)+vec3(.30,.62,.44)*smoothstep(.85,2.6,e)+vec3(.62,.40,.30)*smoothstep(1.9,3.6,e);
}
/** Two slow turning currents: where light that was left in the water has drifted to. */
vec2 curlAt(vec2 p){
  float e=.6;vec2 a=p/62.+vec2(uTime*.10,-uTime*.07),b=p/25.+vec2(-uTime*.16,uTime*.11);
  float n=noise(a),m=noise(b);
  vec2 c=p/150.+vec2(uTime*.05,3.);float k=noise(c);
  return vec2(noise(a+vec2(0.,e))-n,n-noise(a+vec2(e,0.)))*1.2+vec2(noise(b+vec2(0.,e))-m,m-noise(b+vec2(e,0.)))*.8+vec2(noise(c+vec2(0.,e))-k,k-noise(c+vec2(e,0.)))*1.5;
}
vec4 material(Surface s){
  float line=uShore.x,px=1./uView.z,H=uSize.y;
  float down=s.p.y-line,Y=max(down,1.5)/FAR,X=(s.p.x-uShore.y)/FAR;
  float foot=uInk.y+uInk.w;
  // Calm, dark water behind both lines of the title.
  float quiet=smoothstep(1.3,.62,length((s.p-uInk.xy-uInk.zw*.5)/(uInk.zw*mix(vec2(.74,1.05),vec2(.80,.92),uPhone))));
  float beside=mix(.13,1.,smoothstep(uShore.z,uShore.z+210.,s.p.x))*(1.-.62*uPhone);
  float big=(.36+.12*uSea.y)*beside;
  // The first water the look meets.
  float z0=(1.-big*1.02)/Y,z1=1.08/Y,z=z1,was=z0,step_=(z1-z0)/26.;
  for(int i=ZERO;i<26;i++){
    float t=z0+step_*(float(i)+1.);
    if(z==z1&&1.-Y*t<seaAt(vec2(X*t,t),big)){z=t;was=t-step_;}
  }
  if(z<z1)for(int i=ZERO;i<5;i++){float m=.5*(was+z);if(1.-Y*m<seaAt(vec2(X*m,m),big))z=m;else was=m;}
  vec2 w=vec2(X*z,z);
  float e=.012*z,h=seaAt(w,big),near=smoothstep(9.,2.,z);
  vec4 r1=relief(w*150.+vec2(uTime*9.,uTime*16.),300.),r2=relief(w*430.+vec2(-uTime*20.,uTime*9.),300.),r3=relief(w*300.+40.,300.);
  vec2 chop=(r1.yz*17.+r2.yz*5.)*near;
  // What the hand left: light in the water, it curls and spreads the longer it lies there, and lies on the waves.
  float old=1.-smoothstep(.0,.70,s.fresh),K=mix(1.,.65,uPhone);
  vec2 drift=curlAt(s.p)*(3.+40.*old)*K,lies=chop*2.2+drift;
  float trail=0.;
  if(uFieldAt.y>.5)for(int i=ZERO;i<5;i++){
    float a=float(i)*2.39996;
    trail+=clamp(-fieldAt(s.p+lies+vec2(cos(a),sin(a)*.6)*sqrt(float(i)/4.)*(5.+13.*old)*K).x/9.,0.,1.)*.2;
  }
  trail*=mix(.36,1.,smoothstep(1.,14.,s.ink))*mix(1.,.86,quiet);
  vec2 tilt=-vec2(seaAt(w+vec2(e,0.),big)-h,seaAt(w+vec2(0.,e),big)-h)/e;
  vec3 n=normalize(vec3(tilt.x-chop.x-s.slope.x*.10,1.,tilt.y-chop.y+s.slope.y*.10));
  vec3 eye=normalize(vec3(-X,Y,-1.));
  float facing=clamp(dot(n,eye),0.,1.),F=.02+.98*pow(1.-facing,5.);
  vec3 r=reflect(-eye,n);
  float high=clamp(r.y,0.,1.);
  vec3 sky=skyAt(vec2(min(s.p.x+r.x*60.,uStillAt.x+uStillAt.z*mix(.5,.62,uPhone)),line-4.-high*line*1.1));
  float open=mix(1.,smoothstep(-.1*uStillAt.z,.5*uStillAt.z,s.p.x),uShore.w);
  vec3 deep=mix(vec3(.0006,.0035,.011),vec3(.0008,.0075,.034),open);
  vec3 c=mix(deep,sky*.85,F);
  // The back of a wave lets the sky's light through its thin top.
  c+=vec3(.0,.055,.085)*smoothstep(.10,.34,h)*open*.6;

  // Living light.
  float f=mod(phaseAt(w)-1.5708+3.14159,6.28318)-3.14159;
  float id=floor((phaseAt(w)-1.5708+3.14159)/6.28318);
  float breaks=smoothstep(.30,.62,noise(vec2(w.x*.75+id*5.3+2.1,id*3.7))+.22*uSea.y);
  float lace=netAt(w*vec2(1.25,1.6)+r3.yz*.8,uTime*.12+id),fine=r2.x*.5+.5,clot=r3.x*.5+.5;
  float front=smoothstep(-1.75,-.45,f)*smoothstep(.22,-.05,f),crest=exp(-pow(abs(f+.10)/.20,2.)),tail=smoothstep(-.1,.15,f)*smoothstep(2.7,.2,f);
  float far=smoothstep(12.,5.,z),calm=smoothstep(10.,mix(250.*clamp((uSize.x-560.)/800.,.42,1.),64.,uPhone),s.people),lit_=far*breaks*mix(.42,1.,beside)*(.8+.4*uSea.y)*mix(1.,.38,smoothstep(3.,1.9,z))*calm;
  float torn=smoothstep(.25,.75,clot+.25*fine);
  float g=lit_*(crest*(.8+1.2*fine)*mix(.6,1.3,torn)+front*(.16+1.5*torn*fine+.55*lace)+tail*(.95*lace*(.35+clot)+.07));
  // It shines through the wave it runs down, and on the water before it.
  float under=lit_*(smoothstep(-2.3,-.2,f)*smoothstep(.5,-.1,f)*.55+smoothstep(1.7,0.,f)*step(0.,f)*.10);
  // Small waves far out break too, here and there.
  float small=smoothstep(.62,.95,noise(vec2(w.x*1.3+3.,floor(w.y*1.7)*7.+floor(uSea.x*.3183)*.0))*.55+.5*r1.x+.32);
  g+=small*.34*smoothstep(.0,.5,r1.x)*smoothstep(14.,6.,z)*near*beside*(1.-lit_*.5);
  g*=1.-.90*quiet;
  // Rings.
  float swell=0.;
  for(int i=ZERO;i<${RINGS};i++){
    vec4 q=uRing[i];
    if(q.w>.001){
      float d=length((w-q.xy)*vec2(1.,.9))-q.z+(clot-.5)*.07;
      swell+=q.w*(exp(-d*d*130.)*(1.5+1.5*fine)+(1.-smoothstep(-.05,.02,d))*exp(min(d,0.)*1.9)*(.22+.8*lace*clot));
    }
  }
  g+=swell*mix(.4,1.,calm);
  // Each letter stands in it.
  float feet=exp(-pow(max(abs(s.p.y-foot-3.)-1.,0.)/5.,2.))*smoothstep(26.,4.,inkAt(vec2(s.p.x,foot-3.))+r1.x*10.);
  g+=feet*(.12+.25*fine)*(1.-.4*uPhone);
  // The whole bay: the light runs out from the hand to the horizon, and later goes out from there back to us.
  // Past 13 all of it is the horizon.
  vec2 there=w*min(1.,13./z);
  float reach=length((there-uBay.zw)*vec2(1.,.85))+(clot-.5)*.7;
  float bay=uBay.x*smoothstep(uBay.y,uBay.y-1.6,reach)*smoothstep(uBack*1.12,uBack*.80,there.y);
  float rim=uBay.x*exp(-pow((reach-uBay.y+.5)/.42,2.))*smoothstep(uBack*1.12,uBack*.8,there.y)*step(uBay.y,13.5);
  // Through the surface to the ground.
  vec4 wide_=relief(w*88.+vec2(uTime*6.,uTime*10.),300.);
  float bends=mix(1.,.42,bay)*near;
  vec2 through=s.p+(tilt*vec2(24.,16.)-wide_.yz*vec2(46.,30.)-chop*vec2(2.0,1.4)+s.slope*4.)*bends;
  float zb=FAR*1.52/max(through.y-line,24.);
  vec2 bed=vec2((through.x-uShore.y)*zb/FAR,zb);
  float clear=mix(1.-F,1.,.65)*smoothstep(2.,30.,down)*mix(.45,1.,calm);
  float hand=exp(-dot(s.p-uHand.xy,s.p-uHand.xy)/mix(15000.,6000.,uPhone));
  float seen=.62*(1.-.80*quiet)+1.0*hand+1.7*min(swell,1.2)+1.5*smoothstep(0.,.5,trail)+2.3*bay+2.*rim;
  vec4 plants=plantsAt(through,mix(3.2,1.7,clamp(seen-.6,0.,1.)));
  // The water is thin in the troughs: there the ground shines through, on the slopes it breaks.
  float thin=mix(1.,.30,smoothstep(-.02,.26,h))*(.50+.95*smoothstep(.45,-.35,r1.x*.7+wide_.x*.5));
  vec3 deepLight=patchesAt(bed+tilt*.35-chop*.16*min(zb*.4,2.))*smoothstep(13.,5.,zb)*thin*(1.-.8*plants.w);
  // Too far out to tell one stone from the next.
  float plain=smoothstep(9.,17.,zb);
  float rock=(1.-plain)*smoothstep(.44,.62,noise(bed*2.1+4.)*.6+noise(bed*5.3)*.4),sand=.5+(.5-.5*plain)*sin(bed.y*19.+3.*noise(bed*2.3)+bed.x*4.);
  float nets=netAt(bed*vec2(1.1,.9)+n.xz*.3,uTime*.42);
  vec3 ground=mix(vec3(.0,.50,.66),vec3(.0,.40,.80),smoothstep(2.2,9.,zb))*(1.-.45*rock)*(.80+.20*sand)+vec3(.35,1.,.95)*nets*(1.-.5*rock)*smoothstep(10.,2.5,zb)+vec3(.0,.10,.14)*plain;
  ground*=1.-.45*uPhone*plain;
  ground*=(1.-.66*plants.w)*mix(1.,.55,smoothstep(4.6,2.1,zb));
  float dim=mix(1.,.62,quiet);
  c=mix(c,ground*mix(.8,1.,calm)*mix(1.,.45,quiet)+sky*F*.25,bay*.94);
  c*=1.-mix(.45,.80,bay)*plants.w*clear;
  c+=(plants.rgb*mix(1.,thin,.45*(1.-.8*bay))*mix(1.05,1.15,bay)+deepLight*mix(.72+.35*uPhone,.18,bay))*clear*min(seen,2.8)*dim;
  // The light the hand leaves lies on the relief of the waves; pale only right where the hand is.
  float wave=smoothstep(-.42,.50,r1.x*.5+r2.x*.3+r3.x*.4),soft=pow(trail,2.1);
  vec2 eddy=(s.p+drift*2.1)/vec2(34.,21.)/K;
  float e1=1.-abs(2.*noise(eddy+3.)-1.),e2=1.-abs(2.*noise(eddy*2.3+17.)-1.),threads=pow(e1,7.)+.55*pow(e2,6.);
  vec2 off=(s.p-uHand.xy)/K;
  float core=exp(-dot(off,off)/260.)*uHand.w*smoothstep(.2,.8,trail)*smoothstep(10.,120.,s.people);
  c+=vec3(.0,.27,.32)*soft*(.06+1.15*wave)*mix(.35,1.,smoothstep(.22,.70,noise(eddy*.8+9.)))+vec3(.02,.60,.60)*threads*soft*(.65+.35*old)*(.4+.8*wave)+vec3(.0,.09,.20)*smoothstep(.0,.55,trail)*(.4+.6*wave);
  c+=vec3(.34,.55,.50)*core*(.35+.95*wave);
  c+=glowOf(g+1.1*rim)*(1.-.35*bay)+vec3(0.,.20,.46)*under*(.7+.6*fine)*(1.-.85*quiet);
  // Single sparks on the sea, and thousands in what was touched.
  vec2 cell=w*vec2(26.,20.),id2=floor(cell);
  float spark=step(.955-.12*clamp(g,0.,1.),hash(id2+17.))*smoothstep(.25,.06,length(fract(cell)-.5))*smoothstep(5.5,2.4,z);
  c+=vec3(.12,.75,.72)*spark*(.25+1.2*min(g+bay*.3,1.4))*(1.-.6*quiet);
  // They are dense at the hand and thin out behind it: one or two px each, sharp at any size.
  float many=max(trail*(.14+.74*s.fresh*s.fresh+.20*wave),min(swell,1.)*.16*calm)*mix(.12,1.,smoothstep(2.,20.,s.text))*mix(.35,1.,smoothstep(0.,9.,s.ink));
  if(many>.004)for(int i=ZERO;i<3;i++){
    float k=float(i),size=mix(4.3,7.4,k*.5);
    vec2 q=(s.p+vec2(k*37.,k*11.-uTime*(3.+2.*k)))/size,j=floor(q);
    float h=hash(j+k*7.),on=step(1.-many*mix(1.,.55,k*.5),h);
    vec2 at=.22+.56*vec2(hash(j+5.),hash(j+9.))+.10*vec2(sin(uTime*2.+h*50.),cos(uTime*1.7+h*90.));
    float d=length(fract(q)-at)*size,R=mix(.55,.95,k*.5);
    c+=vec3(.52,1.,.93)*on*(1.-smoothstep(R-.5*px,R+.5*px,d))*max(.45+.55*sin(uTime*(3.+8.*hash(j+2.))+h*60.),0.)*1.9;
  }

  // Above the sea: the still's light goes on, thins out into a night with stars, and mist lies on the horizon.
  vec3 air=skyAt(s.p);
  vec2 sc=s.p/19.,si=floor(sc);
  float star=step(.86,hash(si))*smoothstep(.10,.02,length(fract(sc)-vec2(.2+.6*hash(si+3.),.2+.6*hash(si+9.)))*(1.6-hash(si+5.)));
  air+=vec3(.45,.72,.85)*star*.8*uShore.w*smoothstep(.36*uStillAt.z,.05*uStillAt.z,s.p.x)*smoothstep(-6.,-70.,down);
  air*=1.-.45*quiet;
  air+=vec3(.0,.24,.38)*uBay.x*smoothstep(5.,13.,uBay.y)*smoothstep(4.,12.,uBack)*exp(-max(-down,0.)/90.)*(1.-.5*quiet);
  c=mix(air,c,smoothstep(-1.,2.5,down));
  c=mix(c,air*.92,.75*exp(-pow(down/mix(9.,30.,bay),2.)));

  // One soft dark area under the texts.
  float shade=smoothstep(foot+6.,foot+44.,s.p.y)*mix(1.-smoothstep(500.,760.,s.p.x),1.,uPhone);
  c*=1.-shade*mix(.60,.74,bay)-.20*smoothstep(40.,0.,s.text)*shade;
  // The title stands in the water, clear before it.
  c*=1.-.30*quiet-.35*smoothstep(26.,1.,max(s.ink,0.))*smoothstep(foot+8.,foot-10.,s.p.y);
  vec4 t=titleAt(s.p,px);
  float low=clamp((s.p.y-uInk.y)/uInk.w,0.,1.);
  vec3 lamp=vec3(1.04)+vec3(.02,.30,.30)*(bay*(.4+1.1*low)+.25*low*low)+vec3(.1,.5,.45)*min(swell,1.)*.5;
  c=mix(c,t.rgb/max(t.a,.001)*lamp,t.a);

  float a=smoothstep(6.,mix(140.,46.,uPhone),s.people);
  a*=mix(1.,smoothstep(-34.,12.,down)*step(.5,1.-uShore.w)+step(.5,uShore.w),1.);
  a*=1.-smoothstep(H-80.,H-6.,s.p.y);
  a=max(a,t.a);
  // Its light also falls on the dark side of the still: light only, strongest at the outline that faces the water.
  float body=dot(still(s.p,3.),vec3(.25,.5,.25)),face=uBay.x*smoothstep(1.,7.,uBay.y)*smoothstep(1.2,4.,uBack);
  float veil=face*mix(1.,.6,uPhone)*(1.-a)*exp(min(s.people,0.)/mix(210.,90.,uPhone))*(.20+.34*smoothstep(.0,.08,body))*smoothstep(-150.,60.,down)*(1.-smoothstep(uEnd-150.,uEnd-6.,s.p.x)*(1.-uPhone))*(1.-smoothstep(H-80.,H-6.,s.p.y));
  c=mix(vec3(.0,.56,.70),c,a/max(a+veil,.001));
  return vec4(c,a+veil);
}`;
