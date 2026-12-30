/** Everything the light falls on that is not ours: the wall, the two men, the letters; and the air on the way. Adds light, covers nothing but the letters with themselves. */
import { BALL, CAMERA, GAP, HEAD, MEN, NOISE, PHOTO, TITLE, WALL } from "./glsl";

const f = (n: number) => n.toFixed(3);

export const ROOM_FRAGMENT = `${HEAD}
uniform sampler2D uMen,uTitle,uMarks;
/** The lettering: left, top, width, height; the page's words, which stay calm: right end, top. */
uniform vec4 uInk;uniform vec2 uCalm;uniform float uTime,uDim,uWide,uFoot,uOnly;
out vec4 o;
${NOISE}${CAMERA}${PHOTO}${GAP}${BALL}
/** People at a spot of the page; softer with \`l\`. r: body, g: face. */
vec2 men(vec2 p,float l){vec2 u=inStill(p);if(u.x<0.||u.x>1.||u.y<0.)return vec2(0.);u.y=min(u.y,.995);return textureLod(uMen,u,l).rg;}
float ink(vec2 p,float l){vec2 u=(p-uInk.xy)/uInk.zw;vec2 e=S(vec2(-.02),vec2(0.),u)*S(vec2(1.02),vec2(1.),u);return textureLod(uTitle,u,l).a*e.x*e.y;}
/** The spot between the wall and the light at depth z. */
vec3 between(vec3 q,float z){return mix(q,uCore.xyz,(z-q.z)/(uCore.z-q.z));}
void main(){
  vec2 p=here();vec3 d=sight(p);
  vec2 u=inStill(p);
  // The page lets the photograph fade out to the left; the wall goes on there, dark.
  float seen=uWide>.5?S(.0,.27,u.x):1.;
  vec3 ph=lin(textureLod(uPhoto,clamp(u,0.,1.),0.).rgb)*seen*step(0.,u.y)*step(u.y,1.);
  vec2 who=men(p,0.);

  // The wall.
  vec3 w=upright(d,${f(WALL)});vec3 up=vec3(0.,0.,1.);
  vec3 m=between(w,${f(MEN)}),t=between(w,${f(TITLE)});
  float shade=(1.-.94*men(onPage(m),4.2).x)*(1.-.9*ink(onPage(t),3.));
  vec4 marks=texture(uMarks,w.xy*vec2(.31,.33));
  float rough=.72+.75*(marks.g-.35)+.35*(marks.b-.5)-.3*marks.r;
  vec3 wallIs=mix(vec3(.135,.12,.085),vec3(.21,.18,.12),marks.b)*rough;
  vec3 fromPhoto=pow(ph,vec3(.62))*.72;
  vec3 paint=max(wallIs*(1.-.35*seen),fromPhoto);
  float far=dots(w,.035)*(1.-.96*men(onPage(m),1.2).x)*(1.-ink(onPage(t),1.))*3.2;

  // The men: rounder towards their outline, lit from below in front.
  vec3 b=upright(d,${f(MEN)});
  float l=3.4;vec2 e=vec2(5.,0.);
  vec2 slope=vec2(men(p+e.xy,l).x-men(p-e.xy,l).x,-(men(p+e.yx,l).x-men(p-e.yx,l).x));
  vec3 n=normalize(vec3(-slope*2.4,1.));
  vec3 cloth=pow(ph,vec3(.55))*.95+vec3(.012,.010,.008);
  // One spot a pixel: the wall or a man.
  bool man=who.x>.5;vec3 at=man?b:w,face=man?n:up;
  float full=core(at,face)*2.6,soft=glow(at,face)*uCore.w;
  float onWall=full*shade+soft*.8*mix(1.,shade,.6),onMen=full*1.1+soft*.8;
  onMen=onMen*mix(1.,.3,who.y)+dots(b,.035)*3.*(1.-S(.0,.5,max(who.y,men(p,3.5).y)));

  vec3 add=GOLD*mix(paint*(onWall+far),cloth*onMen,who.x);
  // Words are read here.
  float calm=S(uCalm.x+190.,uCalm.x-60.,p.x)*S(uCalm.y-34.,uCalm.y+16.,p.y);
  add*=1.-(uBall.x>.004?.86:.62)*calm;
  vec3 base=ph;
  vec3 c=srgb(base+add*(1.-.45*base))-srgb(base);

  // The air: thicker near the opening, in streaks where latches and hasps stand in the way.
  float air=0.;
  for(int i=0;i<5;i++){vec3 q=upright(d,-.62+.29*float(i));vec3 r=q-uCore.xyz;float l2=dot(r,r);
    float a=atan(r.x,.35-r.z)*9.;
    float streak=.55+.45*noise(vec2(a*1.7,float(i)*3.+uTime*.05))+.25*noise(vec2(a*6.,uTime*.09));
    air+=beam(q)*streak/(l2+.09);}
  air*=uBeam.w*.026;
  float clear=1.-.72*max(who.y,men(p,3.).y);
  c+=mix(vec3(1.,.47,.10),vec3(1.,.70,.30),S(.1,.8,air))*air*clear*(1.-.62*calm);

  float alpha=0.;
  if(uOnly>.5)c=vec3(0.);
  // The letters: slabs that stand in the same dim room.
  vec2 v=(p-uInk.xy)/uInk.zw;
  if(v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.){
    vec4 is=textureLod(uTitle,v,0.);
    if(is.a>.004){
      vec3 q=upright(d,${f(TITLE)});
      vec2 g=vec2(ink(p+vec2(1.6,0.),1.6)-ink(p-vec2(1.6,0.),1.6),-(ink(p+vec2(0.,1.6),1.6)-ink(p-vec2(0.,1.6),1.6)));
      vec3 k=normalize(vec3(-g*1.5,1.));
      vec3 body=lin(is.rgb/max(is.a,.01));
      float lit=core(q,k)*1.9+glow(q,k)*uCore.w*.9+dots(q,.05)*2.6;
      vec3 day=vec3(uDim)*(.60+.36*max(0.,dot(k,normalize(vec3(-.55,.6,.6)))));
      vec3 c1=body*(day+vec3(1.,.86,.62)*lit)+vec3(1.,.72,.34)*max(0.,lit-.55)*.42*S(.02,.3,body.r);
      c1=mix(c1,1.-exp(-c1*1.35),S(.6,1.6,max(c1.r,c1.g)));
      float on=is.a*S(0.,1.,uDim*4.);
      c=mix(c,srgb(c1),on);alpha=on;
    }
  }
  float foot=S(uSize.y,uSize.y-uFoot,p.y);
  // A grain finer than the eye keeps long slopes from showing steps.
  c+=(hash(gl_FragCoord.xy)-.5)*.0045*step(.002,max(c.r,c.g));
  c*=foot;alpha*=foot;
  o=vec4(max(c,0.),alpha);
}`;
