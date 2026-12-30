/** Old blue ice with bubbles and healed cracks, snow on it, the light of the still in it; and an acorn. */
import { FRAG, VERT } from "../ring-mail/gl";
import { MOST, SLANT } from "./wall";

const ICE = `
uniform sampler2D uTop; // the snow line
uniform vec4 uHit;      // the light behind the cracks: right, down, reach, power
uniform vec4 uHand;     // the light of the hand in it: right, down, reach, power
uniform vec4 uFoot;     // where it goes into the page: from, to; to the people: from, to
const vec3 SUN=vec3(.52,-.62,.59);
/** The brow at x, and how high the ice stands round there: the light must not jump at every step of it. */
vec2 topAt(float x){float f=clamp(x/uSize.x*511.,0.,510.99);int i=int(f);return mix(texelFetch(uTop,ivec2(i,0),0).rg,texelFetch(uTop,ivec2(i+1,0),0).rg,fract(f));}
/** Tiny white bubbles in their layers. */
float bubbles(vec2 p,float size){
  vec2 q=p/size,i=floor(q),f=fract(q)-.5;float h=hash(i),r=mix(.1,.34,hash(i+7.)*hash(i+3.));
  vec2 o=(vec2(hash(i+1.),hash(i+2.))-.5)*.5;float d=length(f-o);
  return step(.45,h)*(smoothstep(r,r*.55,d)*.45+smoothstep(r*.3,0.,abs(d-r*.8))*.55);
}
/** What one sees into the ice at a place with a normal; \`lit\` how much day comes down there. */
vec3 depths(vec2 p,vec3 n,float lit){
  vec2 q=p-n.xy*52.;
  vec4 a=relief(vec2(q.x*1.1,q.y*.7),760.);
  float deep=.5+1.35*smoothstep(-.7,.75,a.x)+1.1*(1.-lit);
  vec3 c=exp(-vec3(3.1,.72,.24)*deep)*(.2+1.05*lit);
  // Healed cracks: a sharp line on one side, white breath on the other.
  float e=relief(vec2(q.x*.9+q.y*.34,q.y*.72-q.x*.2)+vec2(210.,40.),520.).x,f=fract(e*2.6+.2);
  float veil=exp(-f*6.)*smoothstep(0.,.03,f)*smoothstep(.36,.68,noise(q*.011+4.));
  float e2=relief(vec2(q.x*.7-q.y*.5,q.y*.9+q.x*.3)+vec2(20.,310.),300.).x,f2=fract(e2*2.+.6);
  veil+=.5*exp(-f2*11.)*smoothstep(0.,.03,f2)*smoothstep(.5,.75,noise(q*.017+14.));
  c+=veil*vec3(.2,.42,.55)*(.12+.75*lit);
  float band=smoothstep(.5,.78,noise(vec2(q.x*.006+q.y*.004,q.y*.021-q.x*.004)));
  c+=(bubbles(p-n.xy*24.,6.5)*.8+bubbles(q+31.,11.)*.6)*band*vec3(.16,.36,.46)*(.08+.6*lit);
  return c;
}
/** Dark where texts stand, softly; and where the ice ends. */
vec3 quiet(vec2 q){
  vec2 rm=roomAt(q),box=max(vec2(0.),max(uInk.xy-q,q-uInk.xy-uInk.zw));
  return mix(vec3(.1,.22,.33),vec3(1.),smoothstep(0.,190.,rm.x))*mix(vec3(.36,.58,.72),vec3(1.),smoothstep(0.,120.,length(box)));
}
float ends(vec2 q){return (1.-smoothstep(uFoot.x,uFoot.y,q.y))*smoothstep(uFoot.z,uFoot.w,roomAt(q).y);}
`;

export const BACK_FRAG = `${FRAG}${ICE}
uniform vec2 uPx;uniform float uStands; // how much of the old ice there is behind
void main(){
  vec2 u=gl_FragCoord.xy/uPx,q=uArea.xy+vec2(u.x,1.-u.y)*uArea.zw;
  vec2 p=q-vec2(${(-0.26 * -100).toFixed(1)},${(0.3 * -100).toFixed(1)});
  vec2 brow=topAt(p.x);float under=p.y-brow.x;
  vec4 a=relief(vec2(p.x*1.5,p.y*.5),520.);
  vec3 n=normalize(vec3(-a.yz*vec2(1.5,.5)*4.,1.));
  float lit=.3*exp(-max(p.y-brow.y,0.)/260.)*(.6+.4*dot(n,SUN));
  vec3 c=depths(p*1.3,n,lit)*.75;
  float d=length(q-uHit.xy);
  c+=vec3(.16,.62,.95)*uHit.w*exp(-d/uHit.z)*(.75+.5*a.x);
  c*=quiet(q);
  // Behind the ice his cave goes on, where the page lets the picture fade out.
  float m=uStillAt.x-q.x;vec2 w=vec2(m>0.?uStillAt.x+m*.8:q.x,q.y);
  vec3 cave=stillAt(w,2.+max(0.,m)*.04)*mix(.5,1.,smoothstep(-260.,120.,q.x-uStillAt.x))*quiet(q);
  float over=(1.-uPhone)*(1.-smoothstep(uStillAt.x+uStillAt.z*.12,uStillAt.x+uStillAt.z*.38,q.x));
  float wall=smoothstep(0.,30.,under-8.)*uStands;
  outColor=show(mix(cave,c,wall),max(over,wall)*ends(q));
}`;

export const BLOCK_VERT = `${VERT}
uniform vec4 uMove[${MOST}]; // off its place, how open its cracks are
uniform vec4 uSpin[${MOST}];
uniform vec4 uMid[${MOST}];
layout(location=0) in vec3 aPlace; layout(location=1) in vec3 aNormal; layout(location=2) in vec3 aWhat;
out vec3 vRest, vN, vWhat; out vec2 vAt; flat out vec3 vOwn;
vec3 turn(vec3 v,vec3 a){
  vec3 c=cos(a),s=sin(a);
  v=vec3(v.x,c.x*v.y-s.x*v.z,s.x*v.y+c.x*v.z);v=vec3(c.y*v.x+s.y*v.z,v.y,c.y*v.z-s.y*v.x);
  return vec3(c.z*v.x-s.z*v.y,s.z*v.x+c.z*v.y,v.z);
}
void main(){
  int i=int(aWhat.x+.5);vec3 m=vec3(uMid[i].xy,-50.);
  vec3 w=turn(aPlace-m,uSpin[i].xyz)+m+uMove[i].xyz;
  vRest=aPlace;vN=turn(aNormal,uSpin[i].xyz);vWhat=aWhat;vOwn=vec3(uMid[i].z,uMove[i].w,uMid[i].w);
  vec2 q=w.xy+w.z*vec2(${SLANT[0]},${SLANT[1]});vAt=q;
  vec2 c=(q-uArea.xy)/uArea.zw*2.-1.;
  gl_Position=vec4(c.x,-c.y,clamp(-w.z/900.,-.98,.98),1.);
}`;

export const BLOCK_FRAG = `${FRAG}${ICE}
uniform vec4 uShade; // under the acorn: right, down, size, how dark
in vec3 vRest, vN, vWhat; in vec2 vAt; flat in vec3 vOwn;
void main(){
  vec2 p=vRest.xy;float front=vWhat.z,edge=vWhat.y,open=vOwn.y;
  // The rim of a block shows only once it has come loose, or where it stands free.
  float loose=max(open,vOwn.z*.55);
  vec3 g=normalize(vN);
  if(front>.5)g=normalize(mix(vec3(g.xy*mix(.25,1.,loose),g.z),g,loose));
  vec2 sp=mix(vec2(p.x+p.y,vRest.z*1.4),p,step(.5,front));
  vec4 a=relief(vec2(sp.x*1.2,sp.y*.6),640.),b=relief(sp+vec2(80.,0.),230.),d=relief(sp+vec2(33.,7.),84.);
  vec2 s=a.yz*vec2(1.2,.6)*5.2+b.yz*1.15+d.yz*.16;
  vec3 t=normalize(cross(vec3(0.,1.,0.),g)+vec3(1e-4,0.,0.));
  vec3 n=front>.5?normalize(g-vec3(s,0.)):normalize(g-t*s.x-vec3(0.,0.,s.y)*.6);
  vec2 line=topAt(p.x);float under=max(0.,p.y-line.x),below=max(0.,p.y-line.y);
  // The day comes in from above and from the right side.
  float lit=clamp(exp(-below/250.)*.95+.1+(vOwn.x-.5)*.16,0.,1.);
  float nl=dot(n,SUN);
  vec3 c=depths(p+(1.-front)*vRest.z*vec2(.7,.3),n,lit)*(.5+.85*max(0.,nl*.6+.4));
  // Thin edges let the light through.
  float thin=front*exp(-edge/9.)*loose;
  c+=vec3(.1,.34,.46)*thin*lit*.55*max(0.,nl+.35);
  c*=mix(1.,.8+.2*smoothstep(0.,3.5,edge),front*(1.-open)*smoothstep(.3,.65,noise(p*.013+2.)));
  if(front<.5)c=c*1.15+vec3(.05,.22,.32)*lit*max(0.,nl+.3)*smoothstep(-120.,0.,vRest.z);
  // Broken: white bruise along the crack, light from behind in it.
  float hit=uHit.w*exp(-length(vAt-uHit.xy)/uHit.z);
  c+=open*front*vec3(.34,.6,.72)*(exp(-edge/2.2)*.55+exp(-edge/14.)*.16*(.4+noise(p*.2)))*(.35+lit);
  c+=vec3(.12,.55,.85)*hit*((1.-front)*1.1+front*(exp(-edge/20.)*.75+.16));
  float hd=length(vAt-uHand.xy);
  c+=vec3(.1,.42,.62)*uHand.w*exp(-hd*hd/(uHand.z*uHand.z))*(.5+.5*smoothstep(.6,-.6,a.x))*(1.-.5*front*exp(-edge/4.));
  // What it mirrors: his cave, the sun.
  vec3 e=vec3(0.,0.,1.),r=reflect(-e,n),h=normalize(SUN+e);
  float fr=.035+.6*pow(1.-max(0.,n.z),3.),nh=max(0.,dot(n,h));
  c+=dot(roomOf(r,6.),vec3(.2,.4,.4))*vec3(.35,.85,1.15)*fr*(.35+.65*lit)*1.3;
  c+=vec3(.85,.95,1.)*(pow(nh,120.)*.75+pow(nh,22.)*.1)*(.25+.85*lit);
  // Snow: on every ledge, over the brow, blown into the hollows.
  float hang=8.+15.*noise(vec2(p.x*.045,3.))+7.*noise(vec2(p.x*.17,9.));
  float brow=front*(1.-smoothstep(hang*.8,hang+1.5,under));
  float ledge=(1.-front)*smoothstep(.25,.6,-g.y+d.x*.12)*vOwn.z*(1.-.75*open*step(26.,under));
  float blown=smoothstep(.34,.62,-n.y+.22*d.x-.0009*below)*.55*front;
  float snow=max(max(brow,ledge),blown*lit);
  vec4 k=relief(sp*1.6,120.);
  vec3 sn=normalize(mix(g,vec3(0.,-.75,.66),.55)-vec3(k.yz*.2,0.)-vec3(0.,brow*smoothstep(.2,1.,under/hang)*-.9,0.));
  float sd=max(0.,dot(sn,SUN));
  vec3 white=mix(vec3(.07,.27,.5),vec3(.84,.94,1.),smoothstep(.15,.98,sd))*(.35+.65*lit);
  c=mix(c,white,snow);
  // The letters lie in it: their shade, and rime round them.
  float ink=inkAt(vAt),still=1.-open;
  c*=1.-.5*still*smoothstep(13.,-2.,inkAt(vAt-vec2(-3.,5.)));
  c+=vec3(.42,.62,.74)*still*smoothstep(9.,0.,ink-5.*noise(vAt*.16))*step(-3.,ink)*.42*(.35+.65*noise(vAt*.55));
  float sh=length((vAt-uShade.xy)/vec2(1.45,.75))/uShade.z;
  c*=mix(vec3(1.),vec3(.2,.36,.5),uShade.w*smoothstep(1.5,.45,sh));
  c*=quiet(vAt);
  outColor=show(c,ends(vAt));
}`;

export const NUT_VERT = `${VERT}
uniform vec4 uNut;  // right, down, to us, size
uniform vec4 uAxis; // from the point to the stalk, turned round it
layout(location=0) in vec3 aPlace; layout(location=1) in vec4 aNormal;
out vec3 vO, vN; out float vWhat; out vec2 vAt;
void main(){
  vec3 y=normalize(uAxis.xyz),x=normalize(cross(y,abs(y.z)>.9?vec3(1.,0.,0.):vec3(0.,0.,1.))),z=cross(x,y);
  float c=cos(uAxis.w),s=sin(uAxis.w);vec3 xx=x*c+z*s,zz=z*c-x*s;
  vec3 w=(xx*aPlace.x+y*aPlace.y+zz*aPlace.z)*uNut.w+uNut.xyz;
  vN=xx*aNormal.x+y*aNormal.y+zz*aNormal.z;vO=aPlace;vWhat=aNormal.w;
  vec2 q=w.xy+w.z*vec2(${SLANT[0]},${SLANT[1]});vAt=q;
  vec2 k=(q-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(k.x,-k.y,clamp(-w.z/900.,-.98,.98),1.);
}`;

export const NUT_FRAG = `${FRAG}
uniform vec4 uBlue; // light of the ice from below
in vec3 vO, vN; in float vWhat; in vec2 vAt;
void main(){
  vec3 n=normalize(vN),sun=vec3(.52,-.62,.59),e=vec3(0.,0.,1.);
  float a=atan(vO.z,vO.x);vec3 c;float gloss;
  if(vWhat<.5){
    float line=noise(vec2(a*13.,vO.y*1.7))*.6+noise(vec2(a*31.,vO.y*3.+7.))*.4;
    c=mix(vec3(.36,.155,.042),vec3(.17,.058,.014),line*.75);
    c=mix(c,vec3(.52,.32,.13),smoothstep(-.12,.16,vO.y)*.65);
    c=mix(c,vec3(.05,.022,.008),smoothstep(-.84,-.95,vO.y));
    c*=mix(1.,.62,smoothstep(.62,.8,noise(vO.xy*4.+3.)));
    gloss=1.;
  }else if(vWhat<1.5){
    // Scales like tiles, each row set off from the last.
    float v=vO.y*11.5,row=floor(v),u=a/6.2832*26.+mod(row,2.)*.5;
    vec2 f=vec2(fract(u)-.5,fract(v));
    float tile=length(vec2(f.x*1.25,f.y*.8)),lip=smoothstep(.62,.36,tile);
    vec3 side=normalize(cross(n,vec3(0.,1.,0.))+1e-4);
    n=normalize(n+side*f.x*.9+vec3(0.,.0,0.)+(f.y-.4)*vec3(0.,.5,0.));
    c=mix(vec3(.04,.022,.011),vec3(.25,.15,.075),lip*(.55+.45*hash(vec2(row,floor(u)))));
    gloss=.12;
  }else{c=mix(vec3(.1,.055,.025),vec3(.24,.15,.07),noise(vec2(a*4.,vO.y*9.)));gloss=.1;}
  float nl=dot(n,sun),nh=max(0.,dot(n,normalize(sun+e)));
  vec3 lit=c*(vec3(1.25,1.15,1.)*max(0.,nl*.8+.2)*2.1+vec3(.16,.34,.5)*(.55+.45*n.y)*1.3);
  lit+=gloss*(vec3(1.,.97,.9)*(pow(nh,60.)*.7+pow(nh,12.)*.07)+roomOf(reflect(-e,n),5.)*(.05+.4*pow(1.-max(0.,n.z),4.)));
  lit*=mix(.45,1.,smoothstep(0.,40.,roomAt(vAt).x));
  outColor=show(lit,1.);
}`;
