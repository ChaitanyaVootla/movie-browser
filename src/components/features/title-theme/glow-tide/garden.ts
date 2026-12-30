/** What grows under the bay: patches of living light deep down, and near us four large plants of our own, no two alike. */

/** The plants near us, the furthest first: bell stalks, a crown, a chalice, ribbons. */
export const PLANTS = 4;

export const GARDEN = `
const float TAU=6.28318;
float twinkleAt(float h){return .40+.60*sin(uTime*(2.2+3.*h)+h*47.);}
/** Soft bands between two shapes: 1 inside; \`b\` = how much the water blurs, in the plant's own size. */
float softAt(float d,float b){return 1.-smoothstep(-b,b,d);}
/** Every plant: q = across and up from its root, 1 = its size. x: light of its body, y: of its points, z: how much it hides. */
vec3 bellsAt(vec2 q,float b){
  vec3 o=vec3(0.);
  for(int i=ZERO;i<5;i++){
    float k=float(i),h=hash(vec2(k,41.)),L=k<1.?-.44:k<2.?-.21:k<3.?.10:k<4.?.33:.50,H=k<1.?.58:k<2.?.90:k<3.?1.0:k<4.?.76:.44;
    L+=.022*sin(uTime*.9+k*1.7);
    // The stalk rises and bows over.
    float u=clamp(q.x/L,0.,1.),f=H*(1.-(1.-u)*(1.-u)),s=2.*H*(1.-u)/abs(L);
    float d=length(vec2((q.x-u*L)*1.,0.))+abs(q.y-f)/sqrt(1.+s*s);
    float stalk=softAt(d-.010,b*1.2)*smoothstep(-.04,.06,q.y);
    o.x=max(o.x,stalk*(.16+.34*u));
    // Its bell hangs from the end.
    float R=.105+.05*h;vec2 e=(q-vec2(L*1.02,H-.01))/R;
    float t=-e.y,w=sqrt(clamp(t*1.5,0.,1.))*(.62+.30*t*t),bb=b/R;
    float bell=softAt(abs(e.x)-w,bb)*smoothstep(-bb,bb,t)*softAt(t-1.12-.10*cos(e.x*9.),bb);
    float across=e.x/max(w,.1),rib=.5+.5*cos(asin(clamp(across,-1.,1.))*9.);
    vec3 l=vec3(.24+.70*t*t+.26*rib*t+.30*pow(abs(across),4.),0.,1.);
    o=mix(o,l,bell);
    float n=floor(across*2.5+.5),dx=(across*2.5-n)/2.5*w;
    float drop=length(vec2(dx,t-1.22-.10*hash(vec2(n,k))));
    o.y+=exp(-drop*drop/(.006+bb*bb*.6))*step(abs(n),2.)*twinkleAt(hash(vec2(n+7.,k)))*1.1;
    o.x+=exp(-dot(e-vec2(0.,-1.1),e-vec2(0.,-1.1))*1.3)*.13;
  }
  return o;
}
vec3 crownAt(vec2 q,float b){
  // A trunk, and arms that rise out of it and curl down again, seen from above.
  float trunk=softAt(abs(q.x)-.085-.05*smoothstep(.14,-.02,q.y),b)*softAt(-q.y,b)*step(q.y,.34);
  vec3 o=vec3(.18+.30*pow(abs(q.x)/.13,2.),0.,.9)*trunk;
  vec2 v=(q-vec2(0.,.34))/vec2(1.,.54);
  for(int i=ZERO;i<2;i++){
    float k=float(i),N=mix(17.,10.,k),R=mix(.60,.37,k),r0=length(v);
    vec2 m=v-vec2(0.,(.20+.16*k)*sin(clamp(r0/R,0.,1.)*2.6));
    float r=length(m),a=atan(m.x,m.y)+mix(.75,-.95,k)*r/R*r/R+.07*sin(uTime*.8+r*6.+k*2.);
    float g=a*N/TAU,id=mod(floor(g),N),h=hash(vec2(id,k+61.)),len=R*(.70+.30*h);
    float across=(fract(g)-.5)*TAU/N*r,w=mix(.052,.017,clamp(r/len,0.,1.))+.004;
    float arm=softAt(abs(across)-w,b)*softAt(r-len,b)*smoothstep(.0,.06,r);
    o=mix(o,vec3(.36+.60*pow(r/len,1.6)+.16*k,0.,1.),arm*.92);
    float d=length(vec2(across,r-len));
    o.y+=exp(-d*d/(.0007+b*b*.6))*1.15*twinkleAt(h);
  }
  o.x+=.45*exp(-dot(v,v)*46.);
  return o;
}
vec3 chaliceAt(vec2 q,float b){
  float y=clamp(q.y/.60,0.,1.),w=.075+.40*pow(y,1.2)+.07*smoothstep(.14,0.,y);
  float wall=softAt(abs(q.x)-w,b)*softAt(-q.y,b)*step(q.y,.62),turn=asin(clamp(q.x/w,-1.,1.));
  float rib=pow(.5+.5*cos(turn*10.+.8),3.);
  vec3 o=vec3(.05+.30*rib*y*y+.22*pow(abs(q.x/w),5.)+.16*smoothstep(.55,1.,y),0.,1.)*wall;
  // Its mouth: light stands in it, and shines on the wall behind.
  vec2 m=(q-vec2(0.,.60))/vec2(1.,.46);
  float r=length(m),a=atan(m.x,m.y),R=.485+.052*sin(a*5.+.6)+.020*sin(a*11.+2.);
  float mouth=softAt(r-R,b*1.4);
  float pool=exp(-dot(m+vec2(0.,.06),m+vec2(0.,.06))*13.),folds=.5+.5*cos(a*18.);
  o=mix(o,vec3(.10+1.25*pool+.34*folds*smoothstep(.08,.45,r)*(.35+.65*smoothstep(-.35,.35,m.y)),.75*pool*pool,1.),mouth);
  float brim=(r-R)/.028;
  o.x+=.70*exp(-brim*brim)*(.75+.25*sin(a*3.+1.));
  float g=a*15./TAU,id=mod(floor(g),15.),d=length(vec2((fract(g)-.5)*TAU/15.*R,r-R));
  o.y+=exp(-d*d/(.0006+b*b*.8))*twinkleAt(hash(vec2(id,71.)));
  return o;
}
vec3 ribbonsAt(vec2 q,float b){
  // Broad leaves out of one root: they bow over, twist, and are lit along their edges.
  vec3 o=vec3(0.);
  for(int i=ZERO;i<5;i++){
    float k=float(i),h=hash(vec2(k,83.)),tall=k<1.?.62:k<2.?.98:k<3.?.74:k<4.?.90:.55,up=clamp(q.y/tall,0.,1.);
    float mid=(k-2.)*.018+((k-1.6)*.135+.02)*pow(up,1.8)+(.060-.02*h)*up*sin(up*3.9+k*2.1-uTime*.8);
    float turn=cos(up*4.2+k*2.3-uTime*.35),w=.088*pow(max(sin(up*2.80+.30),0.),.9)*(.42+.58*abs(turn));
    float dx=q.x-mid,in_=softAt(abs(dx)-w,b)*softAt(-q.y,b)*softAt(q.y-tall,b),e=clamp(abs(dx)/max(w,.004),0.,1.);
    vec3 l=vec3((.18+.28*up)*(.6+.4*turn*sign(dx))+.42*pow(e,3.)*(.35+.65*up)+.16*exp(-e*e*24.)+.14*up*smoothstep(.2,.9,.5+.5*sin(up*30.+e*3.5)),0.,1.);
    o=mix(o,l,in_*.94);
    float v=up*7.+h,d=length(vec2(dx-.4*w*sin(floor(v)*2.4),(fract(v)-.5)/7.*tall));
    o.y+=in_*exp(-d*d/(.00006+b*b*.35))*smoothstep(.15,.5,up)*.7*twinkleAt(hash(vec2(floor(v),k)));
    d=length(vec2(dx,q.y-tall+.01));
    o.y+=exp(-d*d/(.00014+b*b*.5))*1.1*twinkleAt(h);
  }
  return o;
}
/** The near plants at a point under the water: light, and how much of the ground they hide. \`blur\` in px. */
vec4 plantsAt(vec2 p,float blur){
  vec3 c=vec3(0.);float hides=0.;
  for(int i=ZERO;i<${PLANTS};i++){
    vec4 at=uPlant[i];
    vec2 q=vec2(p.x-at.x,at.y-p.y)/max(at.z,1.);
    if(at.w>.5&&abs(q.x)<.95&&q.y>-.2&&q.y<1.3){
      float up=clamp(q.y,0.,1.2),b=blur/at.z;
      // They sway with the swell.
      q.x-=(.050*sin(uTime*.7+float(i)*1.7)+.020*sin(uTime*1.5+float(i)*4.)+.09*(sin(uSea.x+float(i)*.5)-sin(float(i)*.5)))*up*up;
      vec3 l=i==0?bellsAt(q,b):i==1?crownAt(q,b):i==2?chaliceAt(q,b):ribbonsAt(q,b);
      vec3 hue=i==0?vec3(.06,.66,.80):i==1?vec3(.05,.46,1.):i==2?vec3(.36,.19,1.):vec3(.0,.60,.62);
      vec3 tip=i==0?vec3(.85,1.,.95):i==1?vec3(.45,.90,1.):i==2?vec3(.95,.66,1.):vec3(.66,1.,.82);
      c=c*(1.-l.z*.9)+hue*l.x+tip*max(l.y,0.)*.9;
      hides=max(hides,l.z);
    }
  }
  return vec4(c,hides);
}
/** Patches of living light deep down, on the ground (right, away): large, soft, without an edge. */
vec3 patchesAt(vec2 g){
  vec2 bent=g+.35*vec2(noise(g*1.3+7.),noise(g*1.3+19.));
  float n=noise(bent*vec2(.95,.80)+vec2(2.3,5.))*.68+noise(bent*vec2(2.3,1.9)+11.)*.32;
  float v=smoothstep(.38,.74,n),grain=noise(bent*vec2(7.,5.5));
  float violet=smoothstep(.50,.78,noise(g*vec2(.55,.45)+vec2(31.,4.)));
  return mix(vec3(.0,.62,.66),vec3(.30,.20,.92),violet)*v*(.55+.75*grain*v);
}
`;
