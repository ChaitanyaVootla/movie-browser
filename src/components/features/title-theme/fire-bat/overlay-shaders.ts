/** What burns in front of the page: flare, trail, sparks, and their light on the letters. */

/** One soft source of heat: a quad per instance, written into the motion or into the heat. */
export const POUR_VERT = `#version 300 es
precision highp float;
in vec4 aBlob,aHeat,aPush;uniform vec2 uSize;uniform float uWhat;out vec2 vP;out vec4 vC;
void main(){
 vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=c;
 vec2 p=(aBlob.xy+c*aBlob.zw)/uSize;
 vC=uWhat<.5?vec4(aPush.xy,0,aPush.z):vec4(aHeat.xyz,1);
 gl_Position=vec4(p*2.-1.,0,1);
}`;
export const POUR_FRAG = `#version 300 es
precision highp float;in vec2 vP;in vec4 vC;uniform float uWhat;out vec4 o;
void main(){float f=1.-dot(vP,vP);if(f<=0.)discard;f*=f*(3.-2.*f);o=uWhat<.5?vec4(vC.xy,0,vC.w*f):vec4(vC.rgb*f,1);}`;

/** The colours of burning fuel by heat, and of the flare's strontium red. Linear light, meant for \`film\`. */
export const FIRE = `
vec3 fuel(float h){return vec3(1.5,.3,.03)*smoothstep(.05,.42,h)+vec3(1.3,.78,.12)*smoothstep(.3,.78,h)+vec3(1.2,1.25,.8)*smoothstep(.68,1.2,h);}
vec3 flareRed(float h){return vec3(1.6,.13,.17)*smoothstep(.02,.34,h)+vec3(1.5,.75,.8)*smoothstep(.34,.72,h)+vec3(1.8,2.,1.9)*smoothstep(.62,.98,h);}
vec3 film(vec3 c){return 1.-exp(-c);}
`;

export const SHOW_FRAG = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uHeat,uNoise,uInk,uTrail;
uniform vec2 uRes,uSize;uniform vec4 uInkBox,uTrailBox,uFlare,uBat,uPose;uniform vec2 uBody;uniform float uTime,uGlow,uFlash;out vec4 o;
${FIRE}
const vec3 WARM=vec3(1.,.47,.13),PINK=vec3(1.,.13,.17);
vec4 box(sampler2D t,vec2 p,vec4 b){vec2 q=(p-b.xy)/b.zw;return b.z<1.||q.x<0.||q.y<0.||q.x>1.||q.y>1.?vec4(0):texture(t,q);}
void main(){
 vec2 uv=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes,p=uv*uSize;
 vec4 far=textureLod(uHeat,uv,4.6)+.55*textureLod(uHeat,uv,6.);
 vec3 col=vec3(0);float a=0.;
 // The flare's own light: hard at the tip, wide and soft around.
 float d=distance(p,uFlare.xy);
 float halo=uFlare.z*(.5*exp(-d/13.)+.24*exp(-d/42.)+.085*exp(-d/125.));
 vec3 light=WARM*max(far.r-far.b,0.)*3.4+PINK*(far.b*2.4+halo*4.2);
 float bat=uBat.z/(1.+pow(distance(p,uBat.xy)/uBat.w,2.));
 light+=WARM*bat*1.25;
 if(uGlow>.001||far.r>.0004||far.g>.004||uFlare.z>.001){
  vec4 t=box(uTrail,p,uTrailBox);
  // Wet fuel: nearly black, seen by what shines in it.
  a=t.r*.55;
  col=t.g*(vec3(.12,.15,.2)+film(light*2.6)*.95);
  // Not where the flare itself lies on them.
  vec2 e0=vec2(cos(uPose.z),sin(uPose.z)),q0=p-uPose.xy;
  vec2 b0=abs(vec2(dot(q0,e0),dot(q0,vec2(-e0.y,e0.x))))-uBody*.5;
  float bare=1.-uPose.w*(1.-smoothstep(-.6,.9,max(b0.x,b0.y)));
  float ink=box(uInk,p,uInkBox).a*bare;
  if(ink>.01){
   // Light on the letters: where it comes from is where it grows.
   vec2 e=vec2(16.)/uSize;
   float below=textureLod(uHeat,uv+vec2(0,e.y),4.).r-textureLod(uHeat,uv-vec2(0,e.y),4.).r;
   float under=box(uInk,p+vec2(0,2.2),uInkBox).a;
   float edge=clamp(ink-under,0.,1.)*clamp(below*9.,0.,1.);
   float s=1.-exp(-1.5*max(light.r,0.));
   vec3 lit=mix(light/max(light.r,.001),vec3(1.,.93,.78),.32+.3*s)*(.86+.14*s);
   lit+=edge*vec3(.5,.35,.1);
   float keep=ink*s*.86;
   col=mix(col,lit,keep);a=mix(a,1.,keep);
  }
  // Smoke, lit from where the fire is.
  vec2 n=texture(uNoise,p/170.+vec2(.013,.05)*uTime).rg-.5;
  vec4 soft=texture(uHeat,uv+n*16./uSize);
  float fog=1.-exp(-1.15*soft.g*(.75+1.1*(texture(uNoise,p/64.+vec2(-.02,.11)*uTime).b-.2)));
  fog*=.42;
  col=mix(col,vec3(.05,.052,.06)+film(light*1.5)*.62,fog);a=mix(a,1.,fog*.8);
  // Flames: the coarse gas, frayed by a finer one that runs up through it.
  vec2 w=(texture(uNoise,p/72.+vec2(0,uTime*1.15)).rg-.5)*vec2(9.,12.)+(texture(uNoise,p/25.+vec2(.37,uTime*2.6)).ba-.5)*vec2(4.5,8.);
  vec4 h=texture(uHeat,uv+w*min(1.,soft.r*4.+.25)/uSize);
  float grain=texture(uNoise,p/vec2(19.,44.)+vec2(.1,uTime*2.2)).r;
  float own=max(h.r-h.b,0.)*(.66+.72*grain),red=h.b*(.8+.4*grain);
  vec3 f=fuel(own)*1.25+flareRed(red)*1.3;
  float cover=max(smoothstep(.1,.6,own)*.82,smoothstep(.2,.8,red)*.7);
  col=col*(1.-cover)+film(f);a=a*(1.-cover)+cover;
 }
 // The air itself glows a little.
 col+=film(PINK*halo*.8+WARM*max(far.r-far.b,0.)*.75+vec3(1.,.42,.12)*uFlash*.16/(1.+pow(distance(p,uBat.xy)/(uBat.w*.9),2.)))*(1.-a*.6);
 col+=(texture(uNoise,p/61.).a-.5)*.012*step(.004,col.r);
 o=vec4(max(col,0.),clamp(a,0.,1.));
}`;

/** The flare: a waxed red paper tube with a black cap, burnt open at the other end. A round body from two numbers per pixel. */
export const BODY_VERT = `#version 300 es
precision highp float;uniform vec2 uSize;uniform vec4 uPose;uniform vec2 uBody;out vec2 vQ;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=c*(uBody*.5*vec2(1.12,1.)+vec2(2.,uBody.y*.4));
 vec2 a=vec2(cos(uPose.z),sin(uPose.z));vec2 p=uPose.xy+a*vQ.x+vec2(-a.y,a.x)*vQ.y;p/=uSize;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);}`;
export const BODY_FRAG = `#version 300 es
precision highp float;precision highp sampler2D;
in vec2 vQ;uniform sampler2D uNoise;uniform vec4 uPose;uniform vec2 uBody;uniform float uPower,uTurn,uAlpha,uAa,uTime;uniform vec3 uFire;out vec4 o;
void main(){
 float L=uBody.x,R=uBody.y*.5;
 float s=vQ.x/L+.5;
 // The cap is a little thicker, the paper is not quite straight.
 float cap=1.-smoothstep(.150,.156,s);
 float wob=(texture(uNoise,vec2(s*.7,.31)).r-.5)*.09;
 float r=R*(1.+cap*.13-.06*smoothstep(.93,1.,s)+wob*(1.-cap));
 float v=vQ.y/r;
 float side=sqrt(max(0.,1.-v*v));
 // Seen a little from the front: the ends are ellipses.
 float x=vQ.x/L+side*R*.34/L;
 float ends=min(vQ.x+L*.5+side*R*.34,L*.5-vQ.x+side*R*.3);
 float cover=smoothstep(-.5,.5,(1.-abs(v))*r*uAa)*smoothstep(-.5,.5,ends*uAa);
 if(cover<=0.)discard;
 float ang=asin(clamp(v,-1.,1.))/3.1416+uTurn;
 vec4 n=texture(uNoise,vec2(x*1.9,ang*.9)),m=texture(uNoise,vec2(x*.5+.3,ang*.35));
 vec3 paper=vec3(.5,.036,.03)*(.62+.75*n.r);
 // The spiral seam, a worn printed band, dirt from a coat pocket.
 float seam=abs(fract(x*2.1+ang*1.)-.5);
 paper*=1.-.42*smoothstep(.028,.0,seam);
 float band=smoothstep(.235,.24,x)*smoothstep(.335,.33,x);
 paper=mix(paper,vec3(.42,.36,.29)*(.5+.6*n.g),band*smoothstep(.36,.5,m.b+.14)*.62);
 paper*=mix(1.,.5,smoothstep(.55,.75,m.g+.1*n.b));
 vec3 black=vec3(.02,.02,.022)*(.7+.8*n.b)*(1.-.45*step(.5,fract(ang*11.))*step(.03,x)*step(x,.12));
 float char_=smoothstep(.80,.93,x+.09*(n.g-.5));
 vec3 alb=mix(mix(paper,black,cap),vec3(.012,.01,.01),char_);
 alb*=1.-.6*smoothstep(.012,.0,abs(x-.156));
 float up=-v;
 vec3 nn=vec3(0,up,side);
 // Night from above, its own fire from the front end, the big one from the picture.
 float near=1./(1.+pow((1.02-x)*L/(R*5.),2.));
 float rake=clamp(.35+.65*side,0.,1.);
 vec3 c=alb*(vec3(.36,.46,.66)*(.22+.78*pow(max(0.,dot(nn,normalize(vec3(0,.8,.6)))),1.6))*3.1);
 c+=alb*uPower*near*rake*vec3(10.,3.2,3.4);
 c+=(alb+.02)*uFire*(.25+.75*max(0.,-up*.7+side*.5));
 // Wax: a dull streak along the top.
 float wax=pow(max(0.,dot(nn,normalize(vec3(0,.62,.78)))),26.)*(.45+.9*n.r);
 c+=wax*(vec3(.17,.2,.26)+uPower*near*vec3(.5,.12,.14)+uFire*.05)*(1.-char_*.8);
 // Slag at the mouth, white hot inside.
 float mouth=smoothstep(.955,1.0,x+.03*(n.b-.5));
 c=mix(c,vec3(1.9,.62,.5)*(.6+n.g),mouth*uPower*.9);
 c+=vec3(1.6,.22,.1)*uPower*smoothstep(.88,.97,x)*smoothstep(.45,.75,n.b);
 o=vec4(1.-exp(-c*1.7),1.)*cover*uAlpha;
}`;

/** Sparks, embers, drops, flakes: short streaks along their way. */
export const DOT_VERT = `#version 300 es
precision highp float;in vec4 aAt,aTint;uniform vec2 uSize;out vec2 vP;out vec3 vC;out float vL;
void main(){
 vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
 float len=length(aAt.zw);vec2 d=len>.01?aAt.zw/len:vec2(1,0);
 float r=aTint.w;vL=len*.5/r;
 vP=vec2(c.x*(1.+vL),c.y);vC=aTint.rgb;
 vec2 p=(aAt.xy+d*vP.x*r+vec2(-d.y,d.x)*c.y*r)/uSize;
 gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);
}`;
export const DOT_FRAG = `#version 300 es
precision highp float;in vec2 vP;in vec3 vC;in float vL;out vec4 o;
void main(){vec2 q=vec2(max(abs(vP.x)-vL,0.),vP.y);float f=max(0.,1.-dot(q,q));o=vec4(vC*f*f,0);}`;
