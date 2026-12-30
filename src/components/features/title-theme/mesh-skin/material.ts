/** A skin of fine metal net, seen in perspective: the surface has a height, comes towards us with it, and the net is stretched over it. */

/** Bodies under the skin: a head that goes where the hand is, and what follows it. */
export const BODIES = 4;

export const SKIN = `
float wave(vec2 p){return noise(p)*2.-1.;}
/** The long form that lies there, from the top left past the title towards her. */
float spine(float x){return uForm.y+uForm.z*(.5*sin(x/(150.*uForm.w)+.4)+x/(560.*uForm.w)*.62);}
/** How high the skin lies, css px. */
float high(vec2 p){
  float k=uForm.w,d=(p.y-spine(p.x))/(p.y<spine(p.x)?64.*k:46.*k);
  float calm=mix(1.,.1,smoothstep(uInk.y-60.*k,uInk.y-6.*k,p.y)*smoothstep(uInk.y+uInk.w+120.*k,uInk.y+uInk.w+20.*k,p.y)*smoothstep(uInk.x+uInk.z+120.*k,uInk.x+uInk.z,p.x));
  float h=46.*k*exp(-d*d)*(.72+.28*wave(vec2(p.x/(130.*k),3.)))*mix(1.,calm,.8);
  // Long folds run down from it, as in cloth that hangs.
  h+=(26.*wave(vec2(p.x+.34*p.y,p.y*.30)/(118.*k)+4.)+9.*wave(vec2(p.x+.5*p.y,p.y*.42)/(47.*k)+9.))*k*calm;
  for(int i=ZERO;i<${BODIES};i++){vec2 q=(p-uBody[i].xy)/uBody[i].z;h+=uBody[i].w*exp(-dot(q,q));}
  return h;
}
/** Hexagons one unit wide: x how far the wire's middle is, yz the way from the cell's middle. */
vec3 comb(vec2 q){
  vec2 r=vec2(1.,1.7320508),h=r*.5,a=mod(q,r)-h,b=mod(q-h,r)-h,g=dot(a,a)<dot(b,b)?a:b,m=abs(g);
  return vec3(.5-max(m.x,dot(m,vec2(.5,.8660254))),g);
}

vec4 material(Surface s){
  float k=uForm.w;
  // Where the ray meets the skin: what is high is nearer, so it is bigger.
  vec2 P=s.p;
  for(int i=ZERO;i<5;i++)P=uEye.xy+(s.p-uEye.xy)/(1.+(high(P)+s.press*.9)/uEye.z);
  float z=high(P),e=2.5;
  vec2 g=vec2(high(P+vec2(e,0.))-high(P-vec2(e,0.)),high(P+vec2(0.,e))-high(P-vec2(0.,e)))/(2.*e)+s.slope*1.15;
  vec3 N=normalize(vec3(-g,1.));
  // The net is one piece: a body under it pulls it along and wide.
  vec2 Q=P;float alive=0.;
  for(int i=ZERO;i<${BODIES};i++){vec2 q=P-uBody[i].xy;float w=exp(-dot(q,q)/(uBody[i].z*uBody[i].z*1.25));Q-=q*w*min(.42,uBody[i].w/uBody[i].z*.34);alive=max(alive,w*min(1.,uBody[i].w/(52.*k)));}
  alive=max(alive,.34*exp(-pow((P.y-spine(P.x))/(46.*k),2.)));

  float cell=uCell;
  vec2 q=Q/cell;
  vec3 hex=comb(q);
  float px=length(fwidth(q))*.6,wide=.135;
  float wire=1.-smoothstep(wide-px*.7,wide+px*.7,hex.x);
  // Far down a slope the cells are smaller than a pixel: then it is their mean.
  float fine=smoothstep(.5,.95,px);
  wire=mix(wire,.5,fine);
  vec2 across=hex.yz/max(length(hex.yz),1e-3);
  float round_=clamp(hex.x/wide,0.,1.);
  vec3 W=normalize(N+vec3(-across*round_*.95*(1.-fine),0.));

  // The ceiling of her room is the lamp; far from it the skin sinks into the dark.
  vec3 L=normalize(vec3(.50,-.64,.50));
  float reach=mix(.24,1.,smoothstep(-60.*k,640.*k,s.p.x+(220.-s.p.y)*.35))*uPower.x;
  vec3 white=mix(vec3(.80,.92,1.),vec3(1.,.035,.02),uPower.y);
  float face=max(0.,dot(W,L)),flank=max(0.,dot(N,L));
  float gloss=pow(max(0.,dot(W,normalize(L+vec3(0.,0.,1.)))),26.);
  float deep=smoothstep(-26.*k,40.*k,z);
  vec3 metal=vec3(.215,.235,.26)*(.035+1.5*face*face*mix(.25,1.,smoothstep(.15,.75,flank)))*mix(.3,1.,deep)*reach*white+white*gloss*.9*reach*flank*flank;
  metal+=vec3(.008,.012,.017)*(1.-uPower.y);

  // Under it: a dark smooth body, with the net's shadow on it.
  vec3 below=comb(q+vec2(.15,-.19));
  float shade=smoothstep(wide*.4,wide*1.7,below.x);
  vec3 flesh=(vec3(.016,.019,.024)*(.3+1.5*flank*flank)*mix(.3,1.,shade)+vec3(.05,.058,.07)*pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),12.)*shade)*reach*white;

  // Threads of glass in it, light runs through them.
  vec2 T=P-g*-13.*k-(s.p-uEye.xy)*.012;
  float lane=(T.y-spine(T.x))/(9.*k)+2.1*wave(T/(74.*k)+2.)+.8*wave(T/(31.*k)),id=floor(lane),off=abs(fract(lane)-.5)*9.*k;
  float run=.5+.5*sin(T.x/(58.*k)-uGlow.y*6.2831+hash(vec2(id,2.))*6.28);
  float lit_=.22+.95*pow(run,5.);
  float thread=exp(-off*off/(.62*k))*1.5+exp(-off/(2.4*k))*.16;
  float ember=alive*uGlow.x;
  // A ring of light that was sent out.
  float ring=exp(-pow((length(s.p-uRing.xy)-uRing.z)/(17.*k),2.))*uRing.w;
  float touched=smoothstep(-1.5,-13.,s.press)*.9+s.fresh*.55;
  float power=thread*lit_*(ember*1.25+ring*1.6+touched*1.5)+(.055+.035*wave(T/(19.*k)))*(ember*ember+touched*.8+ring*.7);
  vec3 cold=mix(vec3(.045,.33,.92),vec3(.95,.03,.015),uPower.y),hot=mix(vec3(.50,.86,1.),vec3(1.,.32,.18),uPower.y);
  vec3 glow=(cold*power*1.5+hot*pow(min(power,1.6),2.2)*.75)*uPower.z;

  vec3 c=mix(flesh+glow,metal+glow*.20*(1.-round_*.5),wire);
  // Printed on the skin: the title goes with it, but half as far, so that it can be read and stays off the texts.
  float quiet=mix(.22,1.,smoothstep(-8.,64.,s.text));
  c*=quiet;
  vec2 at=mix(s.p,Q,mix(.5,.24,uPower.y));
  vec4 name=logoAt(at);
  float ink=inkAt(at);
  c*=1.-(.5*smoothstep(26.*k,0.,ink)+.42*smoothstep(5.*k,1.,ink))*step(0.,ink);
  vec3 paint=mix(vec3(.93,.97,1.),vec3(1.,.30,.24),uPower.y)*mix(1.,.90,wire*(1.-round_))*(.86+.2*smoothstep(.2,.9,flank));
  paint*=mix(.42,1.,uPower.x);
  c=mix(c,paint,clamp(name.a,0.,1.));

  // It thins out towards her room; the net goes last.
  float edge=mix(s.p.x-uEdge.x+34.*k*wave(s.p/(90.*k))-smoothstep(uInk.y,uSize.y,s.p.y)*50.*k,uEdge.y-s.p.y-(s.p.x-uSize.x*.5)*-.18+10.*wave(s.p/40.),uPhone);
  float span=mix(1.,.36,uPhone)*k;
  float body=1.-smoothstep(0.,170.*span+uEdge.z*.85,edge),net=1.-smoothstep(70.*span+uEdge.z*.3,250.*span+uEdge.z,edge);
  float her=smoothstep(6.,64.*k,s.people);
  float a=mix(body,max(body,net*.86),wire)*her;
  float letters=smoothstep(.0,.6,name.a);
  a=max(a,letters);
  float low=1.-smoothstep(uSize.y-110.,uSize.y-10.,s.p.y);
  c=mix(vec3(.0016,.0027,.0036),c,max(low,letters));
  // Without power the room is red as well. She is not touched.
  float room=uPower.y*.42*smoothstep(6.,120.*k,s.people)*smoothstep(uSize.x*.70,uSize.x*.42,s.p.x);
  float dark=(1.-uPower.x)*.35*smoothstep(6.,120.*k,s.people)*smoothstep(uSize.x*.70,uSize.x*.42,s.p.x);
  vec3 air=vec3(.11,.002,.001);
  float t=max(room,dark);
  float all_=a+t*(1.-a);
  c=(c*a+air*step(.001,room)*t*(1.-a))/max(all_,1e-3);
  return vec4(c,all_);
}`;
