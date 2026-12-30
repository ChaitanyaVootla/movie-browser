import { MOST_SMEARS } from "./smears";

export const MOST_DRIPS = 18;

/** Six thick wet paints side by side that run down a black wall; the letters are cut out of them, down to the wall. */
export const MATERIAL = `
float gSd,gBlob; int gCol,gNext; float gGush,gSeam;
vec3 paint(int i){
  if(i==0) return vec3(.25,.062,.018);
  if(i==1) return vec3(.74,.105,.27);
  if(i==2) return vec3(.86,.45,.03);
  if(i==3) return vec3(.09,.35,.72);
  if(i==4) return vec3(.8,.135,.015);
  return vec3(.86,.83,.75);
}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float dome(float e){e=clamp(e,0.,1.);return sqrt(max(0.,1.-(1.-e)*(1.-e)));}
/** How much of the pixel a letter covers; from the logo itself, its small alpha has too much noise for the distance. */
float letter(vec2 p){
  vec2 u=(p-uInk.xy)/uInk.zw,on=step(vec2(0),u)*step(u,vec2(1));
  float a=textureLod(uLogo,u,0.).a*on.x*on.y,s=max(1.,uInk.z*uView.z/float(textureSize(uLogo,0).x));
  return clamp((a-.5)*s+.5,0.,1.);
}
/** Css px to the letters, the noise of the small logo taken out. */
float calmInk(vec2 p){return (inkAt(p+vec2(2.1,.8))+inkAt(p+vec2(-.8,2.1))+inkAt(p+vec2(-2.1,-.8))+inkAt(p+vec2(.8,-2.1))+inkAt(p))*.2;}
float border(int i){return i<4?uEdge[0][i]:uEdge[1][i-4];}
/** Height of the paint, css px; q: where it was before a hand drew it along. Leaves what it found in the g's. */
float high(vec2 p,vec2 q){
  float k=uSheet.w,x=q.x+(noise(vec2(q.y/58.,q.x/200.))-.5)*9.*k;
  // Which of the six, and how far to the next one.
  bool right=p.x>uRight.x; int c=0; float seam=1e3,mid=0.,wide=1.;
  if(right){ float w=uRight.y,at=(x-uRight.x)/w; c=5-int(clamp(floor(at),0.,5.)); seam=min(fract(at),1.-fract(at))*w; mid=(fract(at)-.5)*2.; }
  else {
    for(int i=ZERO;i<5;i++){ float b=border(i+1); if(x>b) c=i+1; seam=min(seam,abs(x-b)); }
    float a=border(c),b=border(c+1); mid=(x-(a+b)*.5)/((b-a)*.5);
  }
  vec4 g=uGush[c];
  float d=1e3;
  if(!right){
    d=q.y-uSheet.y-(noise(vec2(q.x/31.,3.))-.5)*12.*k;
    if(q.y>uSheet.y-60.*k) for(int i=ZERO;i<${MOST_DRIPS};i++){
      vec4 a=uDrip[i]; if(abs(q.x-a.x)>40.*k) continue;
      float r=a.z*(.8+.42*smoothstep(a.y-46.*k,a.y,q.y));
      d=smin(d,length(vec2(q.x-a.x,q.y-clamp(q.y,uSheet.y-30.*k,a.y)))-r,13.*k);
    }
    d=max(d,q.x-border(6)-(noise(vec2(q.y/46.,9.))-.5)*7.*k);
  }
  // A pour of the finale: rounded in front, thin at its end.
  float pour=max(q.y-g.x+mid*mid*70.*k,g.y+mid*mid*34.*k-q.y); if(right) pour=max(pour,uRight.x-q.x);
  gGush=smoothstep(6.*k,-10.*k,pour);
  d=smin(d,pour,16.*k);
  float R=9.*k,h=0.;
  if(d<0.){
    h=8.*k*dome(-d/R);
    float calm=mix(.35,1.,smoothstep(2.,26.*k,gInk));
    h+=calm*3.4*k*(noise(vec2(q.x/(15.*k),q.y/(210.*k)-uFlow))-.5)*dome(-d/(2.*R));
    h-=calm*3.4*k*exp(-seam*seam/(46.*k*k));
    float to=(q.y-g.z)/(30.*k); h+=6.*k*g.w*exp(-to*to)*(1.-.6*mid*mid);
    h+=7.*k*gGush*exp(-pow((q.y-g.x+mid*mid*70.*k)/(46.*k),2.));
  }
  // What a click threw on it.
  gBlob=0.; int color=c;
  for(int i=ZERO;i<3;i++){
    vec4 b=uBlob[i],run=uBlobRun[i]; if(b.z<1.||gGush>.5) continue;
    vec2 v=q-b.xy; float t=atan(v.y,v.x),l=length(v); if(l>b.z*2.4+run.x) continue;
    float e=l-b.z*(1.+.13*sin(3.*t+run.z)+.09*sin(5.*t-run.z*2.)+.06*sin(9.*t+run.z*3.));
    for(int j=ZERO;j<6;j++){
      float n=hash(vec2(run.z,float(j))),m=hash(vec2(float(j)+4.,run.z)),w=(float(j)+n)*1.047;
      e=smin(e,length(v-vec2(cos(w),sin(w))*b.z*(1.2+.75*m))-b.z*(.07+.13*n)*run.y,9.*k);
      if(j<4){ float o=(float(j)-1.5+.7*(n-.5))*.42*b.z,z=o*o/b.z; e=smin(e,length(vec2(v.x-o,v.y-clamp(v.y,0.,b.z*.6-z+run.x*(.45+.55*m))))-b.z*(.085+.05*n),11.*k); }
    }
    if(e<0.){ h=h*.4+11.*k*run.w*dome(-e/(13.*k))+2.*k*(noise(v/(17.*k)+run.z)-.5); color=int(b.w+.5); d=min(d,e); gBlob=1.; }
    else if(d<0.) h-=1.6*k*run.w*exp(-e/(5.*k));
  }
  // Cut out round the letters; a pour goes over them.
  float e2=clamp((calmInk(p)+.4)/(6.5*k),0.,1.),open=e2*(2.-e2); h*=mix(open,1.,gGush);
  gSd=d; gCol=color; gSeam=gBlob>.5?9.:seam; gNext=mid*(right?-1.:1.)>0.?min(c+1,5):max(c-1,0);
  return h;
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uSheet.w; gInk=s.ink;
  vec2 pull=vec2(0);
  for(int i=ZERO;i<${MOST_SMEARS};i++){ vec2 d=p-uSmear[i].xy; pull+=uSmear[i].zw*exp(-dot(d,d)/(1500.*k*k)); }
  pull+=pull*.35*(noise(p/(5.*k))-.5)*min(1.,length(pull)/10.);
  vec2 q=p-pull;
  float hx=high(p+vec2(.8,0),q+vec2(.8,0)),hy=high(p+vec2(0,.8),q+vec2(0,.8)),h=high(p,q);
  // Where a line of text reaches over the picture's white floor it gets a soft shade.
  float shade=.8*smoothstep(64.,4.,s.text)*smoothstep(1.,30.,s.people)*smoothstep(uText.x-40.,uText.x-2.,p.y);
  if(gSd>6.) return vec4(0,0,0,shade);
  vec2 slope=vec2(hx-h,hy-h)/.8+s.slope*.9;
  slope*=1.55; float steep=length(slope); slope*=min(1.,2.2/max(steep,.01));
  vec3 n=normalize(vec3(-slope,1.));
  vec3 c=mix(paint(gCol),paint(gNext),.5*clamp(1.-gSeam*uView.z*.8,0.,1.));
  // Thick at the middle, darker and fuller where it turns away.
  c=mix(c*c*.75,c,smoothstep(.35,.95,n.z));
  float sun=max(0.,dot(n,normalize(vec3(-.42,-.56,.8))));
  c*=.3+.9*sun;
  // A tall window on the left, a dim one on the right: wet enamel.
  vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);
  float soft=mix(.3,1.,smoothstep(1.,20.*k,s.ink))*mix(.25,1.,smoothstep(2.*k,8.*k,gSeam));
  float win=smoothstep(.2,.1,abs(r.x+.56))*smoothstep(.5,.3,r.y)*smoothstep(-.95,-.75,r.y);
  float top=smoothstep(.16,.07,abs(r.y+.66))*smoothstep(.62,.35,abs(r.x+.1));
  float rim=smoothstep(.2,.05,abs(r.x-.82))*smoothstep(.6,.3,abs(r.y));
  c+=vec3(1.,.985,.96)*(win*.85+top*.6)*soft+c*rim*.5*soft;
  c+=vec3(.05,.055,.065)*pow(1.-n.z,2.);

  float cover=inside(gSd),cutOut=letter(p)*(1.-gGush);
  // Under the texts it lies in the dark.
  float dim=smoothstep(uText.x-26.*k,uText.x+8.*k,p.y)*smoothstep(uText.y+70.*k,uText.y+8.*k,p.x)*(1.-step(uSheet.z,p.y));
  c*=1.-mix(.86,.8,gGush)*max(dim,.9*smoothstep(26.,4.,s.text));
  float a=cover;
  // On the picture's white wall it throws a shadow.
  a*=smoothstep(uSheet.x,uSheet.x+44.,p.y)*smoothstep(1.,5.,s.people);
  a*=1.-smoothstep(uSize.y-46.,uSize.y-2.,p.y);
  c=mix(c,vec3(0),cutOut);
  float all=a+shade*(1.-a); c*=a/max(all,.001); a=all;
  return vec4(c,max(a,cutOut*step(gSd,3.)*smoothstep(uSheet.x,uSheet.x+20.,p.y)));
}`.replace("float gSd,gBlob;", "float gSd,gBlob,gInk;");
