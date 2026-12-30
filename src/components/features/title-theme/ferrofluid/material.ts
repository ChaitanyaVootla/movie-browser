import { MOST_BALLS } from "./goo";

/** How softly two balls melt together, 1 / css px at full size. */
export const MELT = 1 / 17;

/**
 * Black oil seen from the front: its outline is the melted balls, on it stand spikes on a loose honeycomb, leaning out at the
 * rim and towards the magnet. The ray through a pixel is walked down from the highest tip, so spikes stand before one another.
 */
export const MATERIAL = `
vec2 gP,gG,gCell; float gWide,gSpike,gB,gFront,gProud,gTall;
/** Three magnets: the visitor's hand, one that wanders by itself, one that a click brings. x, y, radius, strength. */
vec4 magnet(int i){return i==0?vec4(uHand.xy,95.*uK,1.15+.35*uHand.w):uMag[i-1];}
/** Height of the spike whose foot stands at c, and how far c is inside. */
float tall(vec2 c,float b,float n){
  float rim=smoothstep(2.,-12.*uK,b)*mix(.5,1.,smoothstep(-64.*uK,-18.*uK,b));
  float patch_=.96+.26*sin(c.x/(61.*uK)+1.7*sin(c.y/(47.*uK)))*sin(c.y/(53.*uK)+1.);
  float a=rim*(.5+.75*n)*patch_*uTall*gProud;
  float m=0.,knock=0.;
  for(int i=ZERO;i<3;i++){ vec4 w=magnet(i); vec2 d=(c-w.xy)/w.z; knock=w.w*exp(-dot(d,d)); m+=knock; }
  a*=1.+m;
  float e=(length(c-uRing.xy)-uRing.z)/(30.*uK);
  a*=1.+uRing.w*exp(-e*e);
  a*=1.+uShiver*.12*sin(uTime*13.+n*40.);
  float ink=inkAt(c),free=smoothstep(0.,9.*uK,ink)*mix(.66,1.,smoothstep(4.*uK,16.*uK,ink));
  // Under a letter it lies flat, unless a hand has just drawn there, or it takes the title.
  float drawn=0.;
  if(uFieldAt.y>.5&&c.x>uMarks.x&&c.y>uMarks.y&&c.x<uMarks.z&&c.y<uMarks.w) drawn=clamp(-textureLod(uField,c/uFieldAt.x/vec2(textureSize(uField,0)),0.).x*.1,0.,1.);
  a*=1.+1.5*drawn;
  drawn=max(drawn,min(1.,knock*.7));
  return min(a*mix(max(free,.5*drawn),1.15,gFront),uTall*2.7)*smoothstep(-6.,1.,-b);
}
float high(vec2 q){
  float b=gB+dot(gG,q-gP);
  float t=clamp(-b/(30.*uK),0.,1.);
  float body=b<0.?uK*15.*sqrt(t*(2.-t)):-3.*b-1.;
  vec2 r=vec2(1.,1.7320508)*uCell,h=r*.5;
  vec2 a=mod(q,r)-h,c=mod(q-h,r)-h,o=dot(a,a)<dot(c,c)?a:c,id=q-o,k=floor(id/h+.5);
  float n=hash(k),m=hash(k+17.3);
  vec2 at=id+(vec2(n,m)-.5)*uCell*.24;
  // The same spike over many steps: worked out once.
  if(id!=gCell){ gCell=id; gTall=tall(at,gB+dot(gG,at-gP),m); }
  float d=length(q-at)/(uCell*.6);
  // A sharp tip on a wide foot that runs into the next one without a crease.
  vec2 l=abs(o);
  float peak=max(0.,1.-d)*smoothstep(.5,.36,max(l.x,dot(l,vec2(.5,.8660254)))/uCell);
  gWide=length(q-at); gSpike=gTall*peak*peak;
  return body+gTall*peak*peak*(1.25-.25*peak);
}
/** What stands around it: a storm sky, the burning thing in the air, one cold lamp from the upper left. */
vec3 around(vec3 r,vec2 p,float open){
  vec3 c=mix(vec3(.004,.007,.015),vec3(.08,.2,.44),smoothstep(.3,-.9,r.y));
  c+=vec3(.16,.34,.6)*smoothstep(.25,.95,r.x)*smoothstep(.75,-.3,r.y);
  // Seen straight on it mirrors the dark on our side.
  c*=mix(.12,1.,smoothstep(1.,.55,r.z));
  vec2 f=normalize(uFire-p+vec2(.01)); float near=exp(-length(uFire-p)/(520.*uK));
  c+=vec3(2.6,.72,.13)*pow(max(0.,dot(normalize(vec3(f*1.1,.35)),r)),9.)*near*.8;
  float lamp=smoothstep(.15,.07,abs(r.x*.92+r.y*.38+.6))*smoothstep(-.1,-.35,r.y);
  c+=vec3(.78,.9,1.1)*3.6*lamp*mix(.12,1.,open);
  c+=vec3(.2,.42,.62)*smoothstep(.1,.04,abs(r.x*.8-r.y*.5-.62))*smoothstep(-.6,.1,r.y);
  return c;
}
vec4 material(Surface s){
  vec4 far=relief(s.p*vec2(1.,1.7)+vec2(40.,0.),1150.),cloud=relief(s.p*vec2(1.,1.9)+far.yz*300.,520.);
  vec3 mirror=still(vec2(uSky.x+abs(s.p.x-uSky.x)*.35,s.p.y),26.);
  // The liquid: distance to its skin and which way out, once a pixel.
  gP=s.p; float sum=1e-20,proud=0.; vec2 g=vec2(0);
  for(int i=ZERO;i<${MOST_BALLS};i++){
    vec4 b=uBall[i]; if(b.z<.5) continue;
    // Everything near the hand is drawn a little towards it.
    vec2 w=uHand.xy-b.xy; float far_=length(w)+.01;
    b.xy+=w/far_*uK*30.*max(0.,1.-far_/(240.*uK))*min(1.,far_/(60.*uK));
    vec2 d=s.p-b.xy; float l=length(d)+.01,e=exp(-uMelt*(l-b.z));
    sum+=e; g+=e*d/l; proud+=e*b.w;
  }
  gB=-log(sum)/uMelt; gG=g/sum; gProud=proud/sum;
  // It keeps off the lines of text and never comes over him.
  float room=(14.*uK-s.text)*.9; gB=max(gB,room)+far.x*7.*uK;
  gFront=smoothstep(0.,1.,uTake.z-length(s.p-uTake.xy)/(260.*uK));
  vec2 lean=gG*mix(.15,1.2,smoothstep(-70.*uK,2.,gB))+vec2(-.4,-.24);
  for(int i=ZERO;i<3;i++){ vec4 w=magnet(i); vec2 d=w.xy-s.p; float l=length(d); lean+=w.w*d/(l+30.*uK)*.6*exp(-l*l/(w.z*w.z*2.4)); }
  // How high it can stand here at most.
  float most=1.;
  for(int i=ZERO;i<3;i++){ vec4 w=magnet(i); float l=max(0.,length(w.xy-s.p)-60.*uK)/w.z; most+=w.w*exp(-l*l); }
  most+=uRing.w*step(abs(length(s.p-uRing.xy)-uRing.z),130.*uK);
  float drawn=max(0.,-min(s.press,min(fieldAt(s.p-gG*34.*uK).x,fieldAt(s.p-gG*68.*uK).x)))*.15;
  gCell=vec2(-9e3); gTall=0.;
  float top=uTall*1.45*gProud*most*(1.+drawn); top=min(top,uTall*2.7)+16.*uK; float side=1.9/max(.3,length(lean)),z=top,nearest=1e3; bool hit=false; vec2 q=s.p,best=s.p; float bestZ=0.;
  if(gB<top*length(lean)+4.) for(int i=ZERO;i<96;i++){
    q=s.p-lean*z; float gap=z-high(q);
    if(gap<nearest){ nearest=gap; best=q; bestZ=z; }
    if(gap<.25){ hit=true; break; }
    if(z<=0.) break;
    z=max(0.,z-max(.45,min(gap*.3,side)));
  }
  float cover=hit?1.:smoothstep(3.,.3,nearest);
  float h0=high(best);
  // How much of a pixel the spike still fills at this height: near its tip it goes, instead of breaking into dots.
  float whole=mix(1.,smoothstep(.3,1.7,gWide*uView.z),smoothstep(5.*uK,11.*uK,gSpike));
  vec2 slope=vec2(high(best+vec2(.8,0))-h0,high(best+vec2(0,.8))-h0)/.8;
  vec3 n=normalize(vec3(-slope,1.)),v=normalize(vec3(-lean*.55,1.)),r=reflect(-v,n);
  float edge=pow(1.-max(0.,dot(n,v)),3.);
  // Where a flank turns away, the lamp would light every other pixel.
  float bent=length(fwidth(n)),turned=smoothstep(.04,.36,dot(n,v))/(1.+9.*bent*bent);
  // Valleys between the spikes see little of the sky.
  float open=mix(.11,1.,smoothstep(8.*uK,36.*uK,bestZ));
  vec3 oil=around(r,best,open)*mix(.2,.5,edge)*open*(hit?mix(.02,1.,turned)*mix(.3,1.,whole):.02);
  vec4 word=logoAt(s.p),mirrored=logoAt(best+n.xy*26.*uK+vec2(0,-6.));
  oil+=mirrored.rgb*.22*open;
  // Sky on the dark side, so that the black has something to stand against.
  float sky=uPhone>.5?smoothstep(uSky.y-150.,uSky.y-20.,s.p.y):1.-smoothstep(uSky.x+30.,uSky.x+300.,s.p.x);
  float glow=exp(-dot((s.p-uGlow.xy)/uGlow.zw,(s.p-uGlow.xy)/uGlow.zw));
  vec3 c=mirror*.5+mix(vec3(.006,.013,.034),vec3(.022,.056,.13),smoothstep(-.5,.7,.6*cloud.x+.8*far.x))*(.2+1.25*glow);
  c*=mix(.25,1.,smoothstep(0.,90.,s.text));
  sky*=smoothstep(uSize.y,uSize.y-120.,s.p.y);
  cover*=mix(1.,whole,smoothstep(-2.,2.,gB));
  // The letters lie in the liquid: what stands higher stands before them.
  float level=uK*mix(16.,-30.,gFront);
  float over=cover*smoothstep(level,level+3.,bestZ);
  // On a phone the picture has faded out there, he is not to be seen any more.
  float him=s.people+uPhone*200.*smoothstep(uSky.y-66.,uSky.y-46.,s.p.y);
  cover*=smoothstep(-1.5,1.5,him+far.x*3.);
  float a=mix(sky,1.,cover);
  vec3 col=mix(c*sky,oil,cover)/max(a,1e-4);
  float w=word.a*(1.-over);
  col=mix(col*a,word.rgb/max(word.a,1e-3)*mix(.5,1.,smoothstep(-1.,6.*uK,-s.ink+4.)),w); a=mix(a,1.,w);
  return vec4(col/max(a,1e-4),a);
}`;
