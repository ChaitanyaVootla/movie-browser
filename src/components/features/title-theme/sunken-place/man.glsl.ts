/**
 * The one who falls: a small figure in the dark, our own, seen only where a cold light from the front touches him. A body of rounded
 * limbs melted together, in a hooded sweatshirt and jeans; arms and legs trail behind the fall and move as if under water.
 */
import { NOISE } from "./gl";

export const MAN_VS = `#version 300 es
precision highp float;
uniform vec2 uSize;uniform vec4 uMan; // middle x, y (layer px), half size px, how much he is there
out vec2 vP;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=vec2(k.x,-k.y)*1.32;vec2 n=(uMan.xy+k*uMan.z)/uSize*2.-1.;gl_Position=vec4(n.x,-n.y,0,1);}`;

export const MAN_FS = `#version 300 es
precision highp float;in vec2 vP;out vec4 o;
uniform vec4 uMan;uniform vec3 uLean;uniform float uTime;
#define ZERO min(int(uTime),0)
${NOISE}
float limb(vec3 p,vec3 a,vec3 b,float r,float q){vec3 d=b-a,w=p-a;float h=clamp(dot(w,d)/dot(d,d),0.,1.);return length(w-d*h)-mix(r,q,h);}
float melt(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float egg(vec3 p,vec3 r){float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
// x: distance, y: what it is (0 cloth, 1 skin, 2 jeans, 3 shoe)
vec2 body(vec3 p){float t=uTime;vec4 s=sin(t*vec4(.9,.8,.7,.75)+vec4(0,1.4,2.6,4.));
 vec3 hip=vec3(0,-.08,0),chest=vec3(.01,.40,-.06);
 float top=melt(limb(p,hip+vec3(0,.05,0),chest,.155,.185),limb(p,vec3(-.15,.47,-.05),vec3(.15,.47,-.05),.105,.105),.12);
 // The hood lies round the neck.
 top=melt(top,limb(p,vec3(-.07,.58,-.08),vec3(.07,.58,-.08),.085,.085),.10);
 vec2 d=vec2(top,0.);float skin=1e3,jeans=limb(p,hip+vec3(0,.03,0),hip+vec3(0,-.06,0),.145,.14),shoe=1e3;
 for(int i=ZERO;i<2;i++){float m=i==0?-1.:1.;float a=i==0?s.x:s.y,b=i==0?s.z:s.w;
  vec3 sh=vec3(m*.20,.49,-.04),el=vec3(m*(.47+.03*b),.60+.05*a+(i==0?.05:-.06),.13),ha=vec3(m*(.66+.05*a),.86+.08*b+(i==0?.0:-.18),.34);
  d.x=melt(d.x,min(limb(p,sh,el,.100,.082),limb(p,el,ha,.082,.066)),.08);
  vec3 out_=normalize(ha-el);skin=min(skin,egg(p-ha-out_*.07,vec3(.048,.062,.040)));
  skin=min(skin,limb(p,ha+out_*.09,ha+out_*.17+vec3(m*.02,0,.02),.020,.012));skin=min(skin,limb(p,ha+out_*.08,ha+out_*.15+vec3(m*.055,-.01,0),.018,.011));skin=min(skin,limb(p,ha+out_*.06,ha+out_*.09+vec3(-m*.055,.01,.03),.018,.012));
  vec3 hp=vec3(m*.085,-.13,0),kn=vec3(m*(.17+.03*a),-.46-.03*b+(i==0?.06:0.),.24+(i==0?.08:0.)),an=vec3(m*(.20+.04*b),-.84+(i==0?.16:0.),.10+.05*a);
  jeans=melt(jeans,min(limb(p,hp,kn,.118,.088),limb(p,kn,an,.088,.076)),.06);
  shoe=min(shoe,limb(p,an+vec3(0,-.055,0),an+vec3(m*.03,-.10,.13),.056,.046));}
 vec3 h=p-vec3(.02,.755,-.02);h.yz=mat2(.94,.34,-.34,.94)*h.yz;
 float head=melt(egg(h,vec3(.098,.128,.112)),egg(h-vec3(0,-.075,.035),vec3(.066,.062,.066)),.05);
 head=min(head,limb(p,vec3(0,.60,-.05),vec3(.015,.68,-.03),.058,.056));skin=min(skin,head);
 // Loose cloth: pulled into folds round the joints.
 float loose=.0075*sin(p.y*31.+p.x*17.+2.*sin(p.z*13.))*sin(p.x*23.-p.y*9.+1.);d.x+=loose;jeans+=loose*.8;
 if(skin<d.x)d=vec2(skin,1.);if(jeans<d.x)d=vec2(jeans,2.);if(shoe<d.x)d=vec2(shoe,3.);return d;}
void main(){float c=cos(uLean.z),s=sin(uLean.z);vec2 q=vec2(c*vP.x-s*vP.y,s*vP.x+c*vP.y);
 float cx=cos(uLean.x),sx=sin(uLean.x),cy=cos(uLean.y),sy=sin(uLean.y);
 mat3 m=mat3(cy,0,-sy,0,1,0,sy,0,cy)*mat3(1,0,0,0,cx,sx,0,-sx,cx);
 vec3 a=m*vec3(q,2.),d=m*vec3(0,0,-1);a.y-=.05;
 float t=.8,near=9.;vec2 h=vec2(1.);
 for(int i=ZERO;i<44;i++){h=body(a+d*t);near=min(near,h.x);if(h.x<.0016||t>3.4)break;t+=h.x*.8;}
 float cover=smoothstep(.008,.0,near);if(cover<.01){o=vec4(0);return;}
 vec3 p=a+d*t;vec2 e=vec2(.004,-.004);
 vec3 n=normalize(e.xyy*body(p+e.xyy).x+e.yyx*body(p+e.yyx).x+e.yxy*body(p+e.yxy).x+e.xxx*body(p+e.xxx).x);
 // Cloth hangs in folds across the limbs.
 if(h.y<.5||(h.y>1.5&&h.y<2.5)){vec3 w=p*vec3(5.,11.,5.)+vec3(0,p.x*5.,3.);float f=noise(w)+.5*noise(w*2.1),g=noise(w+vec3(0,.35,0))+.5*noise(w*2.1+vec3(0,.7,0));n=normalize(n+vec3(0,1.,0)*(f-g)*.85);}
 vec3 light=normalize(m*vec3(-.80,.56,.20)),rim=normalize(m*vec3(.70,.62,-.45)),v=-d;
 float l=max(dot(n,light),0.),r=max(dot(n,rim),0.),side=pow(1.-max(dot(n,v),0.),2.2);
 float open=clamp(body(p+n*.09).x/.09,.15,1.);
 vec3 base=h.y<.5?vec3(.26,.27,.30):h.y<1.5?vec3(.15,.105,.085):h.y<2.5?vec3(.085,.11,.17):vec3(.30);
 // Short dark hair.
 if(h.y>.5&&h.y<1.5&&p.y>.79)base*=.18;
 vec3 cold=vec3(.30,.50,1.);
 vec3 col=base*cold*(l*l*l*1.25*open+.010+side*l*2.6)+vec3(1.,.66,.42)*base*r*side*.8*open+cold*(h.y>.5&&h.y<1.5?.22:.02)*pow(max(dot(n,normalize(light+v)),0.),22.)*open;
 col=pow(col*1.15,vec3(1./2.2));float k=cover*uMan.w;o=vec4(col*k,k);}`;
