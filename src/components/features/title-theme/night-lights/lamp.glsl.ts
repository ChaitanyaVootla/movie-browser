import { COVER, HEAD, LAMP_IN, SCREEN, SPACE } from "./common.glsl";
import { WICK_FOOT } from "./dish";

/** A dish on the water, or (uFlip) its picture in the water. Its shape comes out of the float texture of `dish.ts`. */
export const DISH_VERT = `${HEAD}${SPACE}${LAMP_IN}
layout(location=0) in float aId;
uniform sampler2D uShape;
uniform sampler2D uSlope;
uniform float uFlip;
out vec3 vP;          // on the dish, before it turns
out vec3 vN;
out vec3 vW;          // from its middle, turned; y over the water, all in radii
out vec2 vWax;        // thickness, molten
flat out vec4 vLight;
flat out vec4 vNear;
flat out vec4 vMore;  // shape, px of a radius, scale, tilt
vec3 lean(vec3 p,vec2 t){float a=sin(t.x),b=cos(t.x),c=sin(t.y),d=cos(t.y);p=vec3(b*p.x+a*p.y,b*p.y-a*p.x,p.z);return vec3(p.x,d*p.y+c*p.z,d*p.z-c*p.y);}
void main(){
  int id=int(aId+.5),row=int(aTurn.w+.5)*2;
  vec4 at=texelFetch(uShape,ivec2(id,row),0),nn=texelFetch(uShape,ivec2(id,row+1),0);
  float c=cos(aTurn.x),s=sin(aTurn.x);
  vec3 p=vec3(c*at.x-s*at.z,at.y,s*at.x+c*at.z),n=vec3(c*nn.x-s*nn.z,nn.y,s*nn.x+c*nn.z);
  // The molten wax stays level when the dish leans.
  vec2 t=aTurn.yz;vec3 level=p;p=lean(p,t);n=lean(n,t);
  if(nn.w>.5){p.y=mix(p.y,level.y,.7);n=normalize(vec3(n.x*.3,1.,n.z*.3));}
  vP=at.xyz;vN=n;vWax=vec2(at.w,nn.w);vLight=aFlame;vNear=aNear;
  float U=aPlace.w,h=aPlace.z/U;vW=vec3(p.x,p.y+h,p.z);vMore=vec4(aTurn.w,U*aPlace.y,aPlace.y,length(t));
  float z=uLake.w/aPlace.y+p.z*U,w=uLake.w/z,y=(p.y+h)*U;
  // Far from the middle a true lens would pull it out of shape: only a little of that.
  vec2 q=vec2(aPlace.x+(aPlace.x-uLake.x)*(w/aPlace.y-1.)*.3+p.x*U*w,uLake.y+(uLake.z-(uFlip>.5?-y:y))*w);
  if(uFlip>.5){
    // The water's lean over a wider place: point by point it would tear the picture.
    vec2 sl=unpack(textureLod(uSlope,vec2(q.x/uView.x,1.-q.y/uView.y),3.6).rg);
    q+=sl*vec2(1.6,3.2)*y*w;
  }
  gl_Position=vec4(q.x/uView.x*2.-1.,1.-q.y/uView.y*2.,1.-w*1.1,1.);
}`;

export const DISH_FRAG = `${HEAD}${SCREEN}${COVER}
uniform sampler2D uRipple;
uniform float uFlip;
in vec3 vP;in vec3 vN;in vec3 vW;in vec2 vWax;
flat in vec4 vLight;flat in vec4 vNear;flat in vec4 vMore;
out vec4 o;
void main(){
  float turn=atan(vP.z,vP.x)*.15915,wall=1.-vWax.y;
  vec2 u=vec2(turn*3.+vMore.x*.37,vP.y*1.15+length(vP.xz)*.5+vMore.x*.61);
  float lod=clamp(log2(170./max(vMore.y,1.)),0.,6.);
  vec3 a=textureLod(uRipple,u,lod).rgb*2.-1.,b=textureLod(uRipple,u*vec2(2.,3.1)+.4,lod+.6).rgb*2.-1.;
  // The water climbs a little up the wax, not evenly.
  float edge=vW.y+(uFlip>.5?.05:-.012-.035*a.b),there=smoothstep(0.,max(fwidth(edge)*1.3,.004),edge);
  if(there<=0.)discard;
  float detail=smoothstep(8.,30.,vMore.y);
  vec3 n=normalize(vN),side=normalize(vec3(-n.z,.0001,n.x)),upw=cross(side,n);
  n=normalize(n+detail*wall*(side*(a.r*.17+b.r*.10)+upw*(a.g*.16+b.g*.09)));
  vec3 V=normalize(vec3(0.,.30*vMore.z+.05,-1.));
  vec3 fire=vec3(vLight.y*.16*vLight.z,.30+.40*vLight.z,0.),L=fire-vec3(vW.x,vP.y,vW.z);
  float d=length(L),I=vLight.x;L/=d;
  // Beeswax: honey, darker where hands and years have been, a pale bloom on the high places.
  float grime=clamp(.5+.7*a.b+.35*b.b,0.,1.);
  vec3 wax=mix(vec3(.40,.19,.045),vec3(.68,.42,.13),grime);wax=mix(wax,vec3(.74,.58,.32),.4*smoothstep(.25,1.,b.b+.3*a.b)*wall);
  wax=mix(wax,vec3(.58,.36,.12),vWax.y);
  vec3 warm=vec3(1.,.60,.25);
  vec3 c=wax*warm*max(dot(n,L),0.)*I*1.15/(d*d+.12);
  // The flame shines through the wall: brightest at the thin lip, dying towards the foot.
  float thin=1.-vWax.x,through=exp(-max(d-.55,0.)*1.55)*(.13+1.55*thin*thin)*(.80+.35*grime);
  c+=mix(vec3(.90,.25,.030),vec3(1.,.56,.17),clamp(through*1.2,0.,1.))*through*I*wall*1.35;
  // Molten wax: lit from inside, a mirror for the flame.
  float r=length(vW.xz-fire.xz*.2);
  vec3 pool=mix(vec3(.62,.22,.035),vec3(1.,.66,.26),exp(-r*2.1))*(exp(-r*1.5)*1.05+.05)*I;
  vec3 half1=normalize(L+V);
  pool+=vec3(1.,.80,.5)*pow(max(dot(normalize(n+vec3(a.r,0.,a.g)*.03),half1),0.),60.)*I*1.5;
  // Out, it sets: dull honey under a thin cold sheen.
  c=mix(c,pool+wax*.02,vWax.y);
  c+=warm*pow(max(dot(n,half1),0.),22.)*.20*I*wall/(d*d+.3)*step(0.,dot(n,L));
  // Night: the pale sky over the hill from behind, and the lamps around it.
  float sky=max(dot(n,normalize(vec3(-.35,.75,.45))),0.),rim=pow(1.-abs(dot(n,V)),3.);
  c+=(wax*.16+.012)*vec3(.64,.75,1.)*(.10+sky*.60+rim*.75)*(1.-.62*vWax.y)+vec3(.010,.016,.026)*vWax.y*(1.+1.6*smoothstep(-.5,.7,vW.z+a.b*.3));
  c+=wax*warm*max(dot(n,normalize(vec3(vNear.x,.22,vNear.y))),0.)*vNear.z*(1.6-1.1*vWax.y)+wax*warm*vNear.z*(.10-.05*vWax.y);
  // Wet and dark at the waterline, with one thin cold line where the water clings.
  float wet=1.-smoothstep(.02,.085+.04*a.b,edge);
  c*=mix(1.,.34,wet*wall);
  c+=vec3(.05,.09,.13)*wet*wall*smoothstep(.030,.010,abs(edge-.022))*(.12+.6*rim)*detail*(1.-uFlip);
  c*=mix(.42,1.,vLight.w);
  vec2 q=screen();float seen=foot(q);
  if(uFlip>.5){c*=.34;float k=seen*lake(q)*.80*there;o=vec4(shown(c/(1.+.18*c))*k,k);return;}
  seen*=there;o=vec4(shown(c/(1.+.18*c))*seen,seen);
}`;

export const FLAME_VERT = `${HEAD}${LAMP_IN}
layout(location=0) in float aId;
out vec2 vAt;
flat out vec4 vLight;
flat out vec4 vMore;  // px of a radius, seed, ember, width
void main(){
  vec2 c=vec2(mod(aId,2.),floor(aId*.5))*2.-1.;
  float U=aPlace.w,k=U*aPlace.y,up=${WICK_FOOT.toFixed(2)}+aPlace.z/U,wide=max(3.4,9./k);
  // It stands on the wick: that leans with the dish, the flame does not.
  vec2 foot=vec2(sin(aTurn.y)*${WICK_FOOT.toFixed(2)},up);
  vAt=c*wide+vec2(0.,.45);vLight=aFlame;vMore=vec4(k,aTurn.w+aPlace.w*.37,aNear.w,max(.17,.85/k));
  vec2 q=vec2(aPlace.x,uLake.y+uLake.z*aPlace.y)+vec2(foot.x+vAt.x,-foot.y-vAt.y)*k;
  // A little nearer than the wick, or the wax before it would cut off its foot.
  float w=uLake.w/(uLake.w/aPlace.y-U*.2);
  gl_Position=vec4(q.x/uView.x*2.-1.,1.-q.y/uView.y*2.,1.-w*1.1,1.);
  if(aFlame.x<.004&&aNear.w<.01&&k<9.)gl_Position=vec4(2,2,2,1);
}`;
export const FLAME_FRAG = `${HEAD}${SCREEN}${COVER}
in vec2 vAt;
flat in vec4 vLight;flat in vec4 vMore;
uniform float uPart;  // 0 the flame and its wick, 1 the lit air round it
uniform float uEye;
out vec4 o;
float line(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
void main(){
  float I=vLight.x,L=max(vLight.z,.05),W=vMore.w*(.72+.28*min(L,1.)),seed=vMore.y*9.1,k=vMore.x;
  vec2 p=vAt;float y=p.y/L;
  // The wick: a charred thread, hooked over at its end.
  float hook=sin(seed)>0.?1.:-1.;
  float dw=min(line(p,vec2(0.,-.06),vec2(.012*hook,.085)),line(p,vec2(.012*hook,.085),vec2(.05*hook,.13)));
  float wick=(1.-smoothstep(.018,.018+1.3/k,dw))*smoothstep(7.,14.,k),ember=exp(-dot(p-vec2(.05*hook,.13),p-vec2(.05*hook,.13))/.0011)*vMore.z;
  // The body bends more the higher it is, and the bend runs up through it.
  float bend=vLight.y*(.32*y+.68*y*y)*L+(.035+.05*abs(vLight.y))*sin(y*5.2-uTime*7.3+seed)*y*y*L;
  float x=p.x-bend,yy=clamp(y,0.,1.);
  float hw=W*2.02*sqrt(1.+vLight.y*vLight.y*1.3*yy)*pow(clamp(y+.055,0.,1.),.56)*pow(clamp(1.015-y,0.,1.),.98)+.0001;
  float e=abs(x)/hw,soft=max(mix(.26,.62,yy*yy),1.1/(k*W));
  float body=(1.-smoothstep(1.-soft,1.+soft*.35,e))*step(-.05,y)*smoothstep(1.02,.86,y);
  float rise=smoothstep(.02,.40,y+.07*(1.-e));
  float dark=exp(-(x*x)/(W*W*.30)-pow((y-.12)/.125,2.));
  float heat=body*rise*(1.-.80*dark);
  vec3 c=heat*mix(mix(vec3(.85,.17,.012),vec3(1.,.47,.10),smoothstep(.0,.42,heat)),vec3(1.,.79,.40),smoothstep(.42,1.,heat));
  // Its transparent blue foot, a cup that is brightest at its rim.
  float cup=smoothstep(.45,.95,e)*(1.-smoothstep(.98,1.38,e))+.30*(1.-smoothstep(.6,1.1,e));
  c+=vec3(.02,.12,.80)*cup*(1.-smoothstep(.04,.36,y))*smoothstep(-.09,.03,y)*.50;
  c+=vec3(.52,.15,.035)*dark*body*.42;
  c*=smoothstep(0.,.25,I);
  vec3 lit=min(c,1.);
  // Night air round it, a little warmer near.
  vec2 g=p-vec2(bend*.5,.46*L);float r2=dot(g,g);
  float edge=smoothstep(1.,.35,max(abs(vAt.x),abs(vAt.y-.45))/max(3.4,9./k));
  vec3 air=(vec3(1.,.50,.17)*exp(-r2*2.6)*.075+vec3(1.,.38,.09)*(.013/(.22+r2))*edge)*I*edge;
  vec2 q=screen();float dim=vLight.w;
  float low=exp(-x*x/(W*W*1.5))*(1.-smoothstep(.12,.50,y))*smoothstep(-.25,.0,y);
  if(uPart>.5){air*=1.-.85*low;o=vec4(shown(air*.62)*.86*uEye*dim*foot(q),0.);return;}
  float zone=min(1.,dark*body*1.1)*smoothstep(0.,.25,I),a=max(wick*(1.-.55*min(1.,heat*1.4)),max(zone*.62,cup*(1.-smoothstep(.04,.30,y))*smoothstep(-.09,.03,y)*.8*smoothstep(0.,.25,I)));
  // The body stands before the wax: it does not add to it.
  a=max(a,min(1.,heat*1.5)*.88*smoothstep(0.,.25,I));
  vec3 thread=mix(vec3(.05,.032,.022),vec3(.35,.12,.03),smoothstep(-.02,.12,p.y)*.6*I);
  vec3 all=shown(lit)*mix(1.,.35,wick)+thread*wick+vec3(1.,.42,.10)*ember;
  o=vec4(all*dim*foot(q),a*dim);
}`;

/** Drops, beads of wax, sparks: soft or wet points. */
export const DOT_VERT = `${HEAD}
layout(location=0) in float aId;
layout(location=1) in vec4 aBox;    // screen x, y, half width, half height
layout(location=2) in vec4 aTint;
out vec2 vAt;flat out vec4 vTint;
void main(){vec2 c=vec2(mod(aId,2.),floor(aId*.5))*2.-1.;vAt=c;vTint=aTint;vec2 q=aBox.xy+c*aBox.zw;gl_Position=vec4(q.x/uView.x*2.-1.,1.-q.y/uView.y*2.,-.5,1.);}`;
export const DOT_FRAG = `#version 300 es
precision highp float;
in vec2 vAt;flat in vec4 vTint;out vec4 o;
void main(){
  float r=dot(vAt,vAt);if(r>1.)discard;
  if(vTint.a<0.){float g=pow(1.-r,1.6);o=vec4(vTint.rgb*g,0.);return;}
  float a=smoothstep(1.,.62,r)*vTint.a,z=sqrt(1.-r);
  float key=pow(max(dot(vec3(vAt.x,vAt.y,z),normalize(vec3(-.45,-.6,.66))),0.),18.);
  o=vec4((vTint.rgb*(.30+.7*z)+vec3(.8,.85,.9)*key*.7)*a,a);
}`;

/** The thread of smoke from a wick that has just gone out: a sheet that rolls, so its two edges show more than its middle. */
export const SMOKE_VERT = `${HEAD}
layout(location=0) in vec4 aAt;     // x, y, across, strength
out vec2 vAcross;
void main(){vAcross=aAt.zw;gl_Position=vec4(aAt.x/uView.x*2.-1.,1.-aAt.y/uView.y*2.,-.4,1.);}`;
export const SMOKE_FRAG = `#version 300 es
precision highp float;
in vec2 vAcross;out vec4 o;
void main(){float e=abs(vAcross.x),a=(.62*exp(-e*e*1.9)+.55*exp(-pow((e-.60)/.20,2.)))*smoothstep(1.,.75,e)*vAcross.y;o=vec4(vec3(.60,.63,.66)*a,a);}`;

