import { BIG_BULBS, BULBS, LINE_AT } from "./bulbs";

/** As many waves of light can run over the wall at once. */
export const MOST_RINGS = 5;

/**
 * A wall of old stage lamps: black boxes, bent tin round a thick ribbed glass, a coloured sheet before each, a filament that
 * warms and cools. In front of it the title as a sign of tin letters set with small bulbs. Every lamp has one brightness for
 * its whole face, read from the waves of light, from what the hand touched, and from the switches of the third click.
 */
export const MATERIAL = `
vec2 toGrid(vec2 p){
  vec2 d=p-uGrid.xy; float det=uAxis.x*uAxis.w-uAxis.z*uAxis.y;
  vec2 a=vec2(d.x*uAxis.w-uAxis.z*d.y,uAxis.x*d.y-d.x*uAxis.y)/det;
  return a/(1.-uGrid.z*a.x);
}
vec2 toScreen(vec2 g){float a=g.x/(1.+uGrid.z*g.x); return uGrid.xy+uAxis.xy*a+uAxis.zw*g.y*(1.-uGrid.z*a);}

/** What the running waves add at a point: a steep front, a long glow behind it. */
float waves(vec2 at){
  float heat=0.;
  for(int i=ZERO;i<${MOST_RINGS};i++){
    vec4 w=uRing[i]; if(w.w<=0.) continue;
    float x=(w.z-length(at-w.xy))/uK;
    heat+=w.w*smoothstep(-30.,6.,x)*exp(-max(x,0.)/170.);
  }
  return heat;
}
float touched(vec2 at){return uFieldAt.y>.5?smoothstep(.2,6.5,-fieldAt(at).x):0.;}
/** How dark it is there, because texts stand before it. */
float calmAt(vec2 at){return mix(1.,.2,smoothstep(uCalm.x,uCalm.y,at.y)*smoothstep(uCalm.w,uCalm.z,at.x));}

/** One lamp: x its brightness (about .4 at rest, over 1.5 white hot), y which coloured sheet it has. */
vec2 lamp(vec2 id,vec2 at){
  float n=hash(id+3.7),m=hash(id+91.3);
  float rest=(.3+.34*n)*(n>.955?.12:1.);
  float out_=smoothstep(0.,.25,uSwitch.x*1.25-m);
  float calm=calmAt(at);
  // The lamps round the letters are the last to come and the first to go, so the title always has something to stand against.
  float full=smoothstep(0.,.45,uSwitch.y*1.45-mix(m*.8,1.,exp(-max(inkAt(at),0.)/(.11*uInk.z))));
  float heat=waves(at)*(.75+.5*n)+touched(at)*1.75;
  float L=rest*(1.-out_)*calm+heat*mix(.4,1.,calm)+full*full*(1.9+.6*n)*mix(.12,1.,calm);
  float zone=id.y*.62-id.x*.36+.9*sin(id.x*.7),gel=zone<1.6?2.:zone<8.2?0.:zone<11.6?2.:1.;
  if(length(at-uTurn.xy)<uTurn.z) gel=mod(gel+1.,3.);
  return vec2(L,gel);
}
vec3 gelOf(float g){return g<.5?vec3(.9,.012,.03):g<1.5?vec3(.02,.13,1.):vec3(1.,.34,.015);}
/** A filament goes from ember over its colour to white. */
vec3 glowOf(float L,float g){vec3 c=gelOf(g); return mix(c,vec3(1.,.8,.5)*.75+c*.4,smoothstep(1.,2.5,L)*.85)*L;}

/** How much letter there is round a point; the logo's own small scratches do not count. */
float coat(vec2 p,float blur){vec2 u=(p-uInk.xy)/uInk.zw,in_=step(vec2(0),u)*step(u,vec2(1)); return textureLod(uLogo,u,log2(max(1.,blur*float(textureSize(uLogo,0).x)/uInk.z))).a*in_.x*in_.y;}

vec4 material(Surface s){
  vec4 grime=relief(s.p,210.);
  vec2 g=toGrid(s.p),id=floor(g+.5),l=g-id,at=toScreen(id);
  vec2 me=lamp(id,at); float L=me.x; vec3 gel=gelOf(me.y),glow=glowOf(L,me.y);
  float px=1./(length(uAxis.xy)*uView.z*(1.-uGrid.z*g.x));

  // The box: black iron bars between the lamps, a thin lit edge on the side of the stage.
  float box=max(abs(l.x),abs(l.y)),bar=smoothstep(.40-px,.40+px,box);
  vec3 c=vec3(.0042,.0046,.0075)*(1.+.7*grime.x)*(1.-.6*smoothstep(.47,.5,box));
  c+=(vec3(.018,.024,.045)+glow*.035)*smoothstep(.03,.0,abs(box-.425))*smoothstep(-.1,.4,l.x-l.y)*bar;
  // The tin: a square of bent sheet that catches the cold light of the stage and that of its lamp.
  float r=length(l),tin=smoothstep(.385+px,.385-px,box),n1=hash(id+17.),n2=hash(id+29.);
  vec2 way=l/max(r,1e-3);
  float side=abs(l.x)>abs(l.y)?(l.x>0.?.55:1.):(l.y>0.?1.2:.4),crumple=noise(l*7.+id*9.)*.7+noise(l*vec2(19.,12.)+id*5.)*.5;
  vec3 cold=vec3(.34,.43,.62)*(.05+.3*n1*n1)*mix(.35,1.,smoothstep(-19.,-3.,id.x));
  vec3 sheet=(cold+mix(glow,vec3(dot(glow,vec3(.4))),.3)*.34*exp(-max(r-.25,0.)*5.))*side*(.35+crumple);
  c=mix(c,sheet*mix(.45,1.,calmAt(at)),tin);
  // The glass behind its crumpled coloured sheet: a dark ring, soft ribs, the filament.
  float R=r/(.285+.012*sin(atan(l.y,l.x)*3.+n2*40.)),glass=smoothstep(1.+px*3.4,1.-px*3.4,R);
  c*=1.-.8*smoothstep(1.34,1.02,R)*(1.-glass)*tin;
  float a=n2*3.-1.5; vec2 e=vec2(l.x*cos(a)-l.y*sin(a),l.x*sin(a)+l.y*cos(a));
  float ribs=.5+.5*sin(e.x*92.),fold=noise(e*vec2(9.,13.)+id*3.),fold2=noise(e*vec2(22.,15.)+id*7.);
  float facet=mix(.38,1.35,smoothstep(.22,.8,fold*.65+fold2*.4))*mix(.88,1.1,ribs);
  float body=.42+1.0*exp(-R*R*2.1);
  vec3 lens=glow*body*facet*1.25;
  float coil=exp(-pow(e.y*15.,2.)-pow(e.x*7.5,2.))*(.7+.5*ribs);
  lens+=mix(gel,vec3(1.,.76,.42),.5)*coil*(.06*smoothstep(.02,.2,L)+max(L-.35,0.)*1.5);
  // Glass that is off is dark and mirrors the cold light of the stage.
  float glint=smoothstep(.62,.8,fold2)*smoothstep(1.,.5,length(l-vec2(.09,-.1))*5.);
  lens+=gel*.012+vec3(.6,.75,1.)*(.2*glint+.05*smoothstep(.72,1.,R)*max(0.,dot(way,vec2(.75,-.65))));
  c=mix(c,lens,glass);
  // A slow pool of light on the wall: brightest towards the stage.
  c*=mix(.62,1.12,smoothstep(.25,.75,noise(at/230.+4.)))*mix(.7,1.08,smoothstep(0.,uEnd.x,at.x));

  float full_=uSwitch.y;
  // Light round the bright ones, and shafts of it in the haze, down towards the stage.
  vec3 air=vec3(0);
  for(int i=ZERO;i<4;i++){
    vec2 o=id+vec2(i%2==0?0.:(l.x>0.?1.:-1.),i<2?0.:(l.y>0.?1.:-1.));
    vec2 oat=toScreen(o),b=lamp(o,oat); float far=length(g-o);
    air+=glowOf(b.x,b.y)*exp(-far*far*3.4)*.05*(.2+b.x*b.x);
  }
  for(int i=ZERO;i<16;i++){
    float t=float(i)*.5+.7; vec2 q=toGrid(s.p-vec2(.5,.86)*t*24.*uK),o=floor(q+.5),b=lamp(o,toScreen(o));
    air+=mix(gelOf(b.y),vec3(1.,.7,.4),.3)*min(b.x,2.4)*max(b.x-.7,0.)*smoothstep(.48,.05,length(q-o))*exp(-t*.3)*.06*(1.+uSwitch.z);
  }
  c+=air*(.8+.4*grime.x)*(1.-.35*full_);

  // The sign: its shade on the lamps, its own light, tin letters with a turned rim, bulbs.
  float full=smoothstep(.6,.95,uSwitch.y),T=uInk.z/500.,d=s.ink,out_=max(d,0.)/T;
  float letter=max(logoAt(s.p).a,smoothstep(.6,.8,coat(s.p,4.*T))),deep=smoothstep(.62,.97,coat(s.p,6.*T));
  c*=1.-min(.9,.7*exp(-out_/8.)+.45*exp(-out_/52.))*(1.-.85*full);
  float run=min(waves(s.p),1.7),hand=touched(s.p),on=uWord*(1.+.3*run+.4*hand);
  c+=vec3(1.,.58,.24)*(.06*exp(-out_/6.)+.01*exp(-out_/34.))*on;
  // The nearest bulb; the two lines have their own.
  float b=1e6,seed=0.; vec2 q=(s.p-uInk.xy)/uInk.z*1000.; bool low=q.y>${LINE_AT}.;
  if(letter>.01) for(int i=ZERO;i<(low?${(BULBS.length / 2 - BIG_BULBS) / 2}:${BIG_BULBS / 2});i++){
    vec4 v=uBulb[low?i+${BIG_BULBS / 2}:i]; vec2 o=q-v.xy,w=q-v.zw; float m=dot(o,o),n=dot(w,w);
    if(m<b){b=m;seed=float(i);} if(n<b){b=n;seed=float(i)+.5;}
  }
  b=sqrt(b)/(low?4.1:6.6); seed=hash(vec2(seed*2.,low?3.:8.));
  float lit_=on*(.8+.35*seed)*(seed>.994?.2:1.),bulb=smoothstep(1.12,.88,b);
  vec3 face=vec3(1.,.72,.4)*(.3+.36*deep)*on+vec3(.018,.012,.01);
  // Each sits in a dark socket and lights the tin round it.
  face*=(1.-.5*smoothstep(1.55,1.1,b))*(1.+.55*exp(-b*b*.22)*on);
  face=mix(face,vec3(1.,.9,.7)*(.66+.6*exp(-b*b*2.))*lit_+vec3(.03,.026,.024),bulb);
  face+=vec3(1.,.9,.74)*(.45*hand+.25*run)*uWord+air*.6;
  // Before the white hot wall it stands black, its edge catching the light behind it.
  face=mix(face,vec3(.006,.004,.004)+glow*.018*(1.-deep),full);
  c=mix(c,face,letter);

  // Texts lie in one large shade; the wall's end sinks into the haze.
  c*=mix(.3,1.,smoothstep(0.,64.,s.text+20.));
  float end=uPhone>.5?s.p.y-uEnd.x+uEnd.y*(uSize.x-s.p.x):uEnd.x-uEnd.y*s.p.y-s.p.x;
  float wall=smoothstep(0.,uEnd.z,end)*max(smoothstep(2.,30.,s.people),uPhone*smoothstep(-16.,22.,s.p.y-uInk.y))*smoothstep(uSize.y,uSize.y-70.*uK,s.p.y);
  float shade=.6*exp(-max(d,0.)/(24.*T));
  float A=max(wall,shade);
  c=mix(c*wall/max(A,1e-3),c,letter);
  return vec4(c,max(A,letter));
}`;
