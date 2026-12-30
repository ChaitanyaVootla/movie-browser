/** The metal: cast and beaten gold that has lain in the sea, and the sea it mirrors. */
import { FRAG, VERT } from "../ring-mail/gl";
import { SEA } from "./sea.glsl";

/** A small picture of everything round it, drawn anew each frame: that is what gold is made of. Up is up here, z to us. */
export const ROUND_FRAG = `${FRAG}
uniform vec2 uPixels; uniform float uSea,uCharge;
void main(){
  vec2 u=gl_FragCoord.xy/uPixels; float a=(u.x-.5)*6.28318,b=u.y*3.14159; vec3 d=vec3(sin(a)*sin(b),cos(b),cos(a)*sin(b));
  // Behind it the still's own sea, before it the dark one we are in.
  vec3 back=textureLod(uStill,vec2(.40+.30*d.x,.40-.34*d.y),4.5).rgb,front=vec3(.006,.020,.026)*(1.+1.4*d.y); vec3 c=mix(front,back*1.5,smoothstep(.25,-.55,d.z));
  c=mix(c,vec3(.005,.005,.004),smoothstep(.05,-.70,d.y)*.94); c+=vec3(.16,.095,.035)*smoothstep(-.45,-1.,d.y);
  // The bright surface over us, broken by waves.
  vec2 s=d.xz/max(d.y+.25,.2); vec4 w=textureLod(uRelief,s*.16+vec2(uSea*.010,uSea*.006),1.5),w2=textureLod(uRelief,s*.31-vec2(uSea*.013,-uSea*.004),1.); float open=smoothstep(.36,.78,d.y+(w.r-.5)*.42+(w2.r-.5)*.2);
  c+=vec3(1.20,1.16,.98)*open*(.85+2.2*smoothstep(.52,.80,w.r*.55+w2.r*.45));
  // The still's sun: a broad warm light from the right with a hot middle, a dark gap beside it; a cold edge from the left.
  float sun=dot(d,normalize(vec3(.66,.52,.54))); c*=1.-.75*smoothstep(.55,.80,sun)*smoothstep(.96,.85,sun);
  c+=vec3(5.2,4.7,3.7)*smoothstep(.870,.965,sun)+vec3(9.,8.6,7.6)*smoothstep(.978,.995,sun);
  c+=vec3(.30,.80,.95)*exp(-pow((d.x+.88)/.11,2.))*smoothstep(-.7,.3,d.y)*smoothstep(-.5,.3,d.z+.3)*1.5;
  c+=vec3(1.25,.86,.42)*exp(-pow((d.x+.52)/.34,2.))*smoothstep(-.75,.45,d.y)*smoothstep(-.2,.5,d.z)*(.55+.9*w.g);
  c+=vec3(2.2,1.7,.9)*exp(-pow((d.x+.30)/.07,2.))*smoothstep(-.35,.25,d.y)*smoothstep(.75,.35,d.y)*smoothstep(.2,.6,d.z)*.8+vec3(2.6,1.9,.9)*uCharge*exp(-pow((d.y-.35)/.22,2.));
  outColor=vec4(sqrt(c/14.),1.);
}`;

export const GOLD_VERT = `${VERT}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aNormal; layout(location=2) in vec2 aUv; layout(location=3) in vec3 aLook;
uniform vec4 uEye; uniform vec3 uTurnX,uTurnY,uTurnZ,uHome; uniform float uUnit;
centroid out vec3 vAt,vN,vLook; centroid out vec2 vUv; centroid out vec3 vOwn;
void main(){
  mat3 m=mat3(uTurnX,uTurnY,uTurnZ); vec3 P=uHome+m*aAt*uUnit; vAt=P; vN=m*aNormal; vUv=aUv; vLook=aLook; vOwn=aAt;
  float k=uEye.z/max(uEye.z-P.z,60.); vec2 a=uEye.xy+(P.xy-uEye.xy)*k,r=(a-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(r.x,-r.y,clamp(-P.z/2600.,-.98,.98),1.);
}`;

export const GOLD_FRAG = `${FRAG}${SEA}
uniform float uUnit; uniform sampler2D uRound; uniform vec4 uRun; // light that runs along it: where, how much; at the points; everywhere
centroid in vec3 vAt,vN,vLook; centroid in vec2 vUv; centroid in vec3 vOwn;
vec3 roundAt(vec3 d,float rough){d.y=-d.y; vec3 c=textureLod(uRound,vec2(atan(d.x,d.z)/6.28318+.5,acos(clamp(d.y,-1.,1.))/3.14159),rough*6.5).rgb;return c*c*14.;}
void main(){
  vec2 p=here(); vec3 V=normalize(vec3(uEye.xy,uEye.z)-vAt),N=normalize(vN);
  vec3 dx=dFdx(vAt),dy=dFdy(vAt); vec2 ux=dFdx(vUv),uy=dFdy(vUv); float s=sign(ux.x*uy.y-ux.y*uy.x); vec3 T=normalize((dx*uy.y-dy*ux.y)*s+1e-6),B=normalize((dy*ux.x-dx*uy.x)*s+1e-6);
  float wire=step(.5,vLook.z),edge=smoothstep(.05,.30,vLook.y),groove=smoothstep(.03,.24,-vLook.y),open=vLook.x;
  // Dents of the hammer, pits of the casting, scratches that run along it.
  vec4 dent=texture(uRelief,vUv*vec2(2.6,2.9)+.13),pit=texture(uRelief,vUv*vec2(11.,12.)),line=texture(uRelief,vUv*vec2(1.7,34.)),big=texture(uRelief,vOwn.xy*vec2(.9,.55)+vOwn.z*.7+.4);
  vec2 slope=(texture(uRelief,vUv*vec2(.85,1.1)+.37).gb*2.-1.)*.30+(dent.gb*2.-1.)*.20+(pit.gb*2.-1.)*.11*(.3+pit.r)+vec2(0.,line.b*2.-1.)*.16; slope=mix(slope,vec2(sin(vUv.y*620.+vUv.x*190.)*.5,0.)+(pit.gb*2.-1.)*.25,wire);
  N=normalize(N-(T*slope.x+B*slope.y)*mix(1.,.55,edge)); if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
  float nv=max(dot(N,V),.03),lip=mix(.30,1.,smoothstep(.02,.24,dot(normalize(vN),V))),dirt=clamp(groove*.80+(1.-open)*.95+(big.r-.5)*.40+(pit.r-.5)*.30-edge*.75-.10,0.,1.);
  vec3 f0=mix(vec3(1.,.600,.175),vec3(1.,.725,.330),clamp(big.r*.7+edge*.6,0.,1.)); f0=mix(f0,vec3(.30,.185,.095),wire*.86); f0*=mix(1.,.62,smoothstep(.10,.60,dirt));
  float rough=clamp(mix(.27,.17,edge)+(line.r-.5)*.16+(pit.r-.5)*.10+dirt*.30+wire*.12,.10,.8); vec3 dn=fwidth(vN); rough=sqrt(rough*rough+min(dot(dn,dn)*.35,.16));
  float shut=clamp(pow(nv+open,exp2(-9.*rough-1.))-1.+open,0.,1.); vec3 R=reflect(-V,N),F=f0+(1.-f0)*pow(1.-nv,5.)*(1.-rough)*.30;
  vec3 c=roundAt(R,rough)*F*mix(shut,1.,.12)*lip; c+=f0*f0*vec3(.30,.17,.06)*(.10+.25*(1.-shut));
  // Nets of light from above, only where the metal looks up or to the light.
  vec3 sun=normalize(vec3(.50,-.72,.48)),H=normalize(sun+V); float nl=max(dot(N,sun),0.),soft=max(dot(N,sun)*.7+.3,0.),net=nets((vAt.xy+vec2(-vAt.z*.5,vAt.z*.3))/(uUnit*.27),uSea),a=rough*rough,q=max(dot(N,H),0.),D=a*a/(3.14159*pow(q*q*(a*a-1.)+1.,2.));
  c+=f0*vec3(1.10,1.08,.96)*(nl*min(D,8.)*.26*(.2+1.2*net)+soft*(.04+1.9*net))*mix(.3,1.,open);
  // What the sea left in the hollows: brown, green, and here and there white lime.
  float sea=smoothstep(.20,.48,dirt+(pit.r-.5)*.5+(dent.r-.5)*.3),lime=smoothstep(.60,.74,pit.r*.55+big.r*.5)*smoothstep(.22,.50,dirt); vec3 stain=mix(vec3(.030,.016,.006),mix(vec3(.030,.085,.060),vec3(.060,.170,.130),pit.r),smoothstep(.42,.62,big.g+(dent.r-.5)*.4)); stain=mix(stain,vec3(.42,.43,.36),lime);
  vec3 dull=stain*(vec3(.20,.36,.40)*(.5-.5*N.y)*open*1.6+vec3(1.9,1.85,1.6)*nl*(.30+1.3*net)*open); c=mix(c,dull,max(sea*.90,lime*.8));
  // Light that runs in it, brightest in the grooves.
  float run=uRun.y*exp(-pow((vOwn.y-uRun.x)/.24,2.))+uRun.z*exp(-pow(max(0.,.96-vOwn.y)/.30,2.))+uRun.w*.5; c+=f0*vec3(1.7,1.5,1.2)*run*(.09+1.7*groove+1.5*edge+1.1*(1.-nv)*(1.-nv));
  // The water between: its far end is lost in it, and all of it has a breath of blue.
  float deep=1.-exp(-max(-vAt.z,0.)/330.); vec3 haze=hazeAt(p); c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=mix(c,haze*1.05+vec3(.002,.012,.016),clamp(.045+deep*.93,0.,.96));
  vec2 room=roomAt(p); c=mix(haze*.35,c,mix(mix(.26,.13,uPhone),1.,smoothstep(0.,46.,room.x)));
  outColor=show(c,smoothstep(1.,6.,himAt(p)));
}`;
