/** How many discharges light the block at once. */
export const LAMPS = 6;

/**
 * A thick block of clear acrylic on a wet roof before the still's storm: polished faces, inner walls that mirror, cut edges
 * that gather the light. The title stands in it. The figures themselves are painted by `figures.ts`; here is their light.
 */
export const MATERIAL = `
float swing(float x,float w){return abs(mod(x+w,2.*w)-w);}
/** The still's storm; left of the picture its clouds go on, mirrored. */
vec3 storm(vec2 p,float blur){
  vec2 u=(p-uStillAt.xy)/uStillAt.zw; float left=smoothstep(0.,-.12,u.x);
  u.x=u.x<0.?swing(u.x,.26):min(u.x,.998); u.y=clamp(u.y,.004,.996);
  return still(uStillAt.xy+u*uStillAt.zw,blur+left*2.)*mix(1.,.72,left);
}
/** Light of the discharges at p. */
float lamps(vec2 p,float more){float o=0.;for(int i=ZERO;i<${LAMPS};i++){vec2 d=(p-uLamp[i].xy)/(uLamp[i].z*more);o+=uLamp[i].w*exp(-dot(d,d));}return o;}

/** Roof and sky behind the block. */
vec3 world(vec2 p,float blur,float ripple,float calm){
  float fl=uFloor.x,down=smoothstep(fl-12.,fl+20.,p.y);
  vec3 c=storm(p,blur)*.80;
  if(down>.001){
    vec2 m=vec2(p.x+ripple*9.,2.*fl-p.y*1.+ripple*26.);
    vec3 wet=storm(m,9.)*.26*mix(.35,1.,calm)+vec3(.006,.010,.018);
    float lit_=lamps(vec2(p.x,uBox.w-30.),1.5)*exp(-max(0.,p.y-uBox.w)/70.)*step(uBox.x-90.,p.x);
    wet+=vec3(.10,.30,.75)*(lit_+uRest*.16*exp(-max(0.,p.y-uBox.w)/38.)*smoothstep(uBox.x-60.,uBox.x+60.,p.x)*smoothstep(uBox.z+90.,uBox.z-60.,p.x))*(.55+.9*ripple)*mix(.45,1.,calm);
    c=mix(c,wet,down);
  }
  return c;
}

vec4 material(Surface s){
  vec2 p=s.p,V=uVan.xy; float k=uVan.z;
  vec4 broad=relief(p*vec2(1.,3.2),300.),fine=relief(p*vec2(1.,2.4)+40.,70.);
  float calm=smoothstep(-20.,46.,s.text),ripple=broad.x*.6+fine.x*.4;
  vec3 c=world(p,0.,ripple,calm);
  // Dark where the page has its texts.
  c*=mix(.42,1.,calm);
  float a=1.-smoothstep(uEdge.x,uEdge.y,p.x+30.*broad.x);
  // --- the block
  vec2 mid=(uBox.xy+uBox.zw)*.5,h=(uBox.zw-uBox.xy)*.5,q=abs(p-mid)-h+5.; float df=length(max(q,0.))+min(0.,max(q.x,q.y))-5.;
  float front=inside(df);
  // Shadow and light where it stands.
  float under=smoothstep(26.,0.,p.y-uBox.w)*step(uBox.w,p.y)*smoothstep(uBox.x-20.,uBox.x+14.,p.x)*smoothstep(uBox.z+70.,uBox.z,p.x); c*=1.-.62*under*(1.-.5*min(1.,lamps(p,1.4)));
  a=max(a,under*.6*step(0.,uEdge.x));
  // Outer faces: the top, and the right one when we stand that far right.
  float tt=(uBox.y-p.y)/max(1.,(uBox.y-V.y)*k),tx0=mix(uBox.x,V.x,k*tt),tx1=mix(uBox.z,V.x,k*tt),tr=(p.x-uBox.z)/max(1.,(V.x-uBox.z)*k),ry0=mix(uBox.y,V.y,k*tr),ry1=mix(uBox.w,V.y,k*tr);
  float top=clamp(tt*20.,0.,1.)*step(0.,tt)*clamp((1.-tt)*(uBox.y-V.y)*k+.5,0.,1.)*clamp(p.x-tx0+.5,0.,1.)*clamp(tx1-p.x+.5,0.,1.);
  float right=step(uBox.z,V.x)*step(0.,tr)*clamp((1.-tr)*(V.x-uBox.z)*k+.5,0.,1.)*clamp(p.y-ry0+.5,0.,1.)*clamp(ry1-p.y+.5,0.,1.);
  if(top+right>.001){
    float t=top>right?tt:tr; vec2 in_=top>right?vec2(p.x,uBox.y+t*70.):vec2(uBox.z-t*90.,p.y);
    vec3 e=storm(in_+vec2(0.,-20.),5.)*.55+vec3(.02,.05,.08);
    float g=lamps(in_,1.7)+uRest*(top>right?.10+.35*smoothstep(uBox.x+h.x*.7,uBox.z,p.x):.55);
    e+=vec3(.16,.46,1.)*g*(.45+.55*noise(top>right?vec2(p.x*.09,t*2.):vec2(t*3.,p.y*.11)))*.8;
    float line=smoothstep(.10,.0,1.-t)+.7*smoothstep(.08,.0,t); e+=vec3(.42,.66,.95)*line*(.30+.9*g);
    c=mix(c,e,max(top,right)); a=max(a,max(top,right));
  }
  if(front>.001){
    // Seen through ten centimetres of acrylic: a little larger, a little blue.
    vec3 b=world(p+(mid-p)*.09+vec2(-14.,6.),1.2,ripple,1.)*vec3(.40,.56,.70)+vec3(.003,.008,.016);
    vec4 B=vec4(mix(uBox.xy,V,k),mix(uBox.zw,V,k));
    float tl=(p.x-uBox.x)/max(1.,B.x-uBox.x),tb=(uBox.w-p.y)/max(1.,uBox.w-B.w),trr=B.z<uBox.z?(uBox.z-p.x)/max(1.,uBox.z-B.z):9.,t=min(min(tl,tb),trr);
    float g=lamps(p,1.);
    if(t<1.){
      vec2 m=tb<=min(tl,trr)?vec2(p.x,2.*B.w-p.y):vec2(2.*(tl<trr?B.x:B.z)-p.x,p.y);
      b=world(m,3.,ripple,1.)*vec3(.34,.52,.70)+vec3(.012,.034,.060)*(1.6-t)+vec3(.10,.32,.80)*lamps(m,1.3)*.5+vec3(.05,.16,.40)*uRest*(1.-t)*(tb<=min(tl,trr)?.5:.25);
    }
    float seam=smoothstep(1.6,.4,abs(t-1.)*(tb<=min(tl,trr)?uBox.w-B.w:tl<trr?B.x-uBox.x:uBox.z-B.z)); b+=vec3(.20,.38,.58)*seam*(.30+.8*g)*step(t,1.2);
    float corner=smoothstep(.05,.0,abs(tl-tb))*step(min(tl,tb),1.); b+=vec3(.16,.30,.46)*corner*.55;
    // The discharge lights the whole block from within; frost stays behind as haze.
    b+=vec3(.035,.15,.50)*g*.62+vec3(.30,.40,.52)*uFrost*(.22+.12*fine.x);
    b*=mix(.50,1.,smoothstep(-2.,34.,s.ink));
    // --- the title: solid, in the middle of the block
    vec4 logo=logoAt(p); vec2 n=vec2(inkAt(p+vec2(1.2,0.))-inkAt(p-vec2(1.2,0.)),inkAt(p+vec2(0.,1.2))-inkAt(p-vec2(0.,1.2)))/2.4;
    vec3 ink=logo.rgb/max(.02,logo.a); float white=smoothstep(.12,.6,ink.g),edge=smoothstep(-3.2,-.3,s.ink);
    vec3 letter=mix(ink*vec3(.80,.7,.7),vec3(.86,.91,.97),white); letter*=.90+.16*dot(n,vec2(-.4,-.85))*edge;
    letter+=vec3(.10,.30,.70)*edge*(min(1.4,g)*.55+.12);
    b+=vec3(.05,.20,.55)*(uRest*.10+min(1.5,g)*.28)*exp(-max(0.,s.ink)/13.);
    b=mix(b,letter,logo.a);
    // --- the polished front: a broad window of storm light, and hairline scratches
    float w=(p.x-uBox.x)+(p.y-uBox.y)*.62,band=smoothstep(h.x*.18,h.x*.30,w)*smoothstep(h.x*.62,h.x*.50,w)+.6*smoothstep(h.x*.70,h.x*.74,w)*smoothstep(h.x*.86,h.x*.82,w);
    b+=vec3(.20,.29,.40)*band*.16*smoothstep(uBox.w,uBox.y,p.y);
    // Cut edges gather the light.
    float cut=smoothstep(-4.8,-3.6,df),rim=smoothstep(-1.7,-.5,df); float lit2=clamp(dot(normalize(p-mid+.01),vec2(.35,-.94))*.5+.5,0.,1.);
    b+=vec3(.26,.44,.62)*(cut-rim*.55)*(.07+.55*lit2*lit2)*(.65+.7*noise(p*.021+3.))+vec3(.30,.62,1.)*(cut*.5+rim*.6)*(lamps(p,1.6)*.9+uRest*.10+uRest*.45*smoothstep(uBox.z-150.,uBox.z,p.x));
    c=mix(c,b,front); a=max(a,front);
  }
  // Never over the people.
  a*=max(smoothstep(-1.,10.,s.people),uPhone*front*(.35+.65*smoothstep(uBox.y+4.,uInk.y+4.,p.y)));
  a*=smoothstep(uSize.y+1.,uSize.y-30.,p.y);
  return vec4(c,a);
}`;
