/**
 * Coloured smoke that rolls out of the still's own green glow. Behind it on the dark side hangs a second London, upside down;
 * where the photo turns to smoke, its own pixels are carried away by the flow. The people are never touched.
 */
export const MATERIAL = `
/** The kit's relief without its sharp grain: x height, yz slope for 1 css px of height. */
vec3 soft(vec2 p,float size,float lod){vec3 t=textureLod(uRelief,p/size,lod).rgb;return vec3((t.r*2.-1.)/1.3,t.gb*2.-1.);}
vec4 smokeAt(vec2 p){return fieldTap(p/uCell-.5);}
/** The false city: the photo's own skyline, hanging from the sky, turned green and violet. */
vec3 falseCity(vec2 p){
  float w=uStillAt.z*.4,x=w-abs(mod((p.x-uCity.x)/uCity.z,2.*w)-w)+uStillAt.z*.004;
  float y=uStillAt.w*.985-(p.y-uCity.y)/uCity.z;
  vec3 c=still(uStillAt.xy+vec2(x,max(y,uStillAt.w*.03)),1.2);
  float g=smoothstep(.05,.46,dot(c,vec3(.3,.5,.2)))*smoothstep(uStillAt.w*.12,uStillAt.w*.4,y);
  return mix(vec3(.022,.44,.21),vec3(.17,.07,.46),smoothstep(uStillAt.w*.6,uStillAt.w*.3,y))*g+vec3(.10,.26,.17)*g*g*g+vec3(.001,.005,.006);
}
vec4 material(Surface s){
  vec4 f=smokeAt(s.p); vec2 D=f.yz; float veil=max(f.w,uAll);
  float person=smoothstep(-5.,3.,s.people);
  // Its fine structure, looked up where this smoke came from.
  vec2 q=s.p+D+vec2(uDrift*7.,uDrift*3.);
  vec3 a=soft(q,640.*uK,uSoft+1.6),b=soft(q*1.06+a.yz*26.*uK+vec2(130.,40.),300.*uK,uSoft+1.),e=soft(q*.97+b.yz*14.*uK+vec2(17.,61.),150.*uK,uSoft+.3);
  // Round heads with soft creases between them.
  vec3 k=vec3(a.x,b.x,e.x),r=sqrt(k*k+.012);
  vec3 heads=1.-r*vec3(1.7,1.8,1.6);
  float h=dot(heads,vec3(.5,.32,.18));
  vec2 g=-(a.yz*k.x/r.x*.5+b.yz*k.y/r.y*.55+e.yz*k.z/r.z*.42);
  float thick=f.x*(1.-.45*uAll)+uFill+f.w*.72*smoothstep(0.,60.,s.people);
  float d=clamp(thick*1.9-(1.-h)*1.15,0.,1.); d=d*d*(3.-2.*d);
  // The green glow at his hand lights it from below right; a violet evening from above left.
  vec2 v=uHandAt.xy-s.p; float far_=length(v)/uHandAt.z;
  vec3 n=normalize(vec3(-g*uBump,.8));
  float key=max(0.,dot(n,normalize(vec3(v/max(length(v),1.),.55)))),top=max(0.,dot(n,normalize(vec3(-.45,-.85,.35))));
  float fall=uGlow/(1.+far_*far_*.62),deep=smoothstep(.15,.95,h);
  vec3 green=mix(vec3(.03,.80,.24),vec3(.42,.12,1.),uHue),violet=mix(vec3(.34,.13,.80),vec3(.05,.72,.34),uHue);
  vec3 c=mix(vec3(.0025,.012,.011),vec3(.012,.045,.04),deep);
  c+=green*fall*(.03+.95*key*key)*(.2+.8*deep)+violet*(.008+.17*top*top)*(.2+.8*deep)*uDusk;
  // Where a hand went through, it glows for a while.
  c+=mix(vec3(.10,1.,.38),vec3(.55,.3,1.),uHue)*f.w*(.09+1.1*smoothstep(.35,.95,h)*(.3+key));
  // Close to the hand it burns through.
  c+=mix(vec3(.25,1.,.45),vec3(.75,.5,1.),uHue)*uGlow*exp(-far_*3.1)*(.35+.9*h*h);

  // What lies behind: the photo (its pixels go with the flow where it dissolves), on the dark side the false city.
  float left=1.-smoothstep(uEdge.x,uEdge.y,s.p.x);
  vec2 from=s.p+D*veil*1.15; from.x=max(from.x,uStillAt.x+2.);
  float strange=smoothstep(2.,26.,textureLod(uRoom,from/uSize,0.).g);
  vec3 photo=mix(still(s.p,mix(0.,26.,veil)),still(from,veil*1.5),max(strange,1.-veil));
  photo=mix(still(s.p,0.),photo,person*smoothstep(0.,.08,veil));
  float join=max(smoothstep(uStillAt.x+uJoin.y,uStillAt.x+uJoin.x,s.p.x),uFalse*person);
  vec3 city=falseCity(s.p+D*.16*(1.-uFalse*.6))*mix(.27,.5,uFalse)*(.35+.95*h);
  float bottom=smoothstep(uSize.y-6.,uSize.y-120.,s.p.y);
  vec3 behind=mix(photo*mix(mix(.55,1.,smoothstep(uEdge.x,uEdge.y,s.p.x)),1.,uFalse),city,join);
  float cover=max(left,max(veil*person,uFalse*person));
  float sm=d*person;
  // Calm and dark behind the words, one large soft shade.
  float words=smoothstep(-10.,uShade,min(s.text,s.ink));
  behind*=mix(smoothstep(uStillAt.y+uStillAt.w,uStillAt.y+uStillAt.w-70.,s.p.y),1.,max(left,uFalse));
  c=(c*sm+behind*cover*(1.-sm))*mix(1.,mix(.3,1.,words),max(left,uPhone));
  float alpha=sm+cover*(1.-sm);
  c*=bottom; alpha*=bottom;
  // On the dark side the foot stays dark, not see-through.
  alpha=max(alpha,left);
  // The letters: whole at rest; for a moment they go the way of the smoke.
  vec4 logo=uGone>.001?logoAt(s.p+D*uGone*.9+b.yz*30.*uGone)*(1.-uGone*.82*smoothstep(-.5,.6,b.x+uGone-.4)):logoAt(s.p);
  c*=1.-.45*smoothstep(12.,0.,s.ink)*(1.-uGone)*max(left,uPhone);
  c=c*(1.-logo.a)+logo.rgb; alpha=alpha*(1.-logo.a)+logo.a;
  return vec4(c/max(alpha,.001),alpha);
}`;
