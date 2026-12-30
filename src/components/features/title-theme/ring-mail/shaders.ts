/** The mail: one tile of woven rings baked once, the sheet that wears it, and the title's forged letters on it. */
import { FRAG, VERT } from "./gl";

/** Rings across and rows down one tile. */
export const TILE_RINGS = [8, 16] as const;

/**
 * Four-in-one: every row leans the other way, so each ring really passes over and under its four neighbours.
 * uWhich 0: normal x, y, contact shade, how much metal; 1: way to the ring's middle, two random numbers.
 */
export const TILE_FRAG = `${FRAG}
uniform float uWhich;
const float R=.43,W=.088,ROW=.48,LEAN=.62;
void main(){
  vec2 q=gl_FragCoord.xy/512.*vec2(8.,16.);q.y=16.-q.y;
  float best=-9.,over=-9.;vec4 win=vec4(0.);vec2 to=vec2(0.),id=vec2(0.);float edge=0.;
  float zs[8];float gaps[8];
  for(int i=ZERO;i<8;i++){
    float row=floor(q.y)+float(i/2)-1.,off=mod(row,2.)*.5,col=floor(q.x-off)+float(i%2)+off;
    vec2 me=mod(vec2(col,row),vec2(8.,16.));
    float a=hash(me+3.1),b=hash(me+17.7);
    vec2 d=vec2(q.x-col,(q.y-row)*ROW);
    d-=(vec2(a,b)-.5)*.03;
    float side=mod(row,2.)<.5?1.:-1.;
    vec2 e=vec2(d.x,d.y/.83);
    float far=length(e),t=(far-R*(1.+.03*(b-.5)))/W;
    float z=side*LEAN*d.y;
    zs[i]=z;gaps[i]=abs(t)-1.;
    if(abs(t)<1.12){
      float up=sqrt(max(0.,1.-t*t*.92));
      float top=z+W*up;
      if(top>best){
        best=top;edge=smoothstep(1.12,.94,abs(t));
        vec2 dir=e/max(far,1e-3);
        // Worn flat in the middle, round at the sides.
        vec3 n=normalize(vec3(dir*t*abs(t)*1.15+dir*t*.35,.62));
        n.y-=side*.2;
        // The riveted lap.
        float where_=a*6.283;vec2 lap=vec2(cos(where_),sin(where_))*R;float rl=length(e-lap);
        n.xy+=(e-lap)/W*.55*smoothstep(.13,.05,rl)*step(.35,b);
        win=vec4(normalize(n),z);to=vec2(col,row)-q;id=vec2(a,b);
      }
    }
  }
  float shade=1.;
  for(int i=ZERO;i<8;i++)if(zs[i]>win.w+.02)shade*=mix(1.,.28,smoothstep(1.5,0.,gaps[i])*step(0.,gaps[i]));
  outColor=uWhich<.5?vec4(win.xy*.5+.5,shade,edge):vec4(to/2.+.5,id);
}`;

export const MAIL_VERT = `${VERT}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aN; layout(location=2) in vec2 aRest; layout(location=3) in vec2 aUv;
uniform vec3 uShift;
out vec3 vAt; out vec3 vN; out vec2 vRest; out vec2 vUv;
void main(){vAt=aAt;vN=aN;vRest=aRest;vUv=aUv;gl_Position=screen(aAt+vec3(uShift.xy,0.),uShift.z);}`;

/** What light does on forged metal here: the winter light of the open gate from the right, its picture in the metal. */
const METAL = `
uniform vec4 uWave[3]; // x, y, radius, strength
uniform vec3 uSun; uniform vec4 uDark; // lit from x .. to y; top fade from z to w
vec3 metal(vec3 base,vec3 n,float rough,vec2 p){
  n=normalize(n);
  vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);
  vec3 room=roomOf(r,mix(3.,6.,rough))*1.5+vec3(.012,.018,.022);
  float near=mix(.3,1.3,smoothstep(uDark.x,uDark.y,p.x));
  vec3 h=normalize(uSun+vec3(0.,0.,1.));
  float sun=max(0.,dot(n,uSun)),spark=pow(max(0.,dot(n,h)),mix(70.,14.,rough))*mix(2.6,.6,rough);
  vec3 cold=vec3(.78,.93,1.);
  return (base*(room*1.55+cold*(.05+.5*sun))+cold*base*spark*1.5)*near;
}
vec2 waves(vec2 p,out float lit_){
  vec2 tilt=vec2(0.);lit_=0.;
  for(int i=ZERO;i<3;i++){vec2 d=p-uWave[i].xy;float l=length(d)+1e-3,x=(l-uWave[i].z)/46.;float k=exp(-x*x)*uWave[i].w;tilt+=d/l*k*x*1.5;lit_+=k;}
  return tilt;
}`;

export const MAIL_FRAG = `${FRAG}
${METAL}
uniform sampler2D uTileA,uTileB;
uniform vec4 uMail;  // rings across, rows, css px a ring, css px a row
uniform vec4 uHem;   // 1 = only its shadow; snow; hole near the edge; phone
in vec3 vAt; in vec3 vN; in vec2 vRest; in vec2 vUv;
void main(){
  vec4 rough_=relief(vRest,420.),fine=relief(vRest+77.,150.);
  vec4 a=texture(uTileA,vUv/vec2(8.,16.)),b=texture(uTileB,vUv/vec2(8.,16.));
  vec2 ring=vUv+(b.xy-.5)*2.;
  vec2 mid=vRest+(b.xy-.5)*2.*uMail.zw;
  vec2 room=roomAt(vAt.xy);
  float in_=step(-.1,ring.x)*step(ring.x,uMail.x+.1)*step(-.1,ring.y)*step(ring.y,uMail.y+.1);
  float rim=min(uMail.x-vUv.x,uMail.y-vUv.y);
  float fade=smoothstep(uDark.z,uDark.w,vAt.y);
  if(uHem.x>.5){outColor=vec4(0.,0.,0.,.62*smoothstep(-.4,4.5,rim)*fade*smoothstep(-4.,22.,room.y));return;}
  // Which rings are brass: a band along the letters.
  float ink=inkAt(mid);
  float brass=step(ink,uMail.z*.95+(b.w-.5)*5.);
  float lit_;vec2 tilt=waves(vAt.xy,lit_);
  vec3 fold=normalize(vN);
  vec3 n=vec3((a.xy-.5)*2.,0.);n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));
  n=normalize(vec3(n.xy*.85+fold.xy*1.05/max(fold.z,.35)*.8+(b.zw-.5)*.34+tilt*.9,n.z));
  float age=smoothstep(-.1,.75,rough_.x*.7+fine.x*.5+(b.z-.5)*.5);
  vec3 steel=mix(vec3(.5,.55,.6),vec3(.2,.17,.145),age*.75);
  vec3 gold=mix(vec3(.95,.62,.24),vec3(.5,.27,.1),age*.55);
  vec3 c=metal(mix(steel,gold,brass)*(.5+.95*b.z),n,mix(.16,.6,age),vAt.xy)*a.z*a.z;
  c+=mix(vec3(.6,.8,.95),vec3(1.,.72,.36),brass)*lit_*pow(max(0.,n.z),6.)*.35*a.z*step(.45,b.w+.2*b.z);
  // Deep in a fold little light comes in.
  float deep=mix(.2,1.06,smoothstep(-30.,20.,vAt.z))*mix(.4,1.,smoothstep(.25,.95,fold.z));
  c*=deep*mix(.3,1.5,smoothstep(.3,.98,dot(fold,normalize(vec3(uSun.x,uSun.y,uSun.z)))));
  // Snow lies on the upper sides, more of it high up and near the gate.
  float white=smoothstep(.0,.42,-n.y*.75+rough_.x*.6+fine.x*.5-.1)*uHem.y*smoothstep(uSize.y*.62,-20.,vRest.y)*(1.-brass*.85);
  c=mix(c,vec3(.55,.66,.74)*deep*mix(.3,1.1,smoothstep(uDark.x,uDark.y,vAt.x)),white*.85);
  // One large calm dark behind the texts.
  float calm=smoothstep(0.,mix(190.,80.,uPhone),room.x);
  c*=mix(.1,1.,calm*calm*(3.-2.*calm));
  // Shade of the letters on the rings.
  float under=inkAt(vAt.xy-vec2(-5.,7.));
  c*=mix(.3,1.,smoothstep(-6.,13.,under));
  float metal_=a.w*in_;
  float hole=mix(.3,.95,smoothstep(.6,7.,rim))*step(.35,rim)*mix(1.,.9,uHem.z);
  float cover=max(metal_,hole)*fade*smoothstep(-6.,6.,room.y);
  if(cover<.02)discard;
  outColor=show(mix(vec3(.0035,.0045,.0055),c,metal_/max(metal_,1e-3)*metal_),cover);
}`;

export const TITLE_VERT = `${VERT}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aN; layout(location=2) in vec2 aRest;
out vec3 vAt; out vec3 vN; out vec2 vRest;
void main(){vAt=aAt;vN=aN;vRest=aRest;gl_Position=screen(aAt,0.);}`;
export const TITLE_FRAG = `${FRAG}
${METAL}
in vec3 vAt; in vec3 vN; in vec2 vRest;
void main(){
  vec4 logo=logoAt(vRest);
  float w=max(1.2,uInk.z*.0036);
  vec2 cut=vec2(inkAt(vRest+vec2(w,0.))-inkAt(vRest-vec2(w,0.)),inkAt(vRest+vec2(0.,w))-inkAt(vRest-vec2(0.,w)))/(2.*w);
  float lit_;vec2 tilt=waves(vAt.xy,lit_);
  float body=smoothstep(0.,uInk.z*.0055,-inkAt(vRest));
  vec4 fine=relief(vRest,90.);
  vec3 n=vec3(cut*(1.-body)*.95+vN.xy*.9+tilt*.8+fine.yz*2.2,.8);
  vec3 c=logo.rgb/max(logo.a,1e-3);
  // Its own forged colour, with light of this gate on the edges.
  vec3 m=metal(mix(c,vec3(.95,.66,.3),.35)*1.05,n,.42,vec2(uDark.y,0.));
  c=c*vec3(1.,.93,.8)*(.72+.45*max(0.,dot(normalize(n),uSun)))+m*.32+vec3(1.,.76,.42)*lit_*.4*max(c.r,.25);
  outColor=show(c,logo.a);
}`;
