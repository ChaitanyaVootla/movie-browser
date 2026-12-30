/**
 * The still's hill of gold goes on beyond its own edges, with its own photographed coins: other places of the still, set
 * together along ragged lines and brought to the tone the still has where it ends. For both kinds of shader; needs
 * uStill, uStillAt, uRelief, uSize, uPhone, uZero.
 */
export const GOLD = `
// What lies in the gold there (jugs, bowls): seen once is enough. Place and radius in the still, how far aside we look instead.
const vec4 THINGS[14]=vec4[14](vec4(.12,.255,.05,.1),vec4(.07,.49,.035,.09),vec4(.245,.495,.02,-.05),vec4(.178,.795,.04,-.08),vec4(.02,.07,.03,.08),vec4(.055,.08,.02,.06),vec4(.17,.06,.025,.05),
  vec4(.035,.74,.04,.09),vec4(.11,.93,.04,.09),vec4(.878,.16,.035,-.07),vec4(.9,.51,.055,-.12),vec4(.95,.41,.025,-.05),vec4(.82,.88,.055,.1),vec4(.755,.05,.06,.12));
/** Hero px in the still's own coordinates, also outside of it. */
vec2 farOf(vec2 p){
  if(uPhone>.5){float d=max(0.,p.y-uBegin),z=1.+d/90.;return vec2(.5+(p.x-uStillAt.x-uStillAt.z*.5)/uStillAt.z/z,(min(p.y,uBegin)-uStillAt.y+90.*log(z))/uStillAt.w);}
  return (p-uStillAt.xy)/uStillAt.zw;
}
/** How many times bigger the ground is there than in the still. */
float nearOf(vec2 p){return uPhone>.5?1.+max(0.,p.y-uBegin)/90.:1.;}
vec3 goldAt(vec2 p,float lod){
  vec2 q=farOf(p),s=q;
  float rag=.7*textureLod(uRelief,p/53.,0.).r+.3*textureLod(uRelief,p.yx/19.,0.).r;
  if(q.x<.03*rag)s.x=q.x<-.25+.03*rag?(q.x<-.52+.03*rag?q.x+1.25:q.x+.5):q.x+.97;
  bool under=q.y>.985-.05*rag;
  if(under){s.y=q.y-.42;s.x=fract(s.x+.29)*.94+.03;}
  bool away=under||q.x<.03*rag;
  if(away)for(int i=uZero;i<14;i++){vec2 d=(s-THINGS[i].xy)*vec2(1.,.5625);if(dot(d,d)<THINGS[i].z*THINGS[i].z*(.7+.6*rag))s.x+=THINGS[i].w;}
  vec2 t=vec2(q.x<0.?.19*(1.-exp(q.x/.19)):q.x,min(q.y,.88));
  vec3 want=textureLod(uStill,t,5.).rgb,has=textureLod(uStill,s,4.6).rgb;
  // Farther from the picture: warmer gold, and dunes that catch the light, as on the still's other side.
  float far=uPhone>.5?smoothstep(.9,1.15,q.y):smoothstep(.02,-.16,q.x);
  float dune=smoothstep(.34,.72,.65*textureLod(uRelief,p/vec2(620.,430.)+.13,2.).r+.35*textureLod(uRelief,p.yx/210.,1.).r);
  want*=mix(vec3(1.),vec3(1.3,1.02,.56)*(.55+1.5*dune),far);
  return textureLod(uStill,s,lod).rgb*(away?clamp((want+.003)/(has+.003),.25,3.4):vec3(1.));
}
/** Calm and dark behind the texts and the letters: their distances in css px. */
float dimAt(vec2 p,float texts,float ink){
  float t=mix(uPhone>.5?.17:.1,1.,smoothstep(mix(-4.,-10.,uPhone),mix(150.,46.,uPhone),texts));
  return t*mix(.34,1.,smoothstep(-6.,mix(84.,30.,uPhone),ink));
}`;

/** For both. */
export const BEGIN = `
uniform float uBegin; // phone: from this line down the ground comes towards us`;

/** What moves the ground: the breath, the waves of a blow, the tail below. The same for all that lies on it. */
export const GROUND = `
uniform vec4 uBreath; // x, y, radius, how high
uniform vec4 uTail;   // its front and its end on the way, how high it comes, its half thickness
uniform vec4 uPath;   // the way: height at the left, how much lower at the right, from where to where
uniform vec4 uWave[3];
uniform vec4 uDig[8]; // where a hand has opened it: x, y, radius, how much is left of it
uniform float uEdge;  // here the still's own ground lies still
float pathAt(float x){return uPath.x+uPath.y*smoothstep(uPath.z,uPath.w,x)+.16*uTail.w*sin(x/(uTail.w*2.6)+1.);}
/** 0..1: how far it is out of the gold there. */
float outAt(float x){float r=uTail.w*2.6;
  return uTail.z*smoothstep(uTail.x,uTail.x-r,x)*smoothstep(uTail.y,uTail.y+r,x)*smoothstep(uPath.w,uPath.w-r*.8,x)*(.8+.2*cos((x-uTail.x)/(uTail.w*2.2)));}
float dugAt(vec2 p){float g=0.;for(int i=uZero;i<8;i++){vec2 d=(p-uDig[i].xy)*vec2(1.,1.25)/uDig[i].z;g=max(g,exp(-dot(d,d)*1.7)*uDig[i].w);}return g;}
vec2 lift(vec2 p,float top,inout vec3 n){
  vec2 go=vec2(0.);
  vec2 d=(p-uBreath.xy)/uBreath.z*vec2(1.,1.4);float b=exp(-dot(d,d));
  go.y-=uBreath.w*b;n.xy+=d*b*uBreath.w*.022;
  if(uTail.z>.001){float e=(p.y-pathAt(p.x)-uTail.w*.3)/(uTail.w*1.5),g=exp(-e*e)*outAt(p.x);go.y-=g*uTail.w*.42;n.y+=e*g*.5;}
  for(int i=uZero;i<3;i++){vec2 q=p-uWave[i].xy;float l=length(q)+1e-3,x=(l-uWave[i].z)/34.;float k=exp(-x*x)*uWave[i].w;go.y-=k*11.*top;n.xy+=q/l*k*.55;}
  float still=uPhone>.5?smoothstep(uBegin+20.,uBegin+90.,p.y):1.-smoothstep(uEdge-190.,uEdge-20.,p.x);
  // The beast in the still lies still.
  return go*still*smoothstep(0.,60.,textureLod(uRoom,p/uSize,0.).g);
}`;
