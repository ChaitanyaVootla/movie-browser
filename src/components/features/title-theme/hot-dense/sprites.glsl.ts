/** Stars, galaxies and the dust that is drawn in: one instanced, additive draw. */
import { HEAD, SPACE } from "./shared.glsl";

/** aPos: direction xyz + how far (stars, galaxies) or picture share uv + source (dust). aLook: size px, kind, turn, seed. */
export const SPRITE_VERT = `${HEAD}
layout(location=0) in vec4 aPos;layout(location=1) in vec4 aLook;layout(location=2) in vec4 aTone;
uniform float uSpread; uniform float uEven; uniform float uStars; uniform float uGalaxies; uniform float uPullIn; uniform float uClock; uniform float uSince;
uniform vec2 uGaze; uniform sampler2D sStill; uniform sampler2D sLogo; uniform float uScale;
${SPACE}
out vec2 vUv; out vec2 vP; out vec3 vTint; flat out float vKind; flat out float vTile;
void main(){
 vec2 corner=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;float kind=aLook.y;float seed=aLook.w;
 vec2 at;vec2 ax=vec2(1,0);vec2 half2=vec2(aLook.x)*uScale;vTint=aTone.rgb;vTile=aTone.a;float show=0.;
 if(kind<3.5){
  // Flung out of the point: at first a dense ball of specks, then even through the room. Nearer ones pass the eye and grow.
  float far=pow(aPos.w,mix(3.2,1.,uEven))*uSpread;vec3 d=aPos.xyz*far;float turn=(1.-uSpread)*.7+uSince*.018;float c=cos(turn),s=sin(turn);d.xy=mat2(c,s,-s,c)*d.xy;
  float z=1./max(.25,1.-d.z*.62);vec2 rch=mix(vec2(uUnit*5.6),reachTo(normalize(d.xy+1e-5)),uEven);at=uC+d.xy*rch*z+uGaze*d.z*22.;half2*=mix(1.,z,.85);
  if(kind<1.5){float stay=mix(1.,step(seed,.55)+step(.5,kind),smoothstep(.3+seed*1.1,.7+seed*1.1,uSince));
   show=uStars*max(stay,0.)*mix(1.,.70+.30*sin(uClock*(1.4+seed*3.)+seed*40.),uEven);if(kind>.5)show*=smoothstep(.5,1.4,uSince);
   vTint=mix(vec3(.86,.93,1.)*(.35+.65*aTone.r),vTint,uEven);
   // While they fly fast they are short lines away from the point.
   ax=normalize(at-uC+.001);float run=exp(-uSince*3.);if(kind<.5)half2*=vec2(1.+run*1.5,1.)*mix(.72,1.,uEven);}
  else {float lit=smoothstep(seed*.45,seed*.45+.4,uSince*.55);float sp=aLook.z+uClock*.10*(seed>.5?1.:-1.);half2*=mix(.25,1.,lit);show=uGalaxies*lit;
   // The disc is tilted: turn it in its own plane, then squash it along the line of sight.
   bool thin=kind>2.5||vTile==4.||vTile==7.;float tilt=kind>2.5?.82:thin?1.:mix(.28,.95,fract(seed*7.13));float cs=cos(sp),sn=sin(sp);vec2 k=thin?corner:mat2(cs,sn,-sn,cs)*corner;
   k.y*=tilt;float pa=seed*6.28;ax=vec2(cos(pa),sin(pa));at+=vec2(k.x*ax.x-k.y*ax.y,k.x*ax.y+k.y*ax.x)*half2;half2=vec2(0);}
 } else if(uPullIn>.01){
  // Dust off the letters and out of the photograph: as long as it is held, more and more of it falls in along a spiral.
  bool ink=aPos.z>.5;vec4 box=ink?uLogo:uStill;vec2 from=box.xy+aPos.xy*box.zw;vec4 t=ink?textureLod(sLogo,aPos.xy,1.):textureLod(sStill,aPos.xy,3.);
  vec2 rel=from-uC;float len=length(rel);float u=fract(uClock*(.55+.5*fract(seed*3.7))*(420./(len+260.))+seed*7.);float go=u*u*u;
  float turn=go*(.35+2.1*fract(seed*17.3));float c=cos(turn),s=sin(turn);vec2 r2=mat2(c,s,-s,c)*rel*(1.-go);at=uC+r2;
  vec2 v=normalize(-r2+vec2(-r2.y,r2.x)*.35+.001);ax=v;half2*=vec2(1.+go*(1.-go)*26.+u*2.5,1.);
  vec3 col=t.rgb/max(t.a,.02);float have=ink?step(.6,t.a):smoothstep(.10,.4,dot(col,vec3(.33)))*(1.-textureLod(sFront,aPos.xy,2.).r)*smoothstep(uUnit*7.5,uUnit*3.,len);
  show=smoothstep(0.,.12,u)*smoothstep(1.,.86,u)*have*smoothstep(fract(seed*11.7),fract(seed*11.7)+.12,uPullIn*1.12);vTint=mix(col,vec3(1.,.78,.54),go*.75)*aTone.r;
 }
 vec2 p=at+vec2(corner.x*ax.x*half2.x-corner.y*ax.y*half2.y,corner.x*ax.y*half2.x+corner.y*ax.x*half2.y);vP=p;vUv=corner;vKind=kind;vTint*=show;
 gl_Position=show<.004?vec4(2,2,2,1):vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0,1);
}`;

export const SPRITE_FRAGMENT = `${HEAD}
uniform sampler2D sLogo; uniform sampler2D sGalaxy; uniform sampler2D sGas; uniform float uCard;
in vec2 vUv; in vec2 vP; in vec3 vTint; flat in float vKind; flat in float vTile;
out vec4 outColor;
${SPACE}
void main(){
 vec3 c;float r=length(vUv);
 if(vKind<.5)c=vTint*(exp(-r*r*9.)*1.5+.10*exp(-r*3.)*smoothstep(1.,.6,r));
 else if(vKind<1.5){vec2 a=abs(vUv);float sp=exp(-a.x*70.)*exp(-a.y*4.6)+exp(-a.y*70.)*exp(-a.x*4.6);
  c=vTint*(exp(-r*r*260.)*3.+.05*exp(-r*7.)+sp*.55)*smoothstep(1.,.7,r)+vTint*exp(-r*r*420.)*2.;}
 else if(vKind>2.5&&vKind<3.5){float n=texture(sGas,.4+vTile*.04+vUv*.30).b;vec4 g=texture(sGas,.5-vTile*.03+vUv.yx*.20);float e=r*(1.25-.5*n);
  c=(vTint*(exp(-e*e*8.)*(.18+.75*n+.5*g.r+.6*g.g)+exp(-e*e*24.)*.75)+vec3(.34,.20,.55)*exp(-r*r*4.)*n*.45)*smoothstep(1.,.5,r);}
 else if(vKind<3.5){vec2 t=vec2(mod(vTile,4.),floor(vTile/4.));c=texture(sGalaxy,(t+clamp(vUv/1.08*.5+.5,.004,.996))/vec2(4,2)).rgb*vTint;}
 else c=vTint*exp(-vUv.y*vUv.y*5.)*smoothstep(1.,.2,abs(vUv.x));
 vec2 u=(bent(vP,1.)-uLogo.xy)/max(uLogo.zw,vec2(1));float ink=uLogo.z>1.?texture(sLogo,clamp(u,0.,1.)).a*inside(u):0.;
 // The friends stand in front of everything but the dust that is falling in.
 vec2 f=front(vP,0.);float keep=faceKeep(vP)*textKeep(vP)*edgeKeep(vP)*(1.-uCard);
 keep*=vKind<3.5?(1.-ink)*(1.-f.x)*(1.-f.y*.9):1.-f.x*.8;
 outColor=vec4(c*keep,0.);
}`;
