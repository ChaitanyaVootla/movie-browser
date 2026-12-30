/** Data rot: the shaders. `TRUTH` is the picture as it should be, `KEEP` what the hand and the damage did to it, `SHOW` puts them on the page. */
import { MENDED } from "./rot";

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uSize,uEnd; uniform vec4 uInk,uStillAt; uniform vec2 uDark; // its upper edge, its right end
uniform float uPx,uPhone,uHigh,uTorn,uTick;
uniform sampler2D uRoom,uStill,uLogo,uRelief,uTrue,uKept;
out vec4 outColor;
float hash(vec2 p){uvec2 q=uvec2(ivec2(floor(p))+ivec2(20000));uint x=q.x*747796405u+q.y*2891336453u;x=((x>>((x>>28u)+4u))^x)*277803737u;x=(x>>22u)^x;return float(x)/4294967295.;}
float foot_(vec2 p){return smoothstep(0.,uPhone>.5?46.:70.,uSize.y-p.y);}
vec3 toLight(vec3 v){return mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(.04045,v));}
vec3 screen(vec3 v){v=clamp(v,0.,1.);return mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));}
/** The block a point lies in, as a video codec cuts them: 32 px, some cut into 16, some of these into 8. xy = its corner, z = its side. */
vec3 block(vec2 p){float s=32.;vec2 b=floor(p/s);if(hash(b+3.)>.34){s=16.;b=floor(p/s);if(hash(b+90.)>.74){s=8.;b=floor(p/s);}}return vec3(b*s,s);}
`;
export const SCREEN_VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

export const TRUTH_FRAG = `${COMMON}
vec3 pic(vec2 p){
  vec2 u=(p-uStillAt.xy)/uStillAt.zw;
  // Left of the still its own rows go on, drawn out.
  if(u.x<.03) u.x=.03+(.03-u.x)*.24;
  if(u.x>.97) u.x=.97-(u.x-.97)*.24;
  if(u.y>.97) u.y=.97-(u.y-.97)*.3;
  // His face is his own: where it is, only his hood is known here.
  vec2 f=(u-vec2(.585,.32))/vec2(.095,.19); if(dot(f,f)<1.&&textureLod(uRoom,p/uSize,0.).g<-4.5) u.x-=.13;
  float W=float(textureSize(uStill,0).x);
  return textureLod(uStill,u,max(0.,log2(W/(uStillAt.z*uPx))-.2)).rgb;
}
/** 1 where the dark lies, by row and by how torn it is. */
float dark(vec2 p,vec2 row,float t){
  float d=p.y-uDark.x,h=hash(row),h2=hash(row+vec2(7.,31.)),in_=smoothstep(uPhone>.5?-70.:-165.,24.,row.y*8.+4.-uDark.x);
  float far=uDark.y-p.x;
  // From his back every row reaches as far as it got.
  // (high up: few rows, and short; right over the title: all of them)
  float reach=step(h2,.3+.75*in_)*step(.02,in_)*uDark.y*mix(.1+.34*h,.3+.68*h,in_*in_)+(in_>.95?uSize.x*2.:0.);
  if(uPhone>.5){far=abs(p.x-uSize.x*(h2>.5?0.:1.));reach=uSize.x*(.1+.95*h)*pow(in_,1.2)+(in_>.8?uSize.x*2.:0.);}
  float a=step(far,reach)*step(0.,far)*step(.01,reach);
  // Pieces that came loose, and pieces that are missing.
  vec2 cell=vec2(floor(p.x/mix(40.,120.,h2)),row.y);
  float loose=hash(cell+11.); a=max(a,step(1.-.26*in_*step(far,reach+uSize.x*.24),loose)*step(0.,far)); a*=1.-step(.93+.08*in_,hash(cell+57.))*step(in_,.93);
  float whole=smoothstep(-34.,26.,d);
  return mix(whole,a,t)*step(p.x,uDark.y+20.);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;
  // Rows of 8, 16 or 24 px.
  float r=floor(p.y/8.),big=floor(r/5.),two=floor(r/2.); r=hash(vec2(big,4.))>.6?big*5.:hash(vec2(two,2.))>.35?two*2.:r;
  vec2 row=vec2(0.,r); float t=step(hash(vec2(5.,r)),uTorn*1.02-.01);
  vec3 c=pic(p),b=block(p); float away=1.-smoothstep(-.42,.34,(p.x-uStillAt.x)/uStillAt.z);
  c*=mix(1.,.8,away)*mix(1.,mix(.72,1.,smoothstep(-20.,uDark.x*.9,p.x+p.y*.4)),away);
  // The dark is his hoodie, smeared: mostly its black, here and there the blue and the red of its edges.
  float k=hash(b.xy/8.+vec2(3.,8.)),deep=smoothstep(-10.,70.,p.y-uDark.x),calm=smoothstep(0.,40.,textureLod(uRoom,p/uSize,0.).r);
  vec2 s=vec2(.42+.045*k,.62+.3*hash(row+40.));
  vec3 ink_=textureLod(uStill,s,3.).rgb;
  float streak=texture(uRelief,vec2(p.x/900.+hash(vec2(floor(p.y/3.),3.))*.6,floor(p.y/3.)*.137)).r,wide_=texture(uRelief,vec2(p.x/1300.,r*.071)).r;
  ink_=ink_*.8+vec3(.002,.0035,.0085)+vec3(.003,.019,.026)*smoothstep(.58,.8,streak*.45+wide_*.62)*mix(.35,1.,calm)*step(.45,hash(row+91.));
  float odd=hash(b.xy/8.+vec2(71.,8.)),lively=mix(.01*calm,.085,1.-deep)*t;
  // Blocks that kept something of what was there before: a run of the picture, the red of his edge.
  vec2 bq=vec2(b.x+floor((p.x-b.x)/4.)*hash(row+3.)*4.,p.y); vec3 old=pic(vec2(uStillAt.x+bq.x*.35,bq.y*.6));
  float run=.35+.65*texture(uRelief,vec2(b.x*.013+(p.x-b.x)*.0006,p.y*.021)).r+.35*cos(3.14159*floor(1.+3.*k)*(p.x-b.x)/b.z)*step(.5,k);
  ink_=mix(ink_,old*vec3(.12,.3,.34)*run,step(1.-lively*1.3,odd)*.9); ink_=mix(ink_,vec3(.17,.007,.017)*run,step(odd,lively)*.85);
  // The colours do not come along at the same speed.
  float lag=t*(6.+26.*hash(row+vec2(9.,4.))*(1.-deep*.6));
  float mr=dark(p+vec2(lag,0.),row,t),mg=dark(p-vec2(lag*.35,0.),row,t);
  c=vec3(mix(c.r,ink_.r,mr),mix(c.gb,ink_.gb,mg));
  outColor=vec4(screen(c*foot_(p)),1.);
}`;

const TAKE = `
vec2 uv(vec2 p){return vec2(p.x/uSize.x,1.-p.y/uSize.y);}
vec3 truth(vec2 p){p=clamp(p,vec2(1.),uSize-1.);return textureLod(uTrue,uv(p),log2(max(1.,uPx))).rgb;}
vec4 kept(vec2 p){return texelFetch(uKept,ivec2(clamp(vec2(p.x,uSize.y-p.y),vec2(0.),uSize-1.)),0);}
vec3 now(vec2 p){vec4 k=kept(p);return k.a>.5?k.rgb:truth(p);}
`;
/** The kept picture, at css px. Its alpha: 1 = other than it should be. */
export const KEEP_FRAG = `${COMMON}${TAKE}
uniform vec4 uOp,uBy; uniform float uSince; // op: x, y, dx, dy; by: kind (-1 mends), radius, seed
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y); vec3 b=block(p); vec2 mid=b.xy+b.z*.5,id=b.xy/8.;
  vec4 was=kept(p); outColor=was; float seed=uBy.z;
  if(uBy.x<-.5){
    // Each block is set right in its own time; before that it is set wrong.
    if(was.a<.5) return;
    float at=.75+${(MENDED - 0.95).toFixed(2)}*hash(id+17.),wrong=at-.5-.3*hash(id+5.);
    if(uSince>at){outColor=vec4(0.);return;}
    if(uSince>wrong&&hash(id+29.)>.45){vec2 o=vec2(floor(hash(id+61.)*7.)-3.,floor(hash(id+67.)*3.)-1.)*vec2(24.,16.);vec3 c=truth(p+o);if(hash(id+71.)>.6)c=vec3(c.r*.35,c.g,c.b);outColor=vec4(c,1.);}
    return;
  }
  vec2 to=mid-uOp.xy;
  if(uBy.x<.5){
    float d=length(to*vec2(1.,1.15))/uBy.y; if(d+.55*(hash(id+seed)-.5)>1.) return;
    // Some blocks run ahead, some stay; the red comes after.
    float f=hash(id+13.); f=f<.14?.35:f>.8?1.45:1.; vec2 by=floor(uOp.zw*f*(1.-.35*d*d)+.5);
    if(abs(by.x)+abs(by.y)<.5) return;
    vec3 c=now(p-by); c.r=mix(c.r,now(p-floor(by*.45+.5)).r,.85); outColor=vec4(c,1.);
  } else if(uBy.x<1.5){
    float d=length(to*vec2(.82,1.25))/uBy.y; if(d+.7*(hash(id+seed)-.5)>1.) return;
    float k=hash(id+seed+3.),k2=hash(id+seed+9.); vec3 c;
    vec2 o=(vec2(hash(id+seed+21.),hash(id+seed+27.))-.5)*vec2(520.,260.);
    vec3 dc=textureLod(uTrue,uv(clamp(mid+o*.5,vec2(9.),uSize-9.)),log2(b.z*uPx)).rgb;
    if(k<.42) c=now(floor(p+o));
    else if(k<.74){
      // What is left of a block when only one of its waves came through.
      vec2 w=floor(vec2(hash(id+seed+31.),hash(id+seed+37.))*vec2(5.,4.)),q=(p-b.xy)/b.z;
      float v=cos(3.14159*w.x*q.x)*cos(3.14159*w.y*q.y); vec3 tint=k2<.5?vec3(-.05,.34,.36):k2<.8?vec3(.42,.03,.06):vec3(.3,.34,.33);
      c=dc+tint*v*.62;
    } else if(k<.9){vec2 q=vec2(b.x,p.y);c=now(q);}
    else c=k2<.5?vec3(.02,.72,.76):vec3(.62,.05,.1);
    outColor=vec4(clamp(c,0.,1.),1.);
  } else {
    float r=floor(p.y/8.); float d=abs(r*8.+4.-uOp.y)/uBy.y; if(d>1.) return;
    float f=hash(vec2(r,floor(seed/90.)+2.)),g=hash(vec2(r,77.)); f=f<.42?0.:f<.6?.5:f<.88?1.:1.9; if(uOp.y>uDark.x+20.||uOp.y<uDark.x-40.) f*=g<.42?-1.:1.;
    float by=floor(uOp.z*f*(1.-.5*d)+.5); if(abs(by)<.5) return;
    vec3 c=now(p-vec2(by,0.)); c.r=mix(c.r,now(p-vec2(floor(by*.5),0.)).r,.8); outColor=vec4(c,1.);
  }
}`;

export const SHOW_FRAG = `${COMMON}${TAKE}
uniform float uCoarse,uLine,uHurt,uKick; uniform vec2 uKickAt;
void main(){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;
  vec2 room=textureLod(uRoom,p/uSize,0.).rg;
  vec3 c=textureLod(uTrue,uv(p),0.).rgb;
  if(uHurt>.5){vec4 k=kept(p);if(k.a>.5)c=k.rgb;}
  float ink=length(max(max(uInk.xy-p,p-uInk.xy-uInk.zw),0.)),bright=0.;
  if(uCoarse>0.&&p.x>uLine){
    // Every block lets go of its detail in its own time, then with its neighbours.
    float s=uPhone>.5?64.:128.; vec3 to=c;
    for(int i=0;i<4;i++){
      vec2 b=floor(p/s); if(uCoarse*4.4-float(3-i)-.4>hash(b+float(i)*7.)*.8+float(3-i)*.05){
        float slip=(hash(b+vec2(uTick*.25,9.))>.8&&uCoarse<1.)?s*(hash(b+4.)>.5?1.:-1.):0.;
        vec2 m=(b+.5)*s+vec2(slip,0.); to=textureLod(uTrue,uv(clamp(m,vec2(s*.4),uSize-s*.4)),log2(s*uPx)-.6).rgb;
        float l=dot(to,vec3(.3,.6,.1)); to=clamp(mix(vec3(l),to,1.35),0.,1.); float k=hash(b+vec2(41.,float(i)));
        to*=.86+.28*k; to=k>.93?vec3(.5,.045,.085)*(.5+l):to; break;}
      s*=.5;
    }
    to*=mix(.62,1.,smoothstep(0.,60.,min(ink,room.x*1.4))); c=to;
  }
  if(uLine>=0.){float d=uLine-p.x;bright=smoothstep(46.,0.,d)*step(0.,d);c=c*(1.+.5*bright)+vec3(.0,.05,.055)*bright;c=mix(c,vec3(.86,1.,1.),smoothstep(2.2,.8,abs(d)));}
  float cov=smoothstep(-4.,1.,room.y)*(1.-smoothstep(uEnd.x,uEnd.y,p.x));
  if(uPhone>.5) cov*=smoothstep(uStillAt.y+4.,uStillAt.y+40.,p.y);
  // The title: its rows jump when it is hit, and leave their colours behind.
  float r=floor(p.y/6.),by=uKick*(hash(vec2(r,floor(uTick*.5)))-.35)*2.*exp(-abs(p.y-uKickAt.y)/70.)*exp(-pow((p.x-uKickAt.x)/260.,2.));
  vec2 u=(p-uInk.xy)/uInk.zw; vec2 o=vec2(by/uInk.z,0.);
  vec4 a=texture(uLogo,clamp(u-o,0.,1.)),g=texture(uLogo,clamp(u-o*.2,0.,1.)); vec2 in2=step(abs(u-o-.5),.5+.25/uInk.zw),in3=step(abs(u-o*.2-.5),.5+.25/uInk.zw);
  a*=in2.x*in2.y; g*=in3.x*in3.y; float ghost=g.a*(1.-a.a)*smoothstep(.5,4.,abs(by));
  c=mix(c,vec3(.02,.7,.74),ghost*.75);
  // A soft dark edge keeps the letters off what runs behind them.
  c*=mix(.7,1.,smoothstep(0.,64.,ink));
  c=mix(c,screen(a.rgb/max(a.a,1e-3)*vec3(1.42,1.,1.)),a.a); cov=max(cov,a.a);
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);
  outColor=vec4((c+(n-.5)/255.)*cov,cov);
}`;
