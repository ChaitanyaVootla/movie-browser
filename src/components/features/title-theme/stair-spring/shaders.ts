/** Toy Story 2: the child's room that goes on behind the title, and the steel of the spring (GLSL). */
export const UNIFORMS = { uLand: "vec2", uNight: "float", uGlint: "float" } as const;

export const ROOM = `
float star(vec2 p,float r){
  float a=atan(p.x,-p.y)+3.14159265; a=abs(mod(a,1.2566371)-.6283185);
  vec2 q=length(p)*vec2(sin(a),cos(a)); vec2 e=vec2(sin(.6283185),cos(.6283185));
  // Edge from an inner corner to a tip.
  vec2 i=vec2(0.,r*.46),t=e*r; vec2 d=t-i,n=normalize(vec2(-d.y,d.x));
  return dot(q-i,n);
}
vec4 room(vec2 p){
  vec2 g=texture(uRoom,p/uSize).rg;
  float edge=uPhone>.5?uStillAt.y+uStillAt.w:uSize.y*.745;
  // Wallpaper: the colour of the still's own wall, stars where they were stuck.
  vec3 paper=still(uStillAt.xy+vec2(.085,.10+.05*p.y/uSize.y)*uStillAt.zw,uStillAt.z*.06);
  paper=mix(paper,vec3(.045,.135,.17),.45);
  vec4 big=relief(p,520.),fine=relief(p+90.,130.);
  vec3 wall=paper*(1.+.12*fine.x+.16*big.x);
  vec2 cell=vec2(118.,104.),id=floor((p+vec2(0.,40.))/cell); vec2 at=(p+vec2(0.,40.))-(id+.5)*cell;
  at-=(vec2(hash(id),hash(id+7.3))-.5)*cell*.38; float turn=hash(id+3.1)*6.28; at=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*at;
  float d=star(at,mix(9.,15.,hash(id+1.7))),st=smoothstep(1.6,-1.6,d)*step(.22,hash(id+5.));
  float wake=smoothstep(0.,1.,uNight*2.2-hash(id+9.)*1.1);
  // Late sun through the window: four panes, leaning, on the wall behind the title.
  vec2 w=vec2(p.x-uInk.x-uInk.z*.70+(p.y-uInk.y)*.42,p.y-uInk.y+uInk.w*.1+(p.x-uInk.x-uInk.z*.6)*.10);
  vec2 half_=vec2(uInk.z*.34,max(uInk.w*1.12,uSize.y*.24)); float soft=uPhone>.5?7.:13.;
  vec2 b=smoothstep(vec2(soft),vec2(-soft),abs(w)-half_)*smoothstep(vec2(3.),vec2(3.+soft*1.3),abs(w));
  float sun=b.x*b.y;
  float day=1.-uNight*.88;
  // The floor: boards that lie across, shiny.
  float down=max(0.,p.y-edge),far=1./(1.+down*.0052);
  float row=(1.-far)*13.; float rid=floor(row),rf=fract(row);
  float along=(p.x-uSize.x*.35)*far*.0042+hash(vec2(rid,2.))*3.; float bid=floor(along);
  vec3 wood=mix(vec3(.17,.075,.030),vec3(.30,.145,.058),hash(vec2(rid,bid)))*(.75+.5*noise(vec2(along*34.,row*9.+bid*7.)));
  wood*=1.-.6*max(smoothstep(.10,.0,min(rf,1.-rf)*2.),smoothstep(.012,.0,abs(fract(along)-.5+.49)*1.));
  wood+=wall*.35*exp(-down*.02)+vec3(.30,.15,.055)*.35*exp(-par((p.x-uInk.x-uInk.z*.55-down*.6)/(uInk.z*.45)))*day;
  // The wall's shadow falls from 60 px before it.
  float sh=shadeOn(p+uSun.xy/uSun.z*60.),on=shadeOn(p);
  // The letters' own shadow, fading out beyond the picture's edge.
  vec2 lu=(p-vec2(9.,13.)-uInk.xy)/uInk.zw,lo_=max(max(-lu,lu-1.),0.)*uInk.zw;
  float under=textureLod(uLogo,clamp(lu,0.,1.),log2(10.*float(textureSize(uLogo,0).x)/uInk.z)).a*smoothstep(15.,0.,length(lo_));
  wall*=.20+.38*day; wall+=(paper*vec3(2.6,1.3,.5)+vec3(.29,.125,.022)*(1.+.25*fine.x))*sun*day*(1.-.88*sh)*(1.-.75*under);
  wall*=(1.-.55*sh)*(1.-.5*under);
  wall=mix(wall,wall*.55+vec3(.42,.31,.055)*(.30+.7*sun)*mix(1.,.55,sh),st*.8*day);
  float halo=exp(-length(at)*.055)*smoothstep(31.,6.,length(at))*step(.22,hash(id+5.));
  wall+=(vec3(.75,1.,.30)*st*.85+vec3(.30,.50,.10)*halo*.8)*wake*(1.-.4*sh);
  vec3 c=mix(wall,wood*(.32+.25*day),smoothstep(-1.,1.,p.y-edge));
  c*=1.-.45*exp(-abs(p.y-edge)*.09);
  // Quiet and dark where the words are.
  c*=mix(.34,1.,smoothstep(0.,95.,g.x))*mix(.72,1.,smoothstep(-40.,uInk.x+uInk.z*.5,p.x));
  // Over into the picture itself.
  float left=uPhone>.5?smoothstep(uLand.x,uLand.y,p.y):1.-smoothstep(uLand.x,uLand.y,p.x);
  float a=left;
  vec4 l=logoAt(p,.7);
  if(l.a>.003){
    // The letters are thick painted board: a lit upper edge, a dark lower one.
    float up=logoAt(p+vec2(-1.2,-1.6),1.).a,lo=logoAt(p+vec2(1.2,1.8),1.).a;
    vec3 ink=l.rgb/max(l.a,.01)*(.92+.22*sun*day)*mix(1.,.80,uNight);
    ink=ink*(1.+.55*(1.-up)-.45*(1.-lo))+vec3(.05)*(1.-up);
    ink*=1.-.62*on;
    c=mix(c,ink,l.a); a=max(a,l.a);
  }
  return vec4(c,a);
}`;

export const SKIN = `
/** The room as steel sees it. */
vec3 around(vec3 R){
  float el=-R.y,az=atan(R.x,R.z+1e-3);
  vec3 c=mix(vec3(.24,.105,.04),vec3(.055,.15,.19),smoothstep(-.12,.12,el));
  c=mix(c,vec3(.42,.46,.46),smoothstep(.45,.95,el));
  c+=still(uStillAt.xy+vec2(clamp(.45+az*.28,.03,.97),clamp(.52-el*.5,.05,.95))*uStillAt.zw,22.)*.9*smoothstep(-.5,.6,az)*smoothstep(1.,.3,abs(el));
  float w=smoothstep(.42,.30,abs(az+.85))*smoothstep(.40,.28,abs(el-.42));
  c+=vec3(3.6,2.9,1.9)*w*(1.-.8*uNight);
  c*=1.-.62*uNight; c+=vec3(.35,.5,.14)*uNight*pow(noise(vec2(az*7.,el*7.)),3.)*2.;
  return c;
}
vec4 skin(vec3 at,vec3 n,vec2 look,vec2 uv){
  // Behind the letters it is behind the letters.
  if(at.z<-1.&&logoAt(at.xy+(at.xy-uEye.xy)*at.z/(uEye.z-at.z),.5).a>.5) discard;
  vec3 v=normalize(vec3(uEye.xy-at.xy,uEye.z-at.z));
  float nv=dot(n,v); if(nv<0.){n=-n;nv=-nv;}
  vec3 R=2.*nv*n-v;
  float open=litAt(at+n*3.),inside=step(1.5,look.x)*step(look.x,2.5),flat_=step(.5,mod(look.x,2.));
  float sun=max(0.,dot(n,uSun)),spark=pow(max(0.,dot(R,uSun)),38.);
  vec3 steel=vec3(.86,.88,.90);
  vec3 c=around(R)*steel*mix(1.05,.40,inside)*mix(.4,1.,open);
  c+=steel*vec3(.62,.54,.42)*(.02+.20*sun*open)*(1.-.75*uNight);
  c+=vec3(1.,.93,.78)*spark*1.7*open*(1.-.5*uNight);
  // A light that runs along the wire.
  c+=vec3(1.,.95,.75)*pow(max(0.,1.-abs(uv.x-uGlint)*9.),2.)*step(0.,uGlint)*(.35+1.4*nv*nv)*(1.-.6*inside);
  // Lower coils of a pile stand in each other's shade.
  c*=mix(1.,.72,flat_*(1.-open));
  return vec4(c,1.);
}`;

export const BIT_GLSL = `
vec4 bit(vec2 q,vec3 look,vec3 n){
  // A glint: four soft rays, only light.
  vec2 a=abs(q); float r=length(q);
  float s=max(0.,1.-r)*(.0+exp(-a.x*22.)*exp(-a.y*2.6)+exp(-a.y*22.)*exp(-a.x*2.6))+exp(-r*r*26.);
  return vec4(mix(vec3(1.,.95,.8),vec3(.85,1.,.5),look.y)*s*look.z,0.);
}`;
