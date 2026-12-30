/** Two pictures made once and used at every size: the grain of the leather, and the marks years of use leave. Both repeat. */
import { HEAD } from "./glsl";

export const GRAIN = 1024;

const TILED = `
// Always 0, but the compiler does not know: a loop that begins with it is not unrolled (2.2 s on Windows, 0.3 s like this).
#define ZERO int(min(uWhich,0.))
float h1(vec2 p,float n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h2(vec2 p,float n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i,n),h1(i+vec2(1,0),n),f.x),mix(h1(i+vec2(0,1),n),h1(i+vec2(1,1),n),f.x),f.y);}
float tiled(vec2 u,float n){float s=0.,a=.5;for(int i=ZERO;i<5;i++){s+=a*vn(u*n+float(i)*5.,n);n*=2.;a*=.5;}return s;}
/** Distance to the border between two pebbles. */
float pebble(vec2 u,float n){vec2 p=u*n,i=floor(p),f=fract(p);float a=9.,b=9.;
  for(int y=ZERO-1;y<=1;y++)for(int x=ZERO-1;x<=1;x++){vec2 g=vec2(x,y),r=g+h2(i+g,n)*.86+.07-f;float d=length(r);if(d<a){b=a;a=d;}else b=min(b,d);}
  return b-a;}
`;

export const BAKE_FRAGMENT = `${HEAD}
uniform float uWhich;out vec4 o;${TILED}
float hide(vec2 u){
  vec2 w=vec2(tiled(u,9.),tiled(u+.37,9.))-.5;
  vec2 q=u+w*.012;
  float a=0.,b=0.;
  for(int i=ZERO;i<2;i++){float d=S(0.,.5,pebble(i==0?q+w*.02:q+.31,i==0?88.:190.));if(i==0)a=d;else b=d;}
  a=mix(a,b,S(.42,.62,tiled(u+.7,7.)));
  float fold=abs(tiled(u+w*.05,5.)-.5);
  return a*.40+b*.18+.34*S(0.,.045,fold)+.34*tiled(u,16.);
}
void main(){
  vec2 u=gl_FragCoord.xy/${GRAIN}.;
  if(uWhich<.5){
    float e=1./${GRAIN}.,h=0.;vec2 g=vec2(0.);
    for(int i=ZERO;i<3;i++){float d=hide(u+vec2(i==1?e:0.,i==2?e:0.));if(i==0)h=d;else if(i==1)g.x=d-h;else g.y=d-h;}
    o=vec4(clamp(.5-g*2.6,0.,1.),h/1.3,tiled(u,4.));
    return;
  }
  // Fine hairlines, and a few deep ones.
  float line=0.;
  for(int i=ZERO;i<90;i++){
    vec2 a=h2(vec2(float(i),3.),997.);float t=h1(vec2(float(i),9.),997.)*6.283,l=.03+.16*h1(vec2(float(i),17.),997.);
    vec2 d=fract(u-a+.5)-.5;vec2 k=vec2(cos(t),sin(t));float x=dot(d,k),y=dot(d,vec2(-k.y,k.x))+.035*x*x*(h1(vec2(float(i),23.),997.)-.5)*90.*l;
    float deep=i<12?1.:.45,thin=i<12?.0011:.00062;
    line=max(line,deep*S(thin,thin*.2,abs(y))*S(l,l*.55,abs(x)));
  }
  float rub=tiled(u,6.),mid=tiled(u+.5,17.),dust=S(.82,.97,vn(u*340.,340.))*vn(u*40.,40.);
  o=vec4(line,rub,mid,dust);
}`;
