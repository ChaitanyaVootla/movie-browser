import { MOST } from "./splash";

/**
 * Water, clear: a thin sheet through which one sees the wall behind it, a thick round rim where it draws together, fingers
 * that pinch off, and loose drops, each a lens with the whole picture upside down in it. Dark only where the rim is steepest;
 * the light comes from a cool window high on the left.
 */
export const MATERIAL = `
/** The light that falls into this kitchen: one soft window and a strip further off. */
vec3 lamps(vec3 r){
  vec2 a=abs(r.xy-vec2(-.6,-.62))-vec2(.17,.21),b=abs(r.xy-vec2(.74,-.2))-vec2(.05,.3);
  float w=smoothstep(.05,-.03,max(a.x,a.y))*(1.-.75*smoothstep(.03,.01,abs(r.x+.6))),s=smoothstep(.06,-.02,max(b.x,b.y));
  return vec3(.93,1.,1.06)*(w*2.3+s*.5)*step(-.2,r.z);
}
/** Slope of slow, round waves on the skin of the water; q in units. */
vec2 waves(vec2 q){
  vec2 g=vec2(0.); float f=.075,a=.36; vec2 d=vec2(.83,.55);
  for(int i=ZERO;i<4;i++){ q+=g*5.; g+=d*a*cos(dot(q,d)*f+float(i)*1.7+sin(q.y*f*.31+q.x*f*.23)*1.6); d=vec2(d.x*-.41-d.y*.912,d.x*.912+d.y*-.41); f*=1.46; a*=.78; }
  return g;
}
/** Fine spray, one drop a cell. */
vec3 spray(vec2 p,float cell,float seed,float much){
  vec2 g=p/cell,i=floor(g); float h=hash(i+seed); if(h>much) return vec3(0);
  vec2 c=.25+.5*vec2(hash(i+seed+7.),hash(i+seed+13.)),d=(g-c-i)*cell; float r=mix(.5,1.9,pow(hash(i+seed+21.),3.))*cell/26.,l=length(d);
  float body=smoothstep(r+.5/uView.z,r-.5/uView.z,l); vec2 n=d/max(r,.01);
  return vec3(.75,.92,1.)*body*(.1+.75*smoothstep(.6,.1,length(n+vec2(.35,.4)))+.4*smoothstep(.3,.9,dot(n,vec2(.6,.7))));
}

/** The tiles of the still, folded over where it ends; on a phone the wall goes on below him. */
vec3 wall(vec2 p){
  float u=(p.x-uStillAt.x)/uStillAt.z,v=(p.y-uStillAt.y)/uStillAt.w,o=max(0.,-u),fold=abs(mod(u+.24,.48)-.24),down=uPhone*smoothstep(uGround.x,uGround.y,p.y);
  vec2 q=vec2(u<.24?fold:u,v*mix(1.,.6,smoothstep(0.,.14,o)));
  q=mix(q,vec2(.03+.2*abs(fract(u*1.1)*2.-1.),.28+.3*abs(fract(v*.9)*2.-1.)),step(.001,down));
  return still(uStillAt.xy+q*uStillAt.zw,mix(.7,3.,smoothstep(.02,.2,o)))*(1.-.35*down)*mix(1.,.62,smoothstep(0.,.4,o));
}

/** Threads of thicker water that run through the sheet: which way they bulge there. */
vec2 webs(vec2 q,float size,float wide,float seed){
  vec2 w=q+(vec2(noise(q/61.+seed),noise(q/61.+seed+19.))-.5)*44.; float a=noise(w/size+seed)-.5,h=1.5;
  vec2 g=vec2(noise((w+vec2(h,0.))/size+seed),noise((w+vec2(0.,h))/size+seed))-.5-a; g/=h; float l=max(length(g),.0022),o=a/l/wide;
  return g/l*clamp(o,-1.,1.)*smoothstep(1.25,.75,abs(o));
}

vec4 material(Surface s){
  float K=uK; vec2 p=s.p; float ink=s.ink/K;
  vec4 logo=logoAt(p);
  vec3 c=wall(p);
  // One calm dark behind title and texts.
  float calm=max(smoothstep(60.,0.,ink)*.72,smoothstep(80.*K,0.,s.text)*.8); c*=1.-calm;
  float hush=smoothstep(4.,26.,ink)*smoothstep(4.*K,30.*K,s.text),ground=smoothstep(uGround.x,uGround.y,p.x);
  if(uPhone>.5) ground=smoothstep(uGround.y,uGround.x,p.y);
  vec2 slip=vec2(0.,uFlow.y);
  c+=(spray(p+vec2(uTurn*46.*K,0.)-slip*.94,30.*K,3.,.2)+spray(p-vec2(uTurn*30.*K,0.)-slip*1.05,19.*K,71.,.16)*.7)*hush*.8;
  float A=(1.-ground)*smoothstep(uSize.y,uSize.y-70.*K,p.y);

  // All the water as one shape: how far to its edge, which way, how thick it is there.
  vec2 w=p+(vec2(noise(p/(52.*K)+uDrift*.02),noise(p/(52.*K)+31.-uDrift*.02))-.5)*11.*K;
  float D=1e4,R=1.,front=0.,drop=0.; vec2 G=vec2(0.,1.);
  for(int i=ZERO;i<${MOST};i++){
    vec4 two=uSizes[i>>1]; vec2 z=(i&1)==0?two.xy:two.zw; float what=fract(z.y)*4.; vec4 r=vec4(z.x,floor(z.y)/64.,step(2.5,what),what>2.5?1.:what); if(max(r.x,r.y)<.4) continue;
    vec4 e=uEnds[i]; vec2 a=w-e.xy,b=e.zw-e.xy; float h=clamp(dot(a,b)/max(dot(b,b),.01),0.,1.),rr=mix(r.x,r.y,h)*(1.-3.9*h*(1.-h)*smoothstep(0.,.5,r.w)); r.w=smoothstep(.55,1.,r.w); // it pinches in the middle first
   
    vec2 to=a-b*h; float l=length(to),d=l-rr;
    if(r.w>1.5){ float cut=-d,g=.5+.5*clamp((cut-D)/(5.*K),-1.,1.); D=mix(D,cut,g)+5.*K*g*(1.-g); G=mix(G,-to/max(l,.01),g); continue; } if(d>D+14.*K&&D<1e3) continue;
    float k=clamp(min(rr,D<1e3?R:rr)*1.35,.4,17.*K)*(1.-.6*r.w),t=.5+.5*clamp((D-d)/k,-1.,1.);
    D=mix(D,d,t)-k*t*(1.-t); G=mix(G,to/max(l,.01),t); R=mix(R,rr,t); front=mix(front,r.z,t); drop=mix(drop,r.w,t);
  }
  float people=smoothstep(0.,9.*K,s.people);
  // On a phone he has faded out before the water comes; and it keeps off everything that is to be read.
  if(uPhone>.5) people=max(people,smoothstep(mix(uGround.x,uGround.y,.35),mix(uGround.x,uGround.y,.9),p.y))*smoothstep(1.*K,15.*K,s.text);
  float body=clamp(.5-D*uView.z,0.,1.)*people;
  c*=1.-.22*smoothstep(16.*K,0.,D)*(1.-body)*people;

  // From the edge inwards: up over a round rim, down again on its inner side, then nearly flat.
  float i_=max(-D,0.),rim=mix(min(R,9.5*K),max(R,.6),drop),x=i_/max(rim,.6);
  float e=x<1.?1.-x:-.3*smoothstep(1.,1.4,x)*smoothstep(2.9,1.6,x)*(1.-drop);
  vec2 n=G*e,W=vec2(-.65,-.76),skin=waves((p+uDrift)/K);
  float far=length(p-uKnock.xy),ring=uKnock.w*exp(-pow((far-uKnock.z)/(30.*K),2.))*sin((far-uKnock.z)/(5.*K));
  float flat_=(1.-max(e,0.)*max(e,0.))*(1.-drop);
  vec2 web=webs((p+uDrift)/K,74.,5.5,3.)*smoothstep(.38,.62,noise(p/(47.*K)+2.))*.62+webs((p+uDrift)/K,43.,3.,41.)*smoothstep(.45,.65,noise(p/(38.*K)+12.))*.42;
  n+=(skin*.2+web)*flat_+skin*.05*drop+(p-uKnock.xy)/max(far,1.)*ring*.45;
  float m=min(length(n),.995); n*=m/max(length(n),.001); vec3 N=vec3(n,sqrt(1.-m*m));
  float to=dot(n,W);
  // The sheet: the wall behind it, a little moved and a little brighter, and the cool light it carries.
  vec3 film=wall(p-n*30.*K)*(1.-calm*.5)*1.9+vec3(.006,.012,.015);
  // Bent as a whole: the half towards the window carries its light, the other one is clear and dark.
  vec2 bow=G*clamp(1.-i_/max(R,1.),0.,1.)*(1.-.6*smoothstep(10.*K,0.,i_)); float up=dot(bow,W)+dot(web,W)*.55+dot(skin,W)*.14;
  film+=vec3(.25,.37,.43)*smoothstep(.08,.95,up)*(.45+.55*noise(p/(60.*K)+uDrift*.01))+vec3(.62,.8,.88)*smoothstep(.5,.62,up)*smoothstep(.95,.62,up)*smoothstep(.52,.7,noise(p/(31.*K)+15.))*.55;
  film*=1.-.3*smoothstep(0.,.6,-up);
  // Clear, never milk: over something bright it adds little.
  float lit=dot(film,vec3(.3,.5,.2)); film*=1./(1.+max(lit-.22,0.)*1.7);
  // A drop: the whole picture, upside down.
  vec2 eye=uStillAt.xy+uStillAt.zw*vec2(.52,.45)+(p-uInk.xy-uInk.zw*.5)*vec2(.18,.1);
  vec3 lens=still(eye-n*uStillAt.zw*vec2(.6,.62)*(1.+.5*m*m),clamp(uStillAt.z*.55/max(R*2.,3.),1.,60.))*1.6+vec3(.01,.02,.025);
  vec2 bu=(p-n*R*1.7-uInk.xy)/uInk.zw; vec4 bent=textureLod(uLogo,bu,0.); vec2 ok=step(vec2(0.),bu)*step(bu,vec2(1.));
  lens=mix(lens,bent.rgb/max(bent.a,.01)*.9,bent.a*ok.x*ok.y*front);
  vec3 in_=mix(film,lens,drop);
  // Dark only where it is steepest, and less on the window's side.
  in_*=1.-mix(.62,.8,drop)*smoothstep(mix(.7,.8,drop),.98,m)*(1.-.55*smoothstep(.2,.9,to));
  // The light gathers on the side away from the window; a thin bright line runs along the other.
  in_+=vec3(.4,.6,.7)*pow(clamp(-to*1.25,0.,1.),1.6)*smoothstep(.99,.78,m)*mix(.85,.95,drop);
  in_+=vec3(.75,.96,1.05)*smoothstep(.42,.76,to)*smoothstep(.98,.86,m)*(.25+.75*smoothstep(.35,.7,noise(p/(24.*K)+4.)))*mix(1.25,.3,drop);
  // Small and sharp.
  float spot=smoothstep(.978,.992,dot(N,normalize(vec3(-.46,-.5,.73)))),glint=smoothstep(.993,.999,dot(N,normalize(vec3(.42,.5,.76))));
  in_+=vec3(1.,1.06,1.1)*(spot*(1.-drop)*smoothstep(.36,.56,noise(p/(13.*K)+9.))*2.2+glint*.6*(1.-drop));
  vec3 back=2.*N.z*N-vec3(0.,0.,1.); in_+=lamps(back)*.75*drop;
  c=mix(c,in_*(1.-.5*smoothstep(16.*K,0.,s.text))*(1.-.35*uPhone*smoothstep(16.,0.,ink)),body); A=max(A,body);

  float word=logo.a; vec3 steel=logo.rgb*1.06;
  float over=word*(1.-body*front);
  c=c*(1.-over)+steel*(over/max(word,.001))*step(.001,word);
  return vec4(c,max(A,word));
}`;
