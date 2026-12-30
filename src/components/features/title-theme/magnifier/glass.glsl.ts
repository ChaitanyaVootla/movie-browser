import { WORDS } from "./marks";

export const PRINTS = 7;
/** The visitor's own finger prints. */
export const MINE = 4;
export const THREADS = 7;

const n = (v: number) => v.toFixed(3);
const [RACHE, IOU, HOME] = WORDS.spans;

/**
 * The photo's own wallpaper goes on to the left (it repeats, so it is taken from the photo itself), the title is painted
 * on it, and a heavy magnifying glass lies there. Everything under the glass is really looked up through the lens.
 */
export const GLASS_MATERIAL = `
const vec4 SCRAWL[${WORDS.strokes.length}]=vec4[](${WORDS.strokes.map((s) => `vec4(${s.map(n).join(",")})`).join(",")});
/** One repeat of the wallpaper in shares of the still: to the right, and straight down. */
const vec2 AGAIN=vec2(.05047,.2111);

float seg(vec2 p,vec2 a,vec2 b){vec2 e=b-a,q=p-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
vec3 tap(vec2 u,float lod){return textureLod(uStill,u,lod).rgb;}
/** One piece of the photo's wallpaper, its own light and dirt taken out. */
vec3 piece(vec2 u,float i,float part,float lod,float wide_){
  vec2 q=vec2(.012+part*AGAIN.x*3.,u.y+(floor(hash(vec2(i,3.))*3.)-1.)*AGAIN.y);
  q.y-=AGAIN.y*max(0.,ceil((q.y-.84)/AGAIN.y)); q.y+=AGAIN.y*max(0.,ceil((.03-q.y)/AGAIN.y));
  return tap(q,lod)/(tap(q,wide_)+.004);
}
/** Wall and title at any point; css px. */
vec3 plain(vec2 p,float closer){
  vec2 u=(p-uStillAt.xy)/uStillAt.zw; float size=float(textureSize(uStill,0).x),lod=max(0.,log2(size/(uStillAt.z*uView.z))-closer),blur=log2(size*.045);
  // On a phone the title stands under the photo: the paper goes on there too.
  float low=uWall.w*smoothstep(.84,.95,u.y);
  vec3 c=tap(u,lod);
  if(uWall.x>.5&&(u.x<.035||low>0.)){
    float t=(u.x-.012)/(AGAIN.x*3.),i=floor(t),f=t-i;
    vec3 fine=vec3(0);
    for(int j=ZERO;j<2;j++){ if(j==1&&f>=.22) break; vec3 a=piece(u,i-float(j),f+float(j),lod,blur); fine=j==0?a:mix(a,fine,smoothstep(0.,.22,f)); }
    float far=max(-u.x,low*.34),damp=noise(p/(150.*uK)+4.)*.6+noise(p/(47.*uK))*.4;
    vec3 tone=tap(vec2(.105,.42),blur+1.)*mix(1.0,.46,smoothstep(.0,.58,far))*(.62+.72*damp);
    tone*=1.-.30*smoothstep(.49,.52,damp)*(1.-.6*smoothstep(.52,.62,damp));
    vec3 paper=fine*mix(tone,tap(vec2(max(u.x,.012),clamp(u.y,.02,.97)),blur),smoothstep(-.10,.03,u.x)*(1.-low));
    c=mix(paper,c,smoothstep(.014,.035,u.x)*(1.-low));
  }
  float ink=inkAt(p),shade=smoothstep(3.,-2.5,inkAt(p-vec2(2.2,3.2)*uK));
  c*=1.-.62*shade;
  vec2 v=(p-uInk.xy)/uInk.zw,in01=step(vec2(0),v)*step(v,vec2(1));
  vec4 word=textureLod(uLogo,v,max(0.,log2(float(textureSize(uLogo,0).x)/(uInk.z*uView.z))-closer))*in01.x*in01.y;
  vec3 paint=vec3(.90,.925,.88)*(.86+.24*noise(p/(3.1*uK))*noise(p/(31.*uK))+.12*smoothstep(uInk.y+uInk.w,uInk.y,p.y));
  // Paint on paper: a thin wet edge at the top, and it is worn where the logo is.
  paint*=1.-.28*smoothstep(-2.6*uK,-.4,ink);
  return c*(1.-word.a)+paint*word.a*mix(1.,.55,smoothstep(.9,.3,dot(word.rgb,vec3(.333))/max(word.a,.01)));
}
float print_(vec2 q,float seed){
  float r=length(q*vec2(1.,.76)); if(r>1.12) return 0.;
  vec2 c=q-vec2(.10*sin(seed*5.),.16); c+=.17*(vec2(noise(q*1.7+seed),noise(q*1.7+seed+9.))-.5);
  float loop_=length(c*vec2(1.3,c.y>0.?.52:1.0)),ridge=sin(loop_*43.+.8*noise(q*5.+seed));
  float gone=smoothstep(.20,.46,noise(q*3.1+seed*3.)+.22*noise(q*14.+seed));
  return smoothstep(-.15,.55,ridge)*smoothstep(1.1,.78,r)*gone;
}
float scrawl(vec2 q,int from,int to){
  q+=(vec2(noise(q*7.),noise(q*7.+5.))-.5)*.05; float d=9.;
  for(int i=from;i<to;i++){vec4 s=SCRAWL[i];d=min(d,seg(q,s.xy,s.zw));}
  return d;
}
/** What nobody sees without the glass: colour and how much of it (straight). \`fine\`: css px of a soft edge. */
vec4 secret(vec2 p,float onLetter,float fine){
  vec4 o=vec4(0);
  // Scratched into the paper by a dying hand; painted; and an address.
  // The strokes of all three in one loop: from the first (its shade too), the second, the third. 9 = nowhere near.
  vec4 far=vec4(9.);
  for(int i=ZERO;i<4;i++){
    int k=max(i-1,0); vec3 a=uNotes[k]; vec2 u=(p-a.xy)/max(a.z,1.),end=k==0?vec2(${n(RACHE.wide)},1.2):k==1?vec2(${n(IOU.wide + 0.1)},1.75):vec2(${n(HOME.wide)},1.2);
    if(a.z<=1.||u.x<=-.2||u.x>=end.x||u.y<=-.2||u.y>=end.y) continue;
    far[i]=scrawl(i==1?u-vec2(.012,.02):u,k==0?${RACHE.from}:k==1?${IOU.from}:${HOME.from},k==0?${RACHE.to}:k==1?${IOU.to}:${HOME.to})*a.z;
  }
  vec3 w=uNotes[0]; vec2 q=(p-w.xy)/max(w.z,1.);
  if(w.z>1.&&q.x>-.2&&q.x<${n(RACHE.wide)}&&q.y>-.2&&q.y<1.2){
    float d=far.x,e=far.y; float cut=smoothstep(1.7*uK+fine,1.2*uK-fine,d+.9*noise(p*.45));
    o=vec4(mix(vec3(.012,.02,.024),vec3(.92,.90,.78),cut),max(cut,.6*smoothstep(2.6*uK,1.*uK,e)));
  }
  w=uNotes[1]; q=(p-w.xy)/max(w.z,1.);
  if(w.z>1.&&q.x>-.2&&q.x<${n(IOU.wide + 0.1)}&&q.y>-.2&&q.y<1.75){
    float d=far.z,drip=9.;
    for(int i=ZERO;i<4;i++){float x=.13+.52*float(i)+.09*sin(float(i)*5.),end=1.1+.42*hash(vec2(float(i),7.));drip=min(drip,length(vec2(q.x-x,q.y-clamp(q.y,.85,end)))*w.z*(1.4+.5*q.y));}
    float wet=smoothstep(3.7*uK+fine,3.*uK-fine,min(d,drip+1.4*uK)+1.1*noise(p*.21/uK));
    vec4 c=vec4(vec3(.52,.018,.014)*(.65+.7*noise(p*.12/uK)),wet*.94); o=mix(o,c,c.a);
  }
  w=uNotes[2]; q=(p-w.xy)/max(w.z,1.);
  if(w.z>1.&&q.x>-.2&&q.x<${n(HOME.wide)}&&q.y>-.2&&q.y<1.2){
    float d=far.w,wet=smoothstep(2.1*uK+fine,1.5*uK-fine,d+.7*noise(p*.4/uK));
    vec4 c=vec4(vec3(.80,.50,.08),wet*.92); o=mix(o,c,c.a);
  }
  // Prints: powder glows on the wall and lies black on the white letters.
  float much=0.;
  for(int i=ZERO;i<${PRINTS + MINE};i++){
    vec4 a=i<${PRINTS}?uPrints[i]:uMine[i-${PRINTS}]; if(a.z<=1.) continue;
    vec2 d=p-a.xy; if(dot(d,d)>a.z*a.z*2.6) continue;
    float c=cos(a.w),s=sin(a.w); much=max(much,print_(vec2(d.x*c+d.y*s,-d.x*s+d.y*c)/a.z,float(i)*1.7+1.));
  }
  o=mix(o,vec4(mix(vec3(.62,.98,.52),vec3(.010,.028,.036),onLetter),1.),much*mix(.80,.74,onLetter)*(1.-.6*o.a));
  // Red thread from pin to pin.
  float d=99.,ball=99.; vec2 at=vec2(0);
  for(int i=ZERO;i<${THREADS};i++){
    vec4 t=uThreads[i]; if(t.x==t.z&&t.y==t.w) continue;
    float grown=clamp(uWeb-float(i),0.,1.); if(grown<=0.) continue;
    vec2 end=mix(t.xy,t.zw,grown); d=min(d,seg(p,t.xy,end));
    float b=length(p-t.xy); if(b<ball){ball=b;at=t.xy;} b=length(p-end); if(b<ball&&grown>=1.){ball=b;at=end;}
  }
  float dark=smoothstep(3.2*uK,.4*uK,d-.4*uK)*.45; o=mix(o,vec4(0.,0.,0.,max(o.a,dark)),dark*(1.-o.a));
  float line=smoothstep(1.05*uK+fine,.75*uK-fine,d); o=mix(o,vec4(vec3(.74,.035,.030)*(.75+.35*sin((p.x+p.y)*1.9/uK)),1.),line);
  vec2 b=(p-at)/(4.4*uK); float head=smoothstep(1.+fine/(4.4*uK),1.-fine/(4.4*uK),length(b));
  o=mix(o,vec4(vec3(.62,.03,.025)*(1.15-.5*length(b-vec2(-.3,-.4)))+vec3(.9)*smoothstep(.34,.1,length(b-vec2(-.32,-.38))),1.),head);
  return o;
}
/** The room as metal shows it: cold window above, dark floor, a warm lamp somewhere. */
vec3 mirrored(vec3 m,vec3 tint,float rough){
  vec3 r=reflect(vec3(0,0,-1),m); float up=-r.y;
  vec3 e=mix(vec3(.010,.020,.026),vec3(.30,.42,.46),smoothstep(-.25,.95,up));
  e+=vec3(1.5,1.72,1.75)*smoothstep(.66-rough*.2,.86+rough*.1,dot(r,normalize(vec3(-.50,-.70,.42))))+vec3(1.0,.60,.24)*.5*smoothstep(.70,.96,dot(r,normalize(vec3(.85,.40,.30))));
  e*=.55+.45*smoothstep(-.9,-.1,r.x+.35*r.y+.5);
  return e*tint;
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uK; vec2 mid=uLens.xy,d=p-mid; float R=uLens.z,lift=uLens.w,l=length(d),rho=l/R;
  vec4 worn=relief(p-mid,96.*k),grain=relief(vec2(dot(d,vec2(cos(uTurn),sin(uTurn)))*.16,dot(d,vec2(-sin(uTurn),cos(uTurn))))+20.,150.*k);
  bool in_=rho<1.;
  float strong=mix(1.36,1.72,lift);
  // Thick glass: calm and large in the middle, the rest crowded together at the rim.
  float scale=mix(1./strong,.985,pow(min(rho,1.),4.6));
  vec2 q=in_?mid+d*scale:p; float closer=in_?-log2(scale):0.;

  // Red, green and blue part a little at the rim: three looks, written once (Windows copies a function to every call).
  vec3 c=vec3(0); float split=in_&&rho>.45?.016*pow(rho,4.):0.;
  for(int i=ZERO;i<3;i++){
    vec3 a=plain(i==0?q:mid+d*(i==1?scale+split:scale-split),closer);
    if(i==0) c=a; else if(i==1) c.r=a.r; else c.b=a.b;
    if(!(in_&&rho>.45)) break;
  }
  float onLetter=smoothstep(.8,-.8,inkAt(q));
  float front=length(p-uWave.xy)-uWave.z,wave=uWave.w*exp(-pow(front/((front>0.?24.:125.)*k),2.));
  float seen=max(in_?1.:0.,max(min(1.,wave*1.3),uSweep.y*smoothstep(uSweep.x+26.*k,uSweep.x-46.*k,p.x)));
  // The yellow face is fresh again.
  float ochre=smoothstep(.004,.030,c.r-c.b*.86)*smoothstep(uFace.z,uFace.z*.8,length(q-uFace.xy))*seen; c=mix(c,vec3(1.25,.78,.10)*(.12+2.1*c.r),ochre*.85);
  float mine=uWall.x*smoothstep(uWall.z,uWall.y,p.x)*smoothstep(uEnd.y,uEnd.x,p.y)*smoothstep(-2.,24.*k,s.people)*smoothstep(uTop.x,uTop.y,p.y);
  vec2 v=(p-uInk.xy)/uInk.zw,in01=step(vec2(0),v)*step(v,vec2(1));
  float word=textureLod(uLogo,v,0.).a*in01.x*in01.y;
  float whole=max(mine,word),lit_=max(seen*(1.-whole),0.);
  // What is hidden here: once as it lies on wall and letters, once as it hangs in the bare dark past them.
  vec4 bare=vec4(0);
  for(int i=ZERO;i<2;i++){
    if(i==0?seen<=.004:in_||lit_<=.004) continue;
    vec4 h=secret(i==0?q:p,i==0?onLetter:0.,in_?.35:.5); if(i==0) c=mix(c,h.rgb,h.a*seen); else bare=h;
  }
  c+=vec3(.10,.19,.15)*uWave.w*exp(-pow(front/((front>0.?7.:24.)*k),2.))*(1.-onLetter)*.75;

  float calm=smoothstep(-6.,70.*k,s.text);
  c*=mix(in_?.42:.34,1.,calm);
  vec4 o=vec4(c*whole,whole);
  if(!in_&&lit_>.004){vec4 h=bare;o=vec4(o.rgb+h.rgb*h.a*lit_*(1.-whole),o.a+h.a*lit_*(1.-o.a));}

  // Along and across the handle.
  vec2 way=vec2(cos(uTurn),sin(uTurn)),side=vec2(-way.y,way.x); float a=dot(d,way),b=dot(d,side);
  float w=5.6*k,start=R+w*1.7,neck=start+25.*k,tail=start+158.*k;
  float swell=(a-neck)/(tail-neck),body=(6.6+4.6*sin(clamp(swell*1.08+.02,0.,1.)*3.0)+1.9*swell)*k;
  // Its shadow, and the light the lens gathers in it.
  vec2 off=vec2(.34,.72)*(6.+52.*lift)*k,ds=d-off; float soft=(4.+22.*lift)*k,ls=length(ds),as=dot(ds,way),bs=dot(ds,side);
  float ring=smoothstep(soft,-soft*.4,abs(ls-R-w*.6)-w*1.25),stick=smoothstep(soft,-soft*.4,max(abs(bs)-8.5*k,max(start-as,as-tail)));
  float shadow=max(max(ring*.80,stick*.84),.40*smoothstep(R+soft*.5,R-soft*.6,ls))*(in_?.12:1.);
  o.rgb*=1.-shadow; o.a+=(1.-o.a)*shadow;
  if(!in_) o.rgb+=c*o.a*2.1*lift*exp(-pow(length(ds-off*.32)/(R*(.56-.28*lift)),2.));

  // Glass.
  vec2 g=d/R; float cover=inside(l-R);
  vec3 glass=c*mix(1.10,.52,smoothstep(.80,1.,rho))*(1.-shadow);
  float slide=uGlint; vec2 h=vec2(g.x*.86+g.y*.5,-g.x*.5+g.y*.86)+vec2(slide*.5,0.);
  float pane=smoothstep(.10,.0,abs(length(g-vec2(slide*.16,.06))-.86)-.030)*smoothstep(-.42,-.70,g.y+g.x*.45-slide*.2);
  float bars=1.-.75*smoothstep(.030,.012,abs(h.x+.12));
  glass+=vec3(.62,.80,.86)*pane*bars*.26+vec3(.62,.80,.86)*.10*smoothstep(.16,.0,abs(length(g+vec2(.05,.10))-.86)-.012)*smoothstep(.35,.75,g.y+g.x*.3);
  glass+=vec3(.55,.72,.78)*.05*pow(rho,6.)+vec3(.9,1.,1.)*uFlash*.55*exp(-pow((h.x+h.y*.5-uGlide)*4.2,2.));
  o=mix(o,vec4(glass,1.),cover);

  // Brass: rim, collar, cap; dark wood between.
  const vec3 BRASS=vec3(.86,.60,.25); float dirt=smoothstep(.18,.62,worn.x+.25*grain.x);
  float t=(l-R-w*.62)/(w*1.12); vec2 out_=d/max(l,.01);
  if(abs(t)<1.3){
    float edge=t<-.42?-.86:t;                                     // a flat inner lip, then a round
    vec3 m=normalize(vec3(out_*(t<-.42?-.55:t*1.02),sqrt(max(.05,1.-edge*edge))));
    m=normalize(m+vec3(worn.yz*.5*k,0.));
    vec3 metal=mirrored(m,BRASS,.35)*(1.-.62*dirt)+BRASS*.028; metal*=1.-.75*smoothstep(.10,.0,abs(t+.42));
    o=mix(o,vec4(metal,1.),inside((abs(t)-1.)*w*1.12));
  }
  if(a>start-3.*k&&a<tail+9.*k&&abs(b)<18.*k){
    float x=(a-start)/k,rad; vec3 m,col;
    if(a<neck){
      float bead=.5+.5*cos(x*1.0); rad=(x<4.?8.2:x<19.?5.6+.5*bead:7.6)*k; float y=clamp(b/rad,-1.,1.);
      m=normalize(vec3(side*y,sqrt(max(.03,1.-y*y)))+vec3(way*(x>4.&&x<19.?.34*sin(x*1.0):0.),0.)); col=mirrored(m,BRASS,.4)*(1.-.6*dirt)+BRASS*.02;
    } else if(a<tail-7.*k){
      rad=body; float y=clamp(b/rad,-1.,1.),z=sqrt(max(.03,1.-y*y)); m=normalize(vec3(side*y+grain.yz*.10,z));
      vec3 wood=mix(vec3(.022,.009,.006),vec3(.085,.030,.014),smoothstep(-.5,.7,grain.x+.2*worn.x));
      col=wood*(.25+1.0*max(0.,dot(m,normalize(vec3(-.45,-.65,.6)))))+mirrored(m,vec3(.34),.1)*.55;
      col*=1.-.8*smoothstep(1.6,.2,abs(x-32.));
    } else {
      float e=(a-tail+7.*k)/(16.*k); rad=(9.4*k)*sqrt(max(0.,1.-e*e*e)); float y=clamp(b/max(rad,.1),-1.,1.);
      m=normalize(vec3(side*y+way*e*.9,sqrt(max(.03,1.-y*y))*.9)); col=mirrored(m,BRASS,.4)*(1.-.5*dirt)+BRASS*.02;
    }
    o=mix(o,vec4(col*mix(.55,1.,calm),1.),inside(max(abs(b)-rad,start-2.*k-a)));
  }
  return vec4(o.rgb/max(o.a,1e-3),o.a);
}`;
