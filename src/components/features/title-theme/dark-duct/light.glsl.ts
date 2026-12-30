/** One look into the dark: the still and our ducts under the same torch, the corridor's cold light and one amber lamp. */
import { BREATH } from "./breath.glsl";
import { HALL, HEAD, TORCH } from "./space.glsl";

export const MAX_ROWS = 7;

export const LIGHT_FRAG = `${HEAD}${HALL}${TORCH}${BREATH}
uniform sampler2D uFace; uniform sampler2D uSkin; uniform sampler2D uMore; uniform sampler2D uStill; uniform sampler2D uHaze; uniform sampler2D uHang; uniform sampler2D uSign;
uniform vec4 uPhoto; uniform vec4 uOurs; uniform vec4 uLogo; uniform vec4 uRows[${MAX_ROWS}]; uniform vec4 uLamp; uniform vec4 uFade;
out vec4 o;
vec3 lin(vec3 c){return c*c*(c*.305306+.682171)+c*.0125229;}
vec2 uvOf(vec2 p){return vec2(p.x/uHero.x,1.-p.y/uHero.y);}
// How deep the room is at a place of the picture.
float deep(vec2 p){vec2 u=uvOf(p);vec4 g=textureLod(uFace,u,0.);if(textureLod(uMore,u,0.).y>.5)return g.w;vec3 f;return hall(rayOf(p),f);}
float shadow(vec3 P){float s=1.;
 for(int i=ZERO+1;i<=16;i++){float k=float(i)/16.;k=k*k*.62;vec3 Q=mix(P,uFrom,k);if(Q.z<.12)break;vec2 u=seen(Q);if(u.x<0.||u.y<0.||u.x>uHero.x||u.y>uHero.y)break;
  float m=Q.z-deep(u);s=min(s,1.-smoothstep(.004,.014,m)*smoothstep(.20,.05,m)*(1.-k*.9));}
 // What hangs in front, and the title's own letters.
 float zc=.50;if(P.z>zc+.02){vec2 u=seen(mix(P,uFrom,(P.z-zc)/(P.z-uFrom.z)));vec2 e=vec2(1.6,0);float a=textureLod(uHang,uvOf(u),0.).x*.4+.15*(textureLod(uHang,uvOf(u+e),0.).x+textureLod(uHang,uvOf(u-e),0.).x+textureLod(uHang,uvOf(u+e.yx),0.).x+textureLod(uHang,uvOf(u-e.yx),0.).x);s*=1.-.93*a;}
 vec2 l=(seen(mix(P,uFrom,.055))-uLogo.xy)/uLogo.zw;if(l.x>-.05&&l.x<1.05&&l.y>-.2&&l.y<1.2)s*=1.-.9*textureLod(uSign,l,1.2).a;
 return mix(.16,1.,s);}
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
vec3 gleam(vec3 n,vec3 v,vec3 l,float polish,vec3 f0){vec3 h=normalize(v+l);float a=max(.045,(1.-polish)*(1.-polish));return min(ggx(max(dot(n,h),0.),a),30.)*(f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.))*.25;}
void main(){vec2 p=vec2(gl_FragCoord.x,uHero.y*uView.w-gl_FragCoord.y)/uView.w,uv=uvOf(p);ivec2 at=ivec2(gl_FragCoord.xy);
 vec4 face=texelFetch(uFace,at,0),skin=texelFetch(uSkin,at,0),more=texelFetch(uMore,at,0);float ours=more.y;
 vec3 d=rayOf(p),wall;float z=hall(d,wall);vec3 v=-normalize(d);
 float cold=uBeam.w;
 // The still.
 vec2 q=(p-uPhoto.xy)/uPhoto.zw;vec3 c=vec3(0);
 float inside=smoothstep(uOurs.x,uOurs.y,p.x)*(1.-smoothstep(uOurs.z-uOurs.w,uOurs.z,p.y))*step(q.x,1.);
 float hit=0.,sh=1.;vec3 P=d*z;
 vec3 away=vec3((p-uView.xy)/uPhoto.zw,0);float reach=length(away.xy*vec2(1.,.8));
 if(ours<.995&&inside>.0){vec3 raw=texture(uStill,q).rgb,still=lin(raw);vec2 e=vec2(1.6)/uPhoto.zw;
  float l=dot(textureLod(uStill,q-vec2(e.x,0),1.).rgb,vec3(.33)),r=dot(textureLod(uStill,q+vec2(e.x,0),1.).rgb,vec3(.33)),u=dot(textureLod(uStill,q-vec2(0,e.y),1.).rgb,vec3(.33)),b=dot(textureLod(uStill,q+vec2(0,e.y),1.).rgb,vec3(.33));
  vec3 n=normalize(wall+vec3(l-r,b-u,0)*2.6);hit=torch(P);if(hit>.003)sh=shadow(P-d*.004);vec3 to=normalize(uFrom-P);
  float dark=mix(.92,.13,smoothstep(.05,.50,reach));
  c=still*dark*mix(vec3(.80,.97,1.13),vec3(1),.35)*cold;
  c+=still*WARM*hit*sh*(1.7+2.6*max(dot(n,to),0.))*1.25+(still*2.+.012)*WARM*hit*sh*gleam(n,v,to,.62,vec3(.35))*1.1;
  // The lamp under the ceiling, and what stands round it.
  float yellow=smoothstep(.10,.34,raw.r-raw.b)*smoothstep(46.,14.,length((p-uLamp.xy)/uPhoto.z*960.));
  float near=exp(-length((p-uLamp.xy)/uPhoto.z*960.)/52.);
  c+=AMBER*uLamp.z*(yellow*still*9.+still*near*5.);c*=inside;
  // Behind our frame it is darker.
  c*=mix(.22,1.,smoothstep(uOurs.y+uPhoto.z*.045,uOurs.y+uPhoto.z*.19,p.x));}
 if(ours>.004){vec3 n=face.xyz,P2=d*face.w,to=normalize(uFrom-P2);float t=torch(P2),s2=t>.003?shadow(P2+n*.004):1.;float metal=more.z,polish=skin.a,ao=more.x;
  vec3 a=skin.rgb,f0=mix(vec3(.045),a*1.6+.12,metal);
  vec3 e=a*(1.-metal*.7)*WARM*t*s2*max(dot(n,to),0.)*3.4+WARM*t*s2*gleam(n,v,to,polish,f0)*max(dot(n,to),0.)*7.;
  // The corridor's light: from above, down its whole length, and mirrored in whatever is wet.
  vec3 k=normalize(vec3(.62,.66,.42));float far=mix(.10,1.,smoothstep(-1.02,-.18,away.x));
  e+=COLD*cold*far*(a*max(dot(n,k),0.)*.62+gleam(n,v,k,polish*.86,f0)*max(dot(n,k),0.)*.62)*mix(ao,1.,.2);
  vec3 m=reflect(-v,n);float glow=pow(max(dot(m,normalize(vec3(.16,.06,1.))),0.),mix(3.,16.,polish));
  e+=COLD*cold*far*glow*(f0+(1.-f0)*pow(1.-max(dot(n,v),0.),5.))*.34*ao*polish;e+=COLD*cold*a*far*.05*ao;
  e*=mix(.35,1.,ao);c=mix(c,e,ours);}
 vec4 haze=texture(uHaze,uv);c=c*(1.-haze.a)+haze.rgb;
 c+=AMBER*uLamp.z*.075*exp(-length((p-uLamp.xy)/uPhoto.z*960.)/34.);
 // Breath on the glass: takes the far light, and the corridor stands behind it as a soft shape.
 float f0=film(p);if(f0>.002){float clear=0.,bead=0.;for(int i=ZERO;i<3;i++){float hd;clear=max(clear,runner(p,i,hd));bead=max(bead,hd);}
  // Single drops: mostly dust, now and then one that can be seen; no two alike and never in rows.
  float grain=hash21(floor(p*uView.w*.8)),spark=0.;
  for(int k=ZERO;k<2;k++){float cell=k==0?4.1:9.7;vec2 g=mat2(.83,.56,-.56,.83)*p/cell+float(k)*13.;vec2 i=floor(g),h=hash22(i+float(k)*31.);vec2 e=fract(g)-.5-(h-.5)*.72;float R=.07+.17*h.y*h.y;float on=step(k==0?.55:.80,hash21(i+3.3));
   spark=max(spark,on*smoothstep(R,R*.35,length(e))*(k==0?.30:.55)*(.4+.6*smoothstep(R,-R,e.y+e.x*.5)));}
  vec3 through=lin(textureLod(uStill,clamp(q,0.,1.),5.5).rgb)*step(0.,q.x);float side=smoothstep(1.3,-.5,length((p-uView.xy)/uPhoto.zw*vec2(1.5,1.1)));
  vec3 fog=COLD*(.034+.150*side)*(.78+.3*fbm(p*.02))+through*1.2;fog*=.90+.20*grain;fog+=COLD*spark*(.05+.22*side)*f0;
  float a=f0*.93*(1.-.88*clear);c=mix(c,fog,a);c+=COLD*bead*f0*.16*step(.0,uBreathGo.w);}
 // Words stay readable: whatever is lit behind them keeps low.
 float quiet=0.;for(int i=ZERO;i<${MAX_ROWS};i++){vec4 w=uRows[i];vec2 g=abs(p-w.xy)-w.zw;quiet=max(quiet,smoothstep(26.,0.,length(max(g,0.))));}
 float bright=dot(c,vec3(.3,.55,.15));c*=mix(1.,.06/max(.06,bright),quiet*.82);
 vec3 lo=min(c,vec3(.55)),hi=max(c-.55,0.);c=lo+.45*(1.-exp(-hi/.45));
 c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
 c+=(hash21(gl_FragCoord.xy)-.5)/255.;
 float a=(1.-smoothstep(uFade.x,uFade.y,p.y))*smoothstep(uFade.z,uFade.w,p.y+.001);
 o=vec4(max(c,0.)*a,a);}`;
