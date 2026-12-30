import { DOMINO, LETTERS } from "./chain";

const f = (v: number) => v.toFixed(4);

/** Every letter of the logo as a box in shares of it: left, top, right, bottom. */
export const BOXES: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 0.1663, 0.573], [0.1864, 0.0865, 0.2345, 0.3297], [0.2445, 0.0811, 0.3407, 0.3351], [0.3507, 0.0865, 0.4088, 0.3297],
  [0.1383, 0.4216, 0.3046, 1], [0.3226, 0.4216, 0.3888, 0.7514], [0.4088, 0.4108, 0.513, 0.7622], [0.5371, 0.4216, 0.6373, 0.7514],
  [0.6493, 0.4216, 0.7154, 0.7514], [0.7295, 0.4216, 0.8136, 0.7514], [0.8216, 0.4216, 0.9058, 0.7514], [0.8898, 0.4108, 1, 0.7514],
];

/**
 * A floor full of dominoes, one ray a point: row by row from near to far, each one a turned box. The camera looks level with its
 * picture moved down, so what stands upright stays upright on the screen, like the letters.
 */
export const MATERIAL = `
const float W=${f(DOMINO.wide)},T=${f(DOMINO.thick)},S=${f(DOMINO.step)},P=${f(DOMINO.pitch)};
const vec4 BOX[${LETTERS}]=vec4[${LETTERS}](${BOXES.map((b) => `vec4(${b.map(f).join(",")})`).join(",")});
struct Hit{float z;vec2 lx;float v;float w;float turn;vec2 id;int face;};
float angleAt(vec2 id){
  if(id.x<0.||id.y<0.||id.x>=uGrid.z||id.y>=uGrid.w) return -9.;
  return texelFetch(uField,ivec2(id),0).r;
}
/** d: how far the ray goes sideways and down for each step into the depth. */
void domino(vec2 d,float col,float k,inout Hit best){
  float th=angleAt(vec2(col,k)); if(th<-5.) return;
  float zk=uGrid.y+k*S,s=sin(th),c=cos(th),m=d.y;
  // Its own axes in depth and height: u up along it, n through it.
  float su=-(zk+T)*s+uCam.w*c,du=s-m*c,sn=-(zk+T)*c-uCam.w*s,dn=c+m*s;
  if(abs(du)<1e-4) du=1e-4;
  float z1=(-T-sn)/dn,z2=-sn/dn,a=-su/du,b=(1.-su)/du;
  float zi=max(z1,min(a,b)),zo=min(z2,max(a,b));
  if(zi>=zo||zi>=best.z) return;
  float mid=uGrid.x+(col+.5+.5*mod(k,2.))*P,lx=d.x*zi-mid,e=sign(d.x);
  int face=z1>=min(a,b)?0:1;
  if(abs(lx)>W*.5){
    // Beside it: the ray may still run into its flank.
    if(lx*e>0.) return;
    float zs=(mid-e*W*.5)/d.x; if(zs<zi||zs>zo||zs>=best.z) return;
    zi=zs; lx=-e*W*.5; face=2;
  }
  best=Hit(zi,vec2(lx,W*.5-abs(lx)),su+du*zi,-(sn+dn*zi)/T,th,vec2(col,k),face);
}
float dot_(vec2 q,vec2 at,float aa){return smoothstep(.235+aa,.235-aa,length(q-at));}
/** Spots of one half, q from -1 to 1. */
float spots(vec2 q,float n,float aa){
  float o=0.; vec2 a=abs(q);
  if(mod(n,2.)>.5) o=dot_(q,vec2(0),aa);
  if(n>1.5) o=max(o,q.x*q.y<0.?dot_(a,vec2(.58),aa):0.);
  if(n>3.5) o=max(o,dot_(a,vec2(.58),aa));
  if(n>5.5) o=max(o,dot_(a,vec2(.58,0.),aa));
  return o;
}
const vec3 RED=vec3(1.,.032,.026),SUN=normalize(vec3(.46,.52,.72)),KEY=normalize(vec3(-.35,.8,-.48));
/** Red light from the wall behind him, a soft white one from the lamp on his mask. */
vec3 shine(vec3 n,vec3 v,vec3 base,float red,float key,float gloss){
  vec3 c=base*(vec3(.05,.03,.032)+RED*2.5*red*max(0.,dot(n,SUN))+vec3(1.,.93,.86)*.95*key*max(0.,dot(n,KEY)));
  float up=1.-max(0.,dot(n,v)); up*=up; up*=up;
  c+=RED*red*(1.7*pow(max(0.,dot(n,normalize(SUN+v))),46.)+.5*up*max(0.,n.z+.35))*gloss;
  c+=vec3(1.,.95,.9)*key*.8*pow(max(0.,dot(n,normalize(KEY+v))),70.)*gloss;
  return c;
}
vec3 floorAndDominoes(vec2 p,float red,float key,float calm){
  vec2 d=vec2(p.x-uCam.x,max(8.,p.y-uCam.y))/uCam.z;
  Hit h; h.z=1e5; h.face=-1;
  float zt=(uCam.w-1.02)/d.y,zf=uCam.w/d.y,k0=max(0.,ceil((zt-1.-T-uGrid.y)/S)),k1=min(uGrid.w-1.,floor((zf-uGrid.y)/S));
  for(int i=ZERO;i<14;i++){
    float k=k0+float(i); if(k>k1||(h.face>=0&&k>h.id.y+2.)) break;
    float zk=uGrid.y+k*S,odd=.5*mod(k,2.);
    float a=floor((d.x*max(zk,zt)-uGrid.x)/P-odd),b=floor((d.x*min(zk+1.,(uCam.w-.22)/d.y)-uGrid.x)/P-odd);
    domino(d,a,k,h);
    if(b!=a) domino(d,b,k,h);
  }
  vec3 v=normalize(vec3(-d.x,d.y,-1.));
  if(h.face<0){
    // The floor: black lacquer, it mirrors the row behind.
    float k=ceil((zf-uGrid.y)/S),z=uGrid.y+k*S,y=d.y*(z-zf),x=d.x*z,odd=.5*mod(k,2.);
    float col=floor((x-uGrid.x)/P-odd),th=angleAt(vec2(col,k)),lx=abs(x-uGrid.x-(col+.5+odd)*P);
    vec3 c=RED*red*.05*(1.-d.y*.7);
    if(lx<W*.5&&y<1.&&abs(th)<.3) c*=.25;
    return c;
  }
  float px=uCam.z/h.z*uView.z,s=sin(h.turn),c=cos(h.turn);
  vec3 up=vec3(0.,c,s),out_=vec3(0.,s,-c),n;
  float flat_=smoothstep(.15,1.1,h.turn),r=.045,own=hash(h.id*1.37+3.);
  vec3 base; float open=1.,gloss=1.;
  if(h.face==0){
    float ev=min(h.v,1.-h.v),ex=h.lx.y;
    n=normalize(out_+vec3(1,0,0)*sign(h.lx.x)*.9*smoothstep(r,0.,ex)+up*(h.v>.5?1.:-.5)*.9*smoothstep(r,0.,ev)+vec3(own-.5,0.,0.)*.07);
    base=mix(vec3(.03,.014,.015),vec3(.62,.013,.012),flat_);
    float aa=1.4/(px*W);
    vec2 q=vec2(h.lx.x/(W*.5)*1.12,0.);
    float half_=step(.5,h.v); q.y=(h.v-(half_>.5?.745:.255))/.215;
    float mark=spots(q,floor(hash(h.id+half_*7.7)*6.99),min(.22,aa));
    mark=max(mark,smoothstep(.014+aa*.12,.014-aa*.06,abs(h.v-.5))*step(.05,ex)*.7);
    mark*=mix(.3,1.,smoothstep(5.,16.,px*W))*calm;
    base=mix(base,vec3(.86,.8,.68),mark);
    // The one before it stands in its light, or lies on its foot.
    open=mix(.3+.85*smoothstep(.05,1.,h.v),smoothstep(.36,.62,h.v),flat_);
  } else if(h.face==1){
    float e=min(h.w,1.-h.w)*T;
    n=normalize(up-out_*(h.w>.5?1.:-1.)*.8*smoothstep(r,0.,e)+vec3(1,0,0)*sign(h.lx.x)*.7*smoothstep(r,0.,h.lx.y)+vec3(own-.5,0.,.0)*.12);
    base=vec3(.42,.03,.028);
  } else { n=vec3(-sign(d.x),0.,0.); base=vec3(.05,.01,.01); open=.5; }
  vec3 col=shine(n,v,base,red,key,gloss)*open;
  return min(col,vec3(1.6));
}
float lod(){return log2(max(1.,float(textureSize(uLogo,0).x)/(uInk.z*uView.z)));}
/** How much of letter i is at u. Two neighbours reach over each other: each keeps its own side. */
float letter(int i,vec2 u,float l){
  vec4 b=BOX[i]; vec2 m=vec2(1.5)/uInk.zw;
  if(u.x<b.x-m.x||u.y<b.y-m.y||u.x>b.z+m.x||u.y>b.w+m.y) return 0.;
  if(i==0&&u.x>.13&&u.y>.41) return 0.;
  if(i==4&&u.x<.13) return 0.;
  if(i==10&&u.x>.885&&u.y>.5) return 0.;
  if(i==11&&u.x<.91&&u.y<.5) return 0.;
  return textureLod(uLogo,u,l).a;
}
/** The title: thick ivory letters that stand like the dominoes, and can tip away. */
vec4 title(vec2 p){
  if(p.x<uInk.x-6.||p.x>uInk.x+uInk.z+6.||p.y<uInk.y-16.||p.y>uInk.y+uInk.w+6.) return vec4(0);
  float l=lod(),m=(p.y-uCam.y)/uCam.z,thick=uInk.z*.0095*min(1.,.62/m); vec4 o=vec4(0);
  for(int i=ZERO;i<${LETTERS};i++){
    vec4 b=BOX[i]; float a=uLean[i],foot=uInk.y+b.w*uInk.w;
    float h=(foot-p.y)/(cos(a)+m*sin(a)); vec2 u=(vec2(uCam.x+(p.x-uCam.x)*(1.+h*sin(a)/uCam.z),foot-h)-uInk.xy)/uInk.zw;
    if(u.x<b.x-.02||u.x>b.z+.02||u.y>b.w+.03||u.y<b.y-.09) continue;
    float front=letter(i,u,l),top=0.;
    for(int j=ZERO;j<4;j++) top=max(top,letter(i,u+vec2(0.,(float(j)+1.)*.25*thick*m*1.6/uInk.w),l));
    float all=max(front,top); if(all<.004) continue;
    float sink=(1.-u.y);
    vec3 face=mix(vec3(.78,.72,.64),vec3(.98,.95,.9),smoothstep(0.,.9,sink))*mix(1.,.82,smoothstep(.1,1.2,a));
    face=mix(face,face*vec3(1.,.5,.45),.55*smoothstep(.15,1.2,a));
    vec3 c=mix(vec3(.5,.028,.022),face,front);
    o=mix(o,vec4(c,1.),all);
  }
  return o;
}
vec4 material(Surface s){
  vec4 cloud=relief(s.p+vec2(0.,30.),760.);
  float side=smoothstep(uWall.x-uWall.z,uWall.x,s.p.x),glow=smoothstep(uWall.x*.76,uWall.x*1.04,s.p.x);
  // The wall's red falls off to the left; his cloak takes it away close to him.
  float red=mix(.42,1.15,side)*mix(.62,1.,smoothstep(0.,110.,s.people));
  float near=smoothstep(uText.x,uText.y,s.text);
  float key=.95+1.1*exp(-dot(s.p-uHand.xy,s.p-uHand.xy)/26000.)*step(1.,uHand.x);
  float title_=smoothstep(-4.,84.,s.ink),dim=mix(.2,1.,near)*mix(.28,1.,title_);
  float calm=mix(.0,1.,near)*mix(.12,1.,title_);
  vec3 c=vec3(0);
  int n=uView.z<1.4?4:uView.z<1.9?2:1;
  for(int i=ZERO;i<n;i++){
    vec2 o=n==4?vec2(float(i&1)*.5-.25+(i>1?.125:-.125),float(i>>1)*.5-.25+((i&1)==0?.125:-.125)):n==2?vec2(float(i)*.5-.25):vec2(0);
    c+=floorAndDominoes(s.p+o/uView.z,red,key,calm);
  }
  c=c/float(n)*dim;
  // Far off they stand in the red haze of the wall.
  float away=smoothstep(uWall.w,uWall.y,s.p.y);
  vec3 haze=RED*.12*side*side*(1.+cloud.x*.7);
  c=mix(c,haze,away*.75);
  float a=(1.-away*glow)*smoothstep(-2.,26.,s.people)*smoothstep(uEnd.y,uEnd.x,s.p.x);
  a=max(a,0.);
  c*=smoothstep(uSize.y,uSize.y-46.,s.p.y);
  vec4 t=title(s.p);
  return vec4(mix(c,t.rgb,t.a),max(a,t.a));
}`;
