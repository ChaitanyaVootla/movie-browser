export const RINGS = 3;
export const SWIRLS = 2;

/**
 * One sheet of melted chocolate: it falls down behind the title, lands under it and runs on towards us and to the right,
 * into the river of the still. The letters are boiled sweets in the logo's own colours, standing in it.
 */
export const MATERIAL = `
/** How far along its way the chocolate is at this height: the fall, then the river lying flat before us. */
float along(float y){float d=max(0.,y-uShape.y),b=80.*uK;return min(y,uShape.y)+3.*b*log(1.+d/b);}
/** abs() with a round valley, so that no fold ends in a hard line. */
float soften(float x){return sqrt(x*x+.035)-.187;}
/** Heavy folds: ropes that hang beside each other in the fall, long rolls lying across in the river. */
float folds(vec2 p,vec2 drag){
  float lies=smoothstep(uShape.y-14.*uK,uShape.y+26.*uK,p.y),v=along(p.y);
  vec2 a=(vec2(p.x,v-uFlow)-drag)/uF;
  float w=noise(a/vec2(96.,340.)),hang=0.,roll=0.;
  if(lies<1.)hang=soften(sin(a.x/25.+w*7.))*(2.+11.*smoothstep(.35,.8,noise(vec2(a.x/58.+9.,a.y/420.))))+20.*noise(vec2(a.x/150.+5.,a.y/230.))+7.*noise(vec2(a.x/110.,a.y/46.+3.));
  if(lies>0.)roll=soften(sin(a.y/30.+5.*noise(vec2(a.x/210.,a.y/130.+7.))+a.x/260.))*(3.+8.*noise(a/vec2(170.,60.)+2.))+16.*noise(a/vec2(190.,75.)+11.)+9.*exp(-pow((p.y-uShape.y-14.*uK)/(24.*uK),2.))*soften(sin(a.y/17.+6.*noise(a/vec2(90.,200.))));
  float h=mix(hang,roll,lies);
  float wave=(v-uWave.x+16.*uF*sin(p.x/(80.*uF)))/(30.*uF);
  h+=uWave.y*exp(-wave*wave);
  for(int i=ZERO;i<${RINGS};i++){
    vec4 r=uRing[i];
    if(r.w<=.01)continue;
    vec2 o=p-r.xy; o.y*=1.+.9*lies;
    float d=(length(o)-r.z)/(15.*uF);
    h+=r.w*exp(-d*d)*cos(d*1.7);
  }
  return h*uF;
}
/** Wet chocolate: almost black where it turns away, the garden mirrored in it, long sharp lights as from tall windows. */
vec3 wet(vec3 n,float calm){
  float w=clamp(dot(n,uSun)*.66+.34,0.,1.);
  vec3 c=mix(vec3(.011,.003,.0014),vec3(.14,.041,.0125),w*w*(1.5-.5*w));
  vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);
  vec3 garden=still(uStillAt.xy+uStillAt.zw*vec2(.5+.46*r.x,.4+.4*r.y),38.);
  // Tall windows far away: narrow, soft at the edge, never a flat white patch.
  float a=(r.x-.62)/.085,b=(r.y+.1)/.42,d=(r.y+.72)/.07,e=(r.x-.12)/.4;
  float window=exp(-a*a-b*b)+.7*exp(-d*d-e*e);
  float haze=smoothstep(.8,.1,length(r.xy-vec2(.55,-.4)));
  return c+garden*vec3(1.,.8,.7)*(.03+.4*pow(1.-n.z,1.6))*calm+vec3(1.,.84,.68)*(min(1.,window)*.5+haze*haze*.05)*calm;
}
vec4 material(Surface s){
  float k=uK;
  vec2 p=s.p,drag=s.stroke*34.*uF*smoothstep(0.,.5,length(s.stroke));
  float lies=smoothstep(uShape.y,uShape.y+60.*k,p.y);
  // Where it ends: beside the title, and far to the right where it is the picture's own river.
  float swing=(noise(vec2((along(p.y)-uFlow)/(70.*uF),1.))-.5)*22.*uF*(1.-lies)+(noise(p/(60.*uF))-.5)*9.*uF;
  float far=max(0.,(p.y-uShape.y)/(uSize.y-uShape.y));
  float edge=uBank>.5?p.y-uShape.x-10.*sin(p.x/47.)-swing*.6:uShape.x+swing+uShape.z*pow(far,2.1)-p.x;
  float room=smoothstep(2.,16.,s.people);

  vec3 c=vec3(0);
  float a=.6*exp(min(0.,edge)/(9.*k))*room*step(edge,0.);
  float cover=inside(-edge)*(uBank>.5?1.:1.-smoothstep(uShape.x+uShape.z*.55,uShape.x+uShape.z*.95,p.x));
  float quiet=smoothstep(90.*k,14.,s.text);
  vec2 g=vec2(0); float ink=s.ink;
  // A ring that passes carries the letters along.
  vec2 at=p;
  for(int i=ZERO;i<${RINGS};i++){
    vec4 r=uRing[i];
    if(r.w<=.01)continue;
    vec2 o=p-r.xy; o.y*=1.+.9*lies;
    float d=(length(o)-r.z)/(26.*uF);
    at-=o/max(length(o),1.)*r.w*.42*uF*exp(-d*d);
  }
  if(ink<24.*k){
    float e=mix(1.1,3.2,smoothstep(0.,4.*k,ink))*k;
    vec4 near=vec4(inkAt(at+vec2(e,0)),inkAt(at-vec2(e,0)),inkAt(at+vec2(0,e)),inkAt(at-vec2(0,e)));
    g=vec2(near.x-near.y,near.z-near.w)/(2.*e);
    ink=inkAt(at)*.4+dot(near,vec4(.15));
  }
  vec2 spun=vec2(-s.stroke.y,s.stroke.x);
  if(cover>0.||ink<2.){
    float e=2.4,h=folds(p,drag);
    vec2 n=vec2(folds(p+vec2(e,0),drag)-h,folds(p+vec2(0,e),drag)-h)/e;
    n=n*mix(1.45,.5,quiet)+s.slope*.8;
    // Its own thick rim, and how it climbs up the letters.
    float lip=clamp(1.-edge/(15.*uF),0.,1.);
    n+=(uBank>.5?vec2(0,1):vec2(-1,0))*-lip*lip*1.5*(1.-.7*lies);
    n-=g*.55*exp(-max(0.,ink)/(6.*k))*step(0.,ink)*(1.-uSink);
    float mark=smoothstep(.5,5.*uF,-s.press);
    // Letters under the skin of the chocolate.
    float x=clamp(-ink/(8.*k),0.,1.),steep=(1.-x)/sqrt(max(.12,1.-(1.-x)*(1.-x)));
    vec2 hump=g*steep*step(ink,0.);
    vec3 choc=wet(normalOf(n+hump*1.05*uBump),(1.-.75*quiet)*(1.-.75*mark)*mix(1.,smoothstep(0.,12.*k,ink),1.-uSink));
    // The crest of a ring is thin chocolate, so it is lighter; the hand marbles white chocolate into the brown.
    for(int i=ZERO;i<${RINGS};i++){
      vec4 r=uRing[i];
      if(r.w<=.01)continue;
      vec2 o=p-r.xy; o.y*=1.+.9*lies;
      float d=(length(o)-r.z)/(10.*uF);
      choc+=vec3(.34,.16,.07)*min(1.,r.w/9.)*exp(-d*d);
    }
    if(mark>0.){
      vec2 way=normalize(s.stroke+vec2(1e-4,0)),q=p-drag;
      float vein=noise(vec2(dot(q,vec2(-way.y,way.x))/(6.5*uF)+2.*noise(q/(40.*uF)),dot(q,way)/(120.*uF)));
      vec3 cream=vec3(.8,.6,.35)*(.5+.6*clamp(dot(normalOf(n),uSun),0.,1.));
      choc=mix(choc,mix(vec3(.2,.075,.026),cream,smoothstep(.45,.62,vein)),mark*(.35+.6*smoothstep(.3,.6,vein))*mix(.8,1.,s.fresh)*(1.-.5*quiet));
    }
    // A spoon of white chocolate, drawn into a spiral.
    for(int i=ZERO;i<${SWIRLS};i++){
      vec4 w=uSwirl[i];
      if(w.w<=.01)continue;
      vec2 o=(p-drag*1.6-w.xy)/w.z; o.y*=1.+.7*lies;
      float r=length(o),grow=min(1.,w.w),gone=max(0.,w.w-1.);
      if(r>1.05)continue;
      float arm=fract(r*2.2-atan(o.y,o.x)/6.2832-w.w*1.1);
      float thick=.34*(1.-.55*r)*(1.-gone*.6),band=smoothstep(thick+.1,thick-.1,abs(arm-.5)*(1.+.2*noise(o*9.)));
      float m=band*smoothstep(grow*1.05,grow*1.05-.16,r)*smoothstep(1.,.72,r)*(1.-gone*gone);
      vec3 white=vec3(.86,.68,.42)*(.42+.7*clamp(dot(normalOf(n),uSun),0.,1.))+pow(max(0.,dot(normalOf(n),normalize(uSun+vec3(0,0,1)))),70.)*.5;
      choc=mix(choc,white,m*.95);
    }
    choc*=mix(1.,.62,exp(-max(0.,ink)/(3.5*k))*step(0.,ink)*(1.-uSink));
    c=mix(c,choc,cover*room);
    a=max(a,cover*room);

    // The letters: clear hard sweets. What chocolate the hand brought over them runs down again.
    float m=inside(ink);
    if(m>0.){
      float runs=noise(vec2(p.x/(6.5*k),4.)),drip=runs*runs*(1.-s.fresh)*44.*k;
      float over=max(smoothstep(1.5,5.,-s.press/k),uFieldAt.y>.5?smoothstep(1.,4.,-fieldAt(p-vec2(0,drip)).x/k)*smoothstep(.35,.6,runs):0.);
      float front=uBath+46.*k*pow(noise(vec2(p.x/(12.*k),9.)),2.5)*2.2+5.*k*sin(p.x/(23.*k));
      over=max(over*.72,smoothstep(-2.5*k,2.5*k,p.y-front));
      float low=(p.y-uInk.y)/uInk.w;
      vec3 tint=mix(vec3(.06,.64,.9),vec3(.07,.82,.36),smoothstep(.38,.72,low+.1*sin(p.x/(40.*k))));
      tint=mix(tint,vec3(.55,.86,.02),smoothstep(.7,.92,low));
      vec3 nn=normalOf(g*steep*.95);
      float sun=clamp(dot(nn,uSun)*.6+.42,0.,1.);
      vec3 r=vec3(2.*nn.z*nn.xy,2.*nn.z*nn.z-1.);
      float light=max(0.,dot(r,normalize(uSun+vec3(0,-.2,.2))));
      vec3 sweet=tint*mix(vec3(.3),vec3(1.12),sun)+tint*.35*pow(1.-x,2.)*max(0.,-dot(nn.xy,uSun.xy))+pow(light,46.)*.5+pow(light,300.)*.8;
      sweet+=still(uStillAt.xy+uStillAt.zw*vec2(.5+.4*r.x,.35+.35*r.y),30.)*.1;
      sweet*=mix(.7,1.,smoothstep(0.,1.8*k,-ink));
      vec3 coat=wet(normalOf(n*.35+hump*.95+vec2(0,.5)*(1.-smoothstep(0.,6.*k,abs(p.y-front)))),1.)*1.12;
      vec3 face=mix(sweet,coat,over);
      // Sinking: the chocolate closes over them from the edges.
      float seen=inside(ink+uSink*uShape.w);
      c=mix(c,mix(c,face,seen),m);
      a=max(a,m*max(seen,cover));
    }
  }
  c*=mix(1.,.55,quiet*(1.-inside(ink)));
  c*=1.-.82*smoothstep(uSize.y-74.,uSize.y,p.y);
  return vec4(c,a);
}`;
