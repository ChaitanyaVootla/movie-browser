/** X-ray plate: the three pictures, drawn once. A bone is a tube with a hard wall, so its rims are the brightest: that is how much of it the ray has to pass. Red bone, green soft tissue. */
import { REACH } from "./vessels";

export const SCREEN_VERT = `#version 300 es
out vec2 vUv; void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

const PARTS = `#version 300 es
precision highp float; precision highp int;
in vec2 vUv; out vec4 outColor; uniform int uZero;
// Always 0, but the compiler does not know: loops that begin with it are not unrolled.
#define ZERO uZero
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float cloud(vec2 p){return .5*noise(p)+.3*noise(p*2.1+7.)+.2*noise(p*4.3+3.);}
/** How much bone the ray passes in a tube of radius r with a hollow of radius h, at distance n from its middle. */
float wall(float n,float r,float h){return (sqrt(max(0.,r*r-n*n))-.80*sqrt(max(0.,h*h-n*n)))/max(r,1e-4);}
float sponge(vec2 p){return .72+.56*noise(p)*noise(p*2.3+9.)*2.-.12;}
/** A long bone with thicker ends. */
float bone(vec2 p,vec2 a,vec2 b,float R,float flare){
  vec2 d=b-a; float L=length(d); vec2 t=d/L; float s=dot(p-a,t),n=dot(p-a,vec2(-t.y,t.x)),e=abs(s/L*2.-1.),r=R*(1.+flare*pow(min(e,1.),3.5));
  float cap=max(0.,abs(s-L*.5)-(L*.5-r*.62))/(r*.62); if(cap>=1.) return 0.; r*=sqrt(1.-cap*cap*cap);
  return wall(n,r,r*mix(.52,.90,smoothstep(.35,.95,e)))*mix(1.,sponge(p*150.),smoothstep(.5,.95,e));
}
float capsule(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a; float s=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*s)-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25;}

vec2 chest(vec2 p){
  float x=abs(p.x),side=sign(p.x),b=0.,s=0.;
  // Skin and muscle, darker where only air is.
  float trunk=max(x-(.93+.05*sin(p.y*2.+.6)),-(p.y+1.02+.10*x)); s=.42*smoothstep(.03,-.05,trunk)+.10*cloud(p*6.);
  float arm=capsule(vec2(x,p.y),vec2(.99,-.74),vec2(1.10,.3),.13); s=max(s,.36*smoothstep(.02,-.04,arm));
  float out_=.765*min(1.,sqrt(max(0.,(p.y+.90)/.62))),dome=mix(.74,.83,step(0.,p.x))-1.0*pow(max(0.,abs(x-.36)-.05),2.)*2.2;
  float in_=.085+.05*exp(-pow((p.y-.05)/.16,2.));
  float lung=min(min(smoothstep(0.,.05,out_-x),smoothstep(0.,.035,dome-p.y)),smoothstep(-.015,.045,x-in_));
  s=mix(s,.045+.05*cloud(p*vec2(5.,9.)),lung); s=mix(s,.62+.06*cloud(p*4.),smoothstep(-.01,.03,p.y-dome)*step(x,out_+.2));
  // The heart lies to the right in the picture, the arch above it.
  vec2 h=p-vec2(.115,.45); h=mat2(.88,.47,-.47,.88)*h; float heart=length(h/vec2(.37,.265)),ra=length((p-vec2(-.10,.44))/vec2(.155,.30)),arch=length((p-vec2(.10,-.24))/vec2(.095,.10));
  s=max(s,.50*smoothstep(1.06,.80,heart)); s=max(s,.42*smoothstep(1.1,.8,ra)); s=max(s,.36*smoothstep(1.15,.75,arch));
  s-=.16*smoothstep(.042,.018,abs(p.x-.008))*smoothstep(-.10,-.3,p.y);
  // The spine: bodies with bright plates, two eyes, a thorn.
  float v=(p.y+1.12)/.128,k=fract(v),w=.082+.012*v*.12,waist=w*(1.-.16*sin(3.14159*clamp((k-.12)/.76,0.,1.))),body=smoothstep(waist+.006,waist-.012,x)*smoothstep(.05,.13,k)*smoothstep(.95,.87,k);
  float plate=(smoothstep(.05,0.,abs(k-.13))+smoothstep(.05,0.,abs(k-.87)))*smoothstep(waist+.004,waist-.01,x);
  float eye=length(vec2(x-w*.56,(k-.36)*.128)/vec2(.017,.026)),thorn=length(vec2(p.x,(k-.72)*.128)/vec2(.011,.034));
  b=max(b,body*(.30+.10*cloud(p*60.))+plate*.20+.34*exp(-pow((eye-1.)/.28,2.))*body+.26*smoothstep(1.2,.7,thorn));
  float cross_=capsule(vec2(x,(k-.34)*.128),vec2(w*.8,0.),vec2(w*1.75,-.018),.013); b=max(b,.26*smoothstep(.006,-.006,cross_)*step(-1.,p.y));
  // Ribs: from the spine round the side and forward, there they get thin.
  for(int i=ZERO;i<11;i++){
    float n=float(i),A=.80*(1.-exp(-(n+.95)*.56)),y0=-1.0+n*.150,fall=.17+.040*n; vec2 last=vec2(0.); float best=9.,at=0.,m=0.;
    for(int j=ZERO;j<=24;j++){
      float f=.06+2.45*float(j)/24.; vec2 c=vec2(A*pow(sin(f),.86),y0-.035*sin(f*2.)+fall*(1.-cos(f))*.5+.03*max(0.,f-1.7)*n*.1);
      if(j>0){vec2 d=c-last; float t=clamp(dot(vec2(x,p.y)-last,d)/dot(d,d),0.,1.); vec2 o=vec2(x,p.y)-last-d*t; float l=length(o); if(l<best){best=l; at=f-2.45/24.*(1.-t); m=l*sign(o.y*d.x-o.x*d.y);}}
      last=c;
    }
    float r=mix(.026,.034,smoothstep(.9,2.,at))*(1.-.35*smoothstep(2.2,2.5,at)),front=smoothstep(2.05,2.45,at);
    float d=wall(best,r,r*.80)*(1.-.35*smoothstep(-.3,1.,m/r))*(1.-.30*smoothstep(1.7,2.0,at))*(1.-front)*(.90+.25*cloud(p*70.))*(1.+1.1*exp(-pow((at-1.57)/.34,2.)));
    b=b+d*.36*(1.-.45*b);
  }
  vec2 q=vec2(x,p.y);
  b=b+.62*max(bone(q,vec2(.075,-.77),vec2(.36,-.80),.026,.35),bone(q,vec2(.33,-.80),vec2(.70,-.92),.025,.25))*(1.-.4*b);
  // Shoulder blade and upper arm.
  float blade=max(max(dot(q-vec2(.68,-.2),normalize(vec2(-1.,.16))),dot(q-vec2(.93,-.2),normalize(vec2(1.,.42)))),dot(q-vec2(.8,-.80),normalize(vec2(-.28,-1.)))); blade=max(blade,q.y-.02);
  b=b+(.12*smoothstep(.006,-.006,blade)+.24*exp(-pow(blade/.010,2.)))*(1.-.4*b);
  float head=length(q-vec2(1.0,-.74)); b=max(b,.62*wall(head,.112,.098)*sponge(p*90.)); b=max(b,.72*bone(q,vec2(1.02,-.72),vec2(1.13,.5),.055,.3));
  return vec2(b,s);
}

vec2 hand(vec2 p){
  // A left hand from the front; p.y down, the fingers up.
  vec2 k[5]; vec2 m[5]; vec2 way[5]; vec3 len[5];
  k[0]=vec2(-.24,.42);k[1]=vec2(-.150,.35);k[2]=vec2(-.045,.335);k[3]=vec2(.060,.350);k[4]=vec2(.155,.390);
  m[0]=vec2(-.455,.165);m[1]=vec2(-.245,-.03);m[2]=vec2(-.065,-.075);m[3]=vec2(.110,-.035);m[4]=vec2(.265,.055);
  way[0]=vec2(-.50,-.86);way[1]=vec2(-.17,-.985);way[2]=vec2(-.02,-1.);way[3]=vec2(.13,-.99);way[4]=vec2(.31,-.95);
  len[0]=vec3(.235,0.,.165);len[1]=vec3(.300,.180,.120);len[2]=vec3(.335,.210,.130);len[3]=vec3(.310,.195,.125);len[4]=vec3(.235,.130,.110);
  float b=0.,skin=9.;
  for(int i=ZERO;i<5;i++){
    float thick=i==4?.86:1.; b=max(b,bone(p,k[i],m[i],.036*thick*(i==0?1.12:1.),.62)); skin=smin(skin,capsule(p,k[i],m[i],.10),.09);
    vec2 a=m[i]+way[i]*.018,w=normalize(way[i]); float bow=i==0?0.:(float(i)-2.)*-.045;
    for(int j=ZERO;j<3;j++){float l=j==0?len[i].x:j==1?len[i].y:len[i].z; if(l<=0.) continue; vec2 e=a+w*l; float r=(j==0?.0335:j==1?.0285:.0215)*thick*(i==0?1.12:1.);
      b=max(b,bone(p,a,e,r,j==2?.38:.52)); if(j==2) b=max(b,.55*wall(length((p-e+w*.008)/vec2(1.25,1.)),.026*thick,.02)); skin=smin(skin,capsule(p,a,e,.066*thick),.05); a=e+w*.017; w=normalize(w+vec2(bow,0.));}
  }
  vec4 c[8]; c[0]=vec4(-.245,.475,.050,.040);c[1]=vec4(-.165,.440,.045,.042);c[2]=vec4(-.055,.445,.054,.068);c[3]=vec4(.065,.455,.052,.052);c[4]=vec4(-.150,.545,.060,.052);c[5]=vec4(-.035,.560,.050,.044);c[6]=vec4(.065,.545,.044,.046);c[7]=vec4(.095,.520,.026,.026);
  for(int i=ZERO;i<8;i++){float r=length((p-c[i].xy)/c[i].zw); float t=wall(r,1.,.90)*sponge(p*130.)*.95; b=i==7?b+t*.4:max(b,t);}
  b=max(b,bone(p,vec2(-.095,.645),vec2(-.085,1.5),.098,.42)); b=max(b,bone(p,vec2(.120,.655),vec2(.105,1.5),.056,.35));
  skin=smin(skin,capsule(p,vec2(-.02,.5),vec2(.0,1.4),.205),.14); skin=smin(skin,capsule(p,vec2(-.1,.25),vec2(.1,.25),.15),.12);
  float s=.27*smoothstep(.004,-.035,skin)+.07*smoothstep(0.,-.12,skin)+.05*cloud(p*9.)*smoothstep(.0,-.02,skin);
  return vec2(b*.80,s);
}

/** Slices of a head from the crown to the base, three in a row. */
vec2 slices(vec2 uv){
  vec2 g=uv*vec2(3.,5.),id=floor(g),p=(fract(g)-.5)*2.*vec2(1.,1.10); float n=id.x+id.y*3.,h=(n+.8)/15.4,size=.90*pow(sin(3.14159*clamp(.10+h*.74,0.,1.)),.55); p/=size;
  float a=atan(p.x,-p.y),rx=.80+.03*cos(a*2.),r=length(p/vec2(rx,.98)); r+=.012*sin(a*3.+n);
  float skin=smoothstep(.99,.965,r)*smoothstep(.905,.93,r)*.62,skull=smoothstep(.915,.90,r)*smoothstep(.845,.86,r);
  float in_=smoothstep(.845,.825,r); vec2 w=p*(4.6+.4*sin(n)); w+=1.5*vec2(noise(p*4.+n*7.),noise(p*4.+n*7.+30.)); float fold=abs(noise(w*1.55+n*13.)*2.-1.);
  float deep=smoothstep(.83,.30,r),sulcus=smoothstep(.20,.02,fold)*smoothstep(.32,.62,r); float gray=.40+.04*cloud(p*24.),white=.66+.05*cloud(p*17.);
  float ribbon=smoothstep(.10,.34,fold+deep*.55-.10*smoothstep(.70,.83,r)); float t=mix(gray,white,ribbon); t=mix(t,.07,sulcus); t=mix(t,.05,smoothstep(.022,.006,abs(p.x+.012*sin(p.y*7.+n)))*smoothstep(.18,.36,abs(p.y)));
  // Inside: the chambers, wide in the middle slices, and the gray islands beside them.
  float mid=exp(-pow((h-.46)/.20,2.)); vec2 q=vec2(abs(p.x),p.y); float horn=length((q-vec2(.10+.10*abs(p.y),-.02+.0*q.x))/vec2(.055+.07*smoothstep(-.1,.4,abs(p.y)),.40*mid+.02)); t=mix(t,.06,smoothstep(1.08,.86,horn)*smoothstep(.15,.4,mid));
  float isle=length((q-vec2(.27,.04))/vec2(.09,.17)); t=mix(t,.45,smoothstep(1.1,.8,isle)*mid*.9);
  float low=smoothstep(.68,.80,h); if(low>0.){vec2 c=p-vec2(0.,.36); float leaf=.5+.5*sin(length(c*vec2(1.,1.5))*46.+3.*noise(p*7.)); float cer=smoothstep(.46,.42,length(c/vec2(1.12,.86))); t=mix(t,mix(.32,.60,leaf),cer*low); t=mix(t,.62,smoothstep(.15,.12,length(p-vec2(0.,.02)))*low);
    float eyes=length((q-vec2(.34,-.66))/vec2(.17,.17)); t=mix(t,.16+.5*smoothstep(.72,.95,eyes),smoothstep(1.05,.95,eyes)*smoothstep(.86,.9,h));}
  float v=t*in_*.92+skin+skull*.05; vec2 e=abs(fract(g)-.5); v*=step(size*.0,1.);
  return vec2(v,max(e.x,e.y)>.494?.35:0.);
}`;

const bake = (picture: string) => `${PARTS}
void main(){
  vec2 u=vUv; // the texture's first row is the top
  outColor=vec4(${picture},0.,1.);
}`;
/** Chest, head, hand: a small program each. One that can draw all three takes six times as long to compile on Windows. */
export const BAKE_FRAGS: readonly string[] = [
  bake(`chest((u*2.-1.)*vec2(${REACH.x.toFixed(2)},${REACH.y.toFixed(2)}))`),
  bake("slices(u)"),
  bake("hand((u*2.-1.)*vec2(.62,.62*1.52)+vec2(-.05,-.02))"),
];
