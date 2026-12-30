/**
 * The matches and their smoke: strips of the same shape, drawn in one go from the farthest to the nearest, so whatever stands in
 * front covers what is behind it. The strips follow the bent stick; edges are worked out per pixel (smooth, and soft where the
 * lens is out of focus). The fire itself is gas (gas.ts): after it the matches in front of it are drawn once more, dark against it,
 * and then the small lights: hissing heads and glowing tips. Lengths in matches: 1 = a usual match.
 */
import { AREA_VERT, COMMON, DRIFT, STAND } from "./common.glsl";

export const STEPS = 10;

export const THINGS_VERT = `#version 300 es
${COMMON}
${STAND}
uniform vec4 uFace;                // no smoke goes over it
uniform vec4 uOver;                // what is drawn: 0 all, 1 matches in front of the fire, 2 lights; how dark it is after the fire
out vec2 vP;
out float vClear;
flat out int vKind;
flat out vec4 vBody;   // length, half thickness, turn, seed
flat out vec4 vFire;   // char line, flame, hiss (how far through it is), glow
flat out vec4 vMore;   // ash or size of the hiss, softness, smoke, how near (0..1)
flat out vec4 vLight;  // of the fire here, its direction (right, to us), of the still
flat out vec4 vRest;   // direction of the still's light, open, how far away
void main(){
  int id=int(aMore.x+.5);
  int kind=uOver.x>1.5?1:id%4,i=id/4;
  vec4 a=state(i,0),b=state(i,1),c=state(i,2);
  bool tip=a.w>.01&&a.y<=.001&&b.z>.5;
  bool gone=kind==0?b.z<=.001:kind==1?!(tip||(a.z>0.&&c.z>.16)):b.w<=.001;
  vClear=1.;vKind=kind;vP=vec2(0.);vBody=vec4(0.);vFire=vMore=vLight=vRest=vec4(0.);
  gl_Position=vec4(2.,2.,2.,1.);
  if(gone)return;
  float s=aSpot.z,up=aSpot.w,tall=aBody.x,seed=aMore.y;
  float side=float(gl_VertexID%2)*2.-1.,t=float(gl_VertexID/2)/${STEPS}.;
  float line=charLine(a.x);
  float ground=(1.-b.z)*tall;
  float blur=abs(s/uFire.w-1.)*(s>uFire.w?3.4:3.2);
  float margin=(blur+1.2)/s;
  float to=kind==0?mix(ground,tall+.03+margin,t):kind==1?tall-.05:tall-.03;
  vec2 dir;
  vec2 p=along(ground,to,line,b,c.w,dir);
  vec2 at=aSpot.xy+vec2(p.x*s,-p.y*up);
  vec2 here=vec2(aSpot.x,aSpot.y);
  float light=net(here);
  vec2 grad=vec2(net(here+vec2(34.,0.))-net(here-vec2(34.,0.)),net(here+vec2(0.,20.))-net(here-vec2(0.,20.)));
  float half_=0.;
  if(kind==0){
    vec2 T=vec2(dir.x*s,-dir.y*up);
    vec2 N=normalize(vec2(-T.y,T.x));
    half_=mix(.056,.098,smoothstep(tall-.32,tall-.24,to))*aBody.y+margin;
    at+=N*side*half_*s;
    vP=vec2(side*half_,to);
  }else if(kind==1){
    // A glowing tip is a point of light, as wide as the lens is out of focus; a hiss flies to one side.
    float r=tip?max(1.25*s/uFire.w,blur*.8)*4.:s*(.14+.62*c.z);
    vec2 q=vec2(side,t*2.-1.);
    float way=(seed-.5)*2.,turn=sign(way)*(.35+1.1*abs(way));
    vec2 d=vec2(sin(turn),-cos(turn));
    at+=tip?q*r:(d*(q.y*.5+.38)+vec2(-d.y,d.x)*q.x*.5)*r*2.;
    vP=tip?q*4.:vec2(q.x,q.y+.76);
    vClear=tip?clamp(blur*.8/max(1.05*s/uFire.w,.1)-.6,0.,1.):0.;
  }else{
    // A thread that rises straight and only then begins to wander.
    float age=b.w,q=t;
    float high=(.35+2.6*sqrt(age))*q;
    float away=sin(q*4.2-uView.w*1.7+seed*40.)*.10*q*q+sin(q*11.-uView.w*2.9+seed*17.)*.05*q*q*q+c.x*q*q*1.3+(seed-.5)*.24*q*age;
    half_=.012+.085*q*q*(.5+age);
    at+=vec2((away+side*half_)*s,-high*mix(up,s,.6));
    vP=vec2(side,q);
    vClear=smoothstep(.85,1.3,distance(at,uFace.xy)/uFace.z);
  }
  vBody=vec4(tall,.0355*aBody.y,aBody.w,seed);
  vFire=vec4(line,a.yzw);
  vMore=vec4(c.z,(blur+.55)/s,b.w,(float(i)+.5)/uFire.z);
  float g=length(grad)+.02;
  vLight=vec4(light,grad/g,aMore.z*(1.-.78*uOver.y));
  vec2 rest=normalize(vec2(uFire.x-aSpot.x,-150.));
  vRest=vec4(rest,aMore.w,clamp((s/uFire.w-.5)*2.6,0.,1.));
  gl_Position=vec4(at.x/uView.x*2.-1.,1.-at.y/uView.y*2.,0.,1.);
}`;

export const THINGS_FRAG = `#version 300 es
${COMMON}
${DRIFT}
uniform vec4 uOver;
uniform vec4 uArea;  // of the gas, px
uniform vec2 uGrain; // px of the page per pixel, 0
in vec2 vP;
in float vClear;
flat in int vKind;
flat in vec4 vBody;
flat in vec4 vFire;
flat in vec4 vMore;
flat in vec4 vLight;
flat in vec4 vRest;
out vec4 o;
const vec3 FIRE=vec3(1.,.52,.2);
const vec3 STILL=vec3(1.,.55,.3);
vec3 shown(vec3 c){return pow(1.-exp(-c*1.55),vec3(.4545));}

// Coal glows in soft patches, not along lines.
float coals(float x,float v,float seed){
  vec2 p=vec2(x*.62+v*.41,v*.55-x*.47)+seed*vec2(3.3,6.1);
  return smoothstep(.56,.82,texture(uNoise,p).g*.65+texture(uNoise,p*2.7).b*.35);
}
vec4 match(){
  float x=vP.x,v=vP.y,tall=vBody.x,seed=vBody.w,soft=vMore.y;
  vec4 fib=texture(uNoise,vec2(x*4.6+seed*5.3,v*.31+seed*3.1));
  vec4 rough=texture(uNoise,vec2(x*2.4+seed*2.7,v*2.1+seed*8.9));
  float over=v-vFire.x+(texture(uNoise,vec2(x*.55+seed*7.7,v*.5+seed*4.3)).b-.5)*.07+(seed-.5)*x*.8;
  float black=vFire.x>tall-.02?0.:smoothstep(-.012,.02,over);
  // The square stick: two sides of it are seen, the edge between them wherever it is turned.
  float ct=cos(vBody.z),st=sin(vBody.z);
  float wide=vBody.y*(1.+(rough.r-.5)*.1)*mix(1.,.5+.24*rough.g,black);
  float hw=wide*(ct+st)*.86,edge=wide*(st-ct)*.86;
  float d=abs(x+(fib.r-.5)*.008)-hw;
  float cover=1.-smoothstep(-soft,soft,d);
  vec2 n=x<edge?vec2(-ct,st):vec2(st,ct);
  float grain=.62*fib.b+.5*fib.a;
  vec3 wood=mix(vec3(.58,.39,.2),vec3(.82,.62,.38),fract(seed*7.3)*.6+.3*rough.r)*(.5+.92*grain);
  wood*=1.-.45*smoothstep(.62,.8,fib.g)*smoothstep(.4,.7,rough.b);
  wood=mix(wood,wood*vec3(1.25,1.2,1.1),smoothstep(.004,.0,abs(x-edge)-.001));
  // Toasted just under the black.
  wood=mix(wood,wood*vec3(.10,.055,.03),pow(smoothstep(-.27,.01,over),1.6)*step(vFire.x,tall-.02));
  // A thin coat of the head runs down the stick.
  float skirt=smoothstep(-.012,.012,v-tall+.185+(rough.b-.5)*.05);
  wood=mix(wood,vec3(.2,.022,.018),skirt*.92);
  vec3 coal=vec3(.017,.015,.015)*(.4+2.*fib.a)+vec3(.012)*smoothstep(.55,.75,rough.a);
  coal=mix(coal,vec3(.085,.083,.085)*(.4+.9*fib.b),vMore.x*smoothstep(.42,.66,rough.g)*smoothstep(-.02,.22,over));
  vec3 skin=mix(wood,coal,black);
  float shut=mix(.05+.6*vRest.z,1.,smoothstep(.18,.9,v/tall));
  shut*=mix(.25,1.,smoothstep(0.,.13,v));
  float fire=vLight.x*(.12+.88*max(0.,dot(n,vLight.yz)));
  // The black is seen by the fire round it: a dry sheen along the cracks.
  skin+=black*vec3(.05,.046,.045)*fib.b*smoothstep(.02,.3,vLight.x);
  float still=vLight.w*(.05+.95*max(0.,dot(n,vRest.xy)));
  vec3 lit=FIRE*fire*2.3+STILL*still*1.5+vec3(.1,.078,.062)*vLight.w;
  // Its own flame warms the wood below it.
  lit+=FIRE*vFire.y*1.7*exp(-max(0.,vFire.x-v)*8.)*(1.-black*.7);
  vec3 col=skin*lit*shut;
  float glow=vFire.w,seam=exp(-pow((over-.002)/.010,2.));
  float vein=coals(x,v,seed)*(.4+.6*fib.a);
  col+=(vec3(1.,.27,.035)*seam*(.35+1.1*rough.g)*mix(.12*glow,1.,min(1.,vFire.y*1.6))+vec3(1.,.13,.014)*black*(vein*vein*.16+.012)*min(1.,.1+vFire.y*1.4)*exp(-max(0.,over)*5.))*glow*step(vFire.x,tall-.02);

  // The head: blunt, a little lopsided, with a rough skin.
  float burnt=smoothstep(.03,.2,1.-vFire.x/tall);
  // It swells as it burns, then shrinks to a crumb.
  float puffed=1.+burnt*(.12*glow-.2*(1.-glow));
  vec2 r=vec2(.0605*(vBody.y/.0355),.1*mix(1.,.9,burnt))*puffed;
  vec2 e=vec2(x+(seed-.5)*.012,v-tall+.092)/r;
  e.x*=1.-.12*e.y;
  float l=pow(pow(abs(e.x),2.35)+pow(abs(e.y),2.35),1./2.35)+(rough.g-.5)*(.1+.16*burnt)+(rough.a-.5)*(.07+.12*burnt);
  float ball=1.-smoothstep(1.-soft/r.x,1.+soft/r.x,l);
  if(ball>.003){
    vec3 N=normalize(vec3(e.x+(fib.a-.5)*.8,e.y+(rough.a-.5)*.9,sqrt(max(.03,1.-min(1.,dot(e,e))))));
    vec3 paint=mix(vec3(.33,.026,.022),vec3(.2,.014,.014),rough.b)*(.62+.7*fib.a);
    paint=mix(paint,vec3(.016,.014,.013)*(.4+2.*rough.a)+vec3(.05,.05,.052)*vMore.x*smoothstep(.45,.7,rough.g),burnt);
    float f=vLight.x*(.16+.84*max(0.,dot(N,normalize(vec3(vLight.y,.05,vLight.z)))));
    float g=vLight.w*(.06+.94*max(0.,dot(N,normalize(vec3(vRest.x,.42,vRest.y*.45)))));
    vec3 h=paint*(FIRE*f*3.1+STILL*g*3.+vec3(.12,.085,.07)*vLight.w);
    h+=vec3(.9,.1,.014)*.14*glow*glow*burnt*min(1.,.1+vFire.y*1.4)*coals(x,v,seed)*.7;
    h+=vec3(1.,.17,.02)*step(.001,vFire.z)*smoothstep(.0,.3,vMore.x)*smoothstep(-.7,.9,e.y*.6+e.x*sign(seed-.5)*.7)*.55;
    col=mix(col,h,ball);
    cover=max(cover*step(v,tall-.05),ball);
  }
  cover*=v>tall-.05&&ball<=.003?0.:1.;
  return vec4(shown(col*vRest.w),1.)*cover;
}

/** The small lights: a head's hiss, and the tips that glow on. */
vec4 light(){
  float seed=vBody.w,time=uView.w;
  if(vFire.z>0.){
    // Sparks and white light to one side, brightest at the head, ragged, gone at once.
    float t=vFire.z,r=length(vP),th=atan(vP.x,vP.y+.02);
    float n=texture(uNoise,vec2(th*.42+seed*5.,r*.13-t*.35+seed*3.)).b*.65+texture(uNoise,vec2(th*.8+seed*2.,r*.2-t*.5)).a*.45;
    float reach=.25+1.35*sqrt(t);
    float ray=smoothstep(.52,.86,n+.16*(1.-r))*(1.-smoothstep(reach*.5,reach,r))*smoothstep(t*1.1-.75,t*1.1-.15,r+.1);
    ray*=exp(-th*th*1.7);
    // The light itself is a point beside the head, too bright for the lens: a small core and a glare that thins out.
    float core=exp(-r*r*170.)*(1.-t*.5)+.42*exp(-r*7.5)*(1.-t);
    float k=clamp(ray*(1.3-t)+core*1.2,0.,1.)*(1.-.6*smoothstep(.3,.8,vLight.x));
    k*=1.-smoothstep(.85,1.,max(abs(vP.x),abs(vP.y-.76)));
    vec3 c=mix(vec3(1.,.55,.16),vec3(1.,.96,.86),smoothstep(.15,.65,k));
    return vec4(c*k,k*.45);
  }
  float g=vFire.w,air=texture(uNoise,vec2(seed*9.7,time*.16+seed*3.)).g;
  float heat=g*(.62+.76*air);
  float d=length(vP);
  // Sharp: a point with a little light round it. Out of focus: an even disc.
  float point=exp(-d*d*1.5)+.16*exp(-d*d*.32),disc=(1.-smoothstep(.85,1.25,d))*.3+.05*exp(-d*d*.3);
  float k=mix(point,disc,vClear)*smoothstep(4.,3.2,d);
  vec3 c=mix(vec3(1.,.13,.015),vec3(1.,.52,.16),smoothstep(.25,.95,heat*k*1.3));
  return vec4(c*min(1.8,heat*2.6)*k*mix(.6,1.,vRest.w),0.);
}

vec4 smoke(){
  float q=vP.y,age=vMore.z,seed=vBody.w;
  float n=texture(uNoise,vec2(vP.x*.09+seed*3.,q*.5-uView.w*.35+seed)).g;
  float thread=exp(-pow(vP.x+(n-.5)*.9*q,2.)*mix(9.,5.5,q));
  float along=smoothstep(0.,.05,q)*(1.-smoothstep(.45,1.,q))*smoothstep(0.,.35,q+(1.-age)*1.4-.35);
  float k=thread*along*smoothstep(0.,.06,age)*pow(1.-age,.7)*(1.-smoothstep(.7,1.,abs(vP.x)));
  vec3 col=vec3(.33,.37,.44)*(.35+.65*vLight.w)+vec3(.55,.40,.30)*vLight.x*.5;
  return vec4(col*.75,.5)*k*.95*mix(.4,1.,vRest.w)*vClear;
}

void main(){
  o=vKind==0?match():vKind==1?light():smoke();
  if(uOver.x>.5&&uOver.x<1.5){
    // In front of the fire: only where there is some, and only what stands nearer than it.
    vec2 at=vec2(gl_FragCoord.x*uGrain.x,uView.y-gl_FragCoord.y*uGrain.x);
    vec4 h=heatAt((at-uArea.xy)/uArea.zw,vec2(0.));
    float front=smoothstep(.01,.12,h.r)*smoothstep(-.012,.035,vMore.w-h.g/max(h.r,.001));
    // Half in the flame, it is seen through glowing gas: brown and red, never grey.
    o=vec4(o.rgb*front+vec3(1.9,.72,.06)*o.a*front*(1.-front)*smoothstep(.05,.9,h.r),o.a*front);
  }
  if(o.a+o.r<.002)discard;
}`;

/** The ground between them with the light on it (pass 0), and the glow in the air over a fire (pass 1). */
export const GROUND_VERT = AREA_VERT;

export const GROUND_FRAG = `#version 300 es
${COMMON}
uniform sampler2D uCrowd;  // how close they stand
uniform float uPass;
uniform float uNight;
in vec2 vAt;
out vec4 o;
void main(){
  if(uPass>.5){
    float l=texture(uNet,(vAt+vec2(0.,uFire.w*.95))/uView.xz).r+.6*texture(uNet,(vAt+vec2(0.,uFire.w*1.5))/uView.xz).r;
    o=vec4(vec3(1.,.34,.08)*l*.085,0.);
    return;
  }
  vec2 u=vAt/uView.xz;
  float l=texture(uNet,u).r,near=texture(uCrowd,u).r;
  float n=texture(uNoise,vAt*vec2(.011,.02)).a*.6+texture(uNoise,vAt*vec2(.031,.055)).b*.5;
  // It fades out unevenly, with no border to be seen.
  float cover=smoothstep(.02,.78,near+(n-.55)*.3*near);
  vec3 c=vec3(1.,.44,.15)*l*(.02+.13*n*n)*mix(1.,.55,near);
  vec2 d=(vAt-uFire.xy)/330.;
  c+=vec3(1.,.42,.2)*.026*(1.-.85*uNight)*n/(1.+dot(d,d)*1.6)*cover;
  c=pow(1.-exp(-c*1.6),vec3(.5));
  o=vec4(c*max(cover,l*.8),cover*.94);
}`;

/** Loose sparks: short streaks along their way. */
export const SPARK_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aAt;    // place, half its streak (px)
layout(location=1) in vec4 aLook;  // half thickness (px), light, heat
uniform vec4 uView;
out vec3 vP;
flat out vec2 vLook;
void main(){
  vec2 c=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
  float len=length(aAt.zw);
  vec2 d=len>.01?aAt.zw/len:vec2(1.,0.),n=vec2(-d.y,d.x);
  float r=aLook.x*4.;
  vec2 p=aAt.xy+d*c.x*(len+r)+n*c.y*r;
  vP=vec3(c.x*(len+r)/aLook.x,c.y*4.,len/aLook.x);
  vLook=aLook.yz;
  gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);
}`;
export const SPARK_FRAG = `#version 300 es
precision highp float;
in vec3 vP;
flat in vec2 vLook;
out vec4 o;
void main(){
  float d=length(vec2(max(0.,abs(vP.x)-vP.z),vP.y));
  float k=smoothstep(1.2,.3,d),halo=exp(-d*d*.32)*smoothstep(4.,3.,d)*.3;
  vec3 c=mix(vec3(1.,.34,.05),vec3(1.,.86,.5),vLook.y);
  o=vec4((c*k+vec3(1.,.36,.07)*halo)*vLook.x,k*vLook.x*.7);
}`;
