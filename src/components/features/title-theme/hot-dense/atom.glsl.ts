/**
 * The universe before it starts: a boiling white-hot point inside three metal rings that hang in space like the logo's
 * atom, an electron running on each. The rings are real circles seen in perspective: their far half passes behind the
 * point and is lit by it, their near half crosses in front of it, dark against the light.
 */
import { GLSL_COMMON } from "../kit";
import { HEAD } from "./shared.glsl";

export const ATOM_FRAGMENT = `${HEAD}
uniform vec2 uRes;
uniform float uHalf;      // half the canvas in ring radii
uniform float uCore;      // size of the point, 1 = at rest
uniform float uDot;       // 1 = nothing but one white dot
uniform float uHot;       // how hard it burns, 1 = at rest
uniform float uOrbit;     // size of the rings
uniform float uWhite;     // 1 = the light of the bang, 0 = the ember it is at rest
uniform vec2 uPull;       // towards the pointer, 0..1 long
uniform vec3 uPhase;      // where each electron is
uniform mat3 uU; uniform mat3 uV; // per ring (column): two directions that span its plane
uniform float uTail; uniform float uRc; uniform float uPx;
out vec4 outColor;
${GLSL_COMMON}
const float TAU=6.2831853; const float EYE=3.6;
vec3 burn(float t){t=max(t,0.);return vec3(1.05,.42,.11)*t*1.5+vec3(.9,.72,.34)*t*t*1.2+vec3(.5,.62,.72)*t*t*t*.9;}
// The point of the ring's plane that is seen at p.
vec3 onPlane(vec2 p,vec3 n){float s=n.z*EYE/(n.z*EYE-dot(n.xy,p));return vec3(p*s,EYE*(1.-s));}
struct Ring{vec4 metal;vec3 glow;float z;};
Ring ringAt(vec2 p,vec3 U,vec3 V,float ph,float seed,float rc){
 Ring k;vec3 n=cross(U,V);float R=max(uOrbit,.001);
 vec3 x=onPlane(p,n);float r=length(x);float e=.004;
 vec2 g=vec2(length(onPlane(p+vec2(e,0),n))-r,length(onPlane(p+vec2(0,e),n))-r)/e;// Towards the plane's horizon the slope runs away; held here, or the horizon itself is drawn as a bar.
 float gl=clamp(length(g),.2,9.);
 float d=(r-R)/gl;float scale=EYE/max(EYE-x.z,.5);float w=.0195*scale*mix(1.,R,.4);
 float t=d/w;k.z=x.z;
 // A thin bright tube: the side that looks at the point is lit by it, the sky side only by the room.
 float across=clamp(t,-1.,1.);vec3 out3=x/max(r,1e-3);vec3 side=normalize(vec3(g/gl,0.));vec3 nn=normalize(side*across+vec3(0,0,sqrt(max(1.-across*across,0.))));
 float lam=max(dot(nn,-out3),0.);float graze=pow(1.-abs(nn.z),2.);
 float spark=pow(max(dot(reflect(vec3(0,0,-1),nn),-out3),0.),14.);
 float ang=atan(dot(x,V),dot(x,U));float back=fract((ph-ang)/TAU);
 vec3 metal=vec3(.72,.74,.88);vec3 c=metal*(.20+.10*nn.y)+metal*vec3(1.,.80,.56)*(lam*1.5+graze*.25)*uHot/(1.+R*R*.35)+vec3(1.,.90,.74)*spark*1.1;
 float cov=smoothstep(1.+uPx/w,1.-uPx/w,abs(t));k.metal=vec4(c*cov,cov);
 // The electron and the light it leaves along the wire.
 float tail=exp(-back*uTail*2.4)*1.9+exp(-back*uTail*.8)*.55;float th=exp(-t*t*.55)+.20*exp(-abs(t)*.62);
 vec3 at=(U*cos(ph)+V*sin(ph))*R;float zs=EYE/max(EYE-at.z,.5);vec2 q=p-at.xy*zs;float h=length(q);float hr=.043*zs*mix(1.,R,.5);
 vec3 blue=vec3(.62,.76,1.);k.glow=blue*th*tail*scale*.85;
 // Drawn with its own depth: the ball belongs to the half it is on.
 k.glow+=blue*(.0040*zs/(h*h+.0016))*exp(-h*4.6)*((at.z>0.)==(x.z>0.)?1.:smoothstep(hr*7.,hr*1.4,h));
 if(h<hr+uPx){float z=sqrt(max(1.-h*h/(hr*hr),0.));float cb=smoothstep(hr+uPx,hr-uPx,h);vec3 bn=vec3(q/hr,z);vec3 b=vec3(.80,.89,1.)*(.85+.45*z)+vec3(1.,.85,.6)*max(dot(bn,normalize(-at)),0.)*.7;
  k.metal=mix(k.metal,vec4(b,1.),cb);k.z=at.z;}
 return k;}
void over(inout vec3 c,inout float a,Ring k,float vis){c=c*(1.-k.metal.a*vis)+k.metal.rgb*vis+k.glow*vis;a=max(a*(1.-k.metal.a*vis)+k.metal.a*vis,0.);}
void main(){
 vec2 p=(gl_FragCoord.xy/uRes*2.-1.)*uHalf;p.y=-p.y;
 float r=length(p);vec2 dir=p/max(r,1e-4);
 float t=uTime;float pull=dot(dir,uPull);
 float rc=uRc*uCore*(1.+.10*max(pull,0.));float solid=1.-uDot;
 // Tongues of plasma: noise that streams outwards, stretched along the radius.
 float n1=fbm(vec3(dir*2.3,r/rc*.55-t*.55)+vec3(0,0,t*.13));
 float n2=ridged(vec3(dir*4.6+n1*1.4,r/rc*.42-t*.85));
 float edge=rc*(1.+.12*(n1-.48)+.04*(n2-.5));float x=(r-edge)/rc;float halo=exp(-max(x,0.)*3.1);
 float body=smoothstep(uPx*1.6/rc+.05,-uPx*1.6/rc-.03,x);
 vec3 c=vec3(0);float a=0.;float vis=smoothstep(.03,.3,uOrbit);
 Ring k0=ringAt(p,uU[0],uV[0],uPhase.x,0.,rc),k1=ringAt(p,uU[1],uV[1],uPhase.y,7.3,rc),k2=ringAt(p,uU[2],uV[2],uPhase.z,14.6,rc);
 if(k0.z<0.)over(c,a,k0,vis);if(k1.z<0.)over(c,a,k1,vis);if(k2.z<0.)over(c,a,k2,vis);
 // The point: white hot, boiling cells, yellow at the limb.
 if(body>0.){float z=sqrt(max(0.,1.-r*r/(edge*edge)));vec3 s=vec3(p/edge,z);float g=fbm(s*3.1+vec3(t*.22,-t*.3,t*.2));float f=ridged(s*5.5+g*2.+vec3(0,t*.5,0));
  float heat=.62+.62*pow(z,.6)+.95*(g-.46)+.60*(f-.52);vec3 b=burn(max(heat,.45)*1.02)*1.35*uHot;c=mix(c,b,body*solid);a=mix(a,1.,body*solid);}
 float cor=exp(-max(x,0.)*(1.6+1.1*(1.-max(pull,0.))))*(.25+1.5*n1*n1+1.1*pow(n2,3.));
 float loops=pow(max(n2-.36,0.)*1.7,3.)*exp(-max(x,0.)*1.45);float away=(1.-body)*uHot*solid;
 c+=burn(cor*.60)*away+vec3(1.,.40,.15)*loops*1.9*away;
 float gl=uCore*uHot*solid;c+=vec3(1.,.66,.38)*(.0115/(r*r+.022)+.080*exp(-r*2.5)+.50*halo*(1.-body))*gl;
 c=mix(c,vec3(dot(c,vec3(.45,.45,.25)))*vec3(.95,1.,1.12),uWhite*.85);
 // One white dot, with the faint flat streak a lens gives it.
 c+=uDot*(vec3(.93,.97,1.)*(exp(-r*r*5200.)*3.+.0011/(r*r+.0009))+vec3(.55,.70,1.)*.35*exp(-abs(p.y)*70.)*exp(-abs(p.x)*3.2));
 if(k0.z>=0.)over(c,a,k0,vis);if(k1.z>=0.)over(c,a,k1,vis);if(k2.z>=0.)over(c,a,k2,vis);
 // The glare is in the eye, so it lies over the rings too.
 c+=mix(vec3(1.,.70,.42),vec3(.80,.88,1.),uWhite)*(.16*exp(-r*5.5)+.05*exp(-r*2.2))*gl;
 c*=smoothstep(uHalf,uHalf*.62,r);a*=smoothstep(uHalf,uHalf*.7,r);
 c=1.-exp(-c*1.18);c=pow(c,vec3(.80));c+=(hash21(gl_FragCoord.xy)-.5)/255.;
 a=max(a,.26*uOrbit*smoothstep(1.32,.5,r)); // The air in it is a little darker than the room: the rings stand out before the books.
 a=max(a,clamp(max(c.r,max(c.g,c.b)),0.,1.)*.55);
 outColor=vec4(clamp(c,0.,1.),clamp(a,0.,1.));
}`;
