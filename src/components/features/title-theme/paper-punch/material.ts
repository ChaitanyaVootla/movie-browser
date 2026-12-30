import { rgb } from "../torn-posters/material";
import { BURSTS } from "./burst";

/** Flaps along the big hole, and one more entry for the end of the last. */
export const EDGE = 8;

/**
 * A page of a comic: heavy paper printed in blue, with dots and speed lines that all run to the fist, and the fist has just come
 * through it. Each hole is cut into slices like a cake; the paper of a slice is bent over its foot and lies on the page, back up.
 */
export const MATERIAL = `
const vec3 PAPER=${rgb("#efe9d8")},GREEN=vec3(.52,1.,.2),KEY=normalize(vec3(.1,-.72,.68));
float dark_(float a,float b,float x){ return 1.-smoothstep(a,b,x); }

/** Where the ink is: rgb what is printed there, w how much of the blue. */
vec4 printed(vec2 p,float calm){
  vec2 q=p-uFist; float r=length(q),a=atan(q.y,q.x),px=1./uView.z,k=uK;
  float spray=70.*(noise(vec2(a*11.,r*.01))-.5)+44.*(noise(p*.035)-.5);
  float left_=step(uPrint.x,r+spray),wash=max(left_,smoothstep(16.,-16.,r+spray*1.4-uPrint.z));
  float far=smoothstep(130.*k,820.*k,r),cloud=noise(p*.0065/k+3.)*.62+noise(p*.021/k)*.28+noise(p*.07/k)*.1;
  vec3 blue=mix(${rgb("#2f86d6")},${rgb("#0c2f8c")},smoothstep(0.,.62,far+.5*(cloud-.5)));
  vec3 navy=${rgb("#061245")},c=PAPER;
  // The next panel begins above a slanting gutter.
  float g=(p.y-uGutter.x-uGutter.y*p.x)/sqrt(1.+uGutter.y*uGutter.y),up=step(g,0.);
  blue=mix(blue,mix(${rgb("#1c6cc0")},${rgb("#123f9e")},far),up);
  // Pencil, before the ink.
  float K=96.,u=a/6.28318*K,f=abs(fract(u)-.5),e=K/(6.28318*max(r,1.))*px;
  c=mix(c,${rgb("#8fb0dd")},smoothstep(e*1.4,0.,abs(f-.21*hash(vec2(floor(u),5.))))*step(170.*k,r)*.6);
  c=mix(c,blue,wash);
  // Dots, big where it is dark.
  float P=mix(10.5,8.,uPhone)*mix(1.,1.5,up); vec2 s=mat2(.819,.574,-.574,.819)*p/P; float d=length(fract(s)-.5);
  float tone=mix(.07,.5,smoothstep(.25,.75,cloud*.75+far*.42))*(1.-.55*calm),dots=max(left_,uPrint.w);
  c=mix(c,mix(${rgb("#3b8be0")},navy,wash),smoothstep(px/P,-px/P,d-.68*sqrt(tone)*dots)*.86);
  c=mix(c,navy*.55,wash*smoothstep(.62,.7,cloud+.16*far-.02)*.8);
  // Speed lines: thin at the fist, broad at the rim of the page.
  for(int i=ZERO;i<2;i++){
    K=i<1?210.:118.; u=a/6.28318*K; float id=floor(u),h=hash(vec2(id,float(i)*7.+3.)),h2=hash(vec2(id,float(i)+19.));
    float start=(178.+330.*h2*h2)*k,wide=clamp((r-start)/(470.*k),0.,1.),bundle=smoothstep(.36,.66,noise(vec2(a*6.+9.,float(i)*4.)));
    wide=.5*wide*(.3+.7*fract(h*17.))*step(h,i<1?.62:.34)*(.35+.65*bundle);
    e=K/(6.28318*max(r,1.))*px;
    float on=smoothstep(e,-e,abs(fract(u)-.5)-wide)*smoothstep(.0,.02,wide)*max(left_,step(r+60.*h,uPrint.y));
    c=i<1?mix(c,${rgb("#030821")},on*.92):mix(c,mix(${rgb("#0a1c5c")},${rgb("#b9e2ff")},wash),on*(1.-.85*calm)*mix(.85,.72,wash));
  }
  float frame=max(left_,step(r,uPrint.y));
  c=mix(c,${rgb("#030821")},inside(abs(g)-9.)*frame); c=mix(c,PAPER*.94,inside(abs(g)-5.6));
  return vec4(c,wash);
}

/** The paper of one slice, bent over its foot. u: along the slice, across it. Gives cover, 0 foot .. 1 tip, across -1..1, px to its rim. */
vec4 petal(vec2 u,float foot,float H,float L,float seed,float soft){
  float x=u.x-H,b=step(0.,L)*(.16*L+2.),len=abs(L)+b,t=L<0.?x/min(L,-1.):(x+b)/max(len,1.),k=clamp(t,0.,1.),side=step(0.,u.y);
  float rag=noise(vec2(k*len*.034+seed*37.,side*7.+seed*11.))-.5;
  float wide=foot*(1.02-.97*pow(k,1.15))*(1.+.3*rag)+2.2*(noise(vec2(k*len*.26+seed*5.,side*3.+seed*23.))-.5)*smoothstep(0.,.1,k);
  float d=max(abs(u.y)-wide,max(-t,t-1.+.14*noise(vec2(u.y*.13,seed*9.)))*len);
  return vec4(smoothstep(soft,-soft,d),k,clamp(u.y/max(wide,1.),-1.,1.),d);
}

/** Light behind the page. */
vec3 power(vec2 q,float R,float seed){
  float r=length(q)/R; vec2 w=normalize(q+vec2(1e-3,0.));
  float ray=noise(w*5.5+seed*20.)*.6+noise(w*15.+seed*7.+vec2(r*.7-uTime*2.,0.))*.4,z=r+.62*(ray-.5);
  vec3 c=mix(${rgb("#fbffdc")},${rgb("#c9f763")},smoothstep(.02,.34,z));
  c=mix(c,${rgb("#3fc23a")},smoothstep(.28,.56,z)); c=mix(c,${rgb("#0a5a4c")},smoothstep(.5,.78,z));
  return mix(c,${rgb("#04173f")},smoothstep(.7,1.06,z));
}

/**
 * One slice of a hole. u: along it, across it; way: where it points; ha: half its angle; H: its foot from the middle; L: how long the
 * bent paper lies there (below 0: it still stands in the hole). reach: how far the next slice is open. Gives how much is not the page.
 */
vec2 slice(inout vec3 c,vec2 u,vec2 way,float ha,float H,float L,float seed,float reach,vec3 behind,vec3 glow,vec3 amb,float depth){
  float px=1./uView.z,foot=H*tan(ha),r=length(u),side=r*sin(max(0.,ha-abs(atan(u.y,u.x)))),open_=inside(u.x-H);
  float grain=noise(u*.5+seed*40.),torn=2.5+7.*noise(u*.09+seed*9.)*noise(u*.3+seed*3.);
  float rim=max(inside(u.x-H-torn),inside(side-torn*.55)*step(r*cos(ha),reach))*(1.-open_);
  float len=max(L,0.),s1=petal(u-vec2(.2*len+4.,0.),foot,H,L,seed,4.+.13*len).x*step(0.,L);
  vec3 page=mix(c,PAPER*(.8+.25*grain)*(amb+glow*.5),rim);
  page*=(1.-.68*s1)*(1.-.75*inside(side-.7)*step(r*cos(ha),min(max(H,reach)*1.26,max(H,reach)+mix(44.,12.,uPhone))));
  vec3 back=behind*(1.-.6*smoothstep(depth,0.,H-u.x));
  vec3 front=c; c=mix(page,back,open_);
  vec4 f=petal(u,foot,H,L,seed,.7*px);
  if(f.x>0.){
    float t=f.y,tilt=L<0.?-.9-.5*t:mix(-1.45,1.12,1.-pow(1.-t,1.5))+.16*(noise(vec2(t*4.+seed*9.,f.z*1.6))-.5);
    vec3 n=normalize(vec3(sin(tilt),f.z*.42+.14*(grain-.5),max(cos(tilt),.1))),li=normalize(vec3(-u.x,-u.y*.6,H*.42+14.));
    vec3 world=vec3(n.x*way-n.y*vec2(way.y,-way.x),n.z);
    float day=max(0.,dot(world,KEY));
    vec3 light=amb*(.3+.3*n.z)+vec3(.86,.88,.9)*day*day*.72+glow*.95*pow(max(0.,dot(n,li)),1.6);
    // The print shows through its back.
    float through=noise(vec2(u.x*.03,u.y*.22)+seed*50.);
    vec3 col=PAPER*(.9+.16*grain)*mix(vec3(1),vec3(.72,.82,1.),.55*smoothstep(.45,.75,through));
    if(L<0.) col=front*.9;
    col*=light; col*=1.-.45*smoothstep(.5,1.,t)*step(0.,L);
    col=mix(col,PAPER*(light*.5+.36),smoothstep(-2.4,-.9,f.w)*.8);
    c=mix(c,col,f.x);
  }
  return vec2(open_*(1.-f.x),max(f.x,max(1.-open_,smoothstep(depth*1.3,depth,H-u.x))));
}

vec4 material(Surface s){
  vec2 p=s.p,q=p-uFist; float k=uK,r=length(q);
  vec4 big=relief(p,640.),fine=relief(p+13.,80.),fibre=relief(p*vec2(1.7,1.1)+31.,110.),mid_=relief(p+91.,210.);
  float calm=smoothstep(130.,6.,s.text);
  vec2 warp=vec2(noise(p*.017),noise(p*.017+40.))-.5,ragged=vec2(noise(p*.075),noise(p*.075+31.))-.5,fray=vec2(noise(p*.33+7.),noise(p*.33+71.))-.5;
  // What the hand and the blows do to the sheet.
  vec2 slope=big.yz*5.+fine.yz*.45+fibre.yz*.3;
  // Crumpled: long soft folds of five sizes, none sharper than paper of this weight allows; the print bends with them.
  float m=smoothstep(.02,.62,-s.press)*(uPrint.x>0.?smoothstep(uPrint.x-20.,uPrint.x+30.,r):1.)*mix(.72,1.,smoothstep(0.,26.,s.ink)),crease=99.,edge_=99.;
  vec2 w=p+20.*warp+3.*ragged,crush=vec2(0.);
  for(int i=ZERO;i<5;i++){
    float n_=float(i),g=n_*1.27+.35,L=(142.-21.*n_)*mix(1.,.62,uPhone); vec2 dir=vec2(cos(g),sin(g));
    float f=fract(dot(w,dir)/L+.31*n_)-.5,gap=min(abs(f),.5-abs(f))*L,here=smoothstep(.24,.4,noise(p*mix(.0075,.012,uPhone)+n_*13.));
    edge_=min(edge_,abs(f)*L+8.*(1.-here));
    // Steep beside the fold, and the side runs out flat towards its middle.
    crush+=dir*sign(f)*smoothstep(0.,1.,gap/mix(5.5,3.5,uPhone))*(1.-.45*min(1.,gap*4./L))*here*(.8-.07*n_);
    if(i<3) crease=min(crease,abs(f)*L+5.*(1.-here)+7.*smoothstep(.42,.6,noise(p*.03+n_*7.)));
  }
  crush+=fine.yz*.4+mid_.yz*.5; crush*=m*.8/max(.8,length(crush)); slope+=crush*.5;
  vec2 d=p-uPush.xy; float R=max(uPush.w,1.),lump=exp(-dot(d,d)/(R*R));
  vec2 round_=vec2(-d.y,d.x)/max(length(d),4.);
  slope+=(-2.*d/(R*R)+round_*sin(atan(d.y,d.x)*9.)*smoothstep(0.,R,length(d))*.022)*uPush.z*lump;
  d=p-uWave.xy; float l=max(length(d),1.),z=(l-uWave.z)/(34.+.05*uWave.z);
  slope-=d/l*z*exp(-z*z)*uWave.w;
  for(int i=ZERO;i<${BURSTS};i++){
    vec4 b=uBurst[i],e=uBurstB[i]; if(b.z<1.||e.x<.1) continue;
    vec2 o=p-b.xy; float g=exp(-dot(o,o)/(b.z*b.z*2.2)); round_=vec2(-o.y,o.x)/max(length(o),4.);
    slope+=(-1.*o/(b.z*b.z)+round_*sin(atan(o.y,o.x)*11.+e.z*9.)*.02)*e.x*g;
  }
  vec3 n=normalOf(slope);

  // The page and its light: blue evening, and the fist. What stands up comes nearer: its print grows.
  float push=min(1.,uPush.z/(R*.5)); d=p-uPush.xy; vec2 near_=p-d*.27*push*lump+slope*3.*step(.001,abs(uWave.w))*exp(-z*z);
  vec4 ink=printed(near_-crush*7.,calm); vec3 c=ink.rgb;
  vec4 logo=logoAt(near_-crush*6.); float letter=clamp(logo.a,0.,1.);
  c*=1.-.6*smoothstep(12.,-2.,inkAt(near_-vec2(3.,5.)*uInk.z/520.))*(1.-letter);
  c=c*(1.-letter)+logo.rgb;
  float near=exp(-max(0.,r-150.*k)/(210.*k)),day=max(0.,dot(n,KEY))/KEY.z;
  vec3 toFist=normalize(vec3(-q,95.*k));
  vec3 amb=vec3(.4,.48,.66),light=amb+vec3(.62,.6,.55)*day+GREEN*near*(.12+2.1*max(0.,dot(n,toFist)))*uGlow;
  light*=1.-.35*smoothstep(.35,0.,n.z);
  c*=light*(.95+.1*fibre.x);
  // The side towards the light shines a little, as printed paper does; the other lies in its own shade.
  float side=dot(crush,vec2(-.34,.94)); float free=(1.-letter)*(1.-.7*calm); c*=exp(side*mix(1.25,side>0.?.95:1.9,free));
  c+=(.014+.34*c)*vec3(.85,.97,1.15)*free*m*(max(0.,side)*.5+.75*smoothstep(4.5,0.,edge_));
  // Only along the hardest folds the ink has cracked, and the white of the paper shows.
  float crack=smoothstep(1.5,.4,crease+1.5*(fray.x+.15))*smoothstep(.5,1.,m);
  c=mix(c,PAPER*light*.8,crack*mix(.62,.3,letter));
  // Thin paper: his light comes through where he pushes.
  c+=GREEN*(.35+.65*PAPER)*push*pow(lump,1.6)*(.42+.2*fine.x)*(1.-.7*calm)*(1.-.45*letter);
  // Ink on its way out: thick at the front of the blow, drawn out behind it.
  if(uPrint.x>0.){
    float a=atan(q.y,q.x),at=(r-uPrint.x)/(190.*k),streak=noise(vec2(a*26.,r*.006-uTime*3.))*.65+noise(vec2(a*70.,r*.02-uTime*5.))*.35;
    float body=smoothstep(-.9,.05,at)*dark_(.2,1.2,at); c=mix(c,${rgb("#040b30")}*(.6+.5*day),smoothstep(.72,.5,streak+.42*(1.-body))*body*(1.-letter*.8));
  }
  float dim=mix(mix(.93,.6,ink.w),.0,0.)*calm;
  c*=1.-dim; c*=mix(vec3(1),mix(vec3(.2,.32,.62),vec3(1),smoothstep(640.*k,170.*k,r)),(1.-ink.w)*(1.-letter));

  // Holes somebody punched.
  float cover=1.;
  for(int i=ZERO;i<${BURSTS};i++){
    vec4 b=uBurst[i],e=uBurstB[i]; vec2 o=p-b.xy; if(b.z<1.||b.w<=0.||length(o)>b.z*2.3) continue;
    o+=ragged*b.z*.1+fray*2.; const float N=7.;
    float u=atan(o.y,o.x)/6.28318*N+e.z*7.,j=floor(u);
    float lo=j+.52*(hash(vec2(mod(j,N),e.z*91.))-.5),hi=j+1.+.52*(hash(vec2(mod(j+1.,N),e.z*91.))-.5);
    if(u<lo){ j-=1.; hi=lo; lo=j+.52*(hash(vec2(mod(j,N),e.z*91.))-.5); }
    else if(u>hi){ j+=1.; lo=hi; hi=j+1.+.52*(hash(vec2(mod(j+1.,N),e.z*91.))-.5); }
    float mid=(lo+hi)*.5,ha=(hi-lo)*.5/N*6.28318,turn=(u-mid)/N*6.28318,way=(mid-e.z*7.)/N*6.28318,o_=length(o),id=mod(j,N);
    float hs=hash(vec2(id,e.z*53.)),H=b.z*(.74+.4*hs)*cos(ha),nb=mod(j+(turn>0.?1.:-1.),N),reach=b.z*(.74+.4*hash(vec2(nb,e.z*53.)))*.88;
    float L=e.y<0.?H*e.y:H*e.y*(.8+.5*fract(hs*7.));
    vec3 was=c,glow=GREEN*e.w*1.1+.25*e.w;
    slice(c,o_*vec2(cos(turn),sin(turn)),vec2(cos(way),sin(way)),ha,H,L,fract(hs*13.+e.z),reach,power(p-b.xy,b.z*1.12,e.z)*e.w*(1.-.72*calm),glow,amb*(1.-.45*calm),b.z*.34);
    c=mix(was,c,b.w);
    c+=was*GREEN*e.w*b.w*exp(-max(0.,o_-b.z)/(b.z*.6))*step(b.z*.8,o_)*.7;
  }

  // The great hole he came through: behind it is the still.
  vec2 o=p-uMid+(ragged*9.+warp*16.)*max(k,.62)+fray*2.; float o_=length(o),turn=atan(uWay.x*o.y-uWay.y*o.x,dot(o,uWay)),out_=1.;
  float w0=uStillAt.z,own=mix(smoothstep(uStillAt.x+.46*w0,uStillAt.x+.36*w0,p.x),smoothstep(uStillAt.y+uStillAt.w*.42,uStillAt.y+uStillAt.w*.6,p.y),uPhone);
  vec3 view=still(p,1.); float hole=1.;
  for(int i=ZERO;i<${EDGE - 1};i++){
    vec4 a=uEdge[i],b=uEdge[i+1]; if(turn<a.x||turn>=b.x) continue;
    float mid=(a.x+b.x)*.5,ha=(b.x-a.x)*.5,t=turn-mid,reach=t>0.?b.y:(i>0?uEdge[i-1].y:0.);
    vec2 way=uWay*cos(mid)+vec2(-uWay.y,uWay.x)*sin(mid);
    vec2 got=slice(c,o_*vec2(cos(t),sin(t)),way,ha,a.y,a.z,a.w,reach,view,GREEN*uGlow*1.05+.22,amb*1.05,24.*max(k,.6));
    hole=got.x; cover=got.y; out_=0.;
  }
  if(out_>.5) c=view;
  else c*=1.-.74*smoothstep(44.,4.,s.text)*(1.-hole);
  float a=max(own,out_>.5?0.:cover)*mix(1.,smoothstep(-3.,5.,s.people),step(.5,hole+out_)*(1.-own));

  c*=mix(smoothstep(uSize.y+10.,uSize.y-uSize.y*.24,p.y)*1.02,smoothstep(uSize.y-2.,uSize.y-70.,p.y),uPhone);
  c*=mix(smoothstep(-360.,260.,p.x)*mix(1.,.82,smoothstep(130.,0.,p.y)),1.,uPhone);
  return vec4(c,a);
}`;
