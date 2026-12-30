/** Chocolate: tempered coats and what is drizzled or pressed on them; and, apart, what is strewn on top and what is inside. */
import { HEAD, NOISE, PARK, SHADE, SHOW } from "./glsl";
import { MANY, SORTS } from "./sorts";

const f = (n: number) => n.toFixed(4);
const table = SORTS.map((s) => `vec4(${f(s.coat)},${f(s.trim)},${f(s.h)},${f((s.rx + s.rz) / 2)})`).join(",");

const COMMON = `${HEAD}
in vec3 vAt;in vec3 vOut;in vec2 vOwn;in vec3 vLocal;in vec3 vTx;in vec3 vTy;flat in float vStuff;
out vec4 o;${NOISE}${SHOW}${PARK}${SHADE}
const vec4 SORT[${MANY}]=vec4[${MANY}](${table});
struct Stuff{vec3 tint;float rough;float spec;vec3 glow;float soft;};
vec3 bodyOf(int coat){return coat==0?vec3(.034,.0098,.0046):coat==1?vec3(.150,.047,.0155):coat==2?vec3(.66,.50,.28):vec3(.075,.027,.012);}
/** Light on it. \`plain\`: the way out without its small bumps. */
vec3 light(Stuff m,vec3 n,vec3 plain,float open,int own){
  vec3 V=normalize(EYE-vAt);
  float s=lit(vAt,plain,4.5),ao=covered(vAt,plain,own)*deep(vAt)*open;
  vec3 key=SUN*2.7,R=reflect(-V,n),H=normalize(V+LAMP);
  float nv=max(0.,dot(n,V)),nl=dot(n,LAMP),fr=pow(1.-nv,5.);
  float F=m.spec+(1.-m.spec)*fr*(1.-m.rough)*.8;
  vec3 dull=m.tint*(1.-step(.9,m.spec));
  // Fat and sugar let a little light in and out again.
  float wrap=max(0.,(nl+m.soft*.45)/(1.+m.soft*.45));
  vec3 col=dull*(around(n)*(.22+.78*ao)+key*s*wrap*.9)+dull*sqrt(m.tint)*m.soft*key*.10*(.3+.7*s);
  col+=m.glow*(around(n)*.9+key*(.35+.65*s))*(.4+.6*ao);
  vec3 seen=park(R,m.rough);
  // What looks low sees papers and neighbours, not the trees.
  seen=mix(seen,vec3(.24,.19,.15)*(.5+.6*s),S(.25,-.05,R.y)*step(vAt.y,1.2)*.8);
  float shine=.25+.75*(ao*ao*.6+.4*ao),a=max(.045,m.rough*m.rough*1.3);
  vec3 metal=m.spec>.9?m.tint:vec3(1.);
  return col+metal*F*(seen*shine+key*s*min(14.,ggx(max(0.,dot(n,H)),a))*.32*max(0.,nl+.15));
}
`;

export const COAT_FRAGMENT = `${COMMON}
/** How high the trim stands at a place of the top, and how much of it is there. \`w1\`, \`w2\`: slow noise, the same for a spot and its neighbours. */
vec2 trim(int kind,vec2 p,float seed,float w1,float w2){
  if(kind==1){
    vec2 q=mat2(.83,.56,-.56,.83)*p;q.y+=.010*sin(q.x*17.+seed)+.006*sin(q.x*41.);
    float w=.0125+.005*w1,d=abs(mod(q.y,.083)-.0415),on=S(w,w*.55,d);
    return vec2(.016*sqrt(max(0.,1.-d*d/(w*w)))*on,on);
  }
  if(kind==2){
    float x=p.x+p.y*.18,z=p.y+.13*asin(.97*sin(x*17.));
    float w=.024+.008*w1,d=min(abs(z-.13),abs(z+.13)),on=S(w,w*.6,d);
    return vec2(.026*sqrt(max(0.,1.-d*d/(w*w)))*on,on);
  }
  if(kind==3){
    float y=p.y+.028*sin(p.x*15.+.6);
    return vec2(.014*S(.30,.26,max(abs(p.x),abs(p.y)))*(.5+.5*sin(y*62.)),0.);
  }
  if(kind==4){
    vec2 q=mat2(.79,.61,-.61,.79)*p;float b=.02*sin(q.y*8.);vec3 d=vec3(q.x-.135-b,q.x-b,q.x+.135-b);
    return vec2(.034*dot(exp(-d*d*620.),vec3(1.))*S(.34,.22,abs(q.y)),0.);
  }
  if(kind==5){
    float d=abs(p.y-.02*sin(p.x*7.)),v=abs(fract((abs(p.y)*1.15-p.x)*8.5)-.5);
    return vec2(-.013*(S(.016,.0,d)+.75*S(.14,.02,v)*S(.27,.17,length(p*vec2(.7,1.1))))*S(.36,.3,abs(p.x)),0.);
  }
  float r=length(p-vec2(.05,.03))+.05*(w1-.5)*2.+.02*w2,on=S(.118,.112,r);
  return vec2(.012*on,on);
}
void main(){
  int i=int(vStuff+.01)/2;vec4 sort=SORT[i];int coat=int(sort.x+.1),kind=int(sort.y+.1);float seed=float(i)*1.7;
  vec3 V=normalize(EYE-vAt),n=normalize(vOut);if(dot(n,V)<-.2)n=-n;
  vec3 plain=n,L=vLocal;mat3 M=mat3(vTx,vTy,cross(vTx,vTy));vec2 p=L.xz;
  vec3 body=bodyOf(coat);
  float cloud=fbm(p*5.+L.y*4.+seed),a1=noise(p*9.+L.y*7.+seed),a2=noise(p*8.+31.+L.y*9.),fine=noise(p*46.+L.y*40.);
  n=normalize(n+M*(vec3(a1,a2,cloud)-.5)*.14);
  Stuff m;m.tint=body*(.86+.3*cloud);m.rough=(coat==0?.09:coat==1?.12:.19)+.13*S(.45,.8,cloud);m.spec=.055;m.soft=coat==2?.55:0.;m.glow=vec3(0.);
  if(coat==3){
    // Rolled in cocoa: powder in clumps, the dark coat showing where fingers held it.
    vec2 s1=vec2(atan(L.z,L.x)*1.9,L.y*5.2);
    float g=fbm(s1*7.+seed),g2=noise(s1*52.),g3=noise(s1*110.),bare=S(.60,.72,a1*.5+cloud*.5);
    m.tint=mix(vec3(.185,.070,.027),vec3(.080,.027,.011),S(.3,.75,g*.65+g2*.35))*(.72+.6*g3);m.tint=mix(m.tint,body*.55,bare*.75);
    n=normalize(n+M*(vec3(g2,g3,g)-.5)*1.1*(1.-.5*bare));
    m.rough=mix(.85,.4,bare);m.spec=.02+.02*bare;m.soft=.5;
  }
  if(kind>0){
    const float e=.004;
    vec2 a=trim(kind,p,seed,a1,fine);float dx=trim(kind,p+vec2(e,0.),seed,a1,fine).x-a.x,dz=trim(kind,p+vec2(0.,e),seed,a1,fine).x-a.x;
    float side=S(-.1,.35,dot(plain,vTy)),on=a.y*side;
    n=normalize(n-M*vec3(dx,0.,dz)/e*side*.8);
    if(kind==1){m.tint=mix(m.tint,vec3(.028,.0085,.0042),on);m.rough=mix(m.rough,.14,on);}
    if(kind==2){m.tint=mix(m.tint,vec3(.80,.085,.16),on);m.rough=mix(m.rough,.2,on);}
    if(kind==7){
      n=normalize(n+M*vec3(fine-.5,0.,a2-.5)*1.5*on);
      m.tint=mix(m.tint,vec3(1.,.68,.25),on);m.spec=mix(m.spec,1.,on);m.rough=mix(m.rough,.24,on);
    }
    m.tint*=1.-.25*S(.0,.012,-a.x)*side;
  }
  o=vec4(show(light(m,n,plain,mix(.5,1.,S(0.,.2,L.y)),i)),1.);
}`;

/** How close together the lumps, seeds and holes of each filling lie. */
const LUMPS = [13, 9, 19, 24, 11, 17, 9, 12, 20, 9, 16, 9];
export const INSIDE_FRAGMENT = `${COMMON}
uniform vec4 uFill[${MANY}];
const float LUMP[12]=float[12](${LUMPS.map((n) => n.toFixed(1)).join(",")});
/** The broken face. \`d\`: how deep under the coat, \`p\`: across and up from the middle, \`e\`: half its size. */
Stuff inside(int kind,float d,vec2 p,vec2 e,float seed,vec3 coat,out vec2 lean){
  vec2 q=p+seed*7.;
  float grit=noise(q*70.),g=noise(q*40.),slow=fbm(q*8.);vec2 n1=vec2(noise(q*8.),noise(q*8.+19.))-.5,n2=vec2(noise(q*42.),noise(q*42.+9.))-.5;
  vec3 k=cells(q*LUMP[kind]);
  float y=p.y/e.y,shell=(kind==6?.075:.046)+.016*n1.x;
  Stuff s;s.glow=vec3(0.);s.soft=.5;s.tint=coat*(.92+.3*grit);s.rough=.62;s.spec=.03;lean=n2*.7;
  float in1=S(shell,shell+.012,d),in2=S(shell,shell+.09,d);
  vec3 t=s.tint,glow=vec3(0.);float r=.5,c=.03;vec2 l=n2*.6;
  if(kind==0){
    // Caramel: thick, clear at the edge, still moving.
    t=mix(vec3(.33,.074,.0065),vec3(.57,.170,.020),slow*.7+.3*in2);glow=vec3(.085,.024,.002)*(.4+.6*in2);r=.10;c=.055;
    float bub=S(.17,.12,k.x)*step(.7,k.z);l=n1*1.2+vec2(p.x/e.x,y)*-.55*in2+n2*.25+bub*.6;t*=1.+.25*bub;
  }else if(kind==1){
    vec2 w=p-vec2(.01,-.01);float a=length(w)/.165,fruit=S(1.02,.96,a+.05*n1.y);
    vec3 flesh=mix(vec3(.50,.012,.030),vec3(.78,.10,.085),S(.4,.9,g)*S(1.,.4,a));
    flesh=mix(flesh,vec3(.86,.34,.22),S(.34,.18,a)*.6);flesh=mix(flesh,vec3(.24,.004,.016),S(.86,.98,a));
    t=mix(mix(vec3(.80,.60,.52),vec3(.42,.025,.04),S(1.55,1.1,a)),flesh,fruit);
    glow=vec3(.12,.004,.008)*fruit;r=.14;c=.05;l=n1*.8-w*2.1*fruit;
  }else if(kind==2){
    vec2 w=p-vec2(-.02,.005);float a=length(w*vec2(1.,1.12))/.145,nut=S(1.02,.98,a);
    t=mix(vec3(.30,.145,.058),vec3(.52,.31,.15),g*.6+grit*.35);
    t=mix(t,mix(vec3(.80,.60,.34),vec3(.17,.06,.022),step(.75,k.z)),S(.30,.2,k.x)*step(.45,k.z));l+=(k.xy-.5)*.5;
    vec3 cream=mix(vec3(.86,.70,.44),vec3(.74,.52,.27),S(.3,.95,a)+.25*n1.x);
    cream=mix(cream,vec3(.33,.16,.06),S(.24,.12,length(w*vec2(1.,2.3))/.145));cream=mix(cream,vec3(.17,.058,.018),S(.9,.97,a));
    t=mix(t,cream,nut);r=mix(.5,.42,nut);l=mix(l,n1*.35,nut);
  }else if(kind==3){
    t=mix(mix(vec3(.50,.80,.60),vec3(.64,.90,.72),slow)*(.94+.14*grit),vec3(.93,.99,.95),S(.16,.08,k.x)*step(.72,k.z));r=.40;l*=.55;glow=vec3(.03,.075,.045);
  }else if(kind==4){
    float w=y+.05*sin(p.x*9.+seed)+.06*n1.x;
    vec3 nougat=mix(mix(vec3(.86,.75,.56),vec3(.95,.88,.74),g),vec3(.42,.52,.10),S(.2,.15,k.x)*step(.66,k.z));
    t=w>.28?mix(vec3(.40,.50,.13),vec3(.55,.62,.22),g):w>-.26?nougat:vec3(.17,.075,.032)*(.8+.5*grit);r=w>-.26?.5:.3;
    float line=min(abs(w-.28),abs(w+.26));t*=mix(.55,1.,S(0.,.06,line));l.y+=S(.07,0.,line)*.5;
  }else if(kind==5){
    float sd=S(.26,.17,k.x)*step(.55,k.z),top=S(.1,.2,y+.10*sin(p.x*13.));
    t=mix(mix(vec3(.50,.010,.055),vec3(.80,.055,.13),slow),vec3(.72,.42,.16),sd);t=mix(t,vec3(.93,.72,.70)*(.93+.1*grit),top);
    r=mix(.10,.45,top);c=.055;glow=vec3(.17,.003,.022)*(1.-top);l=n1*1.3+sd*.35;
  }else if(kind==6){
    // Hollow. Something round was in there.
    vec2 w=p/(e*.86);float a=min(1.,length(w));t=coat*.72*mix(.42,1.,S(-.7,.9,-w.y+a*.3));r=.34;l=w*.95+n1*.12;
  }else if(kind==7){
    float w=S(.31,.24,k.x)*step(.5,k.z);t=mix(mix(vec3(.30,.40,.085),vec3(.52,.60,.20),g*.7+.3*grit),mix(vec3(.40,.58,.12),vec3(.70,.76,.34),k.z),w);l+=(k.xy-.4)*w;
  }else if(kind==8){
    float hole=S(.34,.2,k.x)*step(.35,k.z),low=S(-.10,-.2,y+.12*sin(p.x*11.));
    t=mix(mix(vec3(.42,.235,.115),vec3(.60,.39,.22),slow)*(1.-.45*hole),vec3(.10,.036,.014),low);r=mix(.52,.2,low);l+=(k.xy-.4)*hole*1.4;
  }else if(kind==9){
    float low=S(-.02,-.1,y+.05*sin(p.x*14.));
    t=mix(mix(vec3(.88,.30,.018),vec3(.98,.50,.06),slow),vec3(.12,.045,.018)*(.85+.3*grit),low);r=mix(.11,.3,low);c=.055;glow=vec3(.30,.085,.0)*(1.-low);l=n1*mix(1.2,.3,low);
  }else if(kind==10){
    float fib=max(noise(q*vec2(46.,15.)+slow*9.),noise(q*vec2(17.,52.)+slow*8.));
    t=mix(vec3(.66,.62,.54),vec3(.98,.97,.93),S(.35,.85,fib));r=.6;l=n2*1.5;
  }else{
    float hole=S(.05,.17,k.y-k.x)*step(.2,k.z);
    t=mix(vec3(.93,.60,.16),vec3(.60,.26,.035),hole)*(.88+.2*grit);r=.26;glow=vec3(.20,.09,.01)*(1.-.7*hole);l=vec2(k.z-.5,fract(k.z*7.)-.5)*hole*1.6+n2*.3;
  }
  // The coat throws its shade on it; the two meet without a line.
  s.tint=mix(coat,t*mix(.62,1.,in2),in1);s.glow=glow*in1;s.rough=mix(s.rough,r,in1);s.spec=mix(s.spec,c,in1);lean=mix(lean,l,in1);
  return s;
}
void main(){
  int i=int(vStuff+.01)/2,part=int(floor(fract(vStuff+.001)*16.));vec4 sort=SORT[i];float seed=float(i)*1.7;
  vec3 V=normalize(EYE-vAt),n=normalize(vOut);if(part!=1&&dot(n,V)<-.2)n=-n;
  vec3 plain=n,L=vLocal;mat3 M=mat3(vTx,vTy,cross(vTx,vTy));
  Stuff m;m.glow=vec3(0.);m.rough=.4;m.spec=.04;m.soft=.35;
  if(part==1){
    vec2 e=vec2(sort.w,sort.z*.5),lean;
    m=inside(int(uFill[i].x+.1),vOwn.x,vec2(L.z,L.y-e.y),e,seed+uFill[i].w,bodyOf(int(sort.x+.1)),lean);
    n=normalize(n+M*vec3(0.,lean.y,lean.x)*.55);
  }else{
    float a=noise(L.xz*46.+L.y*30.),w=noise(vec2(L.z*70.+3.*a,L.x*7.+L.y*26.)),b=fbm(L.xz*11.+L.y*7.+3.),id=fract(vOwn.x*91.7);
    // Hazelnut: thin brown skin, rubbed off here and there.
    if(part==2){m.tint=mix(mix(vec3(.23,.085,.030),vec3(.36,.155,.055),w),vec3(.82,.60,.34),S(.48,.6,b)*.85);m.rough=.38;}
    else if(part==3){m.tint=mix(vec3(.42,.20,.065),vec3(.62,.38,.16),b)*(.8+.35*a);m.tint=mix(m.tint,vec3(.16,.055,.016),S(.55,.2,vOwn.x)*.8);m.rough=.45;}
    else if(part==8)m.tint=mix(vec3(.38,.155,.055),vec3(.55,.27,.11),w);
    else if(part==4){m.tint=mix(mix(vec3(.15,.20,.028),vec3(.34,.37,.085),id),vec3(.20,.065,.05),step(.82,id))*(.75+.5*a);m.rough=.5;m.soft=.6;}
    else if(part==5){m.tint=mix(vec3(.52,.49,.42),vec3(.70,.68,.62),id);m.rough=.55;m.soft=.8;}
    else if(part==6){m.tint=vec3(.60,.62,.64);m.rough=.1;m.spec=.06;m.soft=.9;}
    else{m.tint=mix(vec3(.50,.02,.06),vec3(.86,.16,.22),id)*(.8+.4*a);m.soft=.6;}
    n=normalize(n+M*(vec3(a,b,w)-.5)*.35);
  }
  o=vec4(show(light(m,n,plain,1.,i)),1.);
}`;
