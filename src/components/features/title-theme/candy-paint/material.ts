/** Deep red candy paint: metal flakes under thick clear coat, desert dust on it, beads of water, chrome letters (GLSL). */
export const MOST_RUNS = 14;
export const MOST_POOLS = 3;
export const MOST_SIGNS = 5;

export const MATERIAL = `
float par(float a){return a*a;}
/** What the coat mirrors: the still's own sky, rocks and desert; at night the lights of the main road. e.y is up. */
vec3 around(vec3 R,float blur){
  float az=R.x,el=-R.y;
  float u=.18-.17*cos(az*2.6+.5);
  float v=el>0.?.44-el*.60:.46-el*.55;
  vec2 at=vec2(u,clamp(v,.03,.93));
  vec3 day=still(uStillAt.xy+at*uStillAt.zw,blur+46.*smoothstep(.55,.9,el));
  // Clear coat keeps the contrast: bright clouds, dark rocks.
  day=day*day*1.7+day*.10;
  day*=mix(vec3(1),vec3(.20,.13,.15),smoothstep(.34,.80,el))*mix(vec3(.62,.36,.34),vec3(1),smoothstep(-.10,.06,el));
  day+=vec3(.85,.44,.18)*exp(-(par((az+.34)*2.6)+par((el-.13)*6.)));
  // The road runs past: asphalt, its edge, the yellow line.
  float down=-el-.022*sin(az*3.+.6),fine_=.004+.0025*blur;
  float road=smoothstep(.085-fine_,.085+fine_,down)*smoothstep(.40+fine_,.40-fine_,down);
  day=mix(day,vec3(.030,.024,.028)*(1.+.8*smoothstep(.4,.09,down)),road*.92);
  day+=vec3(.85,.80,.70)*.55*smoothstep(.0065+fine_,.0045,abs(down-.105));
  day+=vec3(1.15,.62,.06)*smoothstep(.0115+fine_,.008,abs(down-.205))*smoothstep(.62,.58,abs(fract(az*3.4+.2)-.5)*2.);
  // Somebody drives by: two lamps, their glare, the dark body behind them.
  float w=az-uPass.x;
  day*=1.-.6*uPass.y*exp(-par((w-.34)*3.4))*smoothstep(.3,.1,abs(el));
  day+=vec3(2.3,1.9,1.35)*uPass.y*exp(-par(w*7.))*(exp(-par(el*4.5))+.25*exp(-par(el*1.6)));
  vec3 night=mix(vec3(.012,.008,.03),vec3(.035,.018,.085),smoothstep(-.05,.6,el));
  night+=vec3(.3,.09,.05)*exp(-par((el-.03)*9.));
  if(uNight>.01){
    for(int i=ZERO;i<${MOST_SIGNS};i++){
      vec4 g=uSign[i];
      vec2 q=vec2(az-g.x,el-g.y);
      float d;
      if(i==0) d=abs(length(max(abs(q)-vec2(.3,.05),0.))-.05);
      else if(i==1) d=max(min(abs(abs(q.x)+q.y*.9-.12),abs(abs(q.x)+q.y*.9-.22)),(abs(q.y)-.2)*.8);
      else if(i==2) d=min(abs(length(q)-.13),abs(length(q)-.2));
      else if(i==3) d=abs(q.y-.05*sin(q.x*17.))+max(0.,abs(q.x)-.42);
      else d=min(length(vec2(max(abs(q.x)-.45,0.),q.y-.06)),length(vec2(max(abs(q.x)-.32,0.),q.y+.04)));
      d=max(d,.004);
      vec3 hue=uHue[i];
      night+=g.z*(hue*(.00036/(d*d+.00002)+.05*exp(-d*9.))+vec3(1)*smoothstep(.016,.004,d)*1.1);
    }
  }
  return mix(day,night,uNight);
}
/** The trim's middle line at x. */
float trimY(float x){float t=(x-uTrim.x)/uTrim.z;return uTrim.y+uTrim.w*t*t;}
/** The body: how deep inside (css px), and its normal. */
vec4 body(vec2 p){
  vec2 q=(p-uBody.xy)/uBody.zw,sg=sign(q); q=abs(q)+1e-3;
  float f=pow(q.x*q.x*q.x+q.y*q.y*q.y,1./3.);
  vec2 g=sg*q*q/(f*f)/uBody.zw;
  float len=length(g),d=(1.-f)/len;
  float rim=1.-clamp(d/(150.*uScale),0.,1.);
  vec2 m=g/len*rim*rim*.985;
  m.x+=.34*(p.x-uBody.x)/uBody.z*(1.-rim);
  float y=(p.y-trimY(p.x))/uScale;
  m.y+=(1.-rim*rim)*(y<0.?-.2-.3*exp(y/26.):-.06+.31*smoothstep(0.,330.,y)+.3*exp(-y/15.));
  float l2=min(dot(m,m),.985);
  return vec4(m,sqrt(1.-l2),d);
}
/** Candy: a dark red glass over metal; flakes catch single rays. */
vec3 candy(vec2 p,vec3 n,vec3 sun,float dull){
  // Metal under glass: a wide glow round the light, black cherry away from it.
  float lobe=max(0.,dot(n,normalize(sun+vec3(0,0,1))));
  float glow=pow(lobe,11.),hot=pow(lobe,70.);
  vec2 id=floor(p*1.25),wide=floor(p*.55);
  float t=hash(id),u=hash(wide+13.1);
  vec3 nf=normalize(n+vec3(hash(wide)-.5,hash(wide+71.7)-.5,0.)*.55);
  float flake=pow(max(0.,dot(nf,normalize(sun+vec3(0,0,1)))),150.)*step(.72,u)*smoothstep(.45,.95,glow);
  vec3 col=mix(vec3(.052,.0002,.0012),vec3(.54,.0040,.0056),glow)*(1.+(t-.5)*.34*dull*glow);
  col+=vec3(1.,.06,.015)*hot*.42+vec3(1.,.2,.08)*flake*.40*mix(1.,.25,uNight)*dull;
  return col*mix(1.,.3,uNight);
}

vec4 beads(vec2 p,float cell,float seed){
  // xy slope of the drop's dome, z how high it is, w its edge.
  vec2 g=p/cell,id=floor(g);
  vec4 best=vec4(0);
  vec2 o=vec2(hash(id+seed),hash(id+seed+37.2))*.56+.22;
  float big=hash(id+seed+9.7),wet=0.;
  vec2 mid=(id+o)*cell;
  for(int i=ZERO;i<${MOST_POOLS};i++){vec4 w=uPool[i];wet=max(wet,w.w*smoothstep(1.05,.35,length((mid-w.xy)*vec2(1.,.9))/max(1.,w.z)+.35*(big-.5)));}
  float r=cell*(.13+.3*big*big)*smoothstep(.15,.6,wet);
  vec2 q=mid-p; q.y*=.92; q.x+=(noise(p*.23+seed)-.5)*r*.25;
  float d=length(q)/max(r,.01);
  if(r>.6&&d<1.) best=vec4(-q/r,sqrt(1.-d*d),clamp((1.-d)*r*uView.z*.8,0.,1.));
  return best;
}

/** Distance to the letters without the steps of its raster. */
float inkSoft(vec2 p,float r){return (inkAt(p)*2.+inkAt(p+vec2(r,r*.4))+inkAt(p+vec2(-r*.4,r))+inkAt(p-vec2(r,r*.4))+inkAt(p-vec2(-r*.4,r)))/6.;}
/** The chrome of the script at one point: colour and cover. */
vec4 script(vec2 p,vec3 sun){
  float al=logoAt(p).a;
  float bw=.0155*uInk.z,e=.0052*uInk.z,ink=inkSoft(p,.0032*uInk.z);
  vec2 g=vec2(inkAt(p+vec2(e,0))-inkAt(p-vec2(e,0)),inkAt(p+vec2(0,e))-inkAt(p-vec2(0,e)))+.8*vec2(inkAt(p+vec2(2.3*e,0))-inkAt(p-vec2(2.3*e,0)),inkAt(p+vec2(0,2.3*e))-inkAt(p-vec2(0,2.3*e)));
  // Where two sides meet the way out is undecided: there it is flat.
  float len=length(g),sure=smoothstep(.15*e,1.6*e,len); g=len>1e-3?g/len:vec2(0);
  float t=clamp(-ink/bw,0.,1.),k=1.-t; k=k*k*(1.6-.6*k)*sure;
  float down=(p.y-uInk.y)/uInk.w;
  vec3 m=normalize(vec3(g*k*.96+vec2(.1*(p.x-uInk.x)/uInk.z,(mix(-.3,.17,down)+.03*sin(p.x*.012))*(1.-k)),max(.24,sqrt(1.-k*k*.92))));
  vec3 R=vec3(2.*m.z*m.xy,2.*m.z*m.z-1.);
  vec3 c=around(R,6.);
  float line=-R.y;
  c=mix(c*1.25,c*.25,smoothstep(.16,.0,line)*smoothstep(-.36,.0,line)*(1.-uNight));
  c+=mix(vec3(.10,.12,.16),vec3(.62,.70,.80),smoothstep(-.05,.75,line))*(1.-uNight)*.75;
  c+=vec3(1.,.88,.7)*pow(max(0.,dot(m,normalize(sun+vec3(0,0,1)))),70.)*1.5*(1.-.7*uNight);
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.,1.02,1.06),.35);
  c=max(c,mix(vec3(.12,.11,.14),vec3(.3,.28,.4),uNight)*(1.-.4*k));
  c*=.72+.28*smoothstep(.0,2.6,-ink);
  return vec4(c,al);
}

/** Fine lines along a stroke. A fixed set of directions, blended: turned freely they would bend into rings. */
float hair(vec2 p,float k){float a=k*.2617994;vec2 u=vec2(cos(a),sin(a));return noise(vec2(dot(p,vec2(-u.y,u.x))*.50+k*7.3,dot(p,u)*.013));}
float smearAt(vec2 p,vec2 way){
  float q=atan(way.y,way.x+1e-4)/.2617994,k=floor(q);
  float lines=mix(hair(p,mod(k,12.)),hair(p,mod(k+1.,12.)),smoothstep(.3,.7,q-k));
  return mix(noise(p*.21)*.7+.3*noise(p*.6),lines,smoothstep(.08,.4,length(way)));
}

vec4 material(Surface s){
  vec4 big=relief(s.p,540.),mid=relief(s.p+vec2(77.,31.),170.),fine=relief(s.p+vec2(9.,55.),46.);
  vec2 p=s.p;
  vec4 bd=body(p);
  vec3 n=bd.xyz; float d=bd.w;
  vec3 sun=normalize(vec3(.1,-.66,.72));
  float shade=smoothstep(0.,95.,s.text);

  // The land goes on behind it, mirrored where the still ends.
  // There and back between its edge and the car (0.4 of its width), so that the car never comes twice.
  vec2 far=p; float reach=0.344*uStillAt.z; far.x=p.x>uStillAt.x?p.x:uStillAt.x+reach-abs(mod(uStillAt.x-p.x,2.*reach)-reach);
  vec3 land=still(far,p.x<uStillAt.x?2.+.02*(uStillAt.x-p.x):0.);
  float left=1.-smoothstep(uLand.x,uLand.y,p.x);
  if(uPhone>.5) left=smoothstep(uLand.x,uLand.y,p.y);
  land*=mix(1.,.38,uPhone>.5?0.:smoothstep(uLand.x+40.,0.,p.x))*mix(vec3(1),vec3(.16,.12,.34),uNight);
  float under=exp(min(0.,d)/46.)*.5*smoothstep(uTrim.y,uSize.y,p.y);
  if(uPhone<.5) under*=1.-smoothstep(uBody.x+uBody.z+20.,uBody.x+uBody.z+185.,p.x);
  // Evening comes over the picture too, softly and only from this side.
  float end=uBody.x+uBody.z,top=uBody.y-uBody.w;
  float dusk=.74*uNight*(uPhone>.5?smoothstep(top-125.,top+4.,p.y):1.-smoothstep(end-50.,end+190.,p.x));
  float a=left+(1.-left)*dusk;
  vec3 col=mix(vec3(.012,.008,.034),land,left/max(a,.001));
  float ground=under*smoothstep(0.,40.,s.people);
  float both=1.-(1.-a)*(1.-ground);
  col*=a*(1.-ground)/max(both,.001); a=both;

  // Water: beads in three sizes, and what runs down.
  vec4 drop=vec4(0); float film=0.,trail=0.;
  if(uWet>.01&&d>-2.){
    drop=beads(p,23.,3.); vec4 e=beads(p,12.,51.); if(e.z>drop.z) drop=e;
    e=beads(p+3.,6.5,97.); if(e.z>drop.z) drop=e;
    for(int i=ZERO;i<int(uRuns);i++){
      vec4 r=uRun[i];
      if(abs(p.x-r.x)<22.&&p.y>r.y-20.&&p.y<r.z+20.){
        float x=r.x+(noise(vec2(p.y*.021,r.x))-.5)*16.;
        vec2 q=(p-vec2(r.x+(noise(vec2(r.z*.021,r.x))-.5)*16.,r.z))/vec2(r.w,r.w*1.35);
        q.y*=q.y<0.?.62:1.;
        float h=1.-dot(q,q);
        if(h>0.&&sqrt(h)>drop.z) drop=vec4(q,sqrt(h),clamp(h*r.w*.6,0.,1.));
        float w=r.w*.34*(.6+.8*noise(vec2(p.y*.11,r.x+5.)))*smoothstep(r.y-6.,r.y+30.,p.y)*step(p.y,r.z);
        float t=(p.x-x)/max(w,.1);
        if(abs(t)<1.&&w>.5&&drop.z<.35) drop=vec4(t*.8,0.,.55*sqrt(1.-t*t),clamp((1.-abs(t))*w,0.,1.)*.8);
      }
    }
  }

  if(d>-2.){
    // The gap between door and fender.
    float gx=p.x-(uGap.x+uGap.y*par((p.y-uTrim.y)/(uSize.y-uTrim.y))),gap=0.;
    if(d>10.&&uGap.x>0.){gap=smoothstep(2.4,.9,abs(gx));n=normalize(n+vec3(.75*exp(-abs(gx)/3.)*sign(gx)*step(1.2,abs(gx)),0,0));}
    vec3 nn=normalize(n+vec3((big.yz*4.+mid.yz*.4)*.05,0.)*.28);
    vec3 paint=candy(p,nn,sun,1.);
    // Road powder first, for it decides what is bare: a thin film, blown along the way the car goes.
    float ty0=trimY(p.x);
    vec2 w=vec2(p.x,p.y-.85*(ty0-uTrim.y));
    // Light wisps on bare paint, each with a head and a tail; never dark lines in a coat, that would be wood.
    float blow=0.;
    for(int i=ZERO;i<4;i++){
      float f=float(i),tall=(3.+2.6*f*f)*max(uScale,.7),row=floor(w.y/tall+f*.37),in_=fract(w.y/tall+f*.37);
      float x=w.x/((150.+70.*f)*uScale)+hash(vec2(row,f+5.))*9.,seg=floor(x),t=fract(x);
      float much=hash(vec2(row*1.7+f*31.,seg));
      blow+=smoothstep(.45,1.,much)*smoothstep(0.,.16,t)*(1.-t)*(1.-t)*sin(3.1416*in_)*(1.1-.16*f);
    }
    float cloud=clamp(.5+.42*big.x+.34*mid.x+.16*fine.x,0.,1.);
    float low=1.-smoothstep(0.,230.*uScale,s.text);
    // (Shares of light: a fifth of it already looks like a third.)
    float lies=clamp(.012+.085*cloud+.25*blow*(.35+cloud),.02,.28);
    // It gathers along the foot, on the top of the curve and above the trim.
    float rests=max(max(smoothstep(uSize.y-170.*uScale,uSize.y,p.y)*.8,exp(-d/(20.*uScale))*smoothstep(ty0,ty0-30.*uScale,p.y)*.8),exp(-abs(p.y-ty0+uTrim2.x)/(5.*uScale))*step(p.y,ty0));
    lies=mix(lies,.44,rests*smoothstep(.1,.8,cloud+.3*blow));
    lies*=1.+.45*(1.-smoothstep(0.,80.*uScale,s.ink))*(1.-low)-.30*low;
    lies*=smoothstep(cloud*.7-.05,cloud*.7+.28,uDust);
    // A hand takes it off; along its edges fine dry lines stay.
    float lev=clamp(-s.press*.1,0.,1.),smear=smearAt(p,s.stroke);
    float wiped=smoothstep(0.,.09,lev-.02-.40*smoothstep(.46,.86,smear));
    lies=mix(lies,min(.4,lies*1.3),smoothstep(0.,.05,lev))*(1.-wiped*(.985-.10*smoothstep(.80,.95,smear)));
    float fres=.042+.050*wiped+.95*pow(1.-nn.z,3.6);
    vec3 R=vec3(2.*nn.z*nn.xy,2.*nn.z*nn.z-1.);
    vec3 env=around(R,.6+22.*lies);
    float bright=dot(env,vec3(.3,.5,.2));
    env*=1.+wiped*(1.-uNight)*(.5*smoothstep(.3,.9,bright)-.60*smoothstep(.5,.1,bright));
    // The bright rim of the desert runs along the side as two clean lines: sharp in the wet coat, a faint shine under powder.
    // Only lines: a whole sky over red would turn it to skin.
    float along=p.x/uScale,down_=(p.y-ty0)/uScale+2.5*sin(along*.0065+.8),soft=1.+9.*(1.-wiped);
    float high=30.-down_,deep=126.-down_;
    float low_=smoothstep(-soft,soft,high)*exp(-max(0.,high)/3.2)*(.70+.30*noise(vec2(along*.012,3.)))+.34*smoothstep(-soft,soft,deep)*exp(-max(0.,deep)/6.)*noise(vec2(along*.009,6.));
    low_*=smoothstep(12.*uScale,90.*uScale,d)*mix(.05,.85,wiped)*(1.-uNight)*mix(.35,1.,shade);
    float glint=pow(max(0.,dot(nn,normalize(sun+vec3(0,0,1)))),900.)*4.;
    vec3 c=paint*(1.-fres)*(1.-.42*wiped*(1.-uNight)*smoothstep(0.,60.*uScale,p.y-ty0))+env*fres*(mix(.95,2.9,uNight)+1.7*wiped*(1.-uNight))*mix(.35,1.,shade)+vec3(1.,.90,.78)*low_+vec3(1.,.8,.55)*glint*(1.-uNight)+vec3(1.,.05,.02)*.10*pow(max(0.,dot(nn,normalize(sun+vec3(0,0,1)))),60.)*(1.-uNight);
    c*=1.-.93*gap;

    // Dry and light, single grains; it takes the light evenly, for it has no gloss.
    float grain=hash(floor(p*2.)+3.)*.55+hash(floor(p)+41.)*.45;
    float cover=clamp(lies*(.25+1.5*grain),0.,.7);
    vec3 sand=vec3(.52,.435,.325)*(.40+.62*max(0.,dot(n,sun)))*(.86+.28*grain)*mix(vec3(1),vec3(.14,.11,.24),uNight);
    c=mix(c,sand,cover*(1.-.8*gap));

    // Chrome trim along the shoulder.
    float ty=trimY(p.x),tw=uTrim2.x*smoothstep(uTrim2.y,uTrim2.y-150.*uScale,p.x),t=(p.y-ty)/max(tw,.01);
    float cast_=smoothstep(3.4,.6,(p.y-ty-tw*.6)/max(tw,.01))*step(-.5,t);
    if(tw>.4&&d>4.){
      c*=1.-.55*cast_*step(1.,t);
      if(abs(t)<1.15){
        vec3 m=normalize(vec3(.12*(p.x-uBody.x)/uBody.z,clamp(t,-1.,1.)*.93-.1,.42));
        vec3 k=around(vec3(2.*m.z*m.xy,2.*m.z*m.z-1.),5.)*.95+vec3(1.,.85,.6)*pow(max(0.,dot(m,normalize(sun+vec3(0,0,1)))),60.)*1.2*(1.-uNight);
        k*=.35+.65*smoothstep(-.02,.22,abs(t+.12));
        k=mix(k,sand,.55*lies*smoothstep(-.4,-1.,t));
        c=mix(c,k,smoothstep(1.12,.92,abs(t)));
      }
    }
    // A drop is a small lens: dark above, a bright foot, a hard glint, and a shadow.
    if(drop.w>0.){
      vec3 m=normalize(vec3(drop.xy*.9,drop.z*.8+.25));
      vec3 lens=candy(p-drop.xy*9.,normalize(vec3(-drop.xy*.55,1.)),sun,.3)*(.55+1.5*smoothstep(-.6,.9,drop.y));
      vec3 e=around(vec3(2.*m.z*m.xy,2.*m.z*m.z-1.),8.);
      float f=.05+.95*pow(1.-m.z,3.5);
      vec3 wet=lens*(1.-f)+e*f*1.1+vec3(1.,.93,.82)*smoothstep(.965,.99,dot(m,normalize(vec3(-.36,-.5,.72))))*1.6*(1.-.6*uNight);
      c=mix(c,wet,drop.w);
    }
    // Shadow of the letters on the coat.
    float sh=inkAt(p-vec2(3.5,6.)*uScale);
    c*=1.-.62*smoothstep(7.*uScale,-3.,sh);
    c*=mix(.46,1.,shade);
    c*=1.-.75*smoothstep(uSize.y-70.,uSize.y,p.y);
    float cover_=smoothstep(-1.,1.,d);
    col=mix(col,c,cover_); a=max(a,cover_);
  }

  // The title: chrome script, as it sits on a fender. Several looks a pixel, so that its edges are smooth.
  if(s.ink<3.){
    vec4 sum=vec4(0); float px=1./uView.z; int looks=uView.z<1.6?5:2;
    for(int i=ZERO;i<looks;i++){
      float w=6.2831853*(float(i)+.3)/float(looks);
      vec4 k=script(p+vec2(cos(w),sin(w))*px*.42,sun);
      sum+=vec4(k.rgb*k.a,k.a);
    }
    sum/=float(looks);
    vec3 c=sum.rgb/max(sum.a,.001);
    if(drop.w>0.) c=mix(c,c*.6+vec3(1)*smoothstep(.9,.99,dot(normalize(vec3(drop.xy,drop.z+.3)),normalize(vec3(-.36,-.5,.72)))),drop.w*.7);
    col=mix(col,c,sum.a); a=max(a,sum.a);
  }
  return vec4(col,a);
}`;
