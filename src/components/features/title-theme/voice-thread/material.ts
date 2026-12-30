/** One thick thread of warm wool that is light as well, on the coral wall of the still; and what it becomes for a moment: thousands. */

/** Points of the thread, evenly along its way. */
export const POINTS = 64;

export const WOOL = `
float wave(vec2 p){return noise(p)*2.-1.;}
/** The way it takes when it is silent, from the letter to his ear. */
vec2 way(float t){return mix(mix(uFrom.xy,uMid,t),mix(uMid,uFrom.zw,t),t);}
vec2 wayTo(float t){return 2.*mix(uMid-uFrom.xy,uFrom.zw-uMid,t);}
/** Along it: x how far it is swung out, y how loud, z the length of wool up to here. */
vec4 line(float t){
  float x=clamp(t,0.,1.)*${POINTS - 1}.;int i=int(min(floor(x),${POINTS - 2}.));float f=x-float(i);
  vec4 a=uLine[max(i-1,0)],b=uLine[i],c=uLine[i+1],d=uLine[min(i+2,${POINTS - 1})];
  return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));
}

/** All the others: fine threads that open out of the end of her name over the whole wall. Light, and how much wall they hide. */
vec4 choir(vec2 p,float open,float gone){
  float k=uYarn.w;vec4 sum=vec4(0.);
  float far=abs(p.x-uFrom.x)/(330.*k),fan=mix(.03,1.,open*mix(.34,1.,1.-exp(-far*far*.8)));
  for(int i=ZERO;i<4;i++){
    float j=float(i),amp=(30.+13.*j)*k*fan;
    float y=(p.y-mix(uFrom.y,uSize.y*(.34+.06*j),1.-exp(-far))-amp*1.5*wave(vec2(p.x/((210.-22.*j)*k)-uFlow*(.35+.12*j),j*7.3+p.y/(420.*k)))-amp*.42*wave(vec2(p.x/((66.-6.*j)*k)-uFlow*(.9+.2*j),j*3.1+4.)))/(uSize.y*fan);
    float q=y*(19.+9.*j),id=floor(q),steep=max(length(vec2(dFdx(q),dFdy(q)))*uView.z,1e-4);
    float off=abs(fract(q)-.5)/steep,h=hash(vec2(id,j*5.+1.)),g=hash(vec2(id+31.,j)),e=hash(vec2(id+7.,j+57.));
    float there=step(h,open*.82)*smoothstep(gone*1.12-.10,gone*1.12-.02,g+.001);
    float thick=mix(1.05,.55,j/3.)*mix(.8,1.3,h);
    float fine=exp(-off*off/(thick*thick))+.10*exp(-off/3.4);
    fine=mix(fine,.42,smoothstep(.25,.6,steep));
    float says=.16+1.05*pow(.5+.5*sin(p.x/(74.*k)*(h>.5?1.:-1.)-uFlow*7.+g*40.),4.);
    vec3 tint=mix(vec3(1.,.66,.38),vec3(1.,.22,.20),smoothstep(.10,.55,e));
    tint=mix(tint,vec3(.30,.80,.76),step(.90,e));
    sum+=vec4(tint*says,1.)*fine*there*mix(.95,.6,j/3.);
  }
  return sum*smoothstep(0.,.12,open);
}

vec4 material(Surface s){
  float k=uYarn.w,L=uYarn.x;
  vec4 name=logoAt(s.p);

  // The nearest place on its way, then the nearest on the thread itself.
  float t=0.,least=1e9;
  for(int i=ZERO;i<9;i++){float u=float(i)/8.;vec2 q=way(u)-s.p;float m=dot(q,q);if(m<least){least=m;t=u;}}
  for(int i=ZERO;i<4;i++){vec2 g=wayTo(t);t=clamp(t-dot(way(t)-s.p,g)/dot(g,g),0.,1.);}
  vec2 T=normalize(wayTo(t)),v=s.p-way(t),at=vec2(dot(v,T),dot(v,vec2(-T.y,T.x)));
  float reach=44.*k,pace=reach/7.,best=1e9,along=0.,side=1.;
  vec2 a=vec2(-reach,line(t-reach/L).x);
  for(int i=ZERO;i<14;i++){
    float o=float(i+1)*pace-reach;
    vec2 b=vec2(o,line(t+o/L).x),pa=at-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
    vec2 q=pa-ba*h;float m=dot(q,q);
    if(m<best){best=m;along=o-pace+h*pace;side=ba.x*pa.y-ba.y*pa.x<0.?-1.:1.;}
    a=b;
  }
  float S=t*L+along;
  vec4 here=line(S/L),mine=line(t),next=line(t+3./L);
  float slope=(next.x-mine.x)/3.,D=sqrt(best);
  float loud=mine.y,wool=here.z;

  // Out of the letter's end it narrows to a thread; into the ear it gets fine.
  float root=(1.-smoothstep(0.,uYarn.x*.27,S))*step(uYarn.z+.5,uYarn.y);
  float w=mix(uYarn.z,uYarn.y,pow(root,1.7))*mix(1.,.45,smoothstep(L-70.*k,L,S))*(1.+.10*here.y);
  float body=smoothstep(-1.,0.,S+.01)*step(S,L);
  float V=side*sqrt(best)/w,rim=abs(V);
  // Her name: white, warm where it becomes the thread.
  vec3 paper=mix(vec3(.94,.92,.90),vec3(1.,.84,.64),.8*exp(-pow(length((s.p-uFrom.xy)*vec2(1.,.5))/(64.*k),1.6))*(1.-uPhone));
  paper*=1.-.10*smoothstep(0.,1.,(s.p.y-uInk.y)/uInk.w);
  paper=mix(paper,vec3(1.,.72,.55)*.9,.18*uChoir.z);
  // Loosely spun wool: three soft strands, fine fibres along them, and a down of curly hairs round it.
  float spun=smoothstep(.80,.15,root),ply=wool/(uYarn.z*3.5)+V*.50,f=fract(ply)-.5;
  float fibre=noise(vec2((wool/uYarn.z-V*1.7)*1.1,(V+wool/uYarn.z*.29)*9.))*.6+noise(vec2(wool/uYarn.z*3.1-V*3.,V*15.))*.4;
  float bulge=sqrt(max(0.,1.-3.*f*f)),round_=sqrt(max(0.,1.-min(1.,rim*rim)));
  float shade=clamp((.34+.66*bulge)*(.42+.58*round_)*(.62+.76*fibre)-.20*V,0.,1.4);
  float aa=.7/(w*uView.z);
  shade=mix(.90,shade,spun);
  float edge=1.+spun*(.24*(fibre-.5)+.12*(bulge-.85));
  float solid=body*(1.-smoothstep(edge-aa-.16*spun,edge+aa+.10*spun,rim));
  float curl=abs(noise(vec2(wool/uYarn.z*.8+V*.7,V*2.1+9.))-.5),fluff=abs(noise(vec2(wool/uYarn.z*1.3-V*.9,V*2.9+31.))-.5);
  float hairs=max(1.-smoothstep(.015,.055,curl),.7-.7*smoothstep(.012,.05,fluff));
  float down_=body*spun*spun*(.20*exp(-max(0.,rim-.9)*2.6)+.62*hairs*(1.-smoothstep(1.,2.15,rim)));
  vec3 lit_=mix(vec3(.80,.115,.055),vec3(1.,.48,.235),smoothstep(.08,.55,shade));
  lit_=mix(lit_,vec3(1.,.80,.56),smoothstep(.45,1.02,shade+.12*here.y));
  lit_=mix(lit_,paper,smoothstep(.45,.95,root));

  // Where it is loud, finer ones swing with it.
  float with_=0.;
  for(int i=ZERO;i<3;i++){
    float j=float(i),c=j<.5?.58:(j<1.5?-.52:.20),o=(at.y-mine.x*c-(j-1.)*2.*k)/sqrt(1.+slope*slope*c*c);
    with_+=exp(-o*o/(1.5*k*k))*(1.-.2*j)+.12*exp(-abs(o)/(5.*k));
  }
  with_*=smoothstep(.12,.75,loud)*step(abs(at.x),1.);

  // The wall of the still, painted on to where the page is dark.
  vec3 coral=vec3(.578,.0065,.048),base=vec3(.078,.0004,.0065);
  float aside=smoothstep(0.,190.,s.people);
  float fall=mix(1.-smoothstep(uSize.y-126.,uSize.y-12.,s.p.y),1.-smoothstep(mix(uInk.y-92.,uInk.y-60.,aside),mix(uInk.y-8.,uInk.y+70.,aside),s.p.y),uPhone);
  float top=mix(.70,1.,smoothstep(0.,74.,s.p.y));
  float side_=mix(mix(.66,1.,smoothstep(-100.,560.*k,s.p.x)),1.,uPhone);
  vec3 wall=mix(base,coral*top*side_*(.97+.05*noise(s.p*.8)+.05*noise(s.p/70.)),fall);
  float quiet=smoothstep(-20.,96.,s.text);
  wall*=mix(.50,1.,quiet);
  // In the evening only the wall round him keeps its light.
  vec3 dusk=vec3(.034,.0018,.012);
  float eve=uChoir.z*smoothstep(-10.,mix(330.*k,150.,uPhone),s.people);
  wall=mix(wall,dusk*(.5+.5*fall)*(.8+.4*noise(s.p/120.)),eve);

  // Its light on the wall.
  float glow=(.24*exp(-D/(11.*k))+.19*exp(-length(vec2(at.x,at.y*mix(1.,.62,loud)))/(48.*k)))*(.72+.5*loud)*uChoir.w*(1.-.6*root);
  vec3 warm=vec3(1.,.34,.20);
  vec3 c=wall;float hide=0.;
  c+=warm*glow*mix(.35,1.,quiet);
  // A call: rings that go out over the wall.
  float R=length(s.p-uRing.xy)-uRing.z,rings=0.;
  for(int i=ZERO;i<3;i++){float o=R+float(i)*15.*k;rings+=exp(-o*o/(3.2*k))*(1.-.3*float(i))+.16*exp(-abs(o)/(7.*k));}
  rings*=uRing.w;
  // Your own voice: a fine pale thread where the hand went.
  float trace=smoothstep(-5.5,-9.5,s.press),soft=smoothstep(0.,-9.,s.press);
  c+=vec3(1.,.55,.44)*rings*.8+vec3(1.,.42,.33)*soft*.30;
  c=mix(c,vec3(1.,.74,.62),trace*.9);
  vec4 many=vec4(0.);
  if(uChoir.x>.001)many=choir(s.p,uChoir.x,uChoir.y)*mix(.30,1.,quiet);
  c+=many.rgb*.95*mix(.25,1.,smoothstep(2.,90.*k,s.people));
  c+=vec3(1.,.50,.27)*with_*.62*uChoir.w;
  c=mix(c,lit_*mix(.62,1.03,uChoir.w),max(solid,down_));
  hide=max(max(solid,down_),clamp(glow*1.9+with_*.8+rings+soft+dot(many.rgb,vec3(.5)),0.,1.));

  paper=mix(paper,coral*1.2+.04,.80*trace+.20*rings);
  c=mix(c,paper,name.a);

  // Over the still it is only the light; he is never touched.
  float x=(s.p.x-uEdge.x)/uEdge.y;
  float ground=mix(1.-smoothstep(0.,1.,x),smoothstep(uInk.y-110.,uInk.y-60.,s.p.y),uPhone);
  float free=smoothstep(1.,mix(22.*k,16.,uPhone),s.people);
  float ear=smoothstep(-1.,2.,s.people);
  float low=smoothstep(uInk.y-26.,uInk.y-2.,s.p.y)*uPhone;
  free=max(free,low);
  float shut=mix(ground,1.,eve)*free;
  float keep=max(shut,hide*mix(free,ear,max(solid,down_)));
  keep=max(keep,name.a);
  return vec4(c,keep);
}`;
