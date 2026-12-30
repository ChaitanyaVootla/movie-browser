/** One Piece: old canvas with the sun behind it, rope, wood and straw before a teal sea (GLSL). */
export const UNIFORMS = {
  // From where to where the still takes over; the sail's width and length.
  uLand: "vec2", uCloth: "vec2",
  // Css px a unit, how much the sea shines, the light behind the cloth: x, y.
  uUnit: "float", uSea: "float", uGlow: "vec2",
  // The hat for its shadow on the cloth: middle of the brim and its radius, the way its crown points.
  uHat: "vec4", uHatWay: "vec3",
} as const;

export const ROOM = `
float tri(float t,float f){return f-abs(mod(t,2.*f)-f);}
vec4 room(vec2 p){
  vec2 g=texture(uRoom,p/uSize).rg; float k=uUnit;
  // The still's own painted ground goes on to the left (on a phone: down).
  float f=uStillAt.z*.12; vec2 far=vec2(uStillAt.x+tri(p.x-uStillAt.x,f),p.y);
  float on=smoothstep(uLand.x,uLand.y,p.x),a=1.-smoothstep(uLand.y+20.,uLand.y+240.,p.x);
  if(uPhone>.5){on=1.-smoothstep(uLand.x,uLand.y,p.y);a=smoothstep(uLand.x-30.,uLand.y-14.,p.y);far=vec2(uStillAt.x+tri(p.x*.4,f),uStillAt.y+uStillAt.w*(.25+.5*tri(p.y/uSize.y,.5)));}
  vec4 big=relief(p,620.),mid=relief(p+70.,210.),fine=relief(p*vec2(1.,1.2)+31.,64.);
  vec3 plain=still(far,26.);
  vec3 ground=plain*(1.+.34*big.x+.24*mid.x+.13*fine.x)*vec3(.92,1.,1.03);
  // The open sea: two swells run through each other, the light lies on it.
  vec4 w1=relief(p*vec2(.55,1.5)+vec2(uTime*21.,uTime*13.),250.),w2=relief(p*vec2(.7,1.9)+vec2(-uTime*17.,uTime*8.),130.),w3=relief(p*vec2(.8,2.1)+vec2(uTime*9.,-uTime*15.),58.);
  float swell=w1.x*.7+w2.x*.5+w3.x*.25;
  vec2 q=(p-uGlow)/vec2(300.,170.)/k; float path=exp(-dot(q,q));
  float glint=smoothstep(.42,.95,swell+.25*w3.x);
  vec3 sea=ground*(.75+.55*swell)+path*(vec3(.12,.30,.30)*(1.+swell)+vec3(1.15,.98,.66)*glint)+vec3(.10,.22,.22)*glint;
  ground=mix(ground,sea,uSea*(1.-on));
  vec3 c=mix(ground,still(p,.5),on);
  float sh=shadeOn(p); c*=1.-.62*sh*smoothstep(0.,24.,g.y);
  // Deep water under the texts.
  float deep=mix(.17,1.,smoothstep(-10.,150.,g.x));
  c*=mix(deep,1.,on*(1.-uPhone)*smoothstep(0.,60.,g.x));
  c*=mix(1.,.8,smoothstep(uSize.x*.2,0.,p.x)*(1.-uPhone));
  // The title is there too when the sail is gone.
  float under=logoAt(p-vec2(5.,8.)*k,6.).a; c*=1.-.5*under*uSea;
  vec4 l=logoAt(p,.7); c=mix(c,l.rgb/max(l.a,.01),l.a*smoothstep(0.,.3,uSea));
  return vec4(c,a);
}`;

export const SKIN = `
float line(float d,float w,float px){return smoothstep(w+px*.7,max(0.,w-px*.7),abs(d));}
/** A patch: how much of it (x), its stitches (y). */
vec2 patchAt(vec2 c,vec2 at,vec2 half_,float turn,float px){
  vec2 d=c-at; d=vec2(d.x*cos(turn)+d.y*sin(turn),-d.x*sin(turn)+d.y*cos(turn));
  vec2 e=abs(d)-half_; float box=max(e.x,e.y);
  float along=e.x>e.y?d.y:d.x;
  return vec2(smoothstep(px,-px,box),line(box+3.2,.75,px)*smoothstep(.25,.4,abs(fract(along/6.5)-.5)));
}
vec4 skin(vec3 at,vec3 n,vec2 look,vec2 uv){
  vec3 v=normalize(vec3(uEye.xy-at.xy,uEye.z-at.z));
  float back=step(dot(n,v),0.); n=mix(n,-n,back);
  float k=uUnit; vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;
  vec2 c2=look*uCloth/k; float px=max(length(dFdx(c2)),length(dFdy(c2)));
  float pr=max(length(dFdx(uv)),length(dFdy(uv)));
  vec4 big=relief(c2+13.,360.),mid=relief(c2+140.,118.),fine=relief(c2*vec2(1.,1.3),37.);
  vec4 l=logoAt(uv,max(.7,pr));
  float open=litAt(at+n*(look.x<1.5?15.:4.)*uUnit);
  vec3 h=normalize(uSun+v);
  vec3 sky=vec3(.36,.60,.70); vec3 col=vec3(0.);
  float kind=look.x;
  if(kind<1.5){
    // The hat lies on the cloth: its shadow, dark and sharp where they touch, soft where it stands off.
    vec3 hd=(at-uHat.xyz)/uHat.w; float hs=-dot(hd,uHatWay),ht=max(0.,hs)/max(.25,dot(uSun,uHatWay));
    float hr=length(hd+uSun*ht),touch=smoothstep(1.3,.92,length(hd+uHatWay*hs-uSun*.10))*exp(-max(0.,hs)*3.2);
    float hat=smoothstep(-.1,.02,hs)*max(smoothstep(1.05+.55*ht,.98-.5*ht,hr)*exp(-ht*.55),touch);
    open=min(open,1.-.9*hat);
    // Canvas: strips sewn together, a band for reefing, patches, what the salt left.
    n=normalize(n+vec3(mid.yz*1.1+fine.yz*.5,0.));
    float strip=78.; float sx=(fract(c2.x/strip+.5)-.5)*strip;
    float seam=line(sx,3.6,px),stitch=(line(sx-3.6,.6,px)+line(sx+3.6,.6,px))*smoothstep(.2,.35,abs(fract(c2.y/5.)-.5));
    float reef=c2.y-66.; float band=line(reef,7.5,px); stitch+=(line(reef-6.6,.6,px)+line(reef+6.6,.6,px))*smoothstep(.2,.35,abs(fract(c2.x/5.)-.5));
    float rx=(fract(c2.x/39.)-.5)*39.,id=floor(c2.x/39.);
    float hole=smoothstep(2.6+px,2.6-px,length(vec2(rx,reef)));
    float bend=(hash(vec2(id,3.))-.5)*9.*par(clamp(reef/24.,0.,1.));
    float cord=line(rx-bend,1.25,px)*step(0.,reef)*smoothstep(25.+3.*hash(vec2(id,9.)),24.+3.*hash(vec2(id,9.)),reef);
    float cordShade=line(rx-bend-3.,2.4,px*2.)*step(0.,reef-2.)*smoothstep(28.,24.,reef);
    vec2 pa=patchAt(c2,vec2(uCloth.x/k*.945,uCloth.y/k*.62),vec2(17.,30.),.09,px);
    vec2 pb=patchAt(c2,vec2(uCloth.x/k*.255,33.),vec2(31.,17.),-.07,px);
    vec2 pc=patchAt(c2,vec2(uCloth.x/k*.052,uCloth.y/k*.40),vec2(15.,24.),-.12,px);
    vec2 pd=patchAt(c2,vec2(uCloth.x/k*.70,uCloth.y/k*.955),vec2(36.,13.),.03,px);
    float patch_=max(max(pa.x,pb.x),max(pc.x,pd.x)); stitch=max(stitch*(1.-patch_),max(max(pa.y,pb.y),max(pc.y,pd.y)));
    float hem=max(smoothstep(12.,10.,min(c2.y,uCloth.y/k-c2.y)),smoothstep(9.,7.,min(c2.x,uCloth.x/k-c2.x)));
    float thick=clamp(seam*.55+band*.6+patch_*.75+hem*.55,0.,1.2);
    float weave=(sin(c2.x*3.1)*sin(c2.y*3.1)*.5+.5)*smoothstep(1.3,.4,px);
    // Salt: pale rims where a wave has dried.
    float tide=big.x+.35*mid.x+(c2.y/(uCloth.y/k)-.5)*.5;
    float rimA=smoothstep(.05,.0,abs(tide-.18))*.9+smoothstep(.035,.0,abs(tide+.22))*.5;
    float wet=smoothstep(.1,.34,tide);
    vec3 cloth=mix(vec3(.72,.575,.385),vec3(.60,.445,.27),wet*.75)*(.93+.12*weave+.10*fine.x+.10*mid.x);
    cloth=mix(cloth,vec3(.88,.80,.66),rimA*.42);
    cloth=mix(cloth,vec3(.50,.40,.29)*(1.+.2*fine.x),pa.x*.75); cloth=mix(cloth,vec3(.80,.66,.45),pb.x*.7);
    cloth=mix(cloth,vec3(.50,.36,.22)*(1.+.2*fine.x),pc.x*.7); cloth=mix(cloth,vec3(.58,.36,.22),pd.x*.6);
    // The sun stands behind it: it comes through where the cloth is thin and turned to it.
    float nl=max(0.,dot(n,uSun));
    vec3 behind=normalize(vec3(.30,.50,.80)); float thru=pow(max(0.,dot(n,behind)),2.2);
    vec2 q=(p-uGlow)/vec2(330.,210.)/k; float halo=exp(-dot(q,q));
    thru*=(.42+.95*halo)*(1.-.62*min(1.,thick))*(1.-.25*weave);
    vec3 warm=vec3(1.,.70,.33);
    float worn=smoothstep(.55,.9,fine.x*.6+mid.x*.7+.1);
    vec3 paint=l.rgb/max(l.a,.01)*(1.12+.1*weave)*(1.+.06*mid.x);
    float painted=l.a*(1.-.30*worn)*(1.-.62*back);
    float fold=smoothstep(.3,.98,nl); vec3 lit_=sky*.27+vec3(1.,.93,.80)*fold*(.25+.75*open)*.80;
    col=mix(cloth,paint,painted)*lit_;
    col+=mix(cloth*warm*1.35,paint*vec3(1.,.95,.84)*.6,painted)*thru;
    col*=1.-.42*stitch*(1.-painted*.6); col*=1.-.22*(seam+band)*(1.-painted)*smoothstep(0.,1.,thru+.3);
    col=mix(col,vec3(.05,.035,.02),hole*.85); col*=1.-.38*cordShade*(1.-cord);
    col=mix(col,vec3(.60,.46,.28)*(lit_+.3*thru)*(.8+.3*sin(reef*2.2+rx*2.)),cord);
    // It is darker close under the yard and where it hangs over itself.
    col*=mix(.55,1.,smoothstep(0.,26.,c2.y))*mix(.72,1.,open);
    col+=vec3(1.,.85,.6)*pow(max(0.,dot(n,h)),18.)*.05*open;
    if(back>.5) col*=.86;
    col*=1.-.66*hat;
    // Blown over the words it is in the shade.
    col*=mix(.2,1.,smoothstep(-1.,9.,texture(uRoom,p/uSize).r));
  } else {
    float nl=max(0.,dot(n,uSun))*(.2+.8*open),rim=pow(1.-max(0.,dot(n,v)),2.);
    vec3 light=sky*.30+vec3(1.,.92,.78)*nl*1.05;
    if(kind<2.5){
      float s=sin(uv.x*1.35/k+uv.y*6.283*2.); float groove=smoothstep(-1.,.1,s);
      col=vec3(.46,.315,.165)*(.5+.5*groove)*(.85+.3*hash(floor(uv*vec2(1.,14.))))*light*1.15;
      // It keeps in the dark behind words.
      col*=mix(.38,1.,smoothstep(-6.,40.,texture(uRoom,p/uSize).r));
    } else if(kind<3.5){
      vec4 grain=relief(vec2(uv.x*.25,uv.y*46.)/1.,42.),old=relief(vec2(uv.x,uv.y*60.),130.);
      vec3 wood=mix(vec3(.135,.075,.036),vec3(.30,.19,.105),.5+.6*grain.x)*(.8+.4*old.x);
      // Lashings: turns of rope that hold the sail.
      float t=(fract((at.x-uGlow.x)/(uCloth.x/12.)+.5)-.5)*uCloth.x/12./k;
      float lash=smoothstep(7.4,6.4,abs(t)),turn=.55+.45*sin(t*2.5+uv.y*3.);
      col=mix(wood,vec3(.52,.37,.20)*turn,lash)*light;
      col*=1.-.4*smoothstep(12.,7.5,abs(t))*(1.-lash);
    } else {
      // Straw: a flat plait sewn round and round.
      float r=uv.x,s=look.y; float ring=fract(r*15.),way=uv.y*r*34.;
      float plait=.5+.5*sin(way+floor(r*15.)*2.1+(ring-.5)*5.);
      vec3 straw=mix(vec3(.52,.31,.075),vec3(.93,.70,.29),plait*.75+.25*noise(vec2(way*.7,r*40.)));
      straw*=.62+.38*smoothstep(0.,.22,ring)*smoothstep(1.,.8,ring);
      float ribbon=smoothstep(.405,.42,s)*smoothstep(.60,.585,s);
      vec3 red=vec3(.42,.035,.022)*(.85+.25*noise(vec2(uv.y*60.,s*90.)));
      straw=mix(straw,red,ribbon);
      col=straw*light*1.12+straw*vec3(1.,.75,.4)*.32*pow(max(0.,dot(n,normalize(vec3(.1,.5,.8)))),2.)*(1.-ribbon);
      col+=vec3(1.,.9,.6)*pow(max(0.,dot(n,h)),30.)*.10*open;
      if(back>.5) col*=.55;
    }
    col+=vec3(.6,.75,.8)*rim*.05;
  }
  return vec4(col,1.);
}`;

/** Spray. */
export const BIT_GLSL = `vec4 bit(vec2 q,vec3 look,vec3 n){float r=length(q);float a=smoothstep(1.,.2,r)*look.z;return vec4(vec3(.82,.95,1.)*a,a*.6);}`;
