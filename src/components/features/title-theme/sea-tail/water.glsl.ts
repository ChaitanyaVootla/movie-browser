/** Sea tail: the sky that carries the still on, the tile of waves, and the water. */
import { FRAG, OWN_UNIT } from "../ring-mail/gl";

/** Texture places of this prop. */
export const [SKY, WAVE, MIRROR] = [OWN_UNIT, OWN_UNIT + 1, OWN_UNIT + 2];
export const RINGS = 10;

/** Drawn once: all of the hero above the water, the still and our side of it. */
export const SKY_FRAG = `${FRAG}
uniform vec2 uGrid; uniform vec4 uSea; uniform vec2 uEnd;
float cloud(vec2 p){float a=.5,s=0.;p=mat2(.83,.56,-.56,.83)*p+.35*vec2(sin(p.y*2.3+1.),sin(p.x*2.9));for(int i=ZERO;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
void main(){
  vec2 p=gl_FragCoord.xy/uGrid*uSize;
  float W=uStillAt.z,H=uStillAt.w,left=uStillAt.x;
  float d=max(0.,left+.05*W-p.x),far=d/W;
  // Smoke of our own; the light in it is the still's own edge, far out of focus.
  vec2 q=vec2(p.x-left,p.y-uSea.x)/H;
  float warp=cloud(q*vec2(1.7,2.6)+3.)-.5;
  float n=cloud(q*vec2(2.1,4.2)+vec2(warp*1.7,warp*1.2)+11.),fine=cloud(q*vec2(6.,11.)+warp*3.+31.);
  // Many soft looks at the still's edge: no picture of it stays, only its light.
  vec3 own=vec3(0.);
  for(int i=ZERO;i<26;i++){float f=float(i)+.5,rr=sqrt(f/26.),an=f*2.39996;
    vec2 o=vec2(cos(an),sin(an))*rr;float from=left+W*(.085+.075*o.x);
    own+=stillAt(vec2(from,min(p.y+o.y*(20.+40.*smoothstep(.12,.34,(uSea.x-p.y)/H))-9.*smoothstep(.0,.1,(uSea.x-p.y)/H)+warp*150.*smoothstep(.0,.16,(uSea.x-p.y)/H)+(fine-.5)*46.,uSea.x-.012*H)),30.);}
  own/=26.;
  float up=clamp((uSea.x-p.y)/H,0.,1.);
  float glow=exp(-far*4.1);
  // Billows: dark in their hollows, lit from below where they turn to the fires.
  float bil=n*.62+fine*.38,lift=cloud((q+vec2(-.012,.035))*vec2(2.1,4.2)+vec2(warp*1.7,warp*1.2)+11.);
  float lit=clamp((n-lift)*5.+.35,0.,1.);
  own*=mix(.13,1.,glow)*mix(.26,1.5,smoothstep(.30,.66,bil))*mix(1.,.72,smoothstep(.02,.16,up)*smoothstep(.4,.2,up));own=mix(vec3(dot(own,vec3(.33))),own,1.12)*vec3(1.05,.97,.95);
  vec3 gold=vec3(.66,.40,.12);
  own+=gold*lit*exp(-up*5.2)*(.035+.16*glow)*smoothstep(.02,.2,up);
  float low=exp(-up*up*210.)*(.18+.82*glow);
  own+=gold*low*.13*(.25+1.5*fine)*(.4+1.2*n);
  own+=vec3(.0042,.0105,.0088)*smoothstep(.28,.75,bil)*2.1*(1.-.5*up);
  own=mix(own,vec3(dot(own,vec3(.3,.6,.1)))*vec3(.72,1.12,.95),.45*smoothstep(.05,.30,up));
  vec3 real=stillAt(p,0.);
  float mine=1.-smoothstep(uEnd.x,uEnd.y,p.x+(n-.5)*90.);
  vec3 c=p.x<left+1.?own:mix(real,own,mine);
  outColor=vec4(c,1.);
}`;

/** Drawn once: a square of sea, repeating: height and its two slopes. */
export const WAVE_FRAG = `${FRAG}
uniform vec2 uGrid;
void main(){vec2 p=gl_FragCoord.xy/uGrid*6.28318;float h=0.;vec2 s=vec2(0.);
  for(int i=ZERO;i<56;i++){float f=float(i);float l=1.5+f*.42;float a=(hash(vec2(f,3.))-.5)*3.3+.35;
    vec2 k=floor(vec2(cos(a),sin(a))*l+.5);float m=max(1.,length(k));float e=.9/pow(m,1.22);
    float t=dot(k,p)+hash(vec2(f,9.))*6.283;float w=sin(t);float c=exp(w*.9-.9);h+=e*(c-.45);s+=k/m*e*cos(t)*c*1.6;}
  outColor=vec4(.5+h*.22,.5+s*.2,1.);}`;

/** What every program that stands in the water knows of it. */
export const SEA = `
uniform sampler2D uSky,uWave,uMirror;
uniform vec4 uSea;   // where it ends, her own line, how far the eye is, how rough
uniform vec4 uStand; // where she comes out of it, her size there, how much of her
uniform float uFlow,uPxl;
vec2 here(){return uArea.xy+vec2(gl_FragCoord.x,uArea.w*uPxl-gl_FragCoord.y)/uPxl;}
`;

export const WATER_FRAG = `${FRAG}${SEA}
uniform vec2 uEnd,uShore; uniform vec4 uRing[${RINGS}]; uniform vec4 uShade; uniform vec4 uFoam;
void main(){
  vec2 p=here();
  float under=max(p.y-uSea.x,.4),k=under/(uSea.y-uSea.x);
  // On the water: 1 = a css px at her line.
  vec2 g=vec2((p.x-uSize.x*.5)/k,uSea.z/k);
  float t=uFlow;
  vec2 q=g*vec2(1.,1.);
  vec3 w1=texture(uWave,q/610.+t*vec2(.010,.021),-1.).rgb-.5,w2=texture(uWave,mat2(.8,.6,-.6,.8)*q/263.+t*vec2(-.025,.028),-1.5).rgb-.5,w3=texture(uWave,mat2(.55,-.83,.83,.55)*q/91.+t*vec2(.05,-.034),-1.5).rgb-.5;
  w2.yz=mat2(.8,-.6,.6,.8)*w2.yz;w3.yz=mat2(.55,.83,-.83,.55)*w3.yz;
  vec2 sl=(w1.yz*1.15+w2.yz*.85+w3.yz*.6)*uSea.w;
  sl*=mix(.22,1.,smoothstep(1.,30.,under));
  float high=w1.x+w2.x*.5;
  // Small rings always stand round her.
  vec2 near=g-vec2((uStand.x-uSize.x*.5)*(uSea.y-uSea.x)/max(uStand.y-uSea.x,1.),uSea.z*(uSea.y-uSea.x)/max(uStand.y-uSea.x,1.));
  float nl=length(near)+.01,round_=exp(-max(0.,nl-40.)/62.)*smoothstep(-.02,.2,uStand.w);
  sl+=near/nl*cos(nl*.21-t*3.+noise(near*.03)*3.)*round_*.62;
  // Rings: a few waves that run out from where something came through the water.
  float foam=0.;
  for(int i=ZERO;i<${RINGS};i++){vec4 r=uRing[i];if(r.w>0.){float rk=max(r.y-uSea.x,1.)/(uSea.y-uSea.x);vec2 c=vec2((r.x-uSize.x*.5)/rk,uSea.z/rk),e=g-c;float l=length(e)+.01;
    float front=r.z*118.,wide=26.+r.z*34.;float x=(l-front)/wide;float env=exp(-x*x)*r.w*exp(-r.z*.85)/(1.+l*.006);
    float ph=(l-front*.62)*.19;sl+=e/l*env*cos(ph)*1.25;high+=env*sin(ph)*.2;foam+=env*max(0.,r.w-.7)*smoothstep(.5,1.,sin(ph))*exp(-r.z*1.5);}}
  sl/=1.+.5*length(sl);
  // What the slope of the water shows: the sky above the line, upside down.
  float drop=under+sl.y*(170.+.55*under);
  vec2 m=vec2(p.x+sl.x*150.,uSea.x-abs(drop)*.86-1.);
  float lod=1.2+1.6*smoothstep(60.,0.,under);
  vec3 r=textureLod(uSky,clamp(m/uSize,vec2(.002),vec2(.998)),lod).rgb;
  float eye=clamp(under/uSea.z*.9-sl.y*.33,0.,1.);
  float f=.035+.965*pow(1.-eye,4.2);
  // She stands in it too.
  vec2 mq=vec2(p.x+sl.x*46.*uStand.z,2.*uStand.y-p.y+sl.y*52.*uStand.z);
  float below=smoothstep(-3.,5.,p.y-uStand.y)*exp(-max(0.,p.y-uStand.y)/(210.*uStand.z));
  vec4 she=textureLod(uMirror,clamp(vec2(mq.x/uSize.x,1.-mq.y/uSize.y),0.,1.),0.)*below;
  she.rgb=pow(she.rgb/max(she.a,.004),vec3(2.2))*she.a;
  r=r*(1.-she.a*.95)+she.rgb*1.2;f=mix(f,max(f,.62),she.a);
  vec3 deep=vec3(.0016,.0046,.0038)+vec3(.016,.017,.006)*smoothstep(-.05,.35,high);
  // Her long shadow under the surface, and a breath of gold in it.
  vec2 se=vec2(p.x-uShade.x,(p.y-uShade.y)*3.6)/uShade.z;float shade=uShade.w*exp(-dot(se,se)*1.6);
  vec3 c=mix(deep,r,f);
  c*=1.-.72*shade;c+=vec3(.10,.075,.028)*shade*smoothstep(.1,.42,w3.x+w2.x+.18)*.35;
  float fm=clamp(foam*2.2,0.,1.)*(.35+.9*smoothstep(-.15,.25,w3.x+w2.x));
  // Torn white where the fluke struck.
  vec2 fe=vec2(p.x-uFoam.x,(p.y-uFoam.y)*3.1)/max(uFoam.z,1.);float fl=length(fe);
  float torn=noise(g*.055+t*.3)+.5*noise(g*.14-t*.4)+.35*noise(g*.37);
  fm+=uFoam.w*smoothstep(1.15,.25,fl+(torn-.9)*.55)*smoothstep(.55,1.2,torn+uFoam.w*.35);
  c=mix(c,vec3(.46,.36,.2)*(.35+.65*smoothstep(-.2,.3,w3.x+w1.x)),clamp(fm,0.,.85));
  // Calm and dark under the texts.
  float quiet=smoothstep(4.,95.,roomAt(p).x);c*=mix(.42,1.,quiet);
  c*=mix(1.,.55,smoothstep(.62,1.,(p.y-uSea.x)/(uSize.y-uSea.x)));
  vec3 sky=textureLod(uSky,p/uSize,0.).rgb;
  float wet=smoothstep(-1.2,1.2,p.y-uSea.x);
  c=mix(sky,c,wet);
  // The haze over the line.
  c=mix(c,sky,.55*exp(-under*.16)*wet);
  float side=1.-smoothstep(uEnd.x,uEnd.y,p.x+(noise(p*vec2(.012,.04))-.5)*80.);
  float shore=smoothstep(uShore.x,uShore.y,p.y+high*26.);
  outColor=show(c,max(side,shore));
}`;
