import { PANES } from "./hall";

/** So often a ray of sight is thrown back; deeper it is dark anyway. */
const DEEP = 11;

/**
 * A hall of standing mirrors, traced: every ray of sight goes from the eye to the nearest pane, is thrown back, meets the
 * mirror wall behind us, comes back, and picks up on its way what stands in the plane of the title (the title and the
 * still) and the neon line at each pane's edge. Seen from above all of it is lines, so one step costs next to nothing.
 */
export const MATERIAL = `
vec3 neonOf(int i){return i==0?vec3(1.,.018,.03):i==1?vec3(.035,.2,1.):i==2?vec3(1.,.02,.05):i==3?vec3(.42,.05,1.):vec3(.04,.3,1.);}

/** What hangs and glows in the plane of the title. */
vec4 plane(vec2 p,float blur,float loud){
  vec2 u=(p-uInk.xy)/uInk.zw,in_=step(vec2(0),u)*step(u,vec2(1));
  vec4 t=textureLod(uLogo,u,log2(max(1.,blur*float(textureSize(uLogo,0).x)/uInk.z)))*in_.x*in_.y*loud;
  vec2 v=(p-uStillAt.xy)/uStillAt.zw; float in2=smoothstep(.0,.05,v.x)*smoothstep(1.,.97,v.x)*step(0.,v.y)*smoothstep(1.,.9,v.y);
  vec3 s=still(p,blur+1.)*in2;
  return vec4(t.rgb*1.15+s*(1.-t.a)*(.95-.75*uShade),max(t.a,in2*.5*(1.-uShade)));
}

/** Splinters of a star: x and y how each throws the ray aside, z the line between two. */
vec3 star(vec2 p,vec4 k,float seed){
  vec2 q=p-k.xy; float r=length(q)+1e-3,a=atan(q.y,q.x)/6.2832+.5,n=15.;
  float w=a*n+.16*sin(r*.03+seed)+.1*sin(r*.11+seed*3.),i=mod(floor(w),n),f=fract(w);
  float ring=floor(pow(r/k.z,.62)*3.6+.9*hash(vec2(i,seed))),rf=fract(pow(r/k.z,.62)*3.6+.9*hash(vec2(i,seed)));
  float line=smoothstep(1.5/r*n*.16+.004,.0,min(f,1.-f))*step(.2,hash(vec2(i,seed+4.))+.6*step(r,k.z*.5))+.8*smoothstep(.05,.0,min(rf,1.-rf))*step(.62,hash(vec2(i+ring*7.,seed+8.)));
  float in_=smoothstep(k.z,k.z*.86,r*(1.+.35*hash(vec2(i,seed+2.))))*step(.001,k.w);
  return vec3((vec2(hash(vec2(i+31.*ring,seed)),hash(vec2(i+17.*ring,seed+5.)))-.5)*in_*k.w,(line+exp(-r*r/60.)*1.4)*in_*k.w);
}

vec4 material(Surface s){
  vec2 p=s.p; float K=uHall.w;
  vec4 dirt=relief(p,430.),fine=relief(p*vec2(1.,.6),150.);
  vec3 ro=vec3(uEye.x,0.,0.),rd=normalize(vec3(p.x-uEye.x,p.y-uEye.y,uEye.z));
  // Copies of the title stay faint where they would stand right behind it.
  vec2 near=max(uInk.xy-p,p-uInk.xy-uInk.zw); float loud=mix(mix(.07,1.,smoothstep(4.*K,64.*K,max(near.x,near.y))),1.,.5*uShade);
  vec3 acc=vec3(0),tint=vec3(1); float way=0.,first=0.,wet=0.; bool gone=false;
  for(int b=ZERO;b<${DEEP};b++){
    if(gone) continue;
    // The nearest pane, the floor, the wall behind us.
    float t=1e6; int hit=-1; float hu=0.;
    for(int i=ZERO;i<${PANES};i++){
      vec4 k=uPane[i]; vec2 d=vec2(cos(k.w),sin(k.w)),o=k.xy-ro.xz; float det=rd.x*d.y-rd.z*d.x;
      if(abs(det)<1e-5) continue;
      float tt=(o.x*d.y-o.y*d.x)/det,u=(o.x*rd.z-o.y*rd.x)/det,y=ro.y+rd.y*tt;
      if(tt>2.&&tt<t&&abs(u)<k.z&&y>uHall.x&&y<uHall.y){t=tt;hit=i;hu=-u;}
    }
    float tf=rd.y>1e-4?(uHall.y-ro.y)/rd.y:1e6,tb=rd.z<-1e-4?(uHall.z-ro.z)/rd.z:1e6;
    if(tf<t){t=tf;hit=100;} if(tb<t){t=tb;hit=200;}
    if(t>9e5){t=9000.;gone=true;}
    // On the way: the plane of the title (the first look at it is the page's own), then the neon lines.
    float tz=(uEye.z-ro.z)/rd.z;
    if(b>0&&tz>2.&&tz<t){vec3 q=ro+rd*tz; vec4 v=plane(vec2(q.x,q.y+uEye.y),(way+tz)/uEye.z*1.1,loud); acc+=tint*v.rgb; tint*=1.-v.a;}
    float flat_=length(rd.xz);
    for(int i=ZERO;i<${PANES};i++){
      vec4 k=uPane[i]; vec2 d=vec2(cos(k.w),sin(k.w)),o=k.xy-d*(k.z+5.*K)-ro.xz; vec2 g=rd.xz/flat_;
      float al=dot(o,g),tt=al/flat_; if(al<4.||tt>t+3.) continue;
      float y=ro.y+rd.y*tt,off=abs(o.x*g.y-o.y*g.x),out_=max(max(uHall.x+8.*K-y,y-uHall.y+3.*K),0.);
      float e=length(vec2(off,out_)),lod=(way+tt)/uEye.z/uView.z*.8,core=smoothstep(3.1*K+lod,3.1*K-lod,e);
      vec3 n=neonOf(i); float on=uGlow[i]*(b>0?1.-.72*uShade:1.);
      acc+=tint*on*(mix(n,vec3(1.),.42)*core*2.6+n*(.34*exp(-e/(9.*K))+.085*exp(-e/(42.*K))+.018*exp(-e/(150.*K))));
      if(core>.5) tint*=.25;
    }
    way+=t; ro+=rd*t;
    if(max(tint.r,max(tint.g,tint.b))<.02){gone=true;continue;}
    if(gone){acc+=tint*vec3(.0035,.0105,.0135); continue;}
    if(hit==100){
      // Black stone, polished, a little wet.
      float tile=min(abs(fract(ro.x/(190.*K))-.5),abs(fract(ro.z/(190.*K))-.5));
      acc+=tint*vec3(.002,.006,.008); tint*=vec3(.17,.2,.22)*smoothstep(-.004,.012,tile)*(1.-.35*smoothstep(0.,.5,dirt.x)); rd.y=-rd.y; rd.x+=fine.y*(b==0?.035:0.); ro.y-=.5; if(b==0) wet=1.;
    } else if(hit==200){tint*=mix(vec3(.62,.70,.72),vec3(.9,.94,.95),uShade); rd.z=-rd.z; ro.z+=.5;}
    else {
      vec4 k=uPane[hit]; vec3 n=vec3(sin(k.w),0.,-cos(k.w)); if(dot(n,rd)>0.) n=-n;
      vec3 across=vec3(cos(k.w),0.,sin(k.w));
      float side=k.z-abs(hu),high=min(ro.y-uHall.x,uHall.y-ro.y),edge=min(side,high),slope=smoothstep(13.*K,11.*K,edge);
      // Bent glass at the rim, old silver, fingerprints.
      vec2 lean=vec2(side<high?sign(hu):0.,side<high?0.:(ro.y-uHall.x<uHall.y-ro.y?-1.:1.))*.11*slope;
      lean+=vec2(noise(ro.xy/(120.*K)+float(hit)*7.)-.5,noise(ro.yx/(150.*K)+float(hit)*3.)-.5)*.006*(1.-.85*uShade);
      vec3 c=vec3(0);
      for(int j=ZERO;j<2;j++) if(int(uCrackOf[j])==hit) c+=star(vec2(hu,ro.y),uCrack[j],float(j)*9.+uCrackOf[j]);
      lean+=c.xy*.1;
      n=normalize(n+across*lean.x+vec3(0.,1.,0.)*lean.y);
      if(b==0) first=1.;
      acc+=tint*(vec3(.0012,.004,.005)+vec3(.62,.9,1.)*c.z*.75+vec3(.10,.19,.22)*smoothstep(1.8*K,.2,abs(edge-12.*K))*.6);
      tint*=mix(vec3(.76,.86,.88),vec3(.9,.95,.96),uShade)*(1.-.35*c.z)*(b==0?1.-.12*smoothstep(.1,.7,dirt.x):1.);
      // The very edge of the glass is ground and dark green.
      if(edge<2.*K){acc+=tint*vec3(.01,.03,.03);tint*=.25;}
      rd=reflect(rd,n); ro+=rd*.6;
    }
  }
  vec3 c=acc;
  // One large quiet darkness for the texts, down to the floor.
  float low=smoothstep(uCalm.x,uCalm.y,p.y)*smoothstep(uCalm.w,uCalm.z,p.x);
  c*=1.-low*.86; c*=mix(.45,1.,smoothstep(-6.,50.,s.text));
  // The title before all of it: the hall steps back round the letters.
  float d=max(s.ink,0.)/K; c*=1.-(.36*exp(-d/12.)+.6*exp(-d*d/mix(1500.,4500.,uPhone)));
  vec4 ink=logoAt(p); vec3 col=ink.rgb/max(ink.a,1e-3);
  float rim=smoothstep(3.2*K,0.,-s.ink);
  col=col*(.96+.1*smoothstep(uInk.y+uInk.w,uInk.y,p.y))+rim*(vec3(.5,.02,.03)*smoothstep(uInk.x+uInk.z*.4,uInk.x,p.x)+vec3(.02,.1,.5)*smoothstep(uInk.x+uInk.z*.6,uInk.x+uInk.z,p.x))*.3;
  c=mix(c,col,ink.a);
  float fade=smoothstep(uEnd.x,uEnd.y,p.x)*mix(1.,smoothstep(uEnd.z,uEnd.w,p.y),uPhone);
  fade*=max(smoothstep(4.,60.*K,s.people),uPhone*smoothstep(uInk.y-30.,uInk.y+6.,p.y));
  float g=max(c.r,max(c.g,c.b)),A=mix(clamp(g*2.4,0.,1.),1.,smoothstep(uEnd.x-120.*K,uEnd.y-60.*K,p.x)); A=max(A,ink.a);
  return vec4(c/max(A,1e-3),A*mix(fade,1.,ink.a));
}`;
