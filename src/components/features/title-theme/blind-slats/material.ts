import { PIECES } from "./slats";

/**
 * A venetian blind on a wall that runs away from us, night and a searchlight behind it, smoke before it. All on the wall is
 * counted in px of the hero's left edge: U along it (also the distance from the eye), V down, N into the room.
 * Slat i is a strip across N, turned by \`turn\`; a ray V = V0 + m*N meets it where V0 - Vi = s*(sin turn - m*cos turn).
 */
export const MATERIAL = `
/** Slat i where the wall is seen at x: how far it is moved (slat distances) and how it is turned. */
vec2 slat(float i,float x){
  vec2 n=vec2(textureSize(uField,0));
  vec2 v=textureLod(uField,vec2((clamp(x/uWall.z,0.,1.)*${PIECES - 1}.+.5)/n.x,(i+.5)/n.y),0.).xy;
  float a=hash(vec2(i,3.7)),b=hash(vec2(i,9.1));
  // Nothing in this room hangs quite straight.
  return v+vec2((a-.5)*.13+(b-.5)*.2*(x/uWall.z-.5)+.035*sin(x*.011+a*40.),(b-.5)*.13);
}
/** How much of the lamp's light comes through the blind at a point of the wall, for light that falls by m; \`soft\` in slat distances. */
float through(vec2 c,float m,float soft){
  float x=uWall.x-uWall.x*uWall.x/max(c.x,1.),j=floor(c.y/uWall.w+uSlat.x),o=1.;
  for(int k=ZERO;k<3;k++){
    float i=j+float(k)-1.; vec2 v=slat(clamp(i,0.,uSlat.y-1.),x);
    float half_=max(.575*abs(sin(v.y)-m*cos(v.y)),.17);
    o=min(o,smoothstep(half_-soft,half_+soft,abs(c.y/uWall.w+uSlat.x-(i+.5+v.x))));
  }
  float tape=abs(mod(c.x-uSlat.z,uSlat.w)-uSlat.w*.5)/uSlat.w;
  return o*smoothstep(uWall.z,uWall.z-6.,x)*smoothstep(.012,.03,tape)*mix(1.,.0,step(c.x,uWall.x*.5));
}
/** Light in the room at N, V of the depth U, coming from the lamp through the blind. */
float shaft(vec2 p,float U,float soft){
  float N=uWall.x-(uWall.x-p.x)*U/uWall.x,V=(p.y-uWall.y)*U/uWall.x,m=(V-uLamp.y)/(uLamp.z+N),k=uLamp.z/(uLamp.z+N);
  vec2 c=uLamp.xy+(vec2(U,V)-uLamp.xy)*k;
  return through(c,m,soft)*step(0.,N)*k*k;
}
/** A lit sign without a word on it: a soft tube box and the wet air that glows round it. */
vec3 neon(vec2 q,vec2 at,vec2 half_,float bars,vec3 hue){
  vec2 d=abs(q-at)-half_; float o=length(max(d,0.))+min(max(d.x,d.y),0.);
  float cut_=mix(1.,smoothstep(.12,.3,abs(fract((q.y-at.y)/half_.y*bars)-.5)),step(.5,bars));
  return hue*(smoothstep(.006,-.004,o)*cut_*1.5+.5*exp(-max(o,0.)/.028)+.17*exp(-max(o,0.)/.13));
}
/** The city outside, wet, deep in haze: towers behind towers, their windows, a few signs. */
vec3 city(vec2 p,float open){
  vec2 q=(p-vec2(0.,uWall.y))/uSize.y;
  vec3 haze=mix(vec3(.010,.034,.050),vec3(.05,.034,.026),smoothstep(-.3,.62,q.y)),c=haze*1.1;
  for(int l=ZERO;l<3;l++){
    float f=float(l),wide=.13+.075*f,x=q.x/wide+f*5.37+.2,i=floor(x),fr=x-i,h=hash(vec2(i,f+2.));
    float top=mix(-.44,.02,h*h)+.075*f+(abs(fr-.5)>.27?.05+.04*h:0.),in_=smoothstep(0.,.004,q.y-top)*smoothstep(0.,.03,fr)*smoothstep(1.,.97,fr);
    vec2 g=vec2(fr*wide,q.y)*vec2(92.,74.)/(1.+.22*f),id=floor(g),w=abs(g-id-.5);
    float floor_=step(.42,hash(vec2(id.y,i*3.+f))),lit_=step(.66,hash(id+i*13.+f*31.))*mix(.25,1.,floor_);
    vec3 lamp=mix(vec3(1.,.5,.17),vec3(.5,.82,1.),step(.8,hash(vec2(i,id.y)*1.7)));
    vec3 wall=mix(haze*.95,vec3(.0016,.0035,.006),.42+.27*f);
    c=mix(c,wall+lamp*lit_*smoothstep(.48,.12,w.x)*smoothstep(.42,.1,w.y)*(.3+.2*f)*(.4+.6*hash(id+5.)),in_);
  }
  c+=neon(q,vec2(.335,-.2),vec2(.017,.105),3.5,vec3(1.,.12,.02))+neon(q,vec2(.98,-.13),vec2(.013,.085),2.5,vec3(1.,.06,.2))
    +neon(q,vec2(.66,-.245),vec2(.07,.0045),0.,vec3(.08,.85,.95))+neon(q,vec2(.66,-.222),vec2(.045,.0035),0.,vec3(.08,.85,.95))
    +neon(q,vec2(.05,-.06),vec2(.022,.05),1.5,vec3(1.,.45,.07));
  return c*mix(.32,1.25,open);
}
/** Rain close to the pane. */
float rain(vec2 p){
  vec2 q=vec2(p.x+p.y*.07,p.y)/vec2(7.,150.); float i=floor(q.x),h=hash(vec2(i,1.3));
  float y=fract(q.y-uTime*(2.4+1.5*h)+h*11.);
  return smoothstep(.55,.1,abs(fract(q.x)-.5))*smoothstep(.0,.7,y)*smoothstep(1.,.92,y)*step(.42,hash(vec2(i,floor(q.y-uTime*(2.4+1.5*h)+h*11.))));
}
vec3 beam(){return vec3(.36,.74,1.);}

vec4 material(Surface s){
  vec2 p=s.p; float A=uWall.x,P=uWall.w,K=uKick.z;
  float left=max(A-p.x,1.),U=A*A/left,V=(p.y-uWall.y)*A/left,view=V/A;
  vec4 grime=relief(vec2(U*.8,V+31.*floor(V/P)),300.),smoke=relief(p*vec2(.55,1.)+vec2(uTime*5.,-uTime*2.),760.),wisp=relief(p*vec2(.6,1.)-vec2(uTime*9.,uTime*3.)+77.,330.);
  vec4 ink=logoAt(p);
  float on=step(p.x,uWall.z)*step(p.x,A-2.);
  float px=1.3*A/(left*P*uView.z);
  // Where one would see the lamp itself, and the big light of the third go.
  vec2 lampAt_=vec2(A-(A+uLamp.z)*A/uLamp.x,uWall.y+uLamp.y*A/uLamp.x),bigAt=uBig.xy;
  float dl=length((p-lampAt_)*vec2(.8,1.))/mix(K,1.05,uPhone),db=length((p-bigAt)*vec2(.75,1.))/K;

  // Outside.
  vec3 out_=city(p,uKick.x)*(1.+.5*uBig.z);
  out_+=uLamp.w*(vec3(.85,.96,1.)*3.4*exp(-dl/42.)+beam()*(1.35*exp(-dl/125.)+.34*exp(-dl/330.)));
  out_+=vec3(.6,.84,1.)*uBig.z*(1.7*exp(-db*db/5200.)+.6*exp(-db/170.)+.05);
  out_*=.82+.36*smoke.x; out_+=vec3(.4,.62,.75)*rain(p)*(.03+.045*uKick.x+.2*exp(-dl/160.)*uLamp.w+.25*uBig.z*exp(-db/260.));

  // The blind: of all slats this ray meets, the one nearest to us.
  vec3 c=out_; float best=-9.,j=floor(V/P+uSlat.x);
  if(on>.5) for(int k=ZERO;k<7;k++){
    float i=j+float(k)-3.; if(i<0.||i>uSlat.y-1.) continue;
    vec2 v=slat(i,p.x); float sn=sin(v.y),cs=cos(v.y),t=sn+view*cs,e=V/P+uSlat.x-(i+.5+v.x);
    float half_=.575*abs(t)+.02,cover=smoothstep(half_+px,half_-px,abs(e)); if(cover<.01) continue;
    float r=clamp(e/(abs(t)<.04?.04*(t<0.?-1.:1.):t)/.575,-1.,1.),N=r*cs; if(N<best) continue; best=N;
    // Its skin: arched, dusty, chipped, wavy from years.
    float n=hash(vec2(i,21.)),dent=noise(vec2(U*.03,i*7.))-.5,a=v.y+.62*r+dent*.5+grime.y*1.2;
    float dV=(i+.5+v.x-uSlat.x)*P-uLamp.y,dist2=uLamp.z*uLamp.z+dV*dV,fall=uLamp.z*uLamp.z/(dist2+1.1*pow(U-uLamp.x,2.));
    float graze=max(0.,(cos(a)*dV-sin(a)*uLamp.z)/sqrt(dist2)),top=step(0.,t);
    float dust=smoothstep(-.35,.5,grime.x+.5*noise(vec2(U*.09,i*3.+r*1.5))-.25);
    vec3 paint=mix(vec3(.30,.36,.38),vec3(.52,.55,.52),dust*.7)*(.62+.5*n)*(.86+.2*grime.x);
    float edge=smoothstep(.72,1.,abs(r)),far_=smoothstep(-.35,-1.,r);
    vec3 light=beam()*uLamp.w*fall*(graze*(2.7*(.25+.75*far_))*mix(.35,1.,top)+.14*exp(-(1.+r)*2.2)+.028);
    // The city's own red and teal lie on them, the more they open.
    light+=vec3(1.,.2,.06)*(.012+.16*uKick.x)*exp(-pow((p.x/uSize.y-.33)*3.2,2.))*far_+vec3(.1,.3,.36)*(.02+.12*uKick.x)*far_;
    light+=vec3(.75,.9,1.)*uBig.z*(exp(-db/210.)*(.8*far_+.3)+.05);
    vec3 skin=paint*light+vec3(.0025,.004,.006)*(1.+dust);
    // A thin bright rim where the light bends round the tin.
    skin+=beam()*uLamp.w*fall*smoothstep(-.86,-1.,r)*.5*top;
    c=mix(c,skin*(1.-.35*edge*top*step(0.,r)),cover);
    // Its shade on what lies just behind it.
  }
  // Two old cloth tapes and their cords.
  float tp=(fract((U-uSlat.z)/uSlat.w)-.5)*uSlat.w,wv=.5+.5*sin(V*1.9),tape=on*smoothstep(8.5+px*P,8.5-px*P,abs(tp));
  c=mix(c,(vec3(.02,.026,.028)+out_*.045)*(.65+.5*wv)*(1.-.5*smoothstep(5.,8.5,abs(tp)))*(1.+.5*grime.x),tape*.97);

  // The window ends: a deep reveal that the light strikes, then the dark wall.
  float x=p.x-uWall.z,jamb=smoothstep(0.,1.5,x);
  float V_=(p.y-uWall.y)*A/(A-uWall.z),str=through(vec2(A*A/(A-uWall.z)*.985,V_*.94),.3,.1);
  vec3 wall=vec3(.0022,.0042,.006)*(1.+.8*grime.x);
  vec3 side=(vec3(.07,.15,.2)*(.22+1.3*str)*uLamp.w*exp(-abs(V_-uLamp.y*.2)/520.)+vec3(.05,.07,.08)*uBig.z*.8)*(.8+.5*grime.x)*smoothstep(26.*K,6.*K,x);
  c=mix(c,mix(side,wall,smoothstep(22.*K,25.*K,x)),jamb);
  float room=smoothstep(uWall.z-20.,uWall.z+130.*K,p.x);

  // Blades of light in the smoke, in five depths of the room.
  float air=0.;
  for(int k=ZERO;k<5;k++){
    float f=float(k),D=A*(1.28+.27*f); air+=shaft(p,D,.12+.03*f)*(1.-.12*f)*(.55+.9*noise(p/vec2(210.,120.)/K+vec2(f*5.+uTime*.06,f*3.-uTime*.03)));
  }
  float thick=smoothstep(-.75,.9,smoke.x+.45*wisp.x),reach=exp(-max(dl-60.,0.)/(390.+uFar));
  c+=beam()*uLamp.w*air*air*thick*reach*.17*mix(.8,2.,room);
  c+=vec3(.7,.88,1.)*uBig.z*thick*(.012+.12*exp(-db/240.));

  // One large quiet darkness where the texts stand; it is part of the room, not of them.
  float low=smoothstep(uCalm.x,uCalm.y,p.y)*smoothstep(uCalm.w,uCalm.z,p.x);
  c*=1.-low*mix(.8,.86,uKick.x);
  c*=mix(.5,1.,smoothstep(-6.,46.,s.text));

  // The title stands in the room: stripes run over it, its shade lies in the smoke behind it.
  float d=max(s.ink,0.)/K;
  c*=1.-.62*exp(-d/7.)-.2*exp(-d/40.);
  float bars=shaft(p,A*.86,.1),lift_=max(uBig.z*.8,uKick.x*.8);
  vec3 lum=mix(vec3(.17,.29,.40),vec3(1.05,1.08,1.1),max(bars*uLamp.w*1.15,lift_));
  c=mix(c,ink.rgb/max(ink.a,1e-3)*lum,ink.a);

  // It ends before her and, on a phone, under the picture.
  float fade=smoothstep(uEnd.x,uEnd.y,p.x)*max(smoothstep(8.,130.*K,s.people),uPhone*smoothstep(uInk.y-34.,uInk.y+6.,p.y))*mix(1.,smoothstep(uEnd.z,uEnd.w,p.y),uPhone);
  float solid=mix(1.,fade,1.-ink.a);
  // Beyond the wall only light is added to the picture.
  float g=max(c.r,max(c.g,c.b)),thin=clamp(g*2.2,0.,1.),A_=mix(1.,thin,smoothstep(uWall.z+30.*K,uWall.z+190.*K,p.x)*(1.-ink.a));
  return vec4(c/max(A_,1e-3),A_*solid);
}`;
