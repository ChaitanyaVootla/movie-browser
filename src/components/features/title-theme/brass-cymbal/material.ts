/** As many blows can still be running over the plate as its uniforms hold. */
export const MOST_WAVES = 5;

/**
 * A cymbal of cast bronze: turned on a lathe, so its light is a bow tie of rays; hammered, so the bow tie breaks into hundreds
 * of glints; stamped with the title in black ink; sweat on it. Everything is worked out on the plate itself, so it rocks as one.
 */
export const MATERIAL = `
const float BELL=.2;
/** Height of the plate at r (1 = its edge), and how steeply it rises towards the middle. */
vec2 rise_(float r){
  float t=clamp(r/BELL,0.,1.),k=1.-t*t;
  return vec2(.062*(1.-pow(r,1.7))+.072*k*(1.-.25*k),-.105*pow(max(r,.001),.7)-(r<BELL?.072*(1.-.5*k)*2.*t/BELL:0.));
}
/** Hammer marks: round shallow hollows, some over each other. xy which way they lean, z 1 on the untouched metal, w a number. */
vec4 dentAt(vec2 p){
  vec2 cell=floor(p),slope=vec2(0),near=vec2(9.);
  for(int j=ZERO;j<9;j++){
    vec2 c=cell+vec2(float(j%3)-1.,float(j/3)-1.);
    float n=hash(c),m=hash(c+31.7),wide=.34+.3*hash(c+7.3);
    vec2 to=(p-c-.5-(vec2(n,m)-.5)*.7)/wide;
    float d=dot(to,to),k=max(0.,1.-d);
    slope+=to*k*k*(.6+.6*m);
    if(d<near.x) near=vec2(d,n);
  }
  return vec4(slope*2.2,smoothstep(.4,1.1,near.x),near.y);
}
/** A lamp on turned metal: a ray along the way it comes from, on both sides of the middle. turned: how much wider or narrower on this line of the lathe. */
float ray(vec3 h,vec2 round_,vec2 out_,float lean,float turned,float up,float wide){
  float d=dot(h.xy,round_),t=(d+lean*h.z+turned*clamp(-d*16.,-1.,1.))/wide,s=(dot(h.xy,out_)-up*h.z)/.62;
  return exp(-t*t-s*s);
}
vec4 material(Surface s){
  // Where on the plate: q in radii.
  vec2 d=(s.p-uPlate.xy)/uPlate.z,q=vec2(0); float r=0.,z=0.;
  float det=uU.x*uV.y-uV.x*uU.y;
  for(int i=ZERO;i<9;i++){
    vec2 e=d-z*uN.xy;
    q=vec2(e.x*uV.y-uV.x*e.y,uU.x*e.y-e.x*uU.y)/det;
    r=length(q); z=rise_(min(r,1.)).x;
  }
  vec2 out_=q/max(r,1e-4),round_=vec2(-out_.y,out_.x);
  float slant=length(out_.x*uU.xy+out_.y*uV.xy),edge=(r-1.)*uPlate.z*slant;
  // The same place while it hangs still: marks, title and drops are fixed to the plate.
  vec2 p=uPlate.xy+uPlate.z*(q.x*uU0.xy+q.y*uV0.xy+z*uN0.xy);
  vec2 m=q*uPlate.z/uK;
  float blur=.5+uSizzle*4.5*uK;
  float solid=blur<.6?inside(edge):smoothstep(blur,-blur,edge);

  vec4 dent=dentAt(m/36.),small=dentAt(m/17.+40.);
  vec4 fine=relief(m,120.);
  float R=r*uPlate.z/uK,turn=abs(atan(q.x,q.y));
  float line=noise(vec2(R*.55,turn*3.)),band=noise(vec2(R*.15,turn*1.1+9.)),broad=noise(vec2(R*.034,3.));
  float blot=noise(m/120.+5.)*.6+noise(m/38.+60.)*.4;

  // Its slope: the dents, the bow and the bell, and what runs over it.
  vec2 lean=-dent.xy*.085*(.5+noise(m/140.+15.))-small.xy*.03;
  lean+=(vec2(noise(m/170.+40.),noise(m/170.+70.))-.5)*.1;
  float rings=0.;
  for(int i=ZERO;i<${MOST_WAVES};i++){
    vec4 w=uWave[i]; if(w.w<=0.) continue;
    float far=w.z*2.1;
    for(int k=ZERO;k<2;k++){
      // Once out at the edge it comes back from there.
      vec2 to=k==0?q-w.xy:q+w.xy; float D=max(length(to),1e-3),at=k==0?far:2.-far;
      if(at<0.) continue;
      float ph=(D-at)*uPlate.z/(15.*uK),pack=exp(-ph*ph*(ph>0.?.4:.045))*w.w*(k==0?1.:.5);
      vec2 way=to/D*sin(ph*1.5)*pack;
      lean+=way*.17; rings+=pack*cos(ph*1.5+.6)*(ph>0.?1.:.6);
    }
  }
  if(uSizzle>.001){
    float beat=sin(R*.34-uTime*77.+noise(m/60.)*9.);
    lean+=uSizzle*(.2*(vec2(noise(m/10.+vec2(uTime*31.,0.)),noise(m/10.+vec2(9.,uTime*37.)))-.5)+.045*beat*(out_+round_*.6));
  }
  float bow=rise_(r).y,side=dot(lean,round_),cut=(line-.5)*.06+(band-.5)*.07+(broad-.5)*.05,up=dot(lean,out_)+bow;

  // Three lamps: the warm one over the title, the still's cold one from the right, a low one from the left.
  float warm=ray(uLamp[0],round_,out_,side,cut,up,.145),core=ray(uLamp[0],round_,out_,side*1.5,cut*1.5,up,.045),cold=ray(uLamp[1],round_,out_,side*.8,cut*2.2,up,.15),low=ray(uLamp[2],round_,out_,side,cut*1.8,up,.12);
  vec2 pool=(p-uPool.xy)/uPool.zw; float lit_=exp(-dot(pool,pool));
  float hairs=noise(vec2(R*1.15,turn*5.+30.)),turned=mix(.68,1.22,line)*mix(.76,1.18,band)*mix(.84,1.12,broad)*mix(.86,1.12,hairs);
  float old=smoothstep(.35,.8,blot+(fine.x)*.12);
  vec3 bronze=mix(vec3(.95,.6,.215),vec3(.8,.42,.13),old);
  vec3 c=bronze*turned*(vec3(1.,.93,.8)*warm*mix(.07,1.12,lit_)+vec3(.42,.66,1.)*cold*.42+vec3(1.,.7,.4)*low*.14*(.4+lit_)+vec3(.05,.04,.03)*(.35+1.7*lit_));
  c+=vec3(1.,.86,.58)*core*turned*mix(.12,.62,line*.6+band*.4)*lit_;
  c*=1.-.3*old*(1.-lit_);
  c*=1.+(1.-dent.z)*.06;
  c*=max(.45,1.+rings*.95);
  // The crease round the bell, the felt in the middle.
  c*=1.-.5*exp(-pow((r-BELL*1.03)*uPlate.z/(5.*uK),2.));
  c=mix(c,vec3(.012,.011,.01)*(1.+fine.x),smoothstep(.052,.046,r));

  // Years of sticks: short dark dashes where a ride is played.
  vec2 cell=m/44.; vec2 id=floor(cell); float n=hash(id+3.);
  if(n>.42){
    float a=n*41.; vec2 o=(fract(cell)-.5-(vec2(hash(id+9.),hash(id+5.))-.5)*.5)*44.;
    vec2 l=vec2(o.x*cos(a)+o.y*sin(a),o.y*cos(a)-o.x*sin(a)); float half_=3.+9.*hash(id+1.);
    float dash=smoothstep(1.3,.3,abs(l.y)+max(0.,abs(l.x)-half_))*smoothstep(.2,.5,noise(l*.6+n*9.)+.15);
    c*=1.-.42*dash*smoothstep(.24,.34,r)*smoothstep(.97,.8,r);
  }

  // What the hand rubbed bare, with fine lines along its way.
  vec4 f=vec4(0); if(uFieldAt.y>.5) f=fieldAt(p);
  float bare=smoothstep(.8,6.,-f.x+(line-.5)*2.5);
  vec2 way=f.zw/max(length(f.zw),.05); float hair=noise(vec2(dot(p,vec2(-way.y,way.x))*1.1,dot(p,way)*.03));
  float wall=0.; if(uFieldAt.y>.5) wall=clamp((fieldAt(p+vec2(-1.2,-2.4)).x-f.x)*.42,-1.,1.);
  c=mix(c,vec3(1.,.76,.36)*(.42+1.25*max(warm*(.35+.65*lit_),.5*lit_))*mix(.42,1.4,hair)*mix(1.,turned,.4),bare*.92);
  c*=1.+(wall>0.?-.62:-.9)*wall*smoothstep(.2,2.5,-f.x);

  // The title: a maker's stamp in black ink, a little worn by the sticks.
  float word=logoAt(p).a;
  float worn=smoothstep(.8,.95,fine.x*.5+.5+(line-.5)*.35);
  vec3 black=vec3(.004,.0035,.003)+bronze*warm*.006*turned;
  c=mix(c,mix(black,c,max(worn*.22,bare*.6*smoothstep(.62,.8,hair))),word);

  // Sweat: every drop a lens. It jumps off where the plate is struck.
  float hop=uDry;
  for(int i=ZERO;i<${MOST_WAVES};i++) hop=max(hop,uHop[i]*smoothstep(.62,.3,length(q-uWave[i].xy)));
  vec2 wet=p/(41.*uK); vec2 wi=floor(wet); float h1=hash(wi+11.),h2=hash(wi+23.),h3=hash(wi+37.);
  if(h1>.52&&hop<.98){
    float size=mix(1.7,5.6,h3*h3*h3)*uK*(1.-hop);
    vec2 o=((fract(wet)-.5)-(vec2(h2,h3)-.5)*.62)*41.*uK/max(size,.1);
    o.y*=1.12; o+=.12*vec2(sin(o.y*2.+h2*9.),0.);
    float b=length(o),in_=clamp((1.-b)*size*uView.z+.5,0.,1.)*step(.6,size);
    c*=1.-.5*smoothstep(1.7,.8,length(o-vec2(.12,.42)))*(1.-in_)*step(.6,size);
    float gather=smoothstep(-.5,1.,o.y*.95+o.x*.2)*smoothstep(1.02,.7,b);
    vec3 lens=c*.55+(vec3(1.,.8,.5)*.55*gather+vec3(.012))*(.12+lit_)+vec3(.9,.95,1.)*(.25+lit_)*smoothstep(.34,.12,length(o-vec2(-.22,-.5)));
    c=mix(c,lens,in_);
  }
  // The one red drop.
  vec2 o=(p-uRed.xy)/max(uRed.z,.1);
  float fleck=length(o*(1.+(noise(normalize(o+1e-4)*1.6+4.)-.5)*.3))-1.;
  for(int i=ZERO;i<5;i++){float g=float(i),h=hash(vec2(g,2.)),an=g*1.257+h*1.1; fleck=min(fleck,length(o-vec2(cos(an),sin(an))*(1.45+1.5*h))-.12-.16*hash(vec2(g,8.)));}
  float blood=clamp(-fleck*uRed.z*uView.z+.5,0.,1.)*uRed.w;
  c=mix(c,vec3(.3,.004,.006)*(.35+.9*lit_)+vec3(1.,.9,.85)*.6*smoothstep(.2,.05,length(o-vec2(-.3,-.45))),blood);

  // Texts lie in one large shade; the plate's far end sinks into the dark hall.
  float shade=mix(.13,1.,smoothstep(uCalm.x,uCalm.y,p.y));
  c*=mix(1.,shade,uCalm.z);
  c*=mix(mix(.3,.16,uPhone),1.,smoothstep(0.,60.,s.text+26.));
  // The edge: a bright turned line, and its thickness below it.
  c+=vec3(1.,.72,.38)*(.05+.6*warm+.35*cold)*smoothstep(3.2*uK,.8,-edge)*step(edge,0.)*mix(.25,1.,lit_+cold*.6);
  c*=1.+uGlow*(.35+.4*lit_);
  // Dead silence: the light goes, and comes back with the ring of the one drop.
  float quiet=uHush.x*smoothstep(uHush.w-.12,uHush.w+.05,length(q-uHush.yz));
  c*=1.-quiet*.93;
  c+=bronze*turned*turned*(.35+warm)*exp(-pow((length(q-uHush.yz)-uHush.w)*uPlate.z/(11.*uK),2.))*uHush.x*step(.02,uHush.w)*1.1*(1.-word);
  float a=solid*uEnd(s.p);
  float under=.62*exp(-max(edge,0.)/(26.*uK))*step(0.,edge)*smoothstep(92.*uK,45.*uK,edge)*uEnd(s.p);
  float all=a+(1.-a)*under;
  return vec4(c*a/max(all,1e-3),all);
}`.replaceAll("uEnd(s.p)", "smoothstep(uSize.y,uSize.y-70.*uK,s.p.y)");
