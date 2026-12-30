/** What changes: the letters' shadows on the wall, the lamp's light over the relief, and falling dust in it. */
import { RANGE } from "./letters";
import { HEAD, HEIGHT_RANGE, OPENING } from "./wall.glsl";

export const SLABS = 8;
export const MOST_ROWS = 8;

/** One letter at one depth, thrown on the wall by the light it obeys. */
export const SHADOW_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aBox;
layout(location=1) in vec4 aField;
layout(location=2) in vec4 aLight;
uniform vec2 uSize;
uniform vec2 uStand;
uniform float uLook;
uniform vec4 uBulb;
out vec2 vUv;
flat out vec3 vEdge;
uniform float uSlab;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 p=aBox.xy+c*aBox.zw;
  float f=uSlab/${(SLABS - 1).toFixed(1)};
  float h=min(mix(uStand.x,uStand.y,f)*aLight.w,aLight.z*.55);
  float grow=aLight.z/(aLight.z-h);
  vec2 w=aLight.xy+(p-aLight.xy)*grow;
  vec2 mid=aBox.xy+aBox.zw*.5;
  float away=length(mid-aLight.xy)*(grow-1.);
  vUv=(aField.xy+c*aField.zw);
  // Near the letter as sharp as a knife, further off as wide as the wire and its glass make it.
  float soft=min(.5+uBulb.w*(grow-1.)*1.25+.03*away,uBulb.w*.9);
  vEdge=vec3(${(2 * RANGE).toFixed(1)}*uLook*grow,soft,mix(1.,.8,f*clamp(away/70.,0.,1.)));
  gl_Position=vec4(w.x/uSize.x*2.-1.,1.-w.y/uSize.y*2.,0,1);
}`;
export const SHADOW_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uField;
in vec2 vUv;
flat in vec3 vEdge;
out vec4 o;
void main(){
  float d=(texture(uField,vUv/vec2(textureSize(uField,0))).r-.502)*vEdge.x;
  o=vec4(smoothstep(-vEdge.y,vEdge.y,d)*vEdge.z);
}`;

export const LIGHT_FRAG = `${HEAD}${OPENING}
uniform sampler2D uPaint;
uniform sampler2D uRelief;
uniform sampler2D uShadow;
uniform sampler2D uPhoto;
/** Place of the wire; how bright. */
uniform vec4 uLamp;
/** Which way the shade opens. */
uniform vec3 uAxis;
uniform vec3 uTint;
uniform float uUnit;
uniform vec3 uBase;
/** x: daylight 0..1; y: 1 = the page's picture is seen through the split; z: 1 = phone; w: 1 = an upright window. */
uniform vec4 uDay;
/** The fades over the picture: solid from, ramp. */
uniform vec2 uFoot;
uniform vec4 uHand;
uniform vec4 uKnock[4];
uniform vec4 uRow[${MOST_ROWS}];
uniform float uLetters;
uniform float uFoldK;
/** Below the title it gets dark: from here, over this many px. */
uniform vec2 uCalm;
float tall(vec2 p){return (textureLod(uRelief,onSheet(p),0.).b-.5)*${HEIGHT_RANGE.toFixed(1)};}
void main(){
  vec2 p=here();
  float hole=inOpening(p);
  vec2 q=(p-uPic.xy)/uPic.zw;
  float foot=1.-smoothstep(uFoot.x-uFoot.y,uFoot.x,p.y);
  if(uDay.y>.5&&uDay.z<.5&&q.x>.355){o=vec4(0);return;}
  // The panel shivers where it is hit.
  vec2 at=p;
  float shake=0.;
  for(int i=0;i<4;i++){
    vec4 k=uKnock[i];
    if(k.w==0.)continue;
    vec2 d=p-k.xy;
    float near=exp(-dot(d*vec2(1.,.45),d*vec2(1.,.45))/(9000.*uUnit*uUnit)),t=k.z;
    float a=abs(k.w)*near*exp(-t*13.)*sin(t*150.-length(d)*.05);
    at+=d/(length(d)+30.)*a*2.2*uUnit;
    shake+=a*.26*sign(k.w);
  }
  vec2 uv=onSheet(at);
  vec4 paint=texture(uPaint,uv),rel=texture(uRelief,uv);
  vec3 lin=pow(paint.rgb,vec3(2.2));
  float h=(rel.b-.5)*${HEIGHT_RANGE.toFixed(1)};
  vec3 n=vec3((rel.xy-.5)/.36+vec2(shake),1.);
  n=normalize(n);
  vec3 to=uLamp.xyz-vec3(p,h);
  float r2=dot(to,to),r=sqrt(r2);
  vec3 l=to/r;
  float inLight=smoothstep(-.25,-.06,dot(-l,uAxis));
  // Falls off fast: the end of the wall is black.
  float z2=uLamp.z*uLamp.z;
  float fall=pow(z2/r2,.95)*1.3;
  // The eye does not take the middle for as bright as it is.
  fall/=1.+fall*1.05;
  float lit=max(dot(n,l),0.);
  vec3 lamp=vec3(0);
  float quiet=1.;
  for(int i=0;i<${MOST_ROWS};i++){
    vec4 b=uRow[i];
    if(b.z<=0.)continue;
    vec2 d=max(abs(p-b.xy)-b.zw,0.);
    quiet=min(quiet,mix(.16,1.,smoothstep(0.,1.,length(d*vec2(.6,1.))/(15.*uUnit+7.))));
  }
  quiet*=mix(1.,.2,smoothstep(uCalm.x,uCalm.x+uCalm.y,p.y));
  if(uLamp.w>.002&&hole<0.){
    // Mouldings throw shadows of their own along the wall.
    float flat_=length(l.xy);
    vec2 dir=l.xy/max(flat_,1e-3);
    float rise=l.z/max(flat_,.05),block=0.;
    float far=min(r*flat_,26.*uFoldK);
    for(int i=1;i<=6;i++){
      float f=float(i)/6.,s=far*f*f+1.;
      float over=tall(at+dir*s)-(h+rise*s);
      block=max(block,over/(.35+s*.055));
    }
    float open=1.-clamp(block,0.,1.)*.94;
    // Letters: seen from the paint, not from the plane behind it.
    vec2 w=p-(uLamp.xy-p)*h/max(uLamp.z-h,1.);
    float shade=texture(uShadow,onSheet(w)).r*uLetters;
    float hand=0.;
    if(uHand.w>.01){
      vec2 d=(p-uHand.xy)*vec2(1.,.94);
      hand=smoothstep(uHand.z*1.3,uHand.z*.25,length(d))*uHand.w;
    }
    float clear=open*(1.-shade*.97)*(1.-hand*.9)*inLight;
    vec3 halfway=normalize(l+vec3(0,0,1));
    float gloss=pow(max(dot(n,halfway),0.),46.)*.55*paint.a;
    float direct=lit*fall*clear;
    // What the lit boards give back to the rest of them.
    float around=(.045*exp(-r/(uLamp.z*1.5))+.01*inLight)*rel.a;
    lamp=(lin*(direct*5.4+around)+vec3(gloss*fall*clear*.8))*uTint*uLamp.w*mix(.75,1.,rel.a);
    lamp*=quiet;
  }
  // The day behind him falls on the picture's own wood and dies towards the title.
  float ramp=uDay.w>.5?smoothstep(.0,.33,q.x):smoothstep(0.,.35,q.x);
  if(q.y>1.||q.y>uCloses)ramp*=1.-smoothstep(uCloses-.02,uCloses+.16,q.y);
  if(q.x>.69)ramp=max(ramp,0.)*mix(1.,.55,uDay.w);
  float day=ramp*foot;
  // With the lamp gone only the edge of the split still gets some.
  float rim=exp(min(hole,0.)/(9.*uUnit+3.))*.5;
  float dayNow=uDay.x>=.999?1.:mix(rim,1.,uDay.x);
  if(uDay.z>.5){
    float top=smoothstep(8.,72.,p.y);
    dayNow*=mix(.2,.5,top)*mix(.75,1.,smoothstep(0.,-26.,hole));
  }
  vec3 seen=paint.rgb;
  if(hole>0.&&uDay.y<.5)seen=texture(uPhoto,q).rgb;
  vec3 ground=mix(uBase,seen,day*(hole>0.?1.:dayNow));
  vec3 glow=1.-exp(-lamp*foot);
  vec3 sum=1.-(1.-pow(ground,vec3(2.2)))*(1.-glow);
  vec3 c=pow(sum,vec3(1./2.2));
  // Against bands in the dark.
  c+=(h1(gl_FragCoord.xy)-.5)/200.;
  float a=uDay.y>.5?1.-smoothstep(-1.2,.8,hole):1.;
  a*=1.-smoothstep(uSize.y-34.*uDay.z,uSize.y,p.y+.001)*uDay.z;
  o=vec4(clamp(c,0.,1.)*a,a);
}`;

export const MOTE_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aMote;
uniform vec2 uSize;
uniform float uDpr;
uniform vec4 uLamp;
uniform vec3 uTint;
flat out vec3 vC;
void main(){
  vec2 d=aMote.xy-uLamp.xy;
  float r2=dot(d,d)+uLamp.z*uLamp.z*.3;
  float below=smoothstep(-20.,16.,d.y);
  vC=uTint*uLamp.w*min(1.,uLamp.z*uLamp.z*1.5/r2)*below*aMote.w*1.25;
  float s=max(aMote.z*uDpr*2.,1.6);
  gl_PointSize=s;
  gl_Position=vec4(aMote.x/uSize.x*2.-1.,1.-aMote.y/uSize.y*2.,0,1);
}`;
export const MOTE_FRAG = `#version 300 es
precision mediump float;
flat in vec3 vC;
out vec4 o;
void main(){
  vec2 d=gl_PointCoord*2.-1.;
  o=vec4(vC*max(0.,1.-dot(d,d)),0.);
}`;
