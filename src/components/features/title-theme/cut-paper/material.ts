import { rgb } from "../torn-posters/material";

/** Ridges from back to front: mountains, two green hills, the far wood, snow, the dark hill under the texts, and one more before it. */
export const RIDGES = 7;
export const TREES = 4;
export const CLOUDS = 2;
export const LETTERS = 9;
export const SCRAPS = 34;

/** Where each kind begins in the one loop over all sheets (see `material`). */
const LAND = 2 + CLOUDS;
const FIRS = LAND + 10;
const FRONT = FIRS + TREES * 9;
const TITLE = FRONT + 4;
const POURED = TITLE + LETTERS;
const AIR = POURED + SCRAPS;
const ALL = AIR + 3;

/** The nine letters in the logo's box: left, top, right, bottom. P and A stand into each other: their border leans (`border`). */
export const CELLS: readonly (readonly [number, number, number, number])[] = [
  [-0.03, -0.05, 0.179, 0.46], [0.179, -0.05, 0.374, 0.46], [0.374, -0.05, 0.577, 0.46], [0.577, -0.05, 0.779, 0.46], [0.779, -0.05, 1.03, 0.46],
  [-0.03, 0.46, 0.225, 1.05], [0.225, 0.46, 0.463, 1.05], [0.463, 0.46, 0.733, 1.05], [0.733, 0.46, 1.03, 1.05],
];

/**
 * A stage of coloured paper: every hill, tree, cloud and letter is a sheet of its own, cut with scissors in short straight snips, and
 * throws its shadow on the sheet below. The boys and their sign lie on top, they are the still's own.
 */
export const MATERIAL = `
/** The kit's noise with its four corners in one go: Windows copies it to every call, this one is a third as long. */
float quick(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 x=fract((i.x+vec4(0,1,0,1))*.1031),y=fract((i.y+vec4(0,0,1,1))*.1031),d=x*(y+33.33)+y*(x+33.33)+x*(x+33.33),h=fract((x+d+y+d)*(x+d));
  vec2 k=mix(h.xz,h.yw,f.x);return mix(k.x,k.y,f.y);
}
#define noise quick
const vec3 KEY=normalize(vec3(-.5,-.62,.72));
const vec2 FALL=vec2(4.2,5.6);
const vec4 CELL[${LETTERS}]=vec4[${LETTERS}](${CELLS.map((c) => `vec4(${c.map((v) => v.toFixed(3)).join(",")})`).join(",")});
vec2 rot(vec2 q,float a){ float c=cos(a),s=sin(a); return vec2(q.x*c+q.y*s,q.y*c-q.x*s); }
float zig(float x){ return abs(fract(x)-.5)*2.; }
vec4 grainAt(vec2 p,float size){ return textureLod(uRelief,p/size,max(0.,log2(float(textureSize(uRelief,0).x)/(size*uView.z)))); }
/** Construction paper: a pressed grain in low light, and single longer fibres. */
vec3 sheet(vec3 c,vec2 q,float seed){
  q+=seed*vec2(37.,91.); vec4 a=grainAt(q,120.),b=grainAt(q+37.,44.);
  vec3 n=normalize(vec3(-(a.gb*2.-1.)*.34-(b.gb*2.-1.)*.42,1.)); float day=dot(n,KEY)/KEY.z;
  float fibre=noise(vec2(q.x*.95,q.y*.13)+seed)*.5+noise(vec2(q.x*.11+9.,q.y*1.05))*.5,hair=smoothstep(.83,.9,noise(rot(q,.6)*vec2(.05,.8)+seed*3.));
  return c*(.42+.58*day)*(.88+.22*fibre)+hair*.035*(c+.1);
}
/** Lays a sheet: d to its cut edge, ds the same from where its shadow comes. */
void lay(inout vec3 c,inout float cov,float d,float ds,float lift,vec3 paper){
  float on=inside(d),soft=4.5+11.*lift,shade=smoothstep(soft,-soft*.7,ds);
  c*=1.-(.6-.2*lift)*shade*(1.-on);
  float side=clamp((ds-d)/4.,-1.,1.),rim=smoothstep(2.1,.5,-d);
  paper*=1.+rim*(side>0.?.55*side:.4*side)-.14*smoothstep(16.,0.,-d)*max(0.,-side);
  c=mix(c,paper,on); cov=max(cov,max(on,shade));
}
float peak(float x,float at,float w){ return max(0.,1.-abs(x-at)/w); }
float crest(int i,float x){
  vec4 r=uRidge[i]; float n=float(i),drop=pow(max(0.,x-r.z),2.)*r.w;
  if(i==0) return r.x-r.y*max(max(peak(x,r.z,r.w),.8*peak(x,r.z-r.w*1.1,r.w)),.72*peak(x,r.z-r.w*2.3,r.w*.9))+5.*hash(vec2(x,3.))+6.*max(0.,x-r.z-r.w);
  if(i==3){ float id=floor(x/uStep.y),h=.45+.55*hash(vec2(id,8.)); return r.x-r.y*h*(1.-zig(x/uStep.y))*(1.-smoothstep(r.z,r.z+110.,x))+3.*max(0.,x-r.z-84.); }
  return r.x+r.y*(sin(x*.0105+n*2.1)*.6+sin(x*.026+n*4.3)*.34+(hash(vec2(x,n))-.5)*.34)+drop;
}
/** Px to a ridge, negative below it. The scissors go straight for a while, then turn. */
float ridge(int i,vec2 p){
  float S=i==3?uStep.y*.5:uStep.x,n=floor(p.x/S),a=crest(i,n*S),b=crest(i,(n+1.)*S),k=(b-a)/S;
  return (mix(a,b,p.x/S-n)-p.y)/sqrt(1.+k*k);
}
float cloudAt(vec2 q,vec2 R,float seed){
  float n=floor(q.x/7.),v[2]; for(int j=ZERO;j<2;j++){ float x=(n+float(j))*7./R.x; v[j]=sqrt(max(0.,1.-x*x))*(.42+.58*abs(sin(x*4.4+seed)))*R.y; }
  float top=mix(v[0],v[1],q.x/7.-n); return max(max(-top-q.y,q.y-4.-4.*sin(q.x*.045+seed*3.)*(1.-abs(q.x)/R.x)),abs(q.x)-R.x)*.8;
}
/** One storey of a fir: u in tree heights, y up. */
float storey(vec2 u,float t,float seed,float snow){
  float b=.09+.2*t,top=t>2.5?1.02:b+.42,wide=(.31-.062*t)*(1.-.2*snow),x=abs(u.x),k=clamp((top-u.y)/(top-b),0.,1.);
  float hem=floor(u.x*34.),f=fract(u.x*34.),rag=mix(hash(vec2(hem,seed*9.+t)),hash(vec2(hem+1.,seed*9.+t)),f);
  float side=x-wide*pow(k,.86)*(1.-.24*noise(vec2(u.y*19.+seed*5.,step(0.,u.x)*4.+t))-.08*zig(u.y*17.+seed)),low=b-.06*(x/wide)*(x/wide)+(snow>.5?.055+.1*rag*rag+.02*sin(u.x*31.+t):.062*rag);
  return max(max(side,low-u.y),u.y-top);
}
/** Cut paper flakes in the air; they fall by uSnow and else hang still. */
float flakeAt(vec2 p,float cell,float n,out float r){
  float col=floor(p.x/cell); vec2 q=p-vec2(9.*sin(uSnow*.021*(1.+.2*n)+col*2.+n),uSnow*(.72+.24*n)+col*cell*.37);
  vec2 id=vec2(col,floor(q.y/cell)),f=vec2(fract(q.x/cell),fract(q.y/cell))*cell; float h=hash(id+n*17.),h2=hash(id*1.7+n*5.+3.);
  vec2 o=f-cell*(.3+.4*vec2(h2,fract(h*13.))); r=mix(1.5,4.4,h2*h2)*uStep.z; float d=99.;
  if(h>.44){
    float a=atan(o.y,o.x)+h*6.28+uSnow*.012*(h2-.5),l=length(o);
    if(h>.93){ r=10.*uStep.z; float w=mod(a+.5236,1.0472)-.5236; vec2 k=l*vec2(cos(w),abs(sin(w))); d=max(k.y-1.15*uStep.z,k.x-r); vec2 b=k-vec2(r*.58,0.); d=min(d,max(abs(b.x-b.y*.6)-1.*uStep.z,b.y-r*.3)); d=min(d,l-r*.24); }
    else { float N=5.+floor(h2*2.99),w=6.28318/N; d=l*cos(floor(.5+a/w)*w-a)-r; }
  }
  return d;
}

vec4 material(Surface s){
  vec2 p=s.p; float SL=uStillAt.x,w0=uStillAt.z,H=uStillAt.w,cov=0.; bool ph=uPhone>.5;
  vec3 view=still(p,1.),c; float home=mix(step(p.x,SL+3.),step(uStillAt.y+H,p.y),uPhone);
  vec2 q=p-uSky.xy; float across=ph?p.x:SL+9.,free=smoothstep(14.,46.,s.text)*step(6.,s.people),big=uInk.z/480.;
  // Every sheet from the back to the front in ONE flat loop: Windows copies a function to each place that calls it, so \`sheet\`, \`lay\` and
  // the cuts (\`ridge\`, \`storey\`, \`cloudAt\`, \`flakeAt\`) stand at one place each. k: the mat, the sky, the clouds, the land up to the snow (the
  // sheet and the snow on top of it), the firs (trunk, then green and snow of each storey), the land before them, the letters, the scraps, the flakes.
  float d=0.,ds=0.;
  for(int k=ZERO;k<${ALL};k++){
    // Past what does not lie here, in small steps.
    if(k==${TITLE}){
      // Dusk lies on the front of the stage, behind the letters.
      if(!ph) c*=1.-.3*smoothstep(SL+40.,SL*.5,p.x)*smoothstep(uRidge[4].x-10.,uRidge[5].x+60.,p.y);
      if(p.x<=uInk.x-190.||p.x>=uInk.x+uInk.z+190.) k=${POURED};
    }
    if(k>=${POURED}) for(int j=ZERO;j<${SCRAPS};j++){
      if(k>=${AIR}) break;
      vec4 f=uScrap[k-${POURED}]; vec2 o=p-f.xy; if(f.z>=.5&&dot(o,o)<=f.z*f.z*4.+160.) break;
      k++;
    }
    bool cloud=k>1&&k<${LAND},far=k>=${LAND}&&k<${FIRS},land=far||k>=${FRONT}&&k<${TITLE},fir=k>=${FIRS}&&k<${FRONT},letter=k>=${TITLE}&&k<${POURED},scrap=k>=${POURED}&&k<${AIR},flake=k>=${AIR};
    vec2 A=p,B=p,o=p,u=p; vec3 col=vec3(0); float seed=1.,lift=0.,t=0.,big_=0.; bool snow=false,trunk=false; vec4 f=vec4(0);
    int i=cloud?k-2:far?(k-${LAND})/2:fir?(k-${FIRS})/9:land?(k-${FRONT})/2+5:letter?k-${TITLE}:scrap?k-${POURED}:k-${AIR}; float n=float(i);
    // 1. Which sheet, and where it lies.
    if(k==0) col=${rgb("#1b4a4f")};
    else if(k==1){
      // The sky is a sheet too; it carries on the still's own.
      col=still(vec2(across,min(q.y,uStillAt.y+H*(ph?.9:.17))),7.); col=mix(col,col*1.36,smoothstep(.1,.45,q.y/uSize.y)*(1.-uPhone)*smoothstep(SL-10.,SL-220.,p.x));
      o=q; seed=0.; lift=uSky.w; d=ph?99.:q.x-SL-3.; ds=d-5.;
    }
    else if(cloud){
      // On their threads.
      f=uCloud[i]; vec4 m=uCloudAt[i]; o=rot(p-f.xy-m.xy,m.z); if(f.z<1.) continue;
      float thread=(1.-smoothstep(.25,.95,abs(abs(o.x)-f.z*.5)))*step(o.y,-f.w*.3); c=mix(c,vec3(.55,.66,.7),thread*.4); cov=max(cov,thread);
      if(abs(o.x)>=f.z+30.||abs(o.y)>=f.w+40.) continue;
      A=o; B=o-FALL*(1.6+m.w); seed=6.+n; lift=.25+m.w; col=mix(${rgb("#e9f0f3")},${rgb("#b9cbd4")},smoothstep(-f.w*.7,6.,o.y));
    }
    else if(land){
      vec4 m=uRidgeAt[i]; vec2 hinge=vec2(uSize.x*.2,uRidge[i].x+60.); o=rot(p-hinge-m.xy,m.z)+hinge; snow=k-2*(k/2)==1; if(uRidge[i].x>9000.) continue;
      if(snow&&!(i==0||i==5||i==6&&ph)) continue;
      A=o; B=o-FALL*(1.2+m.w); seed=n+(snow?20.:10.); lift=snow?0.:m.w*.6;
    }
    else if(fir){
      f=uTree[i]; vec4 m=uTreeAt[i]; o=p-f.xy-m.xy; u=rot(o,m.z)/f.z; u.y=-u.y; int part=k-${FIRS}-i*9;
      if(f.z<=1.||abs(u.x)>=.5||u.y<=-.12||u.y>=1.12){k+=8;continue;}
      trunk=part==0; snow=!trunk&&part-2*(part/2)==0; t=floor(float(part-1)*.5); big_=n*.37+.2;
      A=u; B=rot(o-FALL*(1.+2.*m.w),m.z)/f.z; B.y=-B.y; if(snow) B+=vec2(.004,-.006);
      col=trunk?${rgb("#5b3a26")}:snow?${rgb("#dfe8ee")}:mix(${rgb("#17714a")},${rgb("#2f9a5f")},.25*t+.2*hash(vec2(t,big_)));
      seed=trunk?3.:snow?big_+t+4.:big_+t; lift=trunk?m.w:snow?0.:m.w*.6;
    }
    else if(scrap){
      // Snow that somebody poured.
      f=uScrap[i]; o=p-f.xy; A=o; B=o-vec2(2.4,3.2); seed=40.+n; col=mix(${rgb("#f1f5f7")},${rgb("#c3d5e2")},fract(n*.37));
    }
    else if(flake){ t=(136.-26.*n)*mix(1.,.66,uPhone); B=p-vec2(5.,8.)*(.7+.4*n)*uStep.z; seed=50.; col=${rgb("#f2f6f8")}; }
    // 2. Px to its cut edge, there and where its shadow comes from.
    if(cloud||fir||scrap||flake||land&&!snow) for(int j=ZERO;j<2;j++){
      vec2 w=j==0?A:B; float e=0.,r;
      if(cloud) e=cloudAt(w,f.zw,n*2.3+.7);
      else if(land) e=ridge(i,w);
      else if(fir) e=(trunk?max(abs(w.x)-.026,max(-w.y,w.y-.3)):storey(w,t,big_,snow?1.:0.))*f.z;
      else if(scrap){ float N=4.+mod(n,4.),W=6.28318/N,a=atan(w.y,w.x)+f.w; e=length(w)*cos(floor(.5+a/W)*W-a)-f.z*(j==0?.86+.14*sin(a*2.):1.); }
      else e=flakeAt(w,t,n,r);
      if(j==0) d=e; else ds=e;
    }
    float on=0.,shade=0.; vec2 at=p;
    if(land){
      float under=smoothstep(0.,120.,-d);
      if(snow){
        float cut=(ph?6.:9.)+(ph?4.:7.)*sin(o.x*.031+n*2.)+(ph?2.:4.)*sin(o.x*.083+n);
        cut=max(cut,2.5); float low=i==0?(o.y-uRidge[0].x+uRidge[0].y*.7-uRidge[0].y*.16*zig(o.x/uStep.x*.62)-uRidge[0].y*.07*zig(o.x/uStep.x*1.7))*.7:-cut-d; d=max(d,low); ds=max(ds,low-3.5);
        col=i==0?${rgb("#e3ebef")}:${rgb("#eef3f6")};
      }
      else if(i==0) col=mix(${rgb("#8ea6b4")},${rgb("#5d7e90")},under);
      else if(i==1) col=mix(${rgb("#12805c")},${rgb("#0a5443")},under);
      else if(i==2) col=mix(${rgb("#1c9a70")},${rgb("#0b5c48")},under);
      else if(i==3) col=${rgb("#0c3f43")};
      else if(i==4) col=mix(${rgb("#e6ecf0")},${rgb("#5f788b")},smoothstep(ph?10.:30.,ph?90.:190.,-d));
      else if(i==5) col=mix(${rgb("#12494d")},${rgb("#0c343c")},under);
      else col=mix(${rgb("#0f3d44")},${rgb("#092a33")},under);
    }
    if(letter){
      // Yellow paper, each cut out for itself.
      vec4 k=CELL[i],m=uLetter[i]; vec2 mid=uInk.xy+(k.xy+k.zw)*.5*uInk.zw; o=p-mid-m.xy;
      if(m.w<-.5||abs(o.x)>uInk.z*.2+30.||abs(o.y)>uInk.w*.42+30.) continue;
      float a[3]; float up=1.+.07*m.w;
      for(int j=ZERO;j<3;j++){
        vec2 off=j==0?vec2(0.):FALL*(j==1?.75:1.35)*(.8+1.9*m.w)*big; vec2 u=(rot(o-off,m.z)/up+mid-uInk.xy)/uInk.zw; if(j==0) at=u;
        float l=k.x,r=k.z,border=mix(.254,.192,(u.y-.47)/.53); if(i==5) r=border; if(i==6) l=border;
        a[j]=u.x>l&&u.x<r&&u.y>k.y&&u.y<k.w&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.?textureLod(uLogo,u,0.).a:0.;
      }
      on=clamp((a[0]-.5)*max(1.,uInk.z*uView.z/float(textureSize(uLogo,0).x))+.5,0.,1.); shade=.72*(a[1]*.55+a[2]*.4)*(1.-.35*m.w); t=a[0];
      col=mix(${rgb("#ffd23f")},${rgb("#f3b01c")},at.y); o=(at-.5)*uInk.zw; seed=30.+n*1.7;
    }
    if(flake){ on=inside(d)*free; shade=smoothstep(3.,-2.,ds)*free*.4; }
    // Neither it nor its shadow is here: no paper to draw.
    if(k>1&&(letter||flake?on<=0.&&shade<=0.:d*uView.z>=.5&&ds>=4.5+11.*lift)) continue;
    // 3. The paper, laid down.
    vec3 paper=sheet(col,o,seed);
    if(k==0){
      // The cutting mat under all of it, with the places marked where the sheets belong.
      vec2 g=abs(fract(p/26.)-.5)*26.,G=abs(fract(p/130.)-.5)*130.;
      paper=mix(paper,${rgb("#5fa39d")},.34*smoothstep(12.2,13.,max(g.x,g.y))+.3*smoothstep(63.8,64.8,max(G.x,G.y)));
      if(uBare>.0){
        float mark=99.; for(int j=ZERO;j<${RIDGES};j++) if(j!=3) mark=min(mark,abs(ridge(j,p)));
        paper=mix(paper,${rgb("#f3e9c4")},inside(mark-.8)*step(.42,fract((p.x+p.y*.6)/15.))*.75);
      }
      c=paper;
    }
    else if(letter||flake){
      c*=1.-shade*(1.-on); cov=max(cov,max(on,letter?shade/.72:shade));
      if(letter){
        // Above left the cut catches light, below right it is dark.
        float light=clamp(t-textureLod(uLogo,at-vec2(1.6,2.)*big/uInk.zw,0.).a,0.,1.),shadow_=clamp(on-textureLod(uLogo,at+vec2(1.5,1.9)*big/uInk.zw,0.).a,0.,1.);
        paper*=(1.+.5*light)*(1.-.3*shadow_); paper=mix(paper,vec3(1.,.93,.66),light*.55);
      }
      c=mix(c,paper,on);
    }
    else if(k==1&&uBare<=0.&&!ph) c=paper;
    else lay(c,cov,d,ds,lift,paper);
    if(k==1){
      cov=0.;
      if(home<.5) c=ph?view:mix(c,view,uBare>0.?1.:smoothstep(SL+3.,SL+17.,p.x));
      else if(!ph) c*=1.-.45*uBare*smoothstep(-12.,0.,p.x-SL)*step(SL+3.+uSky.x,p.x);
    }
  }

  // The texts keep a quiet dark place; the boys and their sign lie on top of all.
  float calm=smoothstep(120.,4.,s.text); c*=1.-calm*mix(.42,.62,uBare);
  float own=ph?smoothstep(uStillAt.y+H*.45,uStillAt.y+H*.62,p.y):smoothstep(SL+.46*w0,SL+.36*w0,p.x);
  float keep=smoothstep(-.8,.8,s.people); c=mix(view,c,keep);
  // The page fades its picture in screen values, this is light.
  c*=mix(pow(smoothstep(uStillAt.y+H,uStillAt.y+H*.79,p.y),2.2),smoothstep(uSize.y-2.,uSize.y-70.,p.y),uPhone);
  c*=mix(smoothstep(-420.,300.,p.x)*mix(1.,.84,smoothstep(120.,0.,p.y)),1.,uPhone);
  return vec4(c,max(own,cov*keep));
}`;
