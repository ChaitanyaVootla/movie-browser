/** The table: old lacquer over walnut, rings of glasses, hairline scratches that catch the light; the still and the case stand in it. */
import { BALL, CAMERA, GAP, HEAD, MEN, NOISE, PHOTO } from "./glsl";
import { CORNER, HX, HZ } from "./shape";

export const TABLE_FRAGMENT = `${HEAD}
uniform sampler2D uMarks,uMirror;
/** Far edge (z); where it grows out of the dark on the left (px, px); how the case is turned (cos, sin). */
uniform vec3 uTop;uniform vec3 uTurn;uniform float uFoot,uDim;
out vec4 o;
${NOISE}${CAMERA}${PHOTO}${GAP}${BALL}
float ring(vec2 p,vec2 c,float r,float a){vec2 d=p-c;float l=length(d),w=.0035+.003*noise(d*30.);float k=atan(d.y,d.x);
  return S(w,w*.3,abs(l-r))*S(.15,.5,noise(vec2(k*2.5+a,a)))*.8+.12*S(r,r-.02,l);}
void main(){
  vec2 p=here();vec3 d=sight(p);
  if(d.y>=0.)discard;
  float t=-EYE.y/d.y;vec3 q=EYE+d*t;
  float far=q.z-uTop.x;
  float px=fwidth(q.z);
  float on=S(0.,px*1.4,far)*S(uTop.y,uTop.z,p.x);
  if(on<=0.)discard;
  vec4 marks=texture(uMarks,q.xz*vec2(.62,.7)+.1),wide=texture(uMarks,q.zx*vec2(.21,.17)+.4);
  // Long grain from the same picture, drawn out.
  vec4 g1=texture(uMarks,vec2(q.x*.10,q.z*1.35)+wide.gb*.03),g2=texture(uMarks,vec2(q.x*.24+.3,q.z*4.1));
  float grain=g1.b*.6+g2.b*.55-.08;
  float pores=S(.5,.72,texture(uMarks,vec2(q.x*.5,q.z*9.)).b);
  vec3 wood=mix(vec3(.030,.0125,.0055),vec3(.115,.052,.021),S(.32,.78,grain));
  wood*=1.-.55*pores;
  float mark=ring(q.xz,vec2(-.83,.36),.085,1.)+ring(q.xz,vec2(-.70,.30),.085,4.)+ring(q.xz,vec2(.86,.32),.09,7.);
  float worn=S(.46,.72,wide.g);
  wood=mix(wood,wood*1.9+.012,.45*worn+.5*mark);

  // The case's own footprint.
  vec2 c=vec2(q.x*uTurn.x+q.z*uTurn.y,-q.x*uTurn.y+q.z*uTurn.x);
  vec2 k=abs(c)-vec2(${HX}-${CORNER},${HZ}-${CORNER});
  float away=length(max(k,0.))+min(max(k.x,k.y),0.)-${CORNER};
  float near=S(-.015,.17,away-uTurn.z*.5);near=.10+.90*near*near;

  vec3 v=-normalize(d),n=normalize(vec3((marks.b-.5)*.035+(g2.b-.5)*.02,1.,(marks.g-.5)*.04+(g1.b-.5)*.05));
  float lamp=glow(q,vec3(0.,1.,0.))*uCore.w*1.5;
  vec3 day=vec3(.62,.66,.70)*uDim*1.25*near;
  vec3 col=wood*(day+GOLD*(lamp+dots(q,.05)*1.4)*3.);
  // Lacquer: what stands behind it, upside down, and the case.
  float gloss=(.82-.5*worn-.3*mark-.25*pores)*(1.-.5*marks.a);
  float fres=.045+.955*pow(1.-max(dot(n,v),0.),5.);
  vec3 r=reflect(-v,n);
  vec3 back=q+r*((${MEN.toFixed(2)}-q.z)/min(r.z,-.05));
  vec2 at=inStill(onPage(back));
  float inside=S(-.02,.1,at.x)*S(1.02,.96,at.x)*S(1.,.9,at.y);
  vec3 env=lin(textureLod(uPhoto,clamp(at,0.,1.),4.4).rgb)*inside*.75+vec3(.010,.009,.008);
  vec2 uv=vec2(p.x,uSize.y-p.y)/uSize;
  float drop=clamp(away*1.6,0.,1.);
  vec4 own=vec4(0.);
  for(int i=0;i<4;i++){float s=(float(i)-1.5)/1.5;own+=textureLod(uMirror,uv+vec2((n.x)*.05,n.z*.06+s*(.004+.016*drop))+vec2(0.,0.),1.+2.6*drop);}
  own*=.25;
  env=mix(env*mix(.25,1.,near),own.rgb/max(own.a,.02),own.a);
  col+=env*fres*gloss;
  // Hairlines light up round the brightest place.
  col+=GOLD*(marks.r*.9+marks.a*.5)*lamp*.55;
  // The far edge is rounded and catches what little light there is.
  col+=S(px*3.5,px*.6,far)*(env*.35+GOLD*lamp*.25);
  col=1.-exp(-col*1.5);
  float foot=S(uSize.y,uSize.y-uFoot,p.y);
  on*=foot;
  o=vec4((srgb(col)+(hash(gl_FragCoord.xy)-.5)*.006)*on,on);
}`;
