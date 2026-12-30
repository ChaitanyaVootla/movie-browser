/** The vegetables: how they look cut open, painted once into one picture of 4 x 4 faces, and how that picture lies wet in the light. */
import { EVENING, HEAD, NOISE, SHADE, SHOW } from "./glsl";

/** Rows: courgette, aubergine, tomato, pepper. Colour, and height in the fourth channel. */
export const FACES_FRAGMENT = `${HEAD}
in vec2 vUv;out vec4 o;${NOISE}
#define S smoothstep
float seed;
/** The nearest of \`n\` seeds round a ring: 0 in its middle, 1 at its edge. */
float pip(vec2 q,float n,float at,float wild,vec2 size){
  float k=fract(atan(q.y,q.x)/6.2832+1.)*n,id=floor(k);
  vec2 j=hash2(vec2(id+n*3.,seed));
  float a=(id+.5+(j.x-.5)*.6)/n*6.2832,r=at+(j.y-.5)*wild;
  vec2 e=vec2(cos(a),sin(a));
  return length(vec2(dot(q,e)-r,dot(q,vec2(-e.y,e.x)))/size)+step(.86,fract(j.x*7.7))*4.;
}
void main(){
  vec2 g=vUv*4.,tile=floor(g),p=(fract(g)-.5)/.47;
  seed=tile.x*7.31+tile.y*31.7+3.;
  float r=length(p),a=atan(p.y,p.x);
  vec2 q=p+(vec2(noise(p*2.7+seed),noise(p*2.7+seed+9.))-.5)*.13;
  float qr=length(q),qa=atan(q.y,q.x);
  float fine=fbm(p*17.+seed),cloud=fbm(p*2.4+seed*1.7),grit=noise(p*61.+seed);
  float cook=mod(tile.x,2.)<.5?0.:.2;
  float h=.5+.1*(fine-.5)+.04*(grit-.5);
  vec3 c;float brown=0.;
  if(tile.y<.5){
    c=mix(vec3(.80,.75,.42),vec3(.63,.68,.27),S(.55,.93,qr));
    float line=noise(vec2(qa*17.,qr*3.));
    c*=.9+.16*line*S(.5,.7,qr);
    float core=1.-S(.5,.585,qr+.055*cos(3.*qa+seed));
    c=mix(c,vec3(.69,.62,.25),core*.75);
    float star=S(.05,.0,abs(sin(1.5*qa+seed*.5))*qr)*S(.5,.1,qr);
    c=mix(c,vec3(.78,.72,.42),star*.45);
    float s=min(pip(q,15.,.415,.12,vec2(.074,.034)),pip(q,8.,.24,.1,vec2(.066,.031)));
    c=mix(c,vec3(.5,.42,.13),S(1.7,1.05,s)*.6*core);
    c=mix(c,vec3(.88,.82,.52),S(1.05,.7,s));
    h+=-.1*core+.2*S(1.1,.2,s);
    c=mix(c,vec3(.36,.5,.1),S(.86,.955,r)*.85);
    brown=S(.5,.84,cloud+.14*S(.15,.75,r)-.3*S(.8,.96,r)+cook*.85-.02);
    vec3 skin=mix(vec3(.022,.075,.014),vec3(.17,.27,.06),S(.52,.8,noise(vec2(a*21.,seed))*.7+.3*noise(vec2(a*60.,2.))));
    c=mix(c,skin,S(.945,.972,r));
  }else if(tile.y<1.5){
    c=mix(vec3(.60,.44,.21),vec3(.68,.55,.30),fine);
    float pore=fbm(q*9.+4.);
    c*=.78+.4*pore;h+=.22*(pore-.5);
    float where=S(.38,.55,noise(vec2(qa*1.1+seed,1.)));
    float s=min(pip(q,31.,.66,.13,vec2(.034,.019)),min(pip(q,24.,.5,.12,vec2(.034,.019)),pip(q,13.,.3,.12,vec2(.032,.018))));
    s+=(1.-where)*1.4;
    c=mix(c,vec3(.33,.17,.05),S(1.25,.75,s)*.85);h+=.1*S(1.1,.2,s);
    c=mix(c,vec3(.44,.31,.13),S(.84,.95,r)*.6);
    brown=S(.38,.8,cloud+.16*S(.2,.8,r)+cook*.8+.02);
    vec3 skin=mix(vec3(.02,.007,.024),vec3(.085,.024,.07),S(.55,.85,noise(vec2(a*9.,seed))));
    c=mix(c,skin,S(.95,.97,r));
  }else if(tile.y<2.5){
    float n=tile.x<1.5?5.:6.;
    float k=qa/6.2832*n+seed,f=fract(k)-.5;
    float side=(.5-abs(f))*6.2832/n*qr;
    float room=min(min(qr-.25-.05*noise(vec2(floor(k),seed)),.8-qr+.03*sin(qa*3.)),side-.05);
    float gel=S(-.004,.03,room);
    c=mix(vec3(.74,.155,.05),vec3(.60,.055,.016),S(.75,.97,qr));
    c*=.86+.3*noise(vec2(qa*30.,qr*5.));
    c=mix(c,vec3(.80,.33,.17),S(.26,.08,qr)*.75);
    c=mix(c,mix(vec3(.50,.05,.01),vec3(.62,.12,.016),noise(q*7.+seed)),gel);
    float s=min(pip(q,n*4.,.6,.16,vec2(.078,.04)),pip(q,n*3.,.42,.12,vec2(.07,.037)))+(1.-S(.0,.035,room))*3.;
    c=mix(c,vec3(.34,.03,.006),S(1.9,1.1,s)*.7);
    c=mix(c,vec3(.80,.56,.2),S(1.05,.65,s)*.95);
    h+=-.2*S(-.03,.02,room)+.26*S(.0,.1,room)+.24*S(1.15,.2,s);
    brown=S(.6,.86,cloud+.2*S(.55,.95,r)+cook*.9)*.75;
    c=mix(c,vec3(.50,.022,.008),S(.955,.975,r));
  }else{
    c=mix(vec3(.93,.70,.2),vec3(.90,.47,.018),S(.74,.9,r));
    c*=.86+.22*noise(vec2(a*34.,r*6.))+.1*(fine-.5);
    h+=.14*noise(vec2(a*16.,r*9.));
    brown=S(.5,.8,cloud+.2*S(.86,.97,r)+cook*.9-.02);
    c=mix(c,vec3(.86,.38,.006),S(.955,.98,r));
  }
  brown*=.72+.4*fine;
  float skin=S(.95,.975,r);
  brown*=1.-.6*skin;
  c=mix(c,c*vec3(.86,.56,.25)+vec3(.05,.015,0.),S(.05,.5,brown));
  c=mix(c,vec3(.27,.105,.024),S(.35,1.,brown)*.72);
  c=mix(c,vec3(.045,.018,.008),S(.8,1.08,brown+.22*(grit-.5))*.75);
  h-=.12*brown;
  o=vec4(clamp(c,0.,1.),clamp(h,0.,1.));
}`;

export const FOOD_FRAGMENT = `${HEAD}
in vec3 vAt;in vec3 vOut;in vec2 vOwn;in vec3 vLocal;in vec3 vTx;in vec3 vTy;flat in float vStuff;flat in vec2 vTile;
uniform sampler2D uFaces;uniform vec4 uBlaze;
out vec4 o;${NOISE}${SHOW}${EVENING}${SHADE}
void main(){
  int me=int(vStuff);
  vec3 N=normalize(vOut),V=normalize(EYE-vAt);
  bool leaf=vTile.y>3.5;
  if(leaf&&dot(N,V)<0.)N=-N;
  vec3 c;vec3 n=N;float gloss=1.,thin=.5;
  if(leaf){
    float t=vOwn.y;
    c=t>=1.?mix(vec3(.05,.085,.022),vec3(.15,.2,.07),smoothstep(.12,.0,abs(vOwn.x-.5))*.6+.35*(t-1.)):vec3(.13,.07,.035);
    c*=.7+.6*hash(floor(vLocal.xy*60.));
    gloss=.55;thin=.9;
  }else{
    vec2 uv=(vTile+.5+vOwn*.47)*.25;
    vec4 t=texture(uFaces,uv);
    const float e=1./1024.;
    vec2 g=vec2(texture(uFaces,uv+vec2(e,0.)).a-texture(uFaces,uv-vec2(e,0.)).a,texture(uFaces,uv+vec2(0.,e)).a-texture(uFaces,uv-vec2(0.,e)).a);
    float flat1=abs(dot(N,normalize(cross(vTx,vTy))));
    n=normalize(N-(vTx*g.x+vTy*g.y)*3.4*flat1*flat1);
    c=t.rgb;
    gloss=.75+.5*smoothstep(.35,.75,fbm(vOwn*3.+vStuff*5.));
  }
  float s=lit(vAt,N,2.6),ao=covered(vAt,N,me);
  float d=max(0.,dot(n,LAMP)*.86+.14);
  vec3 key=LAMPLIGHT*3.1;
  vec3 l=around(n)*vec3(1.25,1.,.72)*(.25+.75*ao)+key*d*s;
  // Thin, wet, lit from behind.
  l+=key*thin*(.35*max(0.,-dot(N,LAMP))+.07)*(.4+.6*s);
  vec3 b=uBlaze.xyz-vAt;float b2=dot(b,b);
  l+=uBlaze.w*mix(vec3(1.6,.75,.24),vec3(.25,.4,1.2),.25)*(.35+.65*max(0.,dot(n,b)/sqrt(b2)))/(.5+b2);
  vec3 col=c*l+c*c*key*.12*s;
  // The film of oil.
  vec3 w=normalize(mix(N,n,.75));
  float nv=max(0.,dot(w,V)),f=.04+.36*pow(1.-nv,5.);
  vec3 R=reflect(-V,w),H=normalize(V+LAMP);
  float rough=mix(.3,.1,clamp(gloss-.4,0.,1.));
  col+=evening(R,rough*1.4)*f*gloss*1.5*(.2+.8*ao)*(.35+.65*smoothstep(-.1,.35,R.y));
  col+=key*s*gloss*(ggx(max(0.,dot(w,H)),rough)*.055+ggx(max(0.,dot(w,H)),.05)*.006);
  o=vec4(show(col),1.);
}`;
