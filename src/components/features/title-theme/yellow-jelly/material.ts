import { COLS, ROWS } from "./wobble";

/**
 * The night of the still goes on to the left, with a dark polished floor in it. On that stand the letters: clear yellow jelly,
 * lit from behind by the moon, which throws their light on the floor before them.
 */
export const MATERIAL = `
vec2 node(int i,int j){
  int n=clamp(j,0,${ROWS - 1})*${COLS}+clamp(i,0,${COLS - 1});
  vec4 v=uPush[n/2];
  return n%2==0?v.xy:v.zw;
}
/** How far the jelly is moved here: smooth between the points of the mesh. */
vec2 pushAt(vec2 p){
  vec2 g=(p-uInk.xy)/uInk.zw*vec2(${COLS - 1},${ROWS - 1}),c=floor(g+.5),f=g-c;
  vec3 a=vec3(.5*(.5-f.x)*(.5-f.x),.75-f.x*f.x,.5*(.5+f.x)*(.5+f.x)),b=vec3(.5*(.5-f.y)*(.5-f.y),.75-f.y*f.y,.5*(.5+f.y)*(.5+f.y));
  vec2 sum=vec2(0);
  for(int j=ZERO;j<3;j++)for(int i=ZERO;i<3;i++)sum+=a[i]*b[j]*node(int(c.x)+i-1,int(c.y)+j-1);
  return sum;
}
/** The jelly is drawn larger than the page's logo, from its foot: back to the logo's own size. */
vec2 small(vec2 p){return uGrow.xy+(p+vec2(0,uHop)-uGrow.xy)/uGrow.z;}
/** Where a place of the hero lies in the title at rest. */
vec2 homeOf(vec2 p){p=small(p);return p-pushAt(p-pushAt(p));}
/** Distance to the jelly, below 0 inside; in the finale to its many small cubes. */
float shapeAt(vec2 q){
  float whole=inkAt(q),e=uBreak;
  if(e<=.001)return whole;
  float size=27.*uK,best=1e3;
  vec2 wide=1.+uSpread*e,foot=vec2(uInk.x+uInk.z*.12,uFloor),id=floor((foot+(q-foot)/wide)/size);
  for(int j=ZERO-1;j<2;j++)for(int i=ZERO-1;i<2;i++){
    vec2 c=id+vec2(i,j);
    float h=hash(c+3.),g=hash(c+41.);
    vec2 home=(c+.5)*size,at=foot+(home-foot)*wide+vec2(h-.5,-.6*g)*size*.8*e;
    float turn=(h-.5)*2.6*e,cs=cos(turn),sn=sin(turn);
    vec2 l=q-at; l=vec2(cs*l.x+sn*l.y,cs*l.y-sn*l.x);
    float r=.24*size*min(1.,e*3.),half_=size*mix(.5,.42,e);
    vec2 o=abs(l)-half_+r;
    best=min(best,max(length(max(o,0.))+min(max(o.x,o.y),0.)-r,inkAt(home+l)));
  }
  return mix(whole,best,smoothstep(0.,.22,e));
}
/** The night behind: the moon's rays go on, a few stars. */
vec3 night(vec2 p){
  vec2 moon=uStillAt.xy+uStillAt.zw*vec2(.51,.42),d=p-moon;
  float far=length(d)/uStillAt.w,a=atan(d.y,-d.x);
  float ray=smoothstep(.35,.8,noise(vec2(a*9.,3.)))*.7+smoothstep(.4,.9,noise(vec2(a*23.,8.)))*.3;
  vec3 c=vec3(.0006,.0018,.0125)+vec3(.02,.05,.13)*(.25+ray)*exp(-far*1.25);
  vec2 g=floor(p/38.),s=(g+.2+.6*vec2(hash(g),hash(g+7.)))*38.;
  float star=step(.86,hash(g+19.))*exp(-dot(p-s,p-s)/(.5+1.1*hash(g+5.)));
  return c+vec3(.6,.75,1.)*star*.6;
}
vec4 material(Surface s){
  float k=uK*uGrow.z;
  vec2 p=s.p,sun=normalize(uSun.xy+vec2(1e-4,0));
  float show=uNight*(uPhone>.5?smoothstep(uInk.y-46.,uInk.y+20.,p.y):1.-smoothstep(uFade.x,uFade.y,p.x));
  float quiet=smoothstep(70.*k,12.,s.text);

  // The room: night, floor, the letters' light and their mirror image on it.
  vec3 c=night(p);
  float back=uFloor-20.*k,lies=smoothstep(back-1.5,back+1.5,p.y),near=max(0.,p.y-uFloor)/k;
  vec3 ground=vec3(.0035,.008,.026)+vec3(.022,.05,.12)*exp(-(p.y-back)/(26.*k))*smoothstep(uInk.x-240.*k,uFade.y,p.x);
  c=mix(c,ground,lies);
  if(p.y>back&&near<150.){
    vec2 m=vec2(p.x+(noise(p/(7.*k))-.5)*near*.09*k,2.*uFloor-p.y);
    float mirror=smoothstep(3.+near*.16,-3.-near*.16,shapeAt(homeOf(m))/uK)*exp(-near/34.);
    c+=vec3(.42,.25,.012)*mirror*mix(1.,.4,quiet);
    // Light that went through the jelly, gathered into threads.
    vec2 from=vec2(p.x+near*.75*k,uFloor-near*2.1*k),moved=pushAt(small(from));
    float pool=smoothstep(26.,-20.,shapeAt(small(from)-moved)/uK)*exp(-near/52.);
    vec2 w=(vec2(p.x+near*.75*k,p.y*2.4)+moved*2.2)/k;
    w+=9.*vec2(noise(w/21.),noise(w/21.+9.));
    float thread=pow(1.-abs(2.*noise(w/30.)-1.),3.5)+.5*pow(1.-abs(2.*noise(w/19.+31.)-1.),4.);
    c+=(vec3(.5,.31,.02)+vec3(.62,.44,.06)*thread)*pool*.62*mix(1.,.2,quiet)*(1.+.8*uBreak);
  }
  vec2 far=max(vec2(0),abs(small(p)-uInk.xy-uInk.zw*.5)-uInk.zw*.42);
  c+=vec3(.034,.024,.012)*exp(-length(far)/(60.*uK))*(1.-lies*.5);
  float a=show;

  if(uBreak>0.||inkAt(small(p))<=60.*uK){
    k=uK;
    vec2 q=homeOf(p);
    // The small line on top is thinner than the big word: it gets a rounding of its own.
    float whole=1.-smoothstep(0.,.25,uBreak),line=whole*smoothstep(uInk.y+.225*uInk.w,uInk.y+.205*uInk.w,q.y);
    float e=mix(2.7,1.3,line)*k,round_=mix(mix(8.5,18.,whole),5.2,line)*k,here=shapeAt(q);
    if(here<3.*k){
      vec4 t=vec4(shapeAt(q+vec2(e,0)),shapeAt(q-vec2(e,0)),shapeAt(q+vec2(0,e)),shapeAt(q-vec2(0,e)));
      vec2 g=vec2(t.x-t.y,t.z-t.w)/(2.*e);
      float d=here*.4+dot(t,vec4(.15));
      float x=clamp(-d/round_,0.,1.),z=sqrt(1.-(1.-x)*(1.-x));
      // Never flat inside: a soft swell, and what the hand pressed in.
      vec2 swell=vec2(noise(q/(34.*k))-noise(q/(34.*k)+vec2(.2,0)),noise(q/(34.*k)+5.)-noise(q/(34.*k)+vec2(5.,5.2)))*1.1;
      vec3 n=normalize(vec3(g*(1.-x)*1.05+swell+s.slope*.9,.3+.7*z));

      // What shines through: the moon behind, seen upside down in every thick edge.
      vec2 view=vec2(.6,.24)+(q-uInk.xy-uInk.zw*.5)/uInk.w*vec2(.12,.16)-n.xy*vec2(.5,.42);
      vec3 moon=still(uStillAt.xy+uStillAt.zw*clamp(view,vec2(.02),vec2(.98)),34.);
      float thick=.12+1.15*z-.35*clamp(-s.press/(9.*k),0.,1.);
      float through=dot(moon,vec3(.3,.5,.2));
      // Light that came in on the moon's side gathers on the other one.
      float gather=pow(max(0.,-dot(g,sun)),1.4)*exp(-pow((x-.38)/.3,2.));
      // The round moon itself, small and upside down: it stays where it is while the jelly swings before it.
      vec2 v=(small(p)-uInk.xy-uInk.zw*vec2(.44,.62))/uInk.z+n.xy*vec2(.5,.42);
      float disc=smoothstep(.265,.235,length(v))*(1.-line)*whole;
      float light=.2+.62*through+.62*disc+1.7*gather+.5*line+.34*smoothstep(uInk.y+uInk.w,uInk.y,q.y);
      vec3 col=exp(-thick*vec3(.03,mix(.6,.38,line),mix(3.3,2.6,line)))*light;
      // The edge of the floor behind, bent by the jelly.
      col*=mix(1.,.68,smoothstep(-4.*k,4.*k,(p.y-back)/uGrow.z+n.y*34.*k+n.x*10.*k));
      col*=mix(vec3(.86,.72,.5),vec3(1),smoothstep(0.,.16,x));
      // The far edge of the block, seen through it.
      float rear=shapeAt(q+vec2(-sun.x,-.75)*9.*k),deep=smoothstep(-5.*k,-9.*k,d)*(1.-line);
      col*=1.-.3*exp(-pow(rear/(2.2*k),2.))*deep;
      col+=vec3(.5,.34,.03)*exp(-pow((rear+4.*k)/(2.*k),2.))*deep*.5;
      // Small bubbles deep inside.
      vec2 b=(q-n.xy*7.*k)/(19.*k),id=floor(b);
      vec2 o=(b-id-.25-.5*vec2(hash(id),hash(id+3.)))*19.;
      float r=1.1+2.4*hash(id+9.)*hash(id+9.),l=length(o);
      if(hash(id+23.)>.62&&d<-6.*k)col=mix(col,col*mix(.55,2.1,smoothstep(-r,r,dot(o,-sun)+.3*o.y)),smoothstep(r+.7,r-.3,l)*.85);

      // Wet skin: a tall soft window on the moon's side, a small one opposite, one hard spark.
      vec3 f=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);
      vec2 w=vec2(dot(f.xy,sun),f.y);
      float window=smoothstep(.13,.03,abs(w.x-.7))*smoothstep(.62,.3,abs(w.y+.28));
      float small=smoothstep(.12,.05,abs(w.x+.62))*smoothstep(.4,.2,abs(w.y+.45));
      float graze=pow(1.-n.z,3.);
      col+=vec3(.78,.88,1.)*(window*mix(.34,.2,line)+small*.1+graze*.05+pow(max(0.,dot(f,normalize(uSun+vec3(0,-.3,.35)))),240.)*.9);
      // Where it stands it takes in less light.
      col*=mix(1.,.62,smoothstep(16.*k,0.,uFloor-q.y));
      float m=inside(d);
      c=mix(c,col,m);
      a=max(a,m);
    }
  }
  c*=1.-.75*smoothstep(uSize.y-70.,uSize.y,p.y);
  return vec4(c,a);
}`;
