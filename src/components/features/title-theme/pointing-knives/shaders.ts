/** Old steel, brass, horn and wood on a dark panelled wall, in the lamp light of the still. */
import { FRAG, VERT } from "../ring-mail/gl";

export const MOST = 28;

/** Shadows of the knives as tapering strokes; soft with their distance from what they fall on. */
const SHADE = `
uniform vec4 uFrom[${MOST}]; // pommel: right, down, height; half width
uniform vec4 uTo[${MOST}];   // point: right, down, height; its number
uniform vec4 uLamp;         // place (px, height to us), power
uniform vec4 uSpot;         // the one they all point at: right, down, how much
float shade(vec3 p,int own){
  float s=1.;
  for(int i=ZERO;i<${MOST};i++){
    vec4 a=uFrom[i],b=uTo[i];
    if(a.w<.01||i==own)continue;
    vec3 la=normalize(uLamp.xyz-a.xyz),lb=normalize(uLamp.xyz-b.xyz);
    float ha=a.z-p.z,hb=b.z-p.z;
    vec2 q=a.xy-la.xy/la.z*ha,r=b.xy-lb.xy/lb.z*hb,d=r-q;
    float t=clamp(dot(p.xy-q,d)/max(dot(d,d),1.),0.,1.);
    float h=mix(ha,hb,t);
    float e=length(p.xy-q-d*t),w=a.w*mix(.86,1.,smoothstep(0.,.3,t))*(1.-smoothstep(.62,1.02,t)*.9);
    float blur=1.5+max(h,0.)*.24;
    s*=1.-smoothstep(w+blur,w-blur*.8,e)*smoothstep(0.,3.,h)*mix(.86,.5,smoothstep(20.,150.,h));
  }
  return s;
}
vec3 lampAt(vec3 p,out float fall){vec3 l=uLamp.xyz-p;float d=length(l);fall=uLamp.w/(1.+d*d/210000.);return l/d;}
float spotAt(vec2 p){float d=length(p-uSpot.xy);return mix(1.,mix(.2,1.75,smoothstep(230.,50.,d)),uSpot.z);}
`;

export const WALL_FRAG = `${FRAG}${SHADE}
uniform vec2 uPx;
uniform vec4 uWall; // where it ends on the right, over how much; where it ends below, over how much
uniform float uPanel;
/** Height of a panelled wall: rails, a moulding, a raised field. */
float panel(vec2 p){
  vec2 cell=vec2(uPanel,uPanel*1.62),q=mod(p-vec2(uPanel*.32,-uPanel*.28),cell),e=min(q,cell-q);
  float d=min(e.x,e.y);
  float h=smoothstep(14.,11.,d)*7.;
  h+=exp(-pow((d-17.5)/2.6,2.))*4.2;
  h+=smoothstep(27.,52.,d)*6.;
  return h;
}
void main(){
  vec2 u=gl_FragCoord.xy/uPx,p=uArea.xy+vec2(u.x,1.-u.y)*uArea.zw;
  vec4 big=relief(vec2(p.x*2.4,p.y*.42),700.),fine=relief(vec2(p.x*4.4+90.,p.y*.3),190.);
  float h=panel(p);vec2 s=vec2(panel(p+vec2(1.,0.))-panel(p-vec2(1.,0.)),panel(p+vec2(0.,1.))-panel(p-vec2(0.,1.)))*.5;
  vec3 n=normalize(vec3(-s*.9-vec2(big.y*3.+fine.y*.8,big.z*.4),1.));
  float fall;vec3 q=vec3(p,h),l=lampAt(q,fall);
  float grain=.5+.5*big.x+.3*fine.x;
  vec3 oak=mix(vec3(.042,.019,.0095),vec3(.15,.066,.03),smoothstep(.1,.95,grain));
  oak*=mix(.42,1.,smoothstep(9.,1.,abs(h-8.5)+2.));
  float sh=shade(q,-1);
  float d=max(0.,dot(n,l));
  vec3 warm=vec3(1.,.74,.45);
  vec3 c=oak*(warm*d*fall*(.07+.93*sh)*2.6+vec3(.05,.04,.04));
  vec3 hv=normalize(l+vec3(0.,0.,1.));
  c+=warm*fall*sh*(pow(max(0.,dot(n,hv)),22.)*.035+pow(max(0.,dot(n,hv)),90.)*.05)*(.5+grain);
  c*=spotAt(p);
  vec2 rm=roomAt(p),box=max(vec2(0.),max(uInk.xy-p,p-uInk.xy-uInk.zw));
  c*=mix(.2,1.,smoothstep(0.,110.,length(box)))*mix(.2,1.,smoothstep(0.,120.,rm.x));
  float a=(1.-smoothstep(uWall.x-uWall.y,uWall.x,p.x))*(1.-smoothstep(uWall.z-uWall.w,uWall.z,p.y))*smoothstep(0.,60.,rm.y);
  outColor=show(c,a);
}`;

export const KNIFE_VERT = `${VERT}
layout(location=0) in vec3 aPlace; layout(location=1) in vec3 aNormal; layout(location=2) in vec3 aWhat; // material, along, across
layout(location=3) in vec4 iAt;   // right, down, height, size
layout(location=4) in vec4 iTurn; // turned, lifted, rolled, how far the blade is in the handle (px of the mesh)
layout(location=5) in vec4 iMore; // number, seed, dim, glow of the pins
out vec3 vW, vN, vO, vWhat; out vec3 vT; flat out vec4 vMore;
vec3 turn(vec3 v){
  float cr=cos(iTurn.z),sr=sin(iTurn.z);v=vec3(v.x,cr*v.y-sr*v.z,sr*v.y+cr*v.z);
  float cl=cos(iTurn.y),sl=sin(iTurn.y);v=vec3(cl*v.x-sl*v.z,v.y,sl*v.x+cl*v.z);
  float ct=cos(iTurn.x),st=sin(iTurn.x);return vec3(ct*v.x-st*v.y,st*v.x+ct*v.y,v.z);
}
void main(){
  vec3 o=aPlace;if(aWhat.x<.5&&o.x>2.)o.x-=iTurn.w;
  vO=o;vWhat=aWhat;vMore=iMore;
  vec3 w=turn(o)*iAt.w+iAt.xyz;vW=w;vN=turn(aNormal);vT=turn(vec3(1.,0.,0.));
  gl_Position=screen(w,1./420.);
}`;

export const KNIFE_FRAG = `${FRAG}${SHADE}
in vec3 vW, vN, vO, vWhat, vT; flat in vec4 vMore;
void main(){
  float kind=vWhat.x,seed=vMore.y,u=vWhat.y,v=vWhat.z;
  if(kind<.5&&vO.x<-2.)discard; // the part of the blade that is inside the handle
  vec3 n=normalize(vN),t=normalize(vT);if(n.z<0.)n=-n;
  vec3 side=normalize(cross(t,n));
  float steel=step(kind,.5),brass=step(.5,kind)*step(kind,1.5),wood=step(1.5,kind)*step(kind,2.5),horn=step(2.5,kind)*step(kind,3.5),wire=step(3.5,kind)*step(kind,4.5),red=step(4.5,kind)*step(kind,5.5),iron=step(5.5,kind);
  float metal=steel+brass+wire+iron;
  vec2 q=vec2(vO.x,vO.y+vO.z*.6);
  float n1=noise(q*vec2(.09,.16)+seed),n2=noise(q*vec2(.5,.62)+seed*3.);
  // The long marks of the stone they were ground on.
  float far=clamp(length(fwidth(q))*.9,0.,1.); // small marks go where a px is too big for them
  float line=noise(vec2(q.x*.022+seed,q.y*1.15))*.62+noise(vec2(q.x*.05,q.y*2.3+seed))*.38;
  float band=smoothstep(.72,.78,abs(v))*steel;
  float across=noise(vec2(q.x*1.1+q.y*.5,q.y*.12+seed));
  n=normalize(n+side*(mix(line,across,band)-.5)*.2*(steel+.4*brass+.3*iron)*(1.-.6*far)+vec3(n1-.5,n2-.5,0.)*.07*metal);
  // A hollow down the middle of the two-edged ones.
  float fuller=steel*step(.5,fract(seed*1.7))*smoothstep(.2,.14,abs(v))*smoothstep(.72,.62,u);
  n=normalize(n-side*sin(clamp(v/.17,-1.,1.)*3.1416)*.5*fuller);
  // Wire wound round a grip; a groove cut round a horn one; rivets in wood.
  if(wire>.5){float w=vO.x*2.6+atan(vO.z,vO.y)*.6;n=normalize(n+t*cos(w)*.75);}
  if(horn>.5){n=normalize(n+vec3(noise(q*vec2(.3,.5)+seed)-.5,noise(q*vec2(.3,.5)-seed)-.5,0.)*.6);}
  float rivet=0.;
  if(wood>.5){for(int i=ZERO;i<3;i++){float d=length(vec2(vO.x+22.+float(i)*19.,vO.y-float(i)*.8));rivet=max(rivet,smoothstep(3.5,2.9,d));n=normalize(mix(n,normalize(n+vec3(0.,0.,1.)),rivet*.5));}}
  float gold=max(brass,rivet);
  float n4=noise(q*vec2(.03,.05)-seed*2.);
  float dirt=smoothstep(.42,.8,n1*.5+n4*.35+n2*.15);
  float rust=steel*smoothstep(.56,.8,n4*.55+n1*.3+n2*.15)*.6;
  vec3 albedo=steel*mix(vec3(.66,.65,.62),vec3(.3,.285,.265),dirt*.8)+vec3(.72,.5,.2)*gold*(1.-dirt*.62)+wire*vec3(.62,.58,.5)*(1.-dirt*.5)+iron*vec3(.17,.16,.15);
  albedo=mix(albedo,vec3(.13,.06,.03),rust*.6);
  float fibre=noise(vec2(vO.x*.12+seed,vO.y*1.3+vO.z))*.6+noise(vec2(vO.x*.4,vO.y*3.-seed))*.4;
  vec3 dull=wood*(1.-rivet)*mix(vec3(.17,.062,.024),vec3(.035,.013,.007),fibre)
    +horn*mix(mix(vec3(.56,.43,.26),vec3(.2,.12,.06),smoothstep(.35,.75,fibre*.6+n1*.5)),mix(vec3(.05,.035,.028),vec3(.2,.14,.09),fibre*fibre),step(.55,fract(seed*3.3)))
    +red*mix(vec3(.2,.012,.009),vec3(.035,.006,.005),clamp(fibre*.55+dirt*.75,0.,1.));
  float hard=max(metal,rivet);
  float fall;vec3 l=lampAt(vW,fall),e=vec3(0.,0.,1.),h=normalize(l+e);
  float sh=shade(vW+vec3(0.,0.,2.),int(vMore.x+.5));
  float nh=max(0.,dot(n,h)),nl=max(0.,dot(n,l)),along=dot(t,h);
  // Steel shines in long stripes across the way it was ground.
  float stripe=pow(max(0.,1.-along*along),26.);
  vec3 warm=vec3(1.,.79,.52);
  vec3 r=reflect(-e,n);
  vec3 room=mix(vec3(dot(roomOf(r,6.),vec3(.3,.5,.2))),roomOf(r,6.),.3)*1.5+vec3(.5,.34,.2)*smoothstep(.25,.9,-r.y+r.x*.5)*.5+vec3(.05,.052,.06)*smoothstep(.2,-.8,r.y+r.x);
  float shine=pow(nh,mix(20.,60.,brass))*(.5+.5*stripe)*1.25+pow(nh,mix(130.,260.,brass))*1.8;
  vec3 c=albedo*(room*1.25+warm*fall*sh*(shine*1.5+nl*.3))*hard;
  float coat=pow(nh,34.)*.16+pow(nh,150.)*.35;
  c+=(1.-hard)*(dull*(warm*nl*fall*(.08+.92*sh)*3.2+vec3(.07,.055,.05)+room*.1)+warm*coat*fall*sh*(wood*.7+horn*.8+red));
  c+=band*warm*fall*sh*pow(nh,8.)*.22;
  c*=spotAt(vW.xy);
  // Those behind the title stay in its dark, those over texts too.
  vec2 rm=roomAt(vW.xy),box=max(vec2(0.),max(uInk.xy-vW.xy,vW.xy-uInk.xy-uInk.zw));
  c*=mix(.1,1.,smoothstep(-2.,58.,length(box)-.1))*mix(.2,1.,smoothstep(0.,70.,rm.x));
  outColor=show(c,smoothstep(-6.,14.,rm.y));
}`;
