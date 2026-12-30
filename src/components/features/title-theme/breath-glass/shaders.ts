/**
 * The glass on the graphics card. The mist lives in one coarse field (about 2.5 px a cell), half floats:
 *   r wetness (1 and more = as misty as it gets), g wiped (a ramp: 0.5 is the edge of the clear streak, more
 *   further in, so it closes from its sides), b a finger's trace (the same ramp, it stays for minutes), a beads.
 * No `for` over textures and one output each: these link in a moment on Windows.
 */
const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
`;

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const NOISE = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;

/** The sheet of water of the third go: how far down it is at this x. */
const SHEET = `
uniform vec4 uSheet; // front y, tongue length, film, clock
float sheet(float x){
  // An almost even front with round fingers of water that run ahead of it.
  float a=vn(vec2(x*.019+2.,3.)),b=vn(vec2(x*.05,9.));
  return uSheet.x+uSheet.y*(1.75*a*a*a+.55*b*b*b+.45*vn(vec2(x*.006,5.))-.7);
}
`;

/** One step of the mist. Rows run from the top: v = y / height. */
export const MIST_FRAG = `${HEAD}
uniform sampler2D uState,uKeep;
uniform vec2 uSize;
uniform float uDt,uAge,uLive,uDry;
uniform vec4 uA0,uA1,uA2; // breaths: x, y, reach, front (0 = none)
uniform vec4 uB0,uB1,uB2; // force, seed, 1 while it spreads, 0
out vec4 o;
${NOISE}${SHEET}
float take(float h,vec2 p,vec4 a,vec4 b,float thin,inout float cap){
  if(a.w<=0.)return h;
  vec2 q=(p-a.xy)*vec2(1.,1.12)/a.z;
  float d=length(q);
  // An uneven front: big lobes and small teeth.
  mat2 turn=mat2(.8,.6,-.6,.8);
  vec2 k=turn*q,m=turn*k;
  float lobes=vn(k*1.7+b.y)*.36+vn(m*2.6+b.y*2.3)*.30+vn(q*5.3+b.y*1.7)*.22+vn(k*15.+b.y)*.12-.5;
  d*=1.+lobes*.66;
  float here=smoothstep(d-.02,d+.34,a.w);
  float goal=(b.x+.45*min(1.,h))*pow(max(0.,1.-d*d),1.55)*thin*here;
  // Only the front closes a wiped streak: what is drawn into the fresh mist behind it stays.
  if(b.z>.5&&a.w<d+.58)cap=min(cap,1.9*(1.-smoothstep(d-.02,d+.30,a.w)*smoothstep(1.02,.7,d)));
  return h<goal?h+(goal-h)*(1.-exp(-uDt*7.)):h;
}
void main(){
  vec2 uv=gl_FragCoord.xy/vec2(textureSize(uState,0));
  vec4 s=texture(uState,uv),k=texture(uKeep,uv);
  vec2 p=uv*uSize;
  float thin=(1.-.62*k.r)*(1.-.6*k.g);
  float live=k.b*(1.-.7*k.r)*uLive;
  float h=s.r,cap=9.;
  h=take(h,p,uA0,uB0,thin,cap);
  h=take(h,p,uA1,uB1,thin,cap);
  h=take(h,p,uA2,uB2,thin,cap);
  // It leaves evenly everywhere, so a breath draws back from its rim.
  float rate=uDry*(.62+.76*k.a);
  h=h>live?max(live,h-rate*uDt):min(live,h+.028*uDt);
  // Fresh mist settles on a wiped streak too; without any the glass just stays clear.
  float g=min(cap,s.g-uDt*(.012+.05*min(1.,h))*(.55+.9*k.a));
  float t=s.b*(1.-uAge);
  float seen=min(1.,h);
  float bead=s.a+(seen-s.a)*(1.-exp(-uDt*(seen>s.a?.55:.13)));
  float gone=smoothstep(-5.,5.,sheet(p.x)-p.y);
  h*=1.-gone;g*=1.-gone;t*=1.-gone;bead*=1.-gone;
  o=vec4(h,max(0.,g),t,bead);
}`;


/** Wiped ways: a capsule each, drawn into the field. Data: x0,y0,x1,y1 | radius, ramp, trace, how much mist there was to wipe. */
export const WIPE_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aWay;
layout(location=1) in vec4 aHow;
uniform vec2 uSize;
out vec2 vP;flat out vec4 vWay;flat out vec4 vHow;
void main(){
  vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;
  vec2 a=aWay.xy,b=aWay.zw,d=b-a;float l=length(d);
  vec2 n=l>1e-3?d/l:vec2(1,0);
  float r=aHow.x+aHow.y+3.;
  vP=(a+b)*.5+n*c.x*(l*.5+r)+vec2(-n.y,n.x)*c.y*r;
  vWay=aWay;vHow=aHow;
  gl_Position=vec4(vP/uSize*2.-1.,0,1);
}`;
export const WIPE_FRAG = `${HEAD}
in vec2 vP;flat in vec4 vWay;flat in vec4 vHow;
uniform float uWhat; // 0: mist and beads go; 1: the ramps come
out vec4 o;
${NOISE}
void main(){
  vec2 a=vWay.xy,b=vWay.zw-a,p=vP-a;
  float t=clamp(dot(p,b)/max(1e-4,dot(b,b)),0.,1.);
  float r=vHow.x*(.93+.16*vn(vP*.11)+.07*vn(vP*.4));
  float w=max(0.,.5+(r-length(p-b*t))/(2.*vHow.y));
  if(uWhat<.5){float g=smoothstep(.45,.95,w);o=vec4(0,0,0,g*.96);}
  else o=vec4(0.,w*vHow.w,w*vHow.z,0.);
}`;

/** What is outside, how it looks through clean glass, and how much of it gets here. */
const OUTSIDE = `
uniform sampler2D uPhoto,uSoft;
uniform vec4 uView,uEdge; // picture x,y,w,h | dawn from,to, dusk from,to
uniform vec3 uBase;
uniform vec2 uTop; // height of the shade at the top, how dark
uniform float uDeep;
vec2 place(vec2 p){return (p-uView.xy)/uView.zw;}
float lumOf(vec3 c){return dot(c,vec3(.299,.587,.114));}
// The lamp behind the fog, the one warm thing.
float lamp(vec2 u){vec2 d=(u-vec2(.60,.24))*vec2(1.,.8);return exp(-dot(d,d)*9.);}
vec3 tint(float y,vec2 u){
  float l=lamp(u);
  vec3 cold=mix(vec3(.62,.86,1.16),vec3(.90,.985,1.04),smoothstep(.05,.75,y));
  vec3 warm=vec3(1.16,1.,.80);
  return y*mix(cold,warm,l*(.42+.36*uDeep)*smoothstep(.16,.6,y));
}
vec3 clean(float g,vec2 u){
  float y=pow(g,1.75)*.84;
  float deep=clamp((g-.17)/.60,0.,1.);
  deep=pow(deep,1.22)*(.80+.20*lamp(u));
  return tint(mix(y,deep,uDeep),u);
}
float dawn(float x){return smoothstep(uEdge.x,uEdge.y,x);}
float dusk(float y){return 1.-smoothstep(uEdge.z,uEdge.w,y);}
float shade(float y){return 1.-uTop.y*(1.-smoothstep(0.,uTop.x,y))*(1.-smoothstep(0.,uTop.x*1.6,y)*.5);}
`;

export const GLASS_FRAG = `${HEAD}
uniform sampler2D uState,uTile,uFine,uKeep;
uniform vec2 uRes,uSize,uEnd;
uniform float uRatio;
out vec4 o;
${NOISE}${SHEET}${OUTSIDE}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  vec2 p=px/uRes*uSize,uv=p/uSize;
  vec2 c=1./vec2(textureSize(uState,0));
  vec4 s=texture(uState,uv);
  vec2 e=vec2(texture(uState,uv+vec2(c.x,0)).g-texture(uState,uv-vec2(c.x,0)).g,texture(uState,uv+vec2(0,c.y)).g-texture(uState,uv-vec2(0,c.y)).g);
  vec2 kept=texture(uKeep,uv).rg;
  float near=kept.r,calm=1.-.94*kept.g;
  // Droplets on the glass, fine and fat: place in the drop, birth, height.
  vec4 t1=texture(uFine,px/1024.),t2=texture(uTile,px/1024.+vec2(.31,.67));
  float fray=(t1.b-.5)*.10+(vn(p*.55)-.5)*.12;
  float open=smoothstep(.43,.57,s.g+fray*step(.02,s.g));
  float ghost=smoothstep(.40,.66,s.b+fray*step(.02,s.b));
  float wet=min(1.,s.r)*(1.-.52*ghost)*(1.-open);
  float veil=smoothstep(.02,.80,wet)*calm;
  float bead=max(s.a*(1.-open),veil*.75)*calm;
  // A trace keeps fewer of them.
  bead*=1.-.55*ghost;
  float grow1=smoothstep(t1.b*.92,t1.b*.92+.24,bead);
  // The fat ones take their time, and need it wet; along a wiped edge they are always there.
  float brim=smoothstep(.20,.40,s.g)*(1.-smoothstep(.62,1.05,s.g));
  float grow2=smoothstep(t2.b,t2.b+.42,max(s.a*1.12,min(1.5,s.r)*.72)*(1.-open)*(1.-.5*ghost)*calm+brim*.62*smoothstep(.1,.5,s.r));
  grow2=max(grow2,open*step(t2.b,.53)*(.45+t1.r*.2)*smoothstep(.1,.5,s.r));
  float cone1=t1.a-1.+grow1,cone2=t2.a-1.+grow2;
  float dome1=clamp(cone1*1.7*uRatio+.35,0.,1.)*step(.02,grow1)*step(.001,t1.a);
  float dome2=clamp(cone2*3.4*uRatio+.2,0.,1.)*step(.05,grow2)*step(.001,t2.a);
  vec2 n1=(t1.rg*2.-1.)/max(.2,grow1)*dome1,n2=(t2.rg*2.-1.)/max(.2,grow2);
  // Water pushed to the sides of a streak: a rounded lip along its edge, broken into lengths.
  float lip=smoothstep(.16,.36,s.g)*(1.-smoothstep(.52,.78,s.g))*step(.001,s.g);
  float len=max(length(e),1e-4);
  vec2 along=e/len;
  float beads=smoothstep(.30,.72,vn(p*.17+3.)*.6+vn(p*.36)*.4);
  lip*=smoothstep(.02,.10,len)*(.2+.8*beads)*smoothstep(.06,.5,s.r)*(1.-.85*ghost*(1.-open));
  vec2 bend=along*(s.g-.40)*4.*lip;
  // A film of water left in the streak, thin and uneven.
  vec2 film=vec2(vn(p*vec2(.09,.05)+7.)-.5,vn(p*vec2(.05,.09)+31.)-.5)*open*3.2*smoothstep(.02,.3,s.g);
  // The sheet of the third go: ropes of water that run down over the glass.
  float f=sheet(p.x)-p.y,lips=0.;
  if(uSheet.z>.001&&f>-14.){
    float ropes=vn(vec2(p.x*.075,(p.y-uSheet.w*330.)*.009))+.5*vn(vec2(p.x*.21,(p.y-uSheet.w*470.)*.017));
    float ropeX=vn(vec2((p.x+2.)*.075,(p.y-uSheet.w*330.)*.009))+.5*vn(vec2((p.x+2.)*.21,(p.y-uSheet.w*470.)*.017));
    float thick=uSheet.z*exp(-max(0.,f)/260.)*smoothstep(-2.,7.,f);
    film+=vec2((ropes-ropeX)*165.,(ropes-.75)*20.)*thick;
    lips=smoothstep(-3.,3.,f)*(1.-smoothstep(4.,20.,f))*uSheet.z;
    film.y-=lips*26.;
  }
  vec2 at=p+film+bend*9.;
  vec2 u=place(at);
  float sharp=lumOf(texture(uPhoto,u).rgb),soft=texture(uSoft,u).r;
  float outX=step(0.,u.x)*step(u.x,1.);
  sharp=mix(soft,sharp,outX);
  float day=dawn(p.x),below=dusk(p.y),light=mix(.27,1.,day);
  vec3 view=clean(sharp,u)*mix(.13,1.,day);
  // Mist: every droplet takes light from a wide piece of the fog and hands it on. Pale, soft, never a flat film.
  float lum=soft*.60+.26;
  // Breathed on twice it turns white.
  lum+=.07*lamp(u)+.18*smoothstep(1.,2.3,s.r)*(1.-ghost);
  vec3 pale=tint(lum,u)*vec3(.985,1.,1.02)*light;
  // The droplets themselves: dark towards the sky, bright below, with their dark rims.
  float grain=n1.y*.125+n1.x*.03;
  float rim=dome1*(1.-smoothstep(.0,.5,cone1))*.07;
  float gaps=(1.-dome1)*.085*smoothstep(.15,.7,veil);
  pale*=1.+(grain-rim-gaps)*(.55+.45*veil);
  float through=1.-veil*(.90-.16*(1.-dome1));
  vec3 col=mix(pale,view,through);
  // Beads without a veil round them (a rim that has drawn back, the streak): little lenses on clear glass.
  float lone=dome1*(1.-veil);
  float flip=texture(uSoft,vec2(u.x,.30-n1.y*.42)).r;
  col=mix(col,tint(flip*(.62+.5*n1.y),u)*light*.92,lone*.72);
  float turn=texture(uSoft,vec2(u.x-n2.x*.10,.44-n2.y*.40)).r,far=min(1.,length(n2));
  // Darker than the mist above, bright at the foot, a dark rim, one small light.
  vec3 lens=tint(turn*(.74+.52*n2.y),u)*mix(.30,1.,day);
  lens*=1.-.55*smoothstep(.55,1.,far)*(1.-.7*max(0.,n2.y));
  vec2 spark=n2-vec2(-.32,-.40);
  lens+=vec3(1.,.97,.9)*exp(-dot(spark,spark)*15.)*.42*light*smoothstep(.4,.9,grow2);
  col=mix(col,lens,dome2*mix(.55,.9,smoothstep(.2,.9,grow2)));
  // The lip: a dark line and a bright one.
  float side=dot(along,normalize(vec2(-.35,-.94)));
  col*=1.-lip*.34*smoothstep(.30,.5,s.g);
  col+=vec3(.80,.90,1.)*light*lip*(.16+.34*max(0.,side))*(1.-smoothstep(.24,.46,s.g));
  col*=1.-lips*.42;
  col+=vec3(.9,.96,1.)*light*lips*smoothstep(12.,3.,f)*.22;
  // Close to a painted letter the glass stays a little clearer.
  col*=1.-.10*near*veil;
  col=mix(uBase,col,below*shade(p.y));
  col+=(hash(px)-.5)/255.;
  float a=1.-smoothstep(uEnd.x,uEnd.y,p.y);
  o=vec4(max(col,0.)*a,a);
}`;

/** Drops that live. Data: x, y, radius, stretch | seed, lean, 0, 0. */
export const DROP_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aAt;
layout(location=1) in vec4 aHow;
uniform vec2 uSize;
out vec2 vQ;flat out vec4 vAt;flat out vec4 vHow;
void main(){
  vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;
  vec2 q=c*vec2(1.5,1.5)+vec2(0.,c.y<0.?-1.9*aAt.w:.25*aAt.w);
  vQ=q;vAt=aAt;vHow=aHow;
  vec2 p=aAt.xy+q*aAt.z;
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0,1);
}`;
export const DROP_FRAG = `${HEAD}
in vec2 vQ;flat in vec4 vAt;flat in vec4 vHow;
uniform float uRatio;
uniform vec2 uEnd;
out vec4 o;
${NOISE}${OUTSIDE}
void main(){
  vec2 q=vQ;
  float s=vAt.w,seed=vHow.x;
  // Hanging and running drops are drawn out upwards and heavy below.
  float up=max(0.,-q.y);
  q.x+=vHow.y*up*.35;
  q.y=q.y<0.?q.y/(1.+1.75*s):q.y/(1.+.16*s);
  q.x*=1.+s*.62*smoothstep(0.,1.15,-q.y)-s*.05;
  float a=atan(q.y,q.x);
  float rag=(1.-.7*s)*(.075*sin(a*2.+seed)+.05*sin(a*3.+seed*1.7)+.028*sin(a*5.+seed*2.3));
  float d=length(q)/(1.+rag);
  float px=1.25/(vAt.z*uRatio);
  float cover=1.-smoothstep(1.-px,1.+px*.4,d);
  if(cover<=0.)discard;
  float r=min(d,1.),dome=sqrt(max(0.,1.-r*r));
  vec2 n=q/max(d,1e-3)*r;
  float big=smoothstep(1.4,4.2,vAt.z);
  // A lens: the whole scene, small and upside down.
  vec2 mid=place(vAt.xy);
  float lift=r*r*.35+.65;
  vec2 u=vec2(mix(mid.x,.47,.45)-n.x*lift*.40,.52-n.y*lift*.46);
  float sharp=lumOf(textureLod(uPhoto,u,4.2).rgb),soft=texture(uSoft,u).r;
  float g=mix(soft,sharp,.75);
  float day=dawn(vAt.x),light=mix(.40,1.,day);
  float y=pow(g,1.35)*1.02;
  // Sky at its foot, ground at its head.
  y*=mix(.42,1.24,smoothstep(-.85,.75,n.y));
  vec3 col=tint(y,u)*light;
  // Towards the rim it looks sideways, into the dark; at the foot a line of light comes round.
  float rim=smoothstep(.55,1.,r);
  col*=1.-rim*mix(.84,.42,smoothstep(.1,.95,n.y));
  col+=vec3(.92,.98,1.)*light*smoothstep(.60,.86,r)*(1.-smoothstep(.86,1.,r))*smoothstep(.25,.95,n.y)*.26*big;
  // One small light.
  vec2 h=n-vec2(-.30,-.42);
  h.x*=1.35;
  col+=vec3(1.,.95,.86)*exp(-dot(h,h)*mix(20.,46.,big))*mix(.62,.9,big)*light;
  col=mix(uBase,col,dusk(vAt.y)*shade(vAt.y));
  float alpha=cover*mix(.80,.97,rim)*(1.-smoothstep(uEnd.x,uEnd.y,vAt.y));
  o=vec4(col*alpha,alpha);
}`;

/**
 * The scatter of droplets, once each for the fine and the fat ones: where in the drop (xy), birth (how much mist
 * it takes to see it), height as a cone (so a drop can be drawn at any size up to its own). Tiles.
 */
export const TILE_FRAG = `${HEAD}
uniform float uRatio,uFat;
out vec4 o;
${NOISE}
void one(vec2 p,vec2 q,float many,float size,float skip,float salt,float early,inout vec4 best){
  // cells across the tile: a whole number, so it repeats
  vec2 cell=floor(p)+q,id=mod(cell,many);
  vec2 r=hash2(id+salt),r2=hash2(id*1.7+salt+51.3);
  if(r2.x<skip)return;
  vec2 c=cell+.5+(r-.5)*.9;
  float rad=size*(.45+.55*r2.y*r2.y);
  vec2 d=(p-c)/rad;
  // Not quite round: some have just met their neighbour.
  float a=atan(d.y,d.x),l=length(d)*(1.+uFat*(.13*sin(a*2.+r.x*19.)+.08*sin(a*3.+r.y*20.)+.04*sin(a*5.+r.x*31.)));
  if(l>=1.)return;
  float birth=clamp(early+(1.-early)*fract(r2.x*7.3+r.y),0.,1.);
  if(1.-l>best.a)best=vec4(d*.5+.5,birth,1.-l);
}
void layer(vec2 p,float many,float size,float skip,float salt,float early,inout vec4 best){
  vec2 q=p*many/1024.;
  one(q,vec2(-1,-1),many,size,skip,salt,early,best);one(q,vec2(0,-1),many,size,skip,salt,early,best);one(q,vec2(1,-1),many,size,skip,salt,early,best);
  one(q,vec2(-1,0),many,size,skip,salt,early,best);one(q,vec2(0,0),many,size,skip,salt,early,best);one(q,vec2(1,0),many,size,skip,salt,early,best);
  one(q,vec2(-1,1),many,size,skip,salt,early,best);one(q,vec2(0,1),many,size,skip,salt,early,best);one(q,vec2(1,1),many,size,skip,salt,early,best);
}
void main(){
  vec2 p=gl_FragCoord.xy;
  vec4 best=vec4(.5,.5,1.,0.);
  float z=1./uRatio;
  if(uFat>.5){
    z*=uFat; // smaller on a small picture
    layer(p,floor(96.*z),.36,.30,3.,.34,best);
    layer(p,floor(58.*z),.34,.52,71.,.50,best);
    layer(p,floor(31.*z),.24,.62,137.,.62,best);
  }else{
    layer(p,floor(300.*z),.66,.04,3.,.0,best);
    layer(p,floor(176.*z),.50,.40,71.,.2,best);
  }
  o=best;
}`;
