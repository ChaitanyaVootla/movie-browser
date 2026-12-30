/**
 * Water as an old woodblock print would draw it, but thick and lit: one function `water` draws every wave from how far
 * along (u) and how far in from its crest (e) a point lies. Four things use it: the wave that breaks over the title, the
 * water the hand draws, the crowns of the clicks and the sea of the finale.
 */
export const WATER_MATERIAL = `
const vec3 FOAM=vec3(.90,.95,.97), ICE=vec3(.36,.68,.92), AZURE=vec3(.045,.27,.72), ROYAL=vec3(.018,.13,.46), NAVY=vec3(.006,.034,.135), INK=vec3(.002,.004,.012);
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
/** Nearest point of a bent piece: share of its length, signed distance across. */
vec2 bent(vec2 p,vec2 A,vec2 B,vec2 C){
  vec2 a=B-A,b=A-2.*B+C,c=a*2.,d=A-p;float kk=1./max(dot(b,b),.5),kx=kk*dot(a,b),ky=kk*(2.*dot(a,a)+dot(d,b))/3.,kz=kk*dot(d,a);
  float m=ky-kx*kx,m3=m*m*m,q=kx*(2.*kx*kx-3.*ky)+kz,h=q*q+4.*m3,t;
  if(h>=0.){h=sqrt(h);vec2 x=(vec2(h,-h)-q)/2.,uv=sign(x)*pow(abs(x),vec2(1./3.));t=clamp(uv.x+uv.y-kx,0.,1.);}
  else{float z=sqrt(-m),v=acos(clamp(q/(m*z*2.),-1.,1.))/3.,co=cos(v),si=sin(v)*1.732050808;vec2 s=clamp(vec2(co+co,-si-co)*z-kx,0.,1.);
    vec2 g0=d+(c+b*s.x)*s.x,g1=d+(c+b*s.y)*s.y;t=dot(g0,g0)<dot(g1,g1)?s.x:s.y;}
  vec2 g=d+(c+b*t)*t,w=c+2.*b*t;
  return vec2(t,length(g)*sign(w.x*g.y-w.y*g.x+1e-6));
}
/** Foam fingers along a crest: g = along, outwards (css px). They hook over the way the water runs. */
float fingers(vec2 g,float S,float seed,float big){
  float d=1e3,c=floor(g.x/S);
  for(int i=ZERO-1;i<2;i++){
    float id=c+float(i),h=hash(vec2(id,seed)),h2=hash(vec2(id,seed+7.));
    float s=S*(.35+.75*h)*big*(1.+.16*sin(uFlow*2.6+h2*30.));
    vec2 q=g-vec2((id+.3+.4*h2)*S,-.1*S);
    float lean=.75+.5*hash(vec2(id,seed+11.));
    // The long hook, then the short one under it.
    for(int k=ZERO;k<2;k++){
      if(k>0&&h<=.3)break;
      vec2 at=bent(q,(k>0?vec2(.05,.3):vec2(0,-.25))*s,(k>0?vec2(.42,.72):vec2(-.06,1.02))*s,(k>0?vec2(.92*lean,.26):vec2(1.02*lean,.82))*s);
      d=min(d,abs(at.y)-s*(k>0?mix(.2,.05,at.x):mix(.44,.075,pow(at.x,.62))));
    }
  }
  return d;
}
/** Drops that fly off it. */
float flying(vec2 g,float S,float seed){
  vec2 c=floor(g/S);float h=hash(c+seed),far=c.y*S/(S*4.);
  if(h<.5+.16*c.y||c.y<0.)return 1e3;
  vec2 q=g-(c+.5+.44*(vec2(hash(c+seed+3.),hash(c+seed+5.))-.5))*S;
  q.x*=mix(.7,1.,h);
  return length(q)-S*(.05+.13*fract(h*7.));
}
/**
 * u along (already moved by the flow), e in from the crest, q the same as a share of the whole thickness T, S size of the
 * foam, much 0..1 of it, out_ towards the crest on the screen. Windows copies a function to every place that calls it: so
 * \`water\`, \`fingers\` and \`bent\` are each called at one place, in a loop over their cases.
 */
vec4 water(float u,float e,float q,float T,float S,float much,vec2 out_,float seed,float grain){
  float o=-e;
  vec2 g=vec2(u,o);
  float swell=(noise(vec2(u/(S*2.6),seed))-.5)*S*.7*much;
  g.y-=swell;
  float body=o-swell,d=body;
  float drop=o>S*.3&&o<S*3.6&&much>.03?flying(g+vec2(0,-S*.45),S*.62,seed):1e3;
  float line=max(1.,S*.055);
  // The foam: a band along the crest with a scalloped lower hem and holes in it.
  float cellS=S*.62;
  float sc=fract(u/cellS+.4*noise(vec2(u/S,seed+9.)))*2.-1.;
  float even=S*(.2+.5*noise(vec2(u/(S*1.9),seed+4.)))*much;
  float hem=e+swell-even-S*.26*much*sqrt(max(0.,1.-sc*sc))*(.4+.6*hash(vec2(floor(u/cellS),seed)));
  // Two sizes of fingers here (0, 1), and where the light comes from (2, 3), for their shade.
  vec2 sun2=vec2(dot(vec2(out_.y,-out_.x),uSun.xy),dot(out_,uSun.xy));
  vec2 g2=g+normalize(sun2+1e-3)*S*.13;
  float d2=1e3;
  bool hooks=o<S*3.&&o>-S*2.&&much>.03;
  for(int i=ZERO;i<4;i++){
    if(i<2&&!hooks)continue;
    if(i>1&&(hem>=S*.1||min(d,drop)-line>=.5/uView.z))break;
    bool small=i==1||i==3;vec2 at=i<2?g:g2;
    float f=smin(i<2?body:at.y,fingers(small?at+vec2(S*.37,0.):at,small?S*.44:S,small?seed+3.:seed,much),small?S*.08:S*.16);
    if(i<2)d=small?min(d,f):f;else d2=min(d2,f);
  }
  float all=min(d,drop),a=inside(all-line);
  if(a<=0.)return vec4(0);
  float deep=-d;
  // Below it sheets of water lie on each other, each with its own edge, which runs along with the flow.
  float x=clamp((q*T-even)/max(1.,T-even),0.,1.);
  float bend=.12*(noise(vec2(u/(S*7.),q*1.2+seed))-.5)+.035*(noise(vec2(u/(S*2.6),q*2.+seed+5.))-.5);
  x+=bend;
  vec3 c=ICE;float lift=0.,ink=0.;
  float at[7]=float[7](.05,.20,.245,.42,.455,.60,.80);
  vec3 tone[7]=vec3[7](AZURE,FOAM*.8,ROYAL,ICE,ROYAL*.8,NAVY*1.5,NAVY*.6);
  for(int i=ZERO;i<7;i++){
    float k=float(i),n=noise(vec2(u/(S*5.5)+k*9.,seed+k));
    float l=(x-at[i]-.045*(n-.5))*T;              // css px below this sheet's edge
    c=mix(c,tone[i],clamp(l*uView.z+.5,0.,1.));
    float wide=S*.075*smoothstep(.22,.75,noise(vec2(u/(S*3.4)+k*5.,k*3.+seed)));
    ink=max(ink,clamp((wide-abs(l))*uView.z+.5,0.,1.)*step(.15,wide));
    // The sheet above throws a shadow on this one, and its own lip catches the light.
    float under=clamp(l*uView.z+.5,0.,1.);
    lift-=.42*exp(-max(0.,l)/(S*.24))*under;
    lift+=.34*exp(-max(0.,-l)/(S*.12))*(1.-under);
  }
  // Thin lines that run in the sheets.
  float run=noise(vec2(u/(S*4.6),q*T/(S*.17)+seed*3.)),fine=smoothstep(.68,.76,run)-smoothstep(.78,.87,run);
  c=mix(c,mix(c,ICE,.55),fine*smoothstep(.95,.3,q));
  c*=1.+lift;
  c=mix(c,INK,ink);
  // It is round: high near the crest, falling away behind.
  vec3 n=normalize(vec3(out_*(.95-1.5*q),.8));
  float sun=max(0.,dot(n,normalize(vec3(uSun.xy,.75))));
  c*=.42+.92*sun;
  c+=ICE*.22*exp(-abs(q-.13)*16.)*sun;
  c*=1.+grain*.16;
  if(hem<S*.1){
    float hole=noise(vec2(u/(S*.36),e/(S*.26)+seed));
    float solid=max(hem,deep>S*.24?(hole-.88)*S*.7:-S);
    // The hooks are round: the side away from the light is pale blue, cut as one cuts it, with a soft seam.
    float slope=(d2-d)/(S*.13),near=smoothstep(S*.42,S*.05,deep);
    float shade=smoothstep(-.12,-.34,slope*near-.3*smoothstep(-S*.3,0.,hem));
    vec3 f=mix(FOAM*(.94+.06*slope),vec3(.23,.46,.76),shade);
    f=mix(f,vec3(.45,.68,.88),
      .6*smoothstep(.72,.76,noise(vec2(u/(S*.8),(e-u*.25)/(S*.1)+seed)))*smoothstep(S*.1,S*.3,deep));
    c=mix(c*(1.-.5*exp(-max(0.,hem)/(S*.14))),f,clamp(.5-solid*uView.z,0.,1.));
    c=mix(c,INK,clamp((line*.55-abs(solid))*uView.z+.5,0.,1.));
  }
  if(drop<d){float r=drop/(S*.12);c=mix(FOAM,ICE,smoothstep(-.9,.1,r+out_.y*.4));}
  c=mix(INK,c,clamp(.5-all*uView.z,0.,1.));
  return vec4(c,a);
}
vec4 over(vec4 top,vec4 low){float a=top.a+low.a*(1.-top.a);return vec4((top.rgb*top.a+low.rgb*low.a*(1.-top.a))/max(a,1e-4),a);}

/** The wave over the title: how far a point lies inside its crest, not yet in px (x), its thickness there (y). */
vec2 breaking(float th,float r){
  float z=uCurl.z,out1=smoothstep(-.55,1.3,th),back=smoothstep(.45,1.75,-th),tip=smoothstep(uTip,uTip-.75,-th);
  float R=330.+900.*out1*out1*out1-86.*back;
  for(int i=ZERO;i<4;i++){float k=(th-uSurge[i].x)/uSurge[i].z;R+=uSurge[i].y*exp(-k*k);}
  float T=(188.+230.*out1*out1)*mix(1.,.36,back)*tip*smoothstep(1.9,1.5,th);
  return vec2(R*z-r,T*z);
}

vec4 material(Surface s){
  float grain=relief(s.p*vec2(.35,2.2),210.).x+relief(s.p,140.).x*.7;
  // On a phone the picture fades out above the title: the water comes up out of that dark.
  float faded=uPhone*smoothstep(uInk.y-40.,uInk.y-12.,s.p.y),behind=max(smoothstep(-.6,.6,s.people),faded);
  vec4 c=vec4(0);
  float S=34.*uCurl.z;
  // The four kinds, one below the other: the wave over the title, the crowns of the clicks, the hand's water, the sea.
  for(int i=ZERO;i<6;i++){
    float u=0.,e=0.,q=0.,T=1.,size=S*.66,much=1.,seed=0.,fade=1.,dim=1.;vec2 out_=vec2(0,-1);bool on=false;
    if(i==0){
      float th,tx,ty,f=0.,fx=0.,fy=0.,thick=0.;
      for(int k=ZERO;k<3;k++){
        vec2 at=(s.p+vec2(k==1?1.:0.,k==2?1.:0.)-uCurl.xy)*vec2(1,uCurl.w);float turn=atan(at.y,at.x);
        vec2 b=breaking(turn,length(at));
        if(k==0){f=b.x;thick=b.y;th=turn;}else if(k==1)fx=b.x;else fy=b.x;
      }
      vec2 g=vec2(fx,fy)-f;float steep=clamp(length(g),.7,2.4);
      e=f/steep;T=max(2.,thick/steep);
      on=uCurl.z>0.&&e<T+30.&&e>-S*4.&&T>3.;
      u=-th*250.*uCurl.z-uFlow*90.*uCurl.z;q=e/T;size=S;much=uFoam*smoothstep(4.,60.,T);out_=-g/max(length(g),1e-3);seed=2.;
      // Behind, it sinks into the night.
      fade=smoothstep(T*1.02,T*.62,e);
    }else if(i<4){
      vec4 k=uCrown[i-1];vec2 v=s.p-k.xy;float r=length(v),w=k.w*46.*uCurl.z;
      on=k.w>0.&&abs(r-k.z)<w+S*3.;
      e=k.z-r;u=atan(v.y,v.x)*k.z;q=e/w;T=w;much=min(.62,k.w);out_=v/max(r,1.);seed=8.+float(i)*3.;
      fade=1.-smoothstep(w*.75,w,e);
    }else if(i<5){
      if(uRopeIs.x>0.&&s.p.x>uRopeBox.x&&s.p.y>uRopeBox.y&&s.p.x<uRopeBox.z&&s.p.y<uRopeBox.w){
        float best=1e6,at=0.,x=0.,lo=0.;vec2 dir=vec2(0,-1);
        for(int k=ZERO;k<7;k++){
          vec2 A=k==0?uRope[0]:(uRope[k]+uRope[k+1])*.5,B=uRope[k+1],C=k==6?uRope[8]:(uRope[k+1]+uRope[k+2])*.5;
          vec2 h=bent(s.p,A,B,C);float long_=length(B-A)+length(C-B);
          if(abs(h.y)<best){best=abs(h.y);x=h.y;at=lo+h.x*long_;vec2 w=normalize(mix(B-A,C-B,h.x)+1e-4);dir=vec2(w.y,-w.x);}
          lo+=long_;
        }
        // Pointed like a brush at the head, running out at the tail.
        float W=uRopeIs.x*smoothstep(-6.,uRopeIs.x*1.7,at)*pow(clamp(1.-at/max(lo,1.),0.,1.),.5);
        float side=uRopeIs.y;x*=-side;
        e=W-abs(x);on=W>1.5&&e>-S*3.5;
        u=uRopeIs.z-at;q=clamp(.5-.5*x/W,0.,1.)*.86;T=W*2.;much=smoothstep(3.,40.,W)*(x>0.?1.:.4);
        out_=dir*-side*(x>0.?1.:-1.);seed=23.;dim=1.-.5*smoothstep(-24.,0.,e);
      }
    }else if(uSea.x>0.){
      float hill=60.*sin(s.p.x/uSize.x*5.+uSea.y)+26.*sin(s.p.x/uSize.x*11.-uSea.y*1.7);
      float y0=mix(uSize.y+110.*uCurl.z,-26.*uCurl.z,uSea.x)+hill*uCurl.z*.8-.12*(s.p.x-uSize.x*.4);
      e=s.p.y-y0;on=e>-S*6.;
      u=-s.p.x-uFlow*210.*uCurl.z;T=uSize.y*1.05;q=e/T;size=S*1.75;out_=normalize(vec2(.1,-1));seed=41.;
      dim=1.-.6*smoothstep(-60.,0.,e);
    }
    if(!on)continue;
    vec4 w=water(u,e,q,T,size,much,out_,seed,grain);
    w.a*=fade;
    if(i==5)w.rgb*=mix(.5,1.,smoothstep(0.,100.*uCurl.z,s.ink));
    c=over(w,vec4(c.rgb*dim,c.a));
    // The great wave throws its shadow on the sky.
    if(i==0)c=over(c,vec4(vec3(.002,.004,.012),.55*smoothstep(26.,0.,-e)*step(e,0.)));
  }
  // The title and the texts stand on calm, dark water; the people stand before it.
  float calm=mix(uCalm,1.,smoothstep(1.,24.*uCurl.z,s.ink))*mix(.3,1.,smoothstep(0.,64.,s.text));
  c.rgb*=calm*mix(.25,1.,max(faded,smoothstep(0.,15.,s.people)));
  return vec4(c.rgb,c.a*behind);
}`;
