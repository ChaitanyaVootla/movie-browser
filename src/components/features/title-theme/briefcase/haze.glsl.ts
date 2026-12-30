/** The light in the air in front of the case: it blooms round the opening, over brass and leather, and pours out in soft folds. Only adds. */
import { CAMERA, GAP, HEAD, NOISE } from "./glsl";

export const HAZE_FRAGMENT = `${HEAD}
uniform float uTime,uOpen,uFoot;uniform vec2 uBall;uniform vec2 uCalm;
out vec4 o;
${NOISE}${CAMERA}${GAP}
float cut(vec2 p,vec2 a,vec2 b,inout float s){vec2 e=b-a,w=p-a;vec2 d=w-e*clamp(dot(w,e)/max(dot(e,e),1e-3),0.,1.);
  bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;return dot(d,d);}
void main(){
  vec2 p=here();
  vec2 a=onPage(uGap[0].xyz),b=onPage(uGap[1].xyz),c=onPage(uGap[2].xyz),d=onPage(uGap[3].xyz);
  float s=1.;float m=min(min(cut(p,a,b,s),cut(p,b,c,s)),min(cut(p,c,d,s),cut(p,d,a,s)));
  float off=max(0.,sqrt(m)*s)/uCam.z;
  float wide=S(.0,.16,uOpen);
  // A lens and an eye both bloom: tight and hot, then wide and faint.
  float bloom=exp(-off*mix(95.,26.,wide))*mix(.30,.50,wide)+exp(-off*mix(22.,6.5,wide))*mix(.07,.20,wide);
  bloom*=S(-.62,-.38,(p.x-uCam.x)/uCam.z)*.35+S(.72,.45,(p.x-uCam.x)/uCam.z)*.65;
  float air=0.;vec3 v=sight(p);
  for(int i=0;i<3;i++){vec3 q=upright(v,.42+.24*float(i));vec3 r=q-uCore.xyz;float l2=dot(r,r);
    vec2 u=vec2(atan(r.x,r.z+.4)*3.2,length(r)*3.-uTime*.22);
    float fold=S(.18,.95,noise(u+float(i)*7.)*.62+noise(u*2.7+vec2(uTime*.07,3.))*.38);
    air+=beam(q)*fold/(l2*1.5+.16);}
  air*=uBeam.w*.055;
  // Third go: fine rays from every needle hole, turning with the case.
  if(uBall.x>.004){vec2 k=(p-onPage(uCore.xyz))/uCam.z;float l=length(k),w=atan(k.y*2.2,k.x);
    float turn=uBall.y*3.,ray=pow(noise(vec2(w*26.+turn*6.,2.)),7.)*1.5+pow(noise(vec2(w*61.-turn*9.,8.)),9.)*1.6;
    air+=uBall.x*ray*S(.16,.5,l)*exp(-l*2.1)*.62;}
  float calm=S(uCalm.x+150.,uCalm.x-60.,p.x)*S(uCalm.y-34.,uCalm.y+16.,p.y);
  vec3 col=mix(vec3(1.,.42,.075),vec3(1.,.74,.34),S(.12,.75,bloom+air))*(bloom*uCore.w+air)*(1.-.8*calm);
  o=vec4(col*S(uSize.y,uSize.y-uFoot,p.y),0.);
}`;
