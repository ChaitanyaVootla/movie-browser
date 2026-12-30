/** What the payphone is made of, and the land it stands in: the still's own sky, grass and concrete, carried on to the left. */
import { groundFrag, solidFrag } from "./solid.glsl";

/** Seen in polished steel: the still itself, sky above, its yellow car to the right, the ground below. */
export const LOOKS = solidFrag(`
uniform float uLamp; uniform vec4 uKeys[4];
vec3 around(vec3 r,float lod){
  float v=r.y>0.?.50-.44*pow(r.y,.75):mix(.60,.95,min(1.,-r.y*1.5)); vec2 u=vec2(clamp(.20+.42*r.x+.10*r.z,.015,.985),v);
  return textureLod(uStill,u,1.5+lod).rgb*mix(1.25,.9,step(r.y,0.));
}
vec4 T(vec2 u,float size){return relief(u*1000.,size*1000.);}
void look(inout Look l){
  vec2 u=vUv.xy; vec3 p=vP; int k=l.kind;
  // The face's place on the whole thing, for wear that runs over all of it.
  vec2 q=abs(vO.z)>.6?p.xy:abs(vO.x)>.6?p.zy+3.:p.xz+7.;
  vec4 big=T(q,.75),mid=T(q+2.,.19),fine=T(q+5.,.045),line=T(q*vec2(1.,.07)+1.,.09),line2=T(vec2(q.x*.09+q.y*.35,q.y+q.x*.5)+4.,.07);
  float edge=l.edge,dirt=clamp(.42+.6*big.x+.35*mid.x,0.,1.),scratch=smoothstep(.62,.80,line2.x+.25*mid.x);
  vec3 dust=vec3(.30,.215,.135),rustC=mix(vec3(.05,.018,.008),vec3(.23,.085,.030),clamp(.5+fine.x+.4*mid.x,0.,1.));
  float up=smoothstep(.55,.95,vO.y);
  if(k==1){ // black enamel, grey with sun
    float worn=smoothstep(.016+.012*mid.x,.004,edge+.008*fine.x);
    l.col=mix(vec3(.011,.011,.012),vec3(.052,.049,.045),dirt*.7); l.rough=mix(.30,.58,dirt); l.col=mix(l.col,vec3(.42,.42,.40),worn*.85); l.metal=worn*.9;
    l.col=mix(l.col,vec3(.20,.19,.18),scratch*.6); l.col=mix(l.col,dust,.22*smoothstep(.2,.9,dirt)*smoothstep(1.05,.90,p.y)+up*.5); l.dent=vec3(fine.yz*.05,0.);
  } else if(k==2){ // brushed steel, fingered dull
    l.metal=1.; l.col=mix(vec3(.60,.59,.57),vec3(.36,.34,.31),dirt*.75); l.rough=.24+.26*dirt+.10*line.x; l.dent=vec3(line.y*.05+mid.y*.05,mid.z*.06,0.);
    l.col=mix(l.col,vec3(.75),scratch*.35); float r=smoothstep(.45,.85,big.x+.5*mid.x+.35*smoothstep(.014,.0,edge)); l.col=mix(l.col,rustC,r*.8); l.metal=mix(1.,.15,r*.8); l.rough=mix(l.rough,.8,r);
  } else if(k==3){ // keys: thick steel, pips cut in, black where nobody presses
    float n=floor(l.which+.5),e=smoothstep(.0,.006,edge); vec2 g=u/.0065; float pips=9.;
    for(int i=ZERO;i<9;i++){float on=step(float(i)+.5,mod(n*4.,9.)+1.); vec2 c=vec2(float(i%3)-1.,1.-float(i/3))*1.25; pips=min(pips,length(g-c)-.42+(1.-on)*9.);}
    float cut=smoothstep(.25,-.15,pips); l.metal=1.; l.col=mix(vec3(.66,.64,.60),vec3(.40,.38,.34),clamp(.5+mid.x+.4*fine.x,0.,1.)*.8); l.rough=.26+.12*fine.x;
    l.col*=mix(.45,1.,e); l.col=mix(l.col,vec3(.015),cut); l.metal*=1.-cut; l.dent=vec3(fine.yz*.05,0.)+vec3(u*7.,0.)*.8;
    float down=uKeys[(int(n)-1)/4][(int(n)-1)%4]; l.glow=vec3(1.,.62,.12)*down*(.05+.5*smoothstep(.005,.0,edge));
  } else if(k==4){ // the hood: old turquoise paint, chalky, chipped down to primer and rust
    float inside_=smoothstep(.30,.28,abs(p.x))*step(.0,p.z); float sunny=clamp(.55+.5*big.x+.3*(p.y-1.3),0.,1.);
    l.col=mix(vec3(.028,.115,.125),vec3(.135,.235,.225),sunny*.8); l.rough=.62; l.col*=.86+.3*fine.x+.25*mid.x;
    float run=smoothstep(.25,.75,T(vec2(q.x,q.y*.12)+9.,.11).x+.35*big.x)*smoothstep(1.2,1.62,p.y); l.col=mix(l.col,rustC*.8,run*.38);
    float chip=smoothstep(.30,.40,mid.x*.7+fine.x*.35+big.x*.35+.55*smoothstep(.022,.0,edge)-.12); l.dent=vec3(fine.yz*.05,0.)*(1.+chip);
    l.col=mix(l.col,mix(vec3(.25,.22,.18),rustC,smoothstep(.36,.62,mid.x*.7+fine.x*.35+big.x*.35+.55*smoothstep(.022,.0,edge)-.1)),chip); l.rough=mix(l.rough,.85,chip);
    l.col=mix(l.col,dust,up*.75); l.col=mix(l.col,vec3(.35),scratch*.25*(1.-inside_));
    // Our sign on the side: a receiver on a round field, bleached.
    if(vO.x>.6){vec2 c=vec2(p.z-.145,p.y-1.33); float a=.62,r=length(c); c=vec2(cos(a)*c.x+sin(a)*c.y,cos(a)*c.y-sin(a)*c.x);
      float bow=max(abs(length(c-vec2(.105,0.))-.118)-.013,c.x-.045),ends=min(length((c-vec2(.030,.066))*vec2(1.,1.25))-.030,length((c-vec2(.030,-.066))*vec2(1.,1.25))-.030),s=min(bow,ends),w=1.2/uCam.x*uCam.y;
      float keep=1.-chip*.9-.35*smoothstep(.1,.6,mid.x); l.col=mix(l.col,vec3(.56,.47,.25),smoothstep(w,-w,r-.118)*keep*.8); l.col=mix(l.col,vec3(.055,.085,.09),smoothstep(w,-w,s)*keep);}
    if(vO.z<-.5||p.z<.03&&vO.z>.5) l.col*=.8;
  } else if(k==5){ // the lamp: yellow sheet of plastic, a tube behind it
    float tube=exp(-pow(u.y/.034,2.))*smoothstep(1.02,.86,abs(u.x)/vUv.z),stripe=smoothstep(-.0015,.0015,abs(u.y+.034)-.006); l.col=mix(vec3(.62,.05,.03),vec3(.80,.52,.055),stripe)*(.75+.25*dirt); l.rough=.34;
    vec2 c=u-vec2(-.24,.006); float s=min(max(abs(length(c-vec2(0.,-.048))-.056)-.0075,-c.y-.004),min(length((c-vec2(-.036,-.010))*vec2(.8,1.))-.013,length((c-vec2(.036,-.010))*vec2(.8,1.))-.013)); float w=.9/uCam.x*uCam.y; float ink=smoothstep(w,-w,s);
    l.col=mix(l.col,vec3(.03),ink*.9); l.col=mix(l.col,dust*.9,.35*smoothstep(.1,.7,mid.x+.4*big.x));
    l.glow=mix(vec3(1.,.05,.02),vec3(1.,.55,.06),stripe)*uLamp*(.35+1.5*tube)*(1.-ink)*(.85+.3*mid.x);
  } else if(k==6){ // cards behind scratched plastic: bars and boxes, nothing to read
    bool small_=l.which>25.; vec2 f=u/vUv.zw; l.col=small_?vec3(.62,.52,.30):vec3(.60,.56,.46); l.rough=.35;
    float a=step(abs(f.x+.62),.27)*step(abs(f.y),.70),row=step(abs(fract(f.y*2.5)-.5),.22)*step(-.24,f.x)*step(f.x,.55+.35*sin(floor(f.y*2.5)*5.+1.))*step(abs(f.y),.75);
    if(!small_){l.col=mix(l.col,vec3(.62,.10,.05),a);l.col=mix(l.col,vec3(.16,.17,.20),row*.75);l.col=mix(l.col,vec3(.72,.62,.10),step(.72,f.x)*step(abs(f.y),.7));}
    else {l.col=mix(l.col,vec3(.10,.22,.30),step(abs(f.y-.45),.35));l.col=mix(l.col,vec3(.2),step(abs(fract(f.y*4.)-.5),.2)*step(f.y,0.)*step(abs(f.x),.7));}
    l.col=mix(l.col,vec3(.45,.38,.26),.45*smoothstep(-.1,.7,mid.x+.5*big.x)); l.col=mix(l.col,vec3(.72),smoothstep(.35,.45,mid.x*.8+fine.x*.4)*.35); l.col*=mix(.7,1.,scratch<.5?1.:0.);
  } else if(k==7){ // the receiver: thick black plastic, shiny from hands
    vec4 a=T(vec2(p.x+p.z,p.y)*1.,.06); l.col=vec3(.010,.010,.011)+.030*smoothstep(.0,.8,a.x+.5*T(p.xy,.2).x); l.rough=.24+.18*smoothstep(-.3,.6,a.x); l.dent=vec3(a.yz*.03,0.);
    if(vO.z<-.9){vec2 c=p.xy-vec2(0.,p.y>0.?.113:-.113); vec2 g=fract(c*95.)-.5; l.col*=1.-.9*smoothstep(.34,.22,length(g))*step(length(c),.024);}
  } else if(k==8){ // armoured cord: a steel band wound round and round
    float w=vUv.y*280.; l.metal=1.; l.col=vec3(.56,.55,.52)*(.68+.32*smoothstep(-.9,.2,sin(w))); l.rough=.28; l.dent=vec3(0.,cos(w)*.55,0.); l.cav=.65+.35*smoothstep(-.9,.3,sin(w)); l.edge=1.;
  } else if(k==9){ // coins: rubbed silver
    float r=length(vUv.xy); l.metal=.55; l.col=mix(vec3(.80,.76,.68),vec3(.50,.45,.37),clamp(.5+fine.x,0.,1.)); l.rough=.22+.14*fine.x; l.dent=vec3(fine.yz*.16,0.);
  } else if(k==10){ // post: galvanised, bent by cars, rusty where the water stands
    float low=smoothstep(.30,.0,p.y+.12*mid.x); l.col=mix(vec3(.27,.28,.27),vec3(.42,.42,.39),clamp(.5+big.x+.7*mid.x,0.,1.)); l.metal=.55; l.rough=.55; float r=clamp(smoothstep(.10,.55,mid.x*.6+fine.x*.3+big.x*.3+low*.8+.35*smoothstep(.01,.0,edge)-.05),0.,1.);
    l.col=mix(l.col,rustC,r); l.metal*=1.-r; l.rough=mix(l.rough,.9,r); l.col=mix(l.col,dust,.5*smoothstep(.22,.0,p.y)+up*.5); l.dent=vec3(fine.yz*.08+mid.yz*.05,0.);
    // Two stickers on the post, sun-bleached.
    if(vO.z>.6){vec2 c=vec2(p.x+.004,p.y-.66); float a=step(abs(c.x),.032)*step(abs(c.y),.045); l.col=mix(l.col,mix(vec3(.52,.16,.09),vec3(.60,.52,.34),step(.012,abs(c.y))),a*.8*(1.-.7*smoothstep(.1,.4,mid.x)));l.metal*=1.-a;}
  } else {l.col=vec3(.004); l.rough=.9; l.cav=.4;}
}`);

/** The land. Left of the still it is read to and fro and stretched, sky, grass and ground each in their own way. */
export const LAND = groundFrag(`
uniform float uPxl; uniform vec4 uRing; uniform vec4 uWaves; uniform vec2 uShakeT; uniform float uLamp; uniform vec2 uKeep,uDraw; uniform vec4 uLampAt;
float fold(float x,float top){return top-abs(mod(x,2.*top)-top);}
vec3 land(vec2 p){
  vec2 q=(p-uStillAt.xy)/uStillAt.zw; float l=max(-q.x,0.); vec4 n=relief(p+300.,460.);
  if(q.x>0.) return stillAt(p,.6);
  float u1=fold(l*.62,.29); vec3 sky=textureLod(uStill,vec2(u1,clamp(q.y*(1.+.10*l)-.02*l+.008*n.x*min(1.,l*8.),.004,.5)),0.).rgb;
  float s=.9-.35*smoothstep(0.,.5,l),u2=fold(l*s,.30); float base=.70,v2=base+(q.y-base)*(1.+.22*min(l,.5))+.004*n.y*min(1.,l*9.);
  vec3 bush=textureLod(uStill,vec2(u2,clamp(v2,.36,.72)),0.).rgb;
  float u3=fold(l,.155); vec3 floor_=textureLod(uStill,vec2(u3,clamp(q.y-.060*(l+u3)+.0015*n.x,.69,.995)),0.).rgb*(1.+.10*n.x);
  vec3 c=mix(sky,bush,smoothstep(.36,.42,q.y+.02*n.x)); return mix(c,floor_,smoothstep(.695,.725,q.y-.05*l+.004*n.x));
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uArea.w*uPxl-gl_FragCoord.y)/uPxl+uArea.xy; vec2 room=roomAt(p); float w=0.; vec2 at=p;
  // Rings of the bell run out through the air to the left.
  vec2 d=p-uRing.xy; float r=length(d)+.01; for(int i=ZERO;i<2;i++){vec2 k=i==0?uWaves.xy:uWaves.zw; float t=(r-k.x)/uRing.z; w+=exp(-t*t)*sin(t*2.6)*k.y;}
  float mine=1.-smoothstep(uKeep.x,uKeep.y,p.x); at+=d/r*w*mine; float own=1.-smoothstep(uDraw.x,uDraw.y,p.x); own*=mix(1.,smoothstep(-4.,-64.,p.y-uStillAt.y-uStillAt.w),uPhone);
  vec4 o=vec4(0.); vec3 g=groundAt(p); float h=p.y-uCam.z;
  float shade=0.; if(h>4.){float far=length(g.xz);shade=1.-sunAt(g+vec3(0.,.004,0.),.012+.03*far,.004);shade*=smoothstep(4.2,2.2,far);
    shade=max(shade,.85*smoothstep(.30,.04,length(max(abs(g.xz-vec2(.03,-.02))-.13,0.))));}
  shade*=smoothstep(-2.,5.,room.y);
  if(own>.001){
    vec3 c=land(at); float dark=smoothstep(uKeep.x,uInk.x+uInk.z*.35,p.x);
    c=mix(c,c*vec3(.24,.42,.51),dark*.68); c+=vec3(1.,.50,.09)*uLamp*.16*exp(-length((p-uLampAt.xy)/uLampAt.z)*1.3);
    c*=mix(.36,1.,smoothstep(-20.,95.,room.x)); c*=1.-.72*shade;
    o=vec4(c*own,own);
  }
  float s2=shade*.70*(1.-own); o=vec4(o.rgb,o.a+s2*(1.-o.a)); if(o.a>0.) o.rgb/=o.a;
  // The title, shaken by the bell.
  vec2 lp=at+uShakeT; float ink=inkAt(lp); vec4 logo=logoAt(lp); float back=smoothstep(26.,-4.,ink)*.34*mine*own;
  o.rgb=mix(o.rgb,vec3(.004,.012,.018),back*(1.-logo.a)); o=vec4(logo.rgb*(1.+.12*uLamp)+o.rgb*o.a*(1.-logo.a),logo.a+o.a*(1.-logo.a)); if(o.a>0.) o.rgb/=o.a;
  outColor=show(o.rgb,o.a);
}`);
