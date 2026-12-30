import { MOST_BEADS, STRAY } from "./beads";
import { TONGUES } from "./edge";
import { PULL } from "./quicksilver";

/**
 * One metal: a pool that lies on the dark side like a mirror, and the title standing in it, thick and round, still wet.
 * At rest the letters are heavy chrome with calm lights; only where they are moved do the lights run as on something wet.
 * uPool: waterline, right edge there, right edge at the lower end, lower end. uEnd: left end, corner, far shore behind the letters.
 */
export const MATERIAL = `
/** Runs two bodies of metal together: x distance, yz its slope, w how thick they are. */
vec4 join(vec4 a,vec4 b,float k){float h=clamp(.5+.5*(b.x-a.x)/k,0.,1.);vec4 r=mix(b,a,h);r.x-=k*h*(1.-h);return r;}

/** What stands round the metal: the still's cold smoke, two cold windows, its red from the right, and a dark floor. */
vec3 around(vec3 r){
  float up=-r.y;
  vec3 c=mix(vec3(.02,.055,.085),vec3(.1,.3,.42),smoothstep(-.1,.95,up));
  float a=(r.x+.52)/.2,b=(up-.28)/.5,d=(up-.74)/.13,e=(r.x-.05)/.75;
  c+=vec3(.62,.93,1.08)*(1.25*exp(-a*a-b*b)+1.25*exp(-d*d-e*e));
  // Full face: bright steel, so that a letter is a letter from far away.
  c+=vec3(.46,.66,.76)*exp(-dot(r.xy,r.xy)*3.);
  // The dark floor begins with a hard line just under the middle.
  c*=mix(1.,.2,smoothstep(-.18,-.32,up)*smoothstep(-.98,-.55,up));
  float f=(r.x-.7)/.27,g=(up+.22)/.5,h=(up+.86)/.13;
  c+=vec3(1.,.14,.07)*1.1*exp(-f*f-g*g)+vec3(.95,.3,.12)*.5*exp(-h*h-(r.x-.3)*(r.x-.3)*2.2);
  return c;
}
/** The metal itself, from how deep inside it one is. */
vec3 chrome(vec4 m,vec2 wobble){
  float t=clamp(-m.x/m.w,0.,1.),u=1.-t;
  vec2 g=m.yz*u/sqrt(max(.1,1.-u*u));
  vec3 n=normalize(vec3(g*.95+wobble,1.));
  vec3 c=around(vec3(2.*n.z*n.xy,2.*n.z*n.z-1.));
  return c*mix(.55,1.,smoothstep(0.,.22,t));
}

/** How much of the logo's own white letter is at q; its red outline is 0. */
float white(vec2 q){vec2 u=clamp((q-uInk.xy)/uInk.zw,0.,1.);return textureLod(uLogo,u,max(0.,log2(float(textureSize(uLogo,0).x)/(uInk.z*uView.z)))).g;}

/** The title at rest: flat heavy faces, light above and dark below in both lines, a bevel round each; the logo's red outline is the dark groove between them, red where the still's light comes from. */
vec3 heavy(vec4 m,vec2 q,vec2 push,vec2 wobble){
  float k=uK,v=(q.y-uInk.y)/uInk.w,row=v<.505?v/.49:v<.625?(v-.515)/.1:(v-.635)/.365;
  vec2 at=q-push,e=vec2(1.35*k,0.);
  float w=white(at),r=white(at+e.xy),l=white(at-e.xy),d=white(at+e.yx),u=white(at-e.yx);
  float face=smoothstep(.3,.72,w);
  vec2 g=vec2(l-r,u-d);
  vec3 n=normalize(vec3(g*1.15,1.));
  float line=.56+wobble.x*.22,low=smoothstep(line-.09,line+.09,row);
  vec3 c=mix(mix(vec3(.42,.62,.74),vec3(.84,.96,1.),smoothstep(0.,1.,row/line)),mix(vec3(.035,.085,.125),vec3(.33,.5,.59),smoothstep(line+.04,1.03,row)),low);
  float top=max(0.,-n.y),bottom=max(0.,n.y),right=max(0.,n.x),left=max(0.,-n.x);
  c*=1.-.45*bottom-.3*right;
  c+=vec3(.86,1.,1.06)*(pow(top,1.4)*.8+left*.16+bottom*bottom*.3*low)+vec3(1.1,.13,.06)*pow(right,1.6)*.7;
  vec3 groove=vec3(.008,.018,.028)+vec3(.95,.075,.03)*pow(max(0.,dot(normalize(m.yz+vec2(1e-4,0.)),vec2(.94,.34))),2.)*.75;
  return mix(groove,c,face);
}

/** The standing metal at q, above the waterline. */
vec4 standing(vec2 q){
  float k=uK;
  vec4 f=uFieldAt.y>.5?fieldAt(q):vec4(0);
  vec2 at=q-f.zw*${PULL.toFixed(1)}*max(k,.72);
  // Going down: every column at its own pace, broad and heavy.
  float m=clamp(uMelt*1.6-.6*noise(vec2(q.x/(52.*k),3.)),0.,1.);
  m=m*m*(3.-2.*m);
  float tall=max(.05,1.-m);
  at.y=uPool.x-(uPool.x-at.y)/tall-(1.-uRise)*uInk.w*1.3;
  // Eight readings: the small logo's steps along its slants would else show as scales. The softer, the more liquid.
  float grain=mix(1.5,2.5,clamp(uMelt*4.+(1.-uRise)*3.+length(f.zw)*2.,0.,1.));
  vec2 e=vec2(grain*k,0.),w=vec2(.76,-.76)*grain*k;
  float a=inkAt(at+e.xy),b=inkAt(at-e.xy),c=inkAt(at+e.yx),d=inkAt(at-e.yx);
  float a1=inkAt(at+w.xx),b1=inkAt(at-w.xx),c1=inkAt(at+w.yx),d1=inkAt(at-w.yx);
  vec2 g=vec2(a-b+(a1+d1-b1-c1)*.76,(c-d+(a1+c1-b1-d1)*.76)/tall)/(5.04*grain*k);
  a=(a+b+c+d+a1+b1+c1+d1)*.5;
  float steep=max(1.,length(g));
  vec2 o=(q-uGather.xy)/uGather.z;
  float fat=uGather.w*exp(-dot(o,o));
  vec4 r=vec4(a*.25/steep-(.3+f.x*.62)*k-(fat*13.+(26.*m*(1.-m)+9.*m)+7.*(1.-uRise))*k,g/steep,(7.5+fat*13.+20.*m*(1.-.6*m))*k);
  // The metal climbs from the pool to the letters' feet.
  float foot=max(uPool.x-q.y,max(q.x-uPool.y+16.*k,uEnd.x+16.*k-q.x)*.6);
  return join(r,vec4(foot,0.,-1.,7.5*k),(9.+26.*m)*k);
}
/** Colour of the standing metal: at rest heavy, in movement liquid. */
vec3 title(vec4 m,vec2 q,vec2 wobble){
  vec4 f=uFieldAt.y>.5?fieldAt(q):vec4(0);
  vec2 o=(q-uGather.xy)/uGather.z;
  float wet=clamp(uMelt*4.+(1.-uRise)*3.+uGather.w*exp(-dot(o,o))*2.+length(f.zw)*2.2+abs(f.x)*.05,0.,1.);
  return mix(heavy(m,q,f.zw*${PULL.toFixed(1)}*max(uK,.72),wobble),chrome(m,wobble),max(wet,smoothstep(uPool.x-5.*uK,uPool.x,q.y)*.7));
}

/** Where the pool ends on the right at this height: tongues of it creep out towards the still. */
float edgeAt(float y){
  float d=y-uPool.x,k=uK,e=mix(uPool.y,uPool.z,pow(clamp(d/max(1.,uPool.w-uPool.x),0.,1.),1.25));
  e+=12.*sin(y/(47.*k)+1.6)*k*clamp(d/(40.*k),0.,1.);
  for(int i=ZERO;i<${TONGUES};i++){float v=(y-uTongues[i].x)/uTongues[i].z;v*=v; e+=uTongues[i].y*exp(-v*v*.8);}
  return e;
}
/** The pool and the beads that lie before it, as one body: x how far to its edge, y how broad its lip is there. */
vec2 body(vec2 p){
  float k=uK,deep=max(0.,p.y-uPool.x),shore=uEnd.z+(noise(vec2(p.x/(70.*k),2.))-.5)*7.*k;
  vec2 from=max(vec2(uEnd.x-p.x,shore-p.y),vec2(p.x-edgeAt(p.y),p.y-uPool.w));
  float round_=uEnd.y,r=length(max(from+round_,0.))+min(max(from.x,from.y)+round_,0.)-round_;
  float w=mix(3.,26.,smoothstep(0.,120.*k,deep))*k;
  for(int i=ZERO;i<${STRAY};i++){
    vec4 b=uBeads[i];
    if(b.z<.3||b.w-b.y>b.z)continue;
    float l=length((p-b.xy)*vec2(1.,1.3))-b.z,h=clamp(.5+.5*(r-l)/(9.*k),0.,1.);
    r=mix(r,l,h)-9.*k*h*(1.-h); w=mix(w,b.z*1.25,h);
  }
  return vec2(r,w);
}
/** The drops: beads.xy, size, the pool under them; \`below\` 1 = their picture in the pool. */
vec4 drops(vec2 p,float below){
  vec4 r=vec4(1e3,0.,0.,1.);
  for(int i=ZERO;i<${MOST_BEADS + STRAY};i++){
    vec4 b=uBeads[i];
    if(b.z<.3||(i<${STRAY}&&b.w-b.y<=b.z))continue;
    float low=clamp((b.w-b.y)/b.z,.62,1.);
    vec2 o=p-vec2(b.x,mix(b.y,2.*b.w-b.y,below));
    o.y/=low;
    float l=max(length(o),.01);
    r=join(r,vec4((l-b.z)*mix(low,1.,.6),o/l,b.z),6.*uK);
  }
  return r;
}
/** The smoke behind it all: the still's own, going on to the left of where the still begins. */
vec3 smoke(vec2 p){
  float left=uStillAt.x,wide=uStillAt.z*.19,x=(p.x-left)/wide;
  float back=x<0.?abs(mod(x+1.,2.)-1.):x;
  float far=smoothstep(.55,-1.2,x);
  vec3 c=still(vec2(left+back*wide,clamp(p.y,uStillAt.y+4.,uStillAt.y+uStillAt.w-4.)),mix(2.,34.,far));
  float drift=noise(p/vec2(230.,120.)+3.)*.55+noise((p+vec2(0.,30.*noise(p/90.)))/vec2(84.,46.)+9.)*.45;
  return c*mix(1.,.05+.75*drift*drift*drift,far);
}

vec4 material(Surface s){
  float k=uK;
  vec2 p=s.p;
  vec4 big=relief(p*vec2(1.,1.9)+17.,900.*max(.7,k));
  vec2 q=p/(58.*k)+vec2(uFlow*.5,uFlow*.2);
  // The lights wander in it as in something that is not quite firm.
  vec2 wobble=(vec2(noise(q+11.),noise(q+vec2(37.,5.)))-.5)*.85+(vec2(noise(q*2.6+3.),noise(q*2.6+19.))-.5)*.3;
  float room=smoothstep(3.,16.,s.people);

  // The smoke goes on behind the title.
  float haze=uSide>1.?smoothstep(uSide+40.,uSide-150.,p.x):0.;
  vec3 c=smoke(p)*.9; float a=haze*.96*room;

  // The pool.
  vec2 bo=body(p),gr=vec2(body(p+vec2(1.2,0.)).x-bo.x,body(p+vec2(0.,1.2)).x-bo.x)/1.2;
  float steep=max(length(gr),.4),rim=bo.x/steep; vec2 out_=gr/steep;
  float pool=inside(rim)*room;
  bool wet=p.y>uPool.x;
  float quiet=smoothstep(120.*max(.6,k),6.,s.text);
  if(pool>0.){
    float deep=max(0.,p.y-uPool.x);
    // Flat, but never quite: long low swells that lie across, narrower far away.
    float along_=deep/(k*(1.+deep/(90.*k)));
    vec2 rip=vec2(noise(vec2(p.x/(120.*k)+uFlow*.3,along_/9.)),noise(vec2(p.x/(64.*k)-uFlow*.4,along_/5.+7.)))-.5;
    vec2 slope=s.slope+rip*vec2(.05,.12);
    // A thick lip, as mercury has it: it rises steeply from the ground, is round on top and sinks slowly to the level behind.
    float w=bo.y,u=clamp(-rim/w,0.,1.),lean=(u<.42?1.-u/.42:-.4*sin(3.1416*(u-.42)/.58))*.95;
    vec2 up=out_*lean/sqrt(max(.1,1.-lean*lean));
    float lip=1.-smoothstep(.8,1.,u);
    vec2 m=vec2(p.x,2.*uPool.x-p.y)+slope*vec2(1.,1.4)*(16.*k+deep*.55)-up*vec2(20.,30.)*k;
    m.y=min(m.y,uPool.x-1.);
    vec3 there=smoke(m)*.42+vec3(.002,.006,.01);
    // A cold window far behind lies in it as a long streak.
    float lane=(m.x-uLane-26.*k*rip.x)/(7.*k+deep*.06),side=(m.x-uLane+74.*k+deep*.3)/(3.*k+deep*.03);
    there+=vec3(.42,.74,.86)*(exp(-lane*lane)*.36+exp(-side*side)*.17)*uSideOn*smoothstep(0.,30.*k,deep)*(.75+1.7*rip.y);
    vec4 l=standing(m);
    float seen=inside(l.x);
    // The title lies in it dark and only close to its feet: never behind the texts.
    float close_=1.-clamp(deep/min(36.,44.*k),0.,1.);
    if(l.x<2.)there=mix(there,title(l,m,wobble)*.4,seen*close_*close_);
    vec3 n=normalize(vec3(slope*1.7,1.));
    float tilt=smoothstep(.12,.9,length(slope*1.5));
    there=mix(there,around(vec3(2.*n.z*n.xy,2.*n.z*n.z-1.)),tilt*.85);
    vec3 nl=normalize(vec3(up*.9+wobble*.22+slope,1.));
    vec3 edge_=around(vec3(2.*nl.z*nl.xy,2.*nl.z*nl.z-1.))*mix(.35,1.,smoothstep(0.,.14,u))+vec3(.6,.8,.88)*.5*exp(-pow((u-.46)/.12,2.));
    there=mix(there,edge_,lip*mix(.55,1.,smoothstep(0.,40.*k,deep)));
    there*=mix(1.,.24,quiet*(1.-.5*lip))*mix(1.,.62,uPhone);
    c=mix(c*a,there,pool)/max(max(a,pool),1e-3); a=max(a,pool);
  } else {
    float under=.6*room*exp(-max(rim,0.)/(9.*k))*smoothstep(0.,20.*k,p.y-uPool.x);
    c=c*a*(1.-under)/max(a+under-a*under,1e-3); a=a+under-a*under;
  }

  // The title.
  if(!wet&&s.ink<60.*k+400.*step(.001,uMelt+1.-uRise)){
    vec4 l=standing(p);
    float m=inside(l.x);
    // It keeps the light of the smoke off what is behind it.
    c*=1.-.62*exp(-max(l.x,0.)/(13.*k));
    if(l.x<1.){c=mix(c*a,title(l,p,wobble),m)/max(max(a,m),1e-3);a=max(a,m);}
  }

  // The drops, and their pictures in the pool.
  if(uLoose>0.){
    vec4 b=drops(p,0.);
    if(wet&&pool>0.){
      vec4 r=drops(p,1.);
      c=mix(c,chrome(r,wobble)*.42,inside(r.x)*pool);
      c*=1.-.6*exp(-max(b.x,0.)/(4.*k))*pool;
    }
    float m=inside(b.x)*max(smoothstep(0.,8.,s.people),smoothstep(uInk.y-30.*k,uInk.y,p.y)*step(uSide,.5));
    if(m>0.){c=mix(c*a,chrome(b,wobble*.5),m)/max(max(a,m),1e-3);a=max(a,m);}
  }
  c*=1.-.75*smoothstep(uSize.y-60.,uSize.y,p.y)*(1.-uPhone);
  return vec4(c,a);
}`;
