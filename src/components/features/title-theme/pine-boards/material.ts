/** Thick pine in the light of a low sun: planks, their ends, how they tear, and the title burnt into them. */
import type { SurfaceSpec } from "../kit/surface";
import { SLIVERS, SLOTS } from "./stack";

export const UNIFORMS: NonNullable<SurfaceSpec["uniforms"]> = {
  uWood: "vec4", // the front plank's face: left, top, right, bottom
  uDeep: "vec4", // its thickness as seen (x, y), the way to the next one (x, y)
  uA: `vec4[${SLOTS}]`, // slide, depth, where it snapped (-1e4 = whole), seed; depth above 50 = none
  uL: `vec4[${SLOTS}]`, // the left piece: x, y, turn; 1 with the title on it
  uR: `vec4[${SLOTS}]`, // the right piece: x, y, turn; seconds since it broke
  uBits: `vec4[${SLIVERS}]`, // slivers: x, y, turn, length (0 = none)
  uDo: "vec4", // spring of the free ends, glow of the fresh burn, the sun let in, the title alone in the air
  uSome: "vec3", // how many planks, how many slivers, the size
  uMine: "vec4", // the title as burnt in: left, top, width, height
};

const lin = (hex: string) => `vec3(${[1, 3, 5].map((i) => ((parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2).toFixed(4)).join(",")})`;

export const MATERIAL = `
#define K uSome.z
/** The kit's noise, its four corners in one go: a third of the compile time. */
float quick(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 x=fract((i.x+vec4(0,1,0,1))*.1031),y=fract((i.y+vec4(0,0,1,1))*.1031),d=x*(y+33.33)+y*(x+33.33)+x*(x+33.33),h=fract((x+d+y+d)*(x+d));
  vec2 k=mix(h.xz,h.yw,f.x);return mix(k.x,k.y,f.y);
}
#define noise quick
/** Distance to the letters, for the title's box here. */
float letters(vec2 q){float k=uInk.z/uMine.z;return inkAt(uInk.xy+(q-uMine.xy)*k)/k;}
float mark(vec2 q){
  vec2 u=(q-uMine.xy)/uMine.zw;
  if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return 0.;
  return textureLod(uLogo,u,max(0.,log2(float(textureSize(uLogo,0).x)/(uMine.z*uView.z)))).a;
}
/** Where a plank tore: layers of the grain end at different places, thick and blunt. */
float teeth(float y,float seed){
  float l=y/(8.5*K)+seed*3.+.8*noise(vec2(y/(21.*K),seed)),i=floor(l),f=l-i;
  float a=hash(vec2(i,seed)),b=hash(vec2(i+1.,seed));
  float r=mix(a,b,smoothstep(.7,1.,f));
  return ((r*2.-1.)*30.*(.45+.55*hash(vec2(i*.37,seed+4.)))-9.*abs(f-.45)+(noise(vec2(y/(2.2*K),seed+9.))-.5)*7.+(noise(vec2(y/(46.*K),seed+2.))-.5)*50.)*K;
}
/** Sawn pine, the grain along x. y: 0 pale .. 1 late wood. */
vec3 pine(vec2 q,float seed){
  vec2 u=q/K+vec2(seed*137.,seed*61.);
  float bend=0.,knot=0.,ring=0.;
  for(int i=ZERO;i<2;i++){
    float k=float(i);
    vec2 c=vec2(130.+k*265.+150.*hash(vec2(seed,k)),uWood.y/K+(uWood.w-uWood.y)/K*(.03+.13*hash(vec2(k,seed+3.))));
    vec2 d=q/K-c;
    float r=6.+7.*hash(vec2(seed+k,2.));
    bend+=(r+7.)*exp(-d.x*d.x/(2600.+r*60.))*(1.-exp(-abs(d.y)/9.))*sign(d.y)*exp(-abs(d.y)/46.);
    float e=length(d/vec2(1.45,1.))/r;
    knot=max(knot,smoothstep(1.08,.86,e)); ring+=smoothstep(1.9,1.,e)*(1.-knot);
  }
  float y=u.y-bend*1.6;
  float rings=y/8.5+2.6*noise(vec2(u.x/260.,y/38.))+.9*noise(vec2(u.x/90.,y/14.));
  float f=fract(rings),late=smoothstep(.35,.9,f)*smoothstep(1.,.93,f)*(.55+.45*hash(vec2(floor(rings),seed)));
  float fine=noise(vec2(u.x/34.,y*1.25)),pore=noise(vec2(u.x/11.,y*2.6));
  vec3 c=mix(${lin("#edc88c")},${lin("#d9a763")},noise(vec2(u.x/210.,u.y/52.)));
  c=mix(c,${lin("#a8662c")},late*.62);
  c*=.86+.22*fine+.1*pore;
  c=mix(c,${lin("#8a4a1e")},min(1.,ring)*.5);
  c=mix(c,mix(${lin("#5a2c12")},${lin("#2c1408")},noise(d2(q,seed))),knot*.9);
  // The saw left its lines across.
  c*=1.-.07*smoothstep(.55,.9,noise(vec2(u.x/2.6+u.y*.07,seed)));
  return c;
}
/** The sun stands low behind the right end; the front has only what the sky gives. */
vec3 facing(float x){return mix(vec3(.40,.29,.20),vec3(1.08,.90,.68),smoothstep(-60.,uMine.x+uMine.z+30.*K,x));}
/** The part of a plank left (-1) or right (1) of where it tore (\`torn\`: its teeth there); 0 = whole. */
float edgeOf(vec2 q,float part,float crack,float torn){
  float d=max(q.x-uWood.z,max(uWood.y-q.y,q.y-uWood.w));
  if(part!=0.) d=max(d,part*(crack+torn-q.x)*.75);
  return d;
}
vec4 lay(vec4 under,vec3 c,float a){float A=a+under.a*(1.-a);return vec4((c*a+under.rgb*under.a*(1.-a))/max(A,1e-4),A);}
/** Windows copies a function to every place that calls it, so plank, pine and teeth are called at one place each, in loops; no early return. */
vec4 plank(vec2 q,float part,float crack,float seed,float burnt,float sun){
  vec2 e=uDeep.xy;
  float px=1./uView.z,t=(q.y-uWood.y)/e.y,x=q.x-e.x*t,d=0.,torn=0.,high=0.,hit=0.;
  vec2 at=q;
  // Where it tore: at this height (0), along its upper edge (1), and through its thickness (2..8).
  for(int k=ZERO;k<9;k++){
    if(k==1&&(part==0.||d<=-1.||t<=-.05||t>=1.05)) continue;
    if(k>1&&(part>=0.||d<=-1.||hit>.5)) break;
    float g=(float(k)-1.5)/7.; vec2 b=k==0?q:k==1?vec2(q.x,uWood.y):q-e*g;
    float r=part==0.?0.:teeth(b.y,seed);
    if(k==0){torn=r;d=edgeOf(q,part,crack,r);}
    else if(k==1) high=r;
    else if(edgeOf(b,part,crack,r)<0.){hit=1.;at=vec2(g,b.y);}
  }
  float a=inside(d);
  bool upper=d>-1.&&t>-.05&&t<1.05;
  vec3 above=vec3(0),face=vec3(0);
  for(int k=ZERO;k<2;k++){
    if(k==0?!upper:a<=0.) continue;
    vec3 c=pine(k==0?vec2(x,uWood.y-t*24.*K):q,k==0?seed+.3:seed);
    if(k==0) above=c; else face=c;
  }
  vec4 o=vec4(0);
  if(d>-1.){
    // Its upper side: the sun runs along it.
    if(upper){
      float in_=min(uWood.z-x,part==0.?1e3:part*(x-crack-high));
      float a=clamp(in_/px+.5,0.,1.)*smoothstep(1.+px/abs(e.y),1.,t);
      vec3 c=above;
      c*=mix(vec3(.62,.33,.15),vec3(1.95,1.32,.72),smoothstep(20.,uWood.z,x))*mix(.72,1.25,t);
      o=lay(o,c,a);
    }
    // Its sawn end: rings, in the full sun.
    t=(q.x-uWood.z)/e.x;
    if(part>=0.&&t>-.05&&t<1.05){
      float y=q.y-e.y*t,in_=min(y-uWood.y,uWood.w-y);
      float a=clamp(in_/px+.5,0.,1.)*smoothstep(1.+px/e.x,1.,t);
      vec2 r=vec2(t*20.-46.,(y-mix(uWood.y,uWood.w,.4))/K*.9);
      float rings=.5+.5*sin(length(r)*.62+noise(r*.05)*5.);
      vec3 c=mix(${lin("#f3cf93")},${lin("#b8763a")},rings*rings*.62)*vec3(2.1,1.45,.8)*mix(1.,.45,smoothstep(.72,1.,t));
      o=lay(o,c*(.86+.2*noise(r*vec2(.5,.8))),a);
    }
    // Torn open: raw, pale, every layer for itself.
    if(part<0.){
      if(hit>.5){
        float layer=noise(vec2(at.y/(3.4*K),at.x*3.+seed)),fibre=noise(vec2(at.y*1.1/K,at.x*9.));
        vec3 c=mix(${lin("#f6dcab")},${lin("#c98d4c")},smoothstep(.35,.8,layer))*(.6+.6*fibre);
        o=lay(o,c*vec3(1.75,1.25,.78)*mix(1.1,.5,at.x),1.);
      }
    }
  }
  if(a>0.){
    vec3 c=face,light=facing(q.x);
    torn=part==0.?1e3:abs(q.x-crack-torn);
    // Beside the tear the surface has lifted off in long flakes.
    float flake=smoothstep(26.,4.,torn/K-22.*noise(vec2(q.y/(3.1*K),seed+6.)));
    c=mix(c,mix(${lin("#f8e2b6")},${lin("#d9a565")},noise(vec2(q.x/(19.*K),q.y*.8/K))),flake*.85);
    float ink=0.,near=1e3;
    if(burnt>.5){
      ink=mark(q);
      near=letters(q);
      float scorch=exp(-max(near,0.)/(5.5*K))*(.55+.5*noise(q/(5.*K)))+.35*exp(-max(near,0.)/(17.*K));
      c*=mix(vec3(1),vec3(.3,.17,.09),clamp(scorch,0.,.92)*(1.-ink)*(1.-flake*.6));
      float ash=noise(vec2(q.x/(9.*K),q.y/(2.2*K))),crackle=smoothstep(.42,.5,abs(noise(q/(4.5*K))-.5)+.42);
      vec3 coal=mix(vec3(.010,.007,.006),vec3(.032,.022,.017),ash)*(1.-.4*crackle);
      c=mix(c,coal/max(light,.2),ink);
      // Burnt in, so it lies deeper: its lower rim catches light.
      float rim=clamp(mark(q-vec2(0,1.3*K))-mark(q+vec2(-.4,.9)*K),0.,1.);
      c+=vec3(.42,.25,.12)*rim*(1.-ink)*.8;
      vec3 ember=vec3(1.7,.42,.07)*(.45+.9*noise(q/(7.*K)+seed));
      c+=ember/max(light,.3)*uDo.y*(ink*.8*smoothstep(-2.6*K,.5,near)+(1.-ink)*.22*exp(-max(near,0.)/(3.*K)));
    }
    c*=light*(1.+.35*sun);
    // Bevels: the sun just reaches over the upper edge and round the right one.
    c+=vec3(1.3,.72,.3)*(smoothstep(2.6*K,.2,q.y-uWood.y)*smoothstep(0.,uWood.z,q.x)*.5+smoothstep(4.*K,.2,uWood.z-q.x)*.65)*(1.-ink)*(part<0.?step(q.y-uWood.y,3.*K):1.);
    c*=mix(.55,1.,smoothstep(0.,7.*K,uWood.w-q.y));
    o=lay(o,c,a);
  }
  return o;
}
vec2 back(vec2 p,vec2 pivot,float turn){vec2 d=p-pivot;float c=cos(turn),s=sin(turn);return pivot+vec2(c*d.x+s*d.y,-s*d.x+c*d.y);}

/** The still without the page's dark over it: its one sun shines on to the left edge, and fades down into the page's own dark ground. */
vec4 day(vec2 p,float people){
  float left=uStillAt.x,low=uStillAt.y+uStillAt.w,k=smoothstep(left+4.,left+150.,p.x);
  vec2 q=vec2(left+max(p.x-left,(left-p.x)*.3),p.y>low?2.*low-p.y:p.y);
  vec3 c=vec3(0);
  if(k<1.) c=still(q,26.+.16*max(0.,left-p.x));
  if(k>0.) c=mix(c,still(vec2(p.x,q.y),p.y>low?14.:0.),k);
  // Its glare, white near it and gold further out; the fighters stay as they are.
  float bare=smoothstep(-1.,9.,people);
  float d=length((p-uStillAt.xy-uStillAt.zw*vec2(.51,.36))/uStillAt.w*vec2(1.,1.15));
  c=mix(c,vec3(1.,.60,.17),smoothstep(.85,1.9,d)*.55*bare);
  c=mix(c,mix(vec3(1.,.97,.88),vec3(1.,.80,.36),smoothstep(.65,1.25,d)),smoothstep(1.6,.6,d)*.62*bare);
  c*=mix(.8,1.,smoothstep(0.,90.,p.y));
  float end=uWood.w+10.,from=min(uMine.y+uMine.w*.32,end-86.),t=clamp((p.y-from)/(end-from),0.,1.);
  c*=mix(vec3(1),vec3(1.,.42,.10),t*smoothstep(uWood.z+170.,uWood.z-30.,p.x));
  float right=uPhone>.5?1.:left<0.?smoothstep(.97,.72,p.x/uSize.x):smoothstep(.8,.62,p.x/uSize.x);
  return vec4(c,(1.-pow(t,1.9))*right);
}

vec4 material(Surface s){
  vec4 o=vec4(0);
  int planks=int(uSome.x),bits=int(uSome.y);
  float reach=clamp((s.p.x-uWood.x)/(uWood.z-uWood.x),0.,1.3),bent=uDo.x*reach*reach;
  vec2 mid=vec2(0,(uWood.y+uWood.w)*.5);
  // Slivers fly before all else.
  for(int i=ZERO;i<bits;i++){
    vec4 b=uBits[i]; vec2 d=s.p-b.xy;
    if(dot(d,d)>b.w*b.w*1.2) continue;
    d=back(d,vec2(0),b.z);
    float thick=(1.6+b.w*.085)*(1.-.75*smoothstep(-b.w*.3,b.w,d.x))*(.75+.5*noise(vec2(d.x*.35,b.w)));
    float a=inside(max(abs(d.y)-thick,abs(d.x)-b.w));
    if(a>0.) o=lay(vec4(mix(${lin("#f6d9a2")},${lin("#b87a3c")},noise(vec2(d.x*.12,d.y*1.3)+b.w))*vec3(1.35,1.05,.72)*(d.y<0.?1.25:.6),a),o.rgb,o.a);
  }
  // Without a plank the title stands before the sun like the two fighters, behind what still flies.
  vec4 air=vec4(mix(vec3(.016,.005,.003),vec3(.030,.009,.004),smoothstep(uMine.y,uMine.y+uMine.w,s.p.y)),uDo.w>.001?mark(s.p)*uDo.w:0.);
  bool put=false;
  // Two rounds a plank: the whole one or its right piece, then its left piece. One flat loop, nested ones compile far longer.
  vec4 f=vec4(0);
  for(int j=ZERO;j<planks*2;j++){
    int i=j/2;bool second=j>i*2;
    if(o.a>.996) break;
    vec4 A=uA[i],L=uL[i],R=uR[i];
    bool broke=A.z>=-9e3;
    if(!second){f=vec4(0);if(!broke&&!put){put=true;o=lay(vec4(air),o.rgb,o.a);}}
    vec2 q=s.p-uDeep.zw*A.y-vec2(A.x,bent);
    if(!second||(broke&&f.a<.99)){
      vec4 side=second?L:R;
      vec2 at=broke?back(q-side.xy,vec2(second?uWood.x:(A.z+uWood.z)*.5,mid.y),side.z):q;
      if(at.x<=uWood.z+uDeep.x+2.&&at.y>=uWood.y+uDeep.y-2.&&at.y<=uWood.w+2.){
        vec4 g=plank(at,broke?(second?-1.:1.):0.,broke?A.z:0.,A.w,L.w,uDo.z);
        f=second?lay(g,f.rgb,f.a):g;
      }
    }
    if(!second) continue;
    // The one before it keeps the light off.
    if(o.a<.01) {
      vec2 n=s.p-uDeep.zw*(A.y-1.)-vec2(0,bent);
      if(A.y>.5) f.rgb*=mix(.35,1.,smoothstep(0.,abs(uDeep.w-uDeep.y)+3.,uWood.y+uDeep.y-n.y));
    }
    o=lay(f,o.rgb,o.a);
  }
  // The hand tears up the grain: raw, pale fibres; charred letters only lose their skin.
  if(s.press<-.04){
    float fibre=noise(vec2(s.p.x/(15.*K),s.p.y/(1.9*K))),wide=noise(vec2(s.p.x/(34.*K),s.p.y/(4.6*K)));
    float m=smoothstep(.16,.5,-s.press/2.4+(fibre-.5)*.5+(wide-.5)*.6);
    vec3 raw=mix(${lin("#fbe9c4")},${lin("#c88a48")},smoothstep(.45,.9,fibre))*(.75+.5*wide)*facing(s.p.x)*1.25;
    raw*=clamp(1.-s.slope.y*1.1,.45,1.5);
    o.rgb=mix(o.rgb,mix(raw,vec3(.05,.033,.024),mark(s.p)*.93),m);
  }
  if(!put) o=lay(air,o.rgb,o.a);
  // Out of the page's dark at the left, and dark behind the texts.
  o.rgb*=mix(.4,1.,smoothstep(-30.,190.*K,s.p.x));
  o.rgb*=mix(.16,1.,smoothstep(0.,uPhone>.5?12.:18.,s.text+step(uWood.y,s.p.y)*step(s.p.y,uWood.w)*6.));
  // Just within their outline, so the hair that joins them does not show.
  o.a*=smoothstep(-2.6,-.4,s.people);
  o.a*=smoothstep(uSize.y,uSize.y-46.,s.p.y);
  if(uDo.z>.001&&o.a<.997){vec4 d=day(s.p,s.people);o=lay(vec4(d.rgb,d.a*uDo.z),o.rgb,o.a);}
  // A soft shadow, where the still is bright behind them.
  float box=max(s.p.x-uWood.z-uDeep.z*5.,max(uWood.y+uDeep.w*6.-s.p.y,s.p.y-uWood.w));
  float shade=.42*smoothstep(34.,0.,box)*(1.-uDo.z);
  // And one wide soft one behind the texts, where they reach into the light.
  if(uPhone<.5) shade=max(shade,.68*smoothstep(170.+(uStillAt.x<300.?120.*uDo.z:0.),10.,s.text));
  shade*=smoothstep(0.,44.,s.people);
  o=lay(vec4(.028,.011,.004,shade),o.rgb,o.a);
  return o;
}`.replace("noise(d2(q,seed))", "noise(q/K*.7+seed)");
