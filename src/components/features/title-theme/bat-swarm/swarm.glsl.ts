import { HOLE_STEP } from "./cape";
import { BEAT_ROWS, FOLD_ROWS } from "./mesh";
import { NEAR_Z } from "./world";

/** Shared by all passes: where a pixel is on the hero, the photo's sky there, and how much of it the page shows. */
const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;      // pixels of the target
uniform vec2 uHero;     // the hero in CSS px
uniform vec4 uPic;      // the picture's box: left, top, width, height
uniform vec4 uFade;     // the page's own fades: left edge, its width, bottom edge, its height
uniform vec4 uFlare;    // the night lights up: x, y, reach, amount
uniform vec4 uGlow;     // light behind the swarm in the hand: x, y, reach, amount
uniform vec4 uWords;    // box of the words and buttons: the light stays low there
uniform vec4 uDark;     // wings all round the lens: the gap (x, y, radius), how dark the rest is
uniform sampler2D uSky;
float ramp(float t){ t=clamp(t,0.,1.); return t*t*(3.-2.*t); }
vec2 here(){ return vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y)/uRes*uHero; }
// Where the page hides the picture's left its sky is free to go on: squeezed and tilted away from the dark corner, so no fold shows.
vec3 skyAt(vec2 p, float lod){
  vec2 q=(p-uPic.xy)/uPic.zw;
  float edge=(uFade.x+uFade.y-uPic.x)/uPic.z, o=max(0.,edge-q.x);
  if(edge>0.) q=vec2(q.x+o-o*.42, q.y+o*(.46-q.y*.62));
  return textureLod(uSky,q,lod).rgb;
}
float shown(vec2 p){ return ramp((p.x-uFade.x)/uFade.y)*ramp((uFade.z-p.y)/uFade.w); }
float night(vec2 p){
  if(uDark.w<=0.) return 0.;
  // Its edge is torn: it is wings, not a spotlight.
  vec2 d=(p-uDark.xy)/vec2(uDark.z*1.35,uDark.z);
  float a=atan(d.y,d.x), l=length(d)*(1.+.07*sin(a*3.+1.)+.05*sin(a*7.+2.)+.03*sin(a*16.));
  return uDark.w*smoothstep(.7,1.5,l);
}
float lit(vec2 p){
  float a=uFlare.w*exp(-pow(length((p-uFlare.xy)*vec2(1.,1.25))/uFlare.z,2.));
  float b=uGlow.w*exp(-pow(length(p-uGlow.xy)/uGlow.z,2.)*2.2);
  vec2 d=max(max(uWords.xy-p,p-uWords.zw),0.);
  return clamp(a+b,0.,1.)*(.46+.54*smoothstep(0.,170.,length(d)));
}
`;

/** One bat of many: two rows of the pose table blended, set on its own axes, seen in perspective. */
export const BAT_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aCorner; // table column, side, paint u, paint v
layout(location=1) in float aPart;
layout(location=2) in vec4 iPos;    // x, y, z (towards us), px per half wingspan
layout(location=3) in vec4 iFwd;    // where its nose points, wing beat 0..1
layout(location=4) in vec4 iUp;     // its back, alpha
layout(location=5) in vec4 iFold;   // left wing, right wing, speed px/s, beats per second
uniform highp sampler2D uPoses;
uniform vec2 uHero;
uniform vec3 uView;                 // eye x, y, distance
uniform float uShutter;             // seconds from the middle of the exposure
uniform float uSmear;               // the most a bat is drawn out by it, px
uniform vec2 uDrop;                 // the shadow pass slides them off the light
out vec2 vUv;
out vec3 vN;
flat out vec4 vInfo;                // alpha, depth z, part, how shut the wing is
vec3 unpack(float f){
  float a=floor(f/4096.); vec2 e=vec2(a,f-a*4096.)/4095.*2.-1.;
  vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));
  if(v.z<0.) v.xy=(1.-abs(v.yx))*vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.);
  return normalize(v);
}
void main(){
  int col=int(aCorner.x);
  float side=aCorner.y;
  float f=side>0.?iFold.y:side<0.?iFold.x:min(iFold.x,iFold.y);
  float t=fract(iFwd.w+uShutter*.45*iFold.w)*${BEAT_ROWS}.;
  int r=int(t);
  vec4 a=texelFetch(uPoses,ivec2(col,r%${BEAT_ROWS}),0), b=texelFetch(uPoses,ivec2(col,(r+1)%${BEAT_ROWS}),0);
  vec3 p=mix(a.xyz,b.xyz,fract(t)), n=mix(unpack(a.w),unpack(b.w),fract(t));
  if(f>.001){
    float k=clamp(f,0.,1.)*${FOLD_ROWS - 1}.;
    int s=min(int(k),${FOLD_ROWS - 2});
    a=texelFetch(uPoses,ivec2(col,${BEAT_ROWS}+s),0); b=texelFetch(uPoses,ivec2(col,${BEAT_ROWS + 1}+s),0);
    float w=smoothstep(0.,.3,f);
    p=mix(p,mix(a.xyz,b.xyz,k-float(s)),w); n=mix(n,mix(unpack(a.w),unpack(b.w),k-float(s)),w);
  }
  if(side<0.){ p.x=-p.x; n.x=-n.x; }
  vec3 fwd=normalize(iFwd.xyz), right=normalize(cross(fwd,iUp.xyz)), up=cross(right,fwd);
  vec3 at=iPos.xyz+(right*p.x+fwd*p.y+up*p.z)*iPos.w+fwd*clamp(iFold.z*uShutter,-uSmear,uSmear);
  vN=right*n.x+fwd*n.y+up*n.z;
  vUv=aCorner.zw;
  vInfo=vec4(iUp.w,iPos.z,aPart,f);
  float w=max(.08,(uView.z-at.z)/uView.z);
  vec2 q=(uView.xy+(at.xy-uView.xy)/w+uDrop)/uHero*2.-1.;
  gl_Position=vec4(q.x*w,-q.y*w,1.02*w-.18,w);
}`;

export const BAT_FRAG = `${COMMON}
uniform sampler2D uPaint;
uniform sampler2D uMask;            // red: him, green: the letters, blue: his face
uniform float uAlpha;
uniform float uShadow;              // 1 = the shadow a bat throws on the letters
uniform vec3 uSun;                  // towards the light: right, up a little, behind
in vec2 vUv;
in vec3 vN;
flat in vec4 vInfo;
out vec4 outColor;
void main(){
  vec2 p=here();
  vec3 m=texture(uMask,p/uHero).rgb;
  float a=vInfo.x*uAlpha;
  if(uShadow>.5){ outColor=vec4(vec3(.03,.012,.004)*a*m.g,a*m.g); return; }
  // Behind him, behind the letters, and never on his face.
  a*=1.-max(m.b,max(m.r*smoothstep(40.,-60.,vInfo.y),m.g*step(vInfo.y,-30.)));
  // Out of focus and huge: the letters still glimmer through.
  a*=1.-.55*m.g*step(${NEAR_Z}.,vInfo.y);
  if(a<.004) discard;
  vec3 t=texture(uPaint,vUv).rgb;
  vec3 n=normalize(vN);
  float wing=1.-vInfo.z;
  // An open wing is seen from both sides; a body or a shut wing only from outside (turning those over would speckle the rim).
  if(n.z<0.&&wing*(1.-vInfo.w)>.12) n=-n;
  float bright=max(shown(p),lit(p));
  vec3 sky=pow(skyAt(p,4.),vec3(2.2))*bright;
  float through=t.r*(1.-t.g)*wing;
  // Against the burning sky they are black; in the dark the light from his side picks them out.
  vec3 sun=mix(vec3(1.,.42,.1),vec3(.28,.095,.02),bright);
  float back=max(0.,dot(-n,uSun)), front=max(0.,dot(n,uSun));
  // Skin lit from behind glows brown-orange; bone, arm and body stay black.
  vec3 c=sky*vec3(.42,.17,.06)*through*through*(.05+.55*pow(abs(n.z),3.));
  // Round a sleeping body there is no light behind it.
  c+=sun*through*(1.-.85*vInfo.w*vInfo.w)*(mix(.012,.004,bright)+mix(.4,.22,bright)*back*back)*(.3+.9*t.b*t.r);
  c+=vec3(.0036,.0014,.0007)*(.3+t.b)*(1.-.6*bright)+sun*front*(mix(.014,.006,bright)+mix(.24,.05,bright)*t.b*t.b)*(1.+2.*vInfo.z);
  // In the dark the white letters throw a little light back: enough to see skin, fur and ears.
  c+=vec3(.0075,.0036,.0019)*(1.-bright)*(.15+.85*n.z*n.z)*(.12+t.b*t.b*2.2)*(1.+.9*vInfo.z);
  // The picture burns on their right: it rakes over them and leaves the other side black.
  float rake=max(0.,dot(n,vec3(.95,-.2,-.05))-.3);
  c+=vec3(1.,.36,.08)*(1.-bright)*rake*rake*(.15+.95*t.b*t.b)*1.7;
  // Asleep under the letters there is time to look: the bones stand out under the skin, the light runs down the side of
  // the photo as a thin rim, and the eyes catch it.
  float asleep=vInfo.w*vInfo.w*(1.-.55*bright);
  c*=1.-.45*asleep*wing*(1.-t.g);
  c+=vec3(.075,.032,.012)*asleep*wing*t.g*(.3+.7*max(0.,n.x));
  c+=vec3(.017,.0078,.0036)*asleep*vInfo.z*(.35+t.b*t.b*4.)*(.25+.75*n.z*n.z);
  c+=vec3(1.,.36,.08)*asleep*pow(1.-abs(n.z),2.)*max(0.,n.x)*1.1;
  c+=vec3(1.,.52,.16)*asleep*vInfo.z*step(.5,t.r)*.4;
  // A hot edge on the side of the light.
  float edge=pow(1.-abs(n.z),3.);
  c+=sun*edge*max(0.,dot(normalize(n.xy+1e-4),normalize(uSun.xy)))*(mix(.62,.1,bright)+.45*vInfo.z)*(.3+t.b);
  // Far ones sink into the haze of the sky.
  float haze=min(.05,1.-exp(min(0.,vInfo.y+260.)/3200.));
  c=mix(c,sky*.8,haze)*(1.-.975*uDark.w);
  outColor=vec4(pow(c,vec3(1./2.2))*a,a);
}`;

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export const MAX_AWAY = 7;

/** The photo's own changes, under the bats: the sky lights up on the dark side, painted bats leave a hole of sky, his cape falls apart and closes again. */
export const PLATE_FRAG = `${COMMON}
uniform sampler2D uCape;            // red: his cape's shape, green: when this piece leaves (0..1), blue: folds of the whole cape, alpha: a painted bat's own cells
uniform sampler2D uBehind;          // the photo without those bats
uniform sampler2D uMask;            // red: him, green: the letters
uniform float uAway[${MAX_AWAY}];     // painted bats that have flown: 1
uniform float uChanged;
uniform vec2 uGone;                 // the cape: share that has left, share that is whole again
uniform vec3 uBase;
uniform float uTime;
out vec4 outColor;
float hash(vec2 p){ p=fract(p*vec2(.1031,.103)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){
  vec2 p=here(), q=(p-uPic.xy)/uPic.zw;
  float vis=shown(p), more=max(0.,lit(p)-vis);
  float grain=(hash(floor(gl_FragCoord.xy*.7)+fract(uTime)*61.)-.5)*.07;
  vec3 sky=skyAt(p,0.);
  sky*=1.+grain;
  vec2 on=texture(uMask,p/uHero).rg;
  vec4 c=vec4(0.);
  // Lighting up only adds light: what stands on it (the title, the words) stays. Less of it is redder, as through dust.
  // Where it is strongest it burns: the clouds go to gold.
  float hot=uFlare.w*exp(-pow(length((p-uFlare.xy)*vec2(1.,1.3))/(uFlare.z*.42),2.))*lit(p);
  // A little of it lies on the picture as well: no dark valley between the two.
  c.rgb=min(sky*(mix(vec3(1.3,.86,.5),vec3(1.4,1.3,1.1),more)*more+vec3(1.9,1.3,.6)*hot*(more+.3*vis)),1.)*ramp((uFade.z+24.-p.y)/(uFade.w*.8))*(1.-on.r);
  if(uChanged>.5&&q.x>0.&&q.x<1.&&q.y<1.){
    // The four nearest cells, each in or out, blended: a clean edge from a hard list.
    vec2 g=q*vec2(textureSize(uCape,0))-.5, f=fract(g);
    ivec2 b=ivec2(floor(g)), most=textureSize(uCape,0)-1;
    float open=0., whole=0., fold=0., bats=0.;
    for(int i=0;i<4;i++){
      ivec2 o=ivec2(i&1,i>>1);
      vec4 cape=texelFetch(uCape,clamp(b+o,ivec2(0),most),0);
      float w=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y);
      int bat=int(cape.a*255./${HOLE_STEP}.+.5)-1;
      open+=w*cape.r*step(cape.g,uGone.x);
      if(bat>=0) bats+=w*uAway[bat];
      whole+=w*cape.r*step(1.-cape.g,uGone.y);
      fold+=w*cape.b;
    }
    // Not over the letters, and not where the page has faded the picture out anyway.
    float k=max(max(open,whole),bats), here=ramp(vis*7.)*(1.-on.g);
    vec3 back=mix(textureLod(uBehind,q,0.).rgb*(1.+grain),sky,open/max(k,.001));
    vec3 cloth=mix(uBase*.45,vec3(.42,.19,.06),fold*fold*vis);
    vec3 show=mix(mix(uBase,back,vis),cloth,whole/max(k,.001));
    // The flare falls on what shows through as on the picture round it, not on the cloth.
    c=vec4(show*k*here+c.rgb*(1.-whole),k*here);
  }
  float d=night(p);
  outColor=vec4(c.rgb*(1.-d),c.a+(1.-c.a)*d);
}`;

/** The bats near the lens, drawn small and spread wide: out of focus. */
export const BLUR_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSoft;
uniform vec2 uRes;
uniform vec2 uStep;
out vec4 outColor;
void main(){
  vec2 q=gl_FragCoord.xy/uRes;
  vec4 c=texture(uSoft,q)*.16;
  for(int i=0;i<8;i++){
    float a=float(i)*.7854;
    vec2 d=vec2(cos(a),sin(a))*uStep;
    c+=texture(uSoft,q+d)*.065+texture(uSoft,q+d*.5)*.04;
  }
  outColor=c;
}`;
