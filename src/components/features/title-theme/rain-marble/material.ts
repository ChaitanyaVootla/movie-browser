/**
 * A long white marble stone in the rain, on the ridge of the still. `uStone`: right end, top, foot, depth of its end.
 * Water is drops that stand, runs that go down (`uRun` is their clock), and a film; the hand's field wipes it all off.
 */
export const RAIN_MARBLE = `
void lay(inout vec4 o,vec3 c,float a){a=clamp(a,0.,1.);o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
/** Drops that stand on the stone: xy which way their side leans, z 1 inside. */
vec3 beads(vec2 p,float cell,float r0,float r1,float seed,float many){
  vec2 g=p/cell,i=floor(g); float h=hash(i+seed),h2=hash(i+seed+17.),r=mix(r0,r1,h2*h2);
  vec2 c=(i+.5+(vec2(hash(i+seed+5.),hash(i+seed+9.))-.5)*max(0.,1.-2.4*r/cell))*cell,d=(p-c)/r;
  d.y*=d.y>0.?1.:.84; d.x+=.16*sin(d.y*2.+h*20.); float q=length(d*(1.+.16*sin(d.x*3.+h*30.)*cos(d.y*2.4+h2*20.)));
  float in1=smoothstep(1.,1.-1.6/(r*uView.z+1.6),q)*step(h,many);
  return vec3(d*in1,in1);
}
/** Runs: a heavy drop on its way down and the wet line behind it. w how much of the line. */
vec4 runs(vec2 p,float cell,float seed){
  float u=p.x/cell,i=floor(u),h=hash(vec2(i,seed)),h2=hash(vec2(i,seed+4.));
  float x=(i+.5+(h-.5)*.45)*cell+(3.2*sin(p.y*.043+h*20.)+1.5*sin(p.y*.117+h2*20.))*uK,H=uStone.z-uStone.y;
  float go=uRun*(.055+.075*h)+h2,head=uStone.y-14.+(H+120.)*(fract(go)+.018*sin(go*61.));
  float size=(3.4+2.2*h2)*uK; vec2 d=vec2(p.x-x,p.y-head)/size; d.y*=d.y<0.?.42:.95; float q=length(d),drop=smoothstep(1.,.72,q);
  float up=head-p.y,w=(1.7+.55*sin(p.y*.21+h*9.))*uK,line=smoothstep(w+.5,w-.5,abs(p.x-x))*step(0.,up)*smoothstep(190.*uK,20.*uK,up)*smoothstep(-.35,.25,sin(p.y*.31+h*40.)+up*-.006+1.);
  float some=step(h2,.72);
  return vec4(d*drop+vec2((p.x-x)/w*.8,0.)*line*(1.-drop),max(drop,line*.75),line)*some;
}
float streaks(vec2 p,float wide,float tall,float fast,float thin,float seed){
  p.x+=p.y*(.13+uGust*.55); float i=floor(p.x/wide),y=p.y/tall-uTime*fast/tall+hash(vec2(i,seed))*9.,j=floor(y),h=hash(vec2(i,j)+seed);
  float d=abs(fract(p.x/wide)-.2-.6*h)*wide,t=fract(y);
  return smoothstep(thin+.5,thin-.5,d)*smoothstep(0.,.45,t)*smoothstep(.62,.55,t)*step(h,.55*uRain);
}
/** The ground: level under the stone, then down to the ridge he walks on. */
float footAt(float x){return mix(uStone.z,uRidge.y,smoothstep(uStone.x+uStone.w*.6,uRidge.x,x));}
/** Blades of grass, their feet at y=foot: x cover, y how high up on the blade. */
vec2 grass(vec2 p,float foot,float wide,float high,float seed){
  vec2 best=vec2(0.); float u=p.x/wide;
  for(int m=ZERO;m<5;m++){
    float i=floor(u)+float(m)-2.,h=hash(vec2(i,seed)),h2=hash(vec2(i,seed+3.)),H=high*(.45+.75*h*h2+.25*h),t=(foot-p.y)/H;
    if(t<0.||t>1.) continue;
    float x=(i+.5+(h2-.5)*.9)*wide+((h-.5)*1.5+uGust*.5+.04*sin(uTime*2.+i))*H*t*t,w=(1.5+1.1*h2)*uK*(1.-t*t);
    float a=smoothstep(w*.5+.6,w*.5-.4,abs(p.x-x)); if(a>best.x) best=vec2(a,t);
  }
  return best;
}
/** A leaf of a beech: q along (x 0 stalk .. 1 tip) and across, shares of its length. */
vec4 leaf(vec2 q,vec4 r1){
  float t=clamp(q.x,0.,1.),half_=.36*pow(t,.62)*pow(1.-t,.72)*1.55+.004,a=abs(q.y);
  float vein=(q.x-a*.62)*8.5,saw=.012*abs(fract(vein+.5)-.5);
  float in1=smoothstep(.012,-.006,a-half_-saw)*step(0.,q.x)*step(q.x,1.),stalk=smoothstep(.016,.004,abs(q.y-.05*q.x*q.x*6.))*step(-.24,q.x)*step(q.x,.1);
  float mid=smoothstep(.017,.004,a),side=smoothstep(.13,.03,abs(fract(vein)-.5))*smoothstep(.0,.06,a)*smoothstep(1.05,.6,a/half_);
  float fold=cos(vein*6.2832)*.5;
  vec3 c=mix(vec3(.19,.052,.012),vec3(.41,.165,.028),clamp(.5+1.1*r1.x+.12*fold,0.,1.)); c=mix(c,vec3(.075,.026,.01),smoothstep(.35,1.05,a/half_+1.1*r1.x-.1*t)*.85);
  c=mix(c,vec3(.42,.21,.06),.6*max(mid,side*.3)); c*=(.9+.2*fold*(1.-mid))*(q.y>0.?.78:1.08);
  return vec4(mix(vec3(.2,.08,.025),c,in1),max(in1,stalk));
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uK; vec4 o=vec4(0.);
  vec4 wide=relief(p,620.*k),mid=relief(p+210.,210.*k),fine=relief(p+90.,64.*k),big=relief(p*vec2(.8,1.7)+77.,980.*k);
  float stone=uStone.x>0.?1.:0.,al=smoothstep(.12,.82,logoAt(p).a),people=smoothstep(0.,5.,s.people);
  // The still again, before the page fades it out, and its sky mirrored beyond its edge.
  float edge=uStillAt.x,mir=p.x<edge?2.*edge-p.x:p.x; vec3 sky=mix(vec3(.0045,.0045,.005),still(vec2(mir,p.y),1.),smoothstep(edge-10.,edge+190.*k,p.x));
  float own=stone*smoothstep(uSky.y,uSky.x,p.x)*(1.-uFlat);
  lay(o,sky,own*people);
  // The stone: front, the wet top we just look on to, the end that catches the light behind.
  vec2 a=vec2(p.x-uStone.x,uStone.y-p.y)+(fine.x*.9+mid.x*.9)*k*vec2(1.,1.);
  float arris=3.2*k,front=length(max(a+arris,0.))+min(max(a.x,a.y)+arris,0.)-arris;
  float D=uStone.w,tall=D*.42,top=max(max(-a.y,a.y-tall),a.x-a.y*D/tall),end=max(max(-a.x,a.x-D),max(uStone.y-tall*a.x/D-p.y,-(1e4)));
  float inF=inside(front)*stone,inT=inside(top)*stone,inE=inside(end)*stone;
  float body=max(inF,max(inT,inE));
  float mine=stone>.5?inF:al;
  if(body>0.||al>0.){
    // Water.
    float dry=smoothstep(.12,.62,-s.press/7.+fine.x*.22+mid.x*.12)*mine,thick=smoothstep(.4,2.6,s.press+fine.x)*(1.-dry);
    vec3 b1=beads(p,10.*k,1.*k,2.8*k,3.,.72),b2=beads(p+31.,26.*k,2.6*k,5.8*k,8.,.62); vec4 r1=runs(p,34.*k,2.),r2=runs(p+15.,57.*k,6.);
    // Pushed off by the hand it runs down from there.
    float gush=0.; for(int m=ZERO;m<4;m++){vec2 at=p+vec2(2.*sin(p.y*.07+p.x*.02),-(14.+19.*float(m)))*k;gush=max(gush,smoothstep(-2.,-6.,fieldAt(at).x)*(1.-.21*float(m)));}
    float drip=smoothstep(.62,.8,noise(vec2(p.x/(6.5*k),4.)))*gush*(1.-dry);
    vec3 w=b1; w=mix(w,b2,b2.z); w=mix(w,r1.xyz,r1.z); w=mix(w,r2.xyz,r2.z); w=mix(w,vec3(clamp(s.slope*.35+fine.yz*2.2,-.9,.9),.55),max(thick,drip*.85)); {vec2 to0=p-uWave.xy; float d0=length(to0)-uWave.z,wv=uWave.w*exp(-d0*d0/(170.*k*k))*step(.01,uWave.w); w=mix(w,vec3(to0/max(1.,length(to0))*clamp(-d0/(10.*k),-.95,.95),.95),clamp(wv*1.6,0.,1.)*(1.-dry));}
    w*=1.-dry; float film=1.-dry;
    // Rings where rain strikes.
    float ring=0.; for(int m=ZERO;m<2;m++){float cell=(34.+21.*float(m))*k,ph=uTime*(1.7+.6*float(m)); vec2 i=floor(p/cell+float(m)*.37); float h=hash(i+3.),n=floor(ph+h),t=fract(ph+h); vec2 c=(i-float(m)*.37+.25+.5*vec2(hash(i+n),hash(i-n)))*cell; ring+=smoothstep(1.3*k,.2,abs(length(p-c)-t*7.5*k))*(1.-t)*step(hash(i+n*3.),uRain*.75);}
    ring*=film;
    // Marble: white, clouded, with thin grey veins that branch at two sizes; wet it is darker and deeper.
    vec2 bend=w.xy*w.z*2.2*k; vec2 vp=vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6)/k; float v1=abs(sin(vp.y*.021+big.x*2.6+.5*wide.x+.12*mid.x)),v2=abs(sin(vp.y*.037+vp.x*.011+wide.x*2.2+.35*mid.x+2.));
    float some=smoothstep(-.25,.55,big.x+.5*wide.x),vein=.42*exp(-v1*15.)*some+.24*exp(-v1*3.2)*(.4+some)+.2*exp(-v2*22.)*smoothstep(.1,.7,wide.x-.3*big.x);
    vec3 m1=mix(vec3(.93,.92,.89),vec3(.36,.375,.39),clamp(vein,0.,1.))*(.95+.14*wide.x+.09*mid.x+.05*fine.x+.05*(hash(floor(p*uView.z*.7))-.5));
    m1*=mix(vec3(.94),vec3(.68,.69,.695),film); m1=pow(m1,vec3(mix(1.,1.1,film)));
    // Dull rain light from above, the glow of the horizon from the right, in the end the low sun.
    float down=(p.y-uStone.y)/(uStone.z-uStone.y),sun=uGold*smoothstep(0.,.45,uGold*1.5-(1.-p.x/uSize.x)*.7);
    vec3 n=normalOf(fine.yz*.35+mid.yz*.6+s.slope*.12);
    vec2 cut=vec2(inkAt(p+vec2(1.1,0.))-inkAt(p-vec2(1.1,0.)),inkAt(p+vec2(0.,1.1))-inkAt(p-vec2(0.,1.1)))/2.2;
    float wall=stone>.5?smoothstep(-uInk.z*.0026-.6,0.,s.ink)*al:0.; n=normalize(n+vec3(-cut*1.4*wall,0.));
    if(stone<.5) n=normalize(n+vec3(cut*.9*smoothstep(-uInk.z*.004-1.,0.,s.ink),0.));
    float bev=smoothstep(-4.5*k,-.3,front)*stone; n=normalize(n+bev*vec3(a.x>a.y?.8:0.,a.y>=a.x?-.8:0.,0.));
    vec3 light=vec3(.76,.79,.83)*(.66+.5*max(0.,dot(n,normalize(vec3(.12,-.72,.62)))))*mix(1.08,.8,clamp(down,0.,1.))+vec3(1.,.55,.26)*.5*pow(max(0.,dot(n,normalize(vec3(.86,.1,.45)))),2.)*(.25+.75*smoothstep(-260.*k,0.,p.x-uStone.x));
    light=mix(light,vec3(.3,.31,.36)+vec3(1.5,1.02,.6)*1.5*mix(.42,1.,smoothstep(0.,uStone.x+1.,p.x+mid.x*40.))*pow(max(0.,dot(normalize(n+vec3(mid.yz*.5+wide.yz*1.6,0.)),normalize(vec3(.8,-.3,.5)))),1.4),sun);
    vec3 c=m1*light;
    // Letters: cut deep, the ground of the cut dark with wet sand.
    if(stone>.5){
      float sh=smoothstep(1.2,-1.6,inkAt(p+mix(vec2(1.1,-1.9),vec2(4.6,-1.7),sun)*max(1.,uInk.z*.0022)));
      vec3 bed=mix(vec3(.027,.024,.021),vec3(.05,.027,.012),sun)*(1.+.22*fine.x)*mix(1.25,.7,sh); vec3 lc=mix(bed,c*mix(.5,1.,sun),wall*.6*smoothstep(-.2,.7,dot(normalize(cut+1e-4),mix(vec2(.2,.98),vec2(-.95,.3),sun))));
      c=mix(c,lc,al); c+=vec3(.5,.5,.48)*light*smoothstep(2.4,.3,s.ink)*(1.-al)*max(0.,dot(normalize(cut+1e-4),vec2(-.25,.95)))*.36;
    }
    // Drops: dark at the side of the light, a bright bow on the other one, one small spark.
    vec2 to=mix(vec2(.3,-.95),vec2(.95,-.3),sun); float q=min(1.,length(w.xy)),lean=dot(w.xy,to);
    c*=1.-w.z*.46*smoothstep(.1,.95,lean*.6+q*.5); c+=m1*light*w.z*.8*smoothstep(.05,.9,-lean)*(1.+.9*sun);
    c+=mix(vec3(.8,.85,.9),vec3(1.4,1.,.6),sun)*w.z*smoothstep(.34,.12,length(w.xy-to*.5))*.6;
    c+=vec3(.7,.75,.8)*ring*.17; c*=1.-ring*.06;
    c+=vec3(.55,.6,.66)*film*(1.-w.z)*pow(max(0.,dot(n,normalize(vec3(.08,-.5,.86)))),60.)*.05;
    c+=m1*light*dry*.05*s.fresh; c*=1.+.5*bev*max(0.,-n.y)*(1.-al);
    // It stands in the grass: dark and splashed at its foot, and where the texts lie on it.
    c*=mix(1.,.22,smoothstep(.8,1.04,down+wide.x*.07+mid.x*.05)*stone)*mix(mix(1.,.25,stone),1.,smoothstep(-10.,30.*k,s.text));
    vec3 tc=m1*(vec3(.7,.74,.8)*.95+vec3(1.,.6,.3)*.22)*(1.+.25*mid.x)+vec3(.9,.92,.95)*pow(max(0.,.5+.9*fine.x+.5*mid.x),5.)*.05; tc=mix(tc,m1*vec3(1.6,1.05,.6),sun);
    vec3 ec=m1*(vec3(.62,.4,.26)*mix(.62,.16,clamp(down,0.,1.))*mix(.75,1.25,smoothstep(0.,D,a.x))+.035)*(1.+.35*mid.x+.2*fine.x)+vec3(1.,.7,.42)*b1.z*.12; ec=mix(ec,m1*vec3(2.,1.24,.62)*mix(1.,.5,clamp(down,0.,1.)),sun);
    if(stone>.5){ lay(o,ec,inE); lay(o,tc,inT); lay(o,c,inF); } else lay(o,min(c*1.35,vec3(1.)),al);
  }
  // A leaf that the rain has brought and stuck to it.
  vec2 lp=(p-uLeaf.xy); float cs=cos(uLeaf.z),sn=sin(uLeaf.z); vec2 lq=vec2(cs*lp.x+sn*lp.y,(-sn*lp.x+cs*lp.y)/max(.12,uLift.y))/uLeaf.w+vec2(.5,0.);
  vec2 ls=lp-vec2(-1.2,2.2)*k*(1.+uLift.x*9.); vec2 lq2=vec2(cs*ls.x+sn*ls.y,(-sn*ls.x+cs*ls.y)/max(.12,uLift.y))/uLeaf.w+vec2(.5,0.);
  if(max(abs(lq.x-.5),abs(lq.y))<.95){
    vec4 lf=leaf(lq,mid*.6+fine*.7),shade=leaf(lq2,mid); lay(o,vec3(0.),shade.a*.5*(1.-.8*uLift.x)*max(mine,inF));
    vec3 lw=beads(p+uLeaf.xy*-1.,9.*k,1.*k,2.6*k,21.,.5); vec3 lc=lf.rgb*(vec3(.95,.95,.98)*mix(1.,.8,uLift.x)+vec3(1.3,.75,.3)*uGold); lc+=vec3(.7,.75,.8)*(lw.z*smoothstep(.4,.1,length(lw.xy-vec2(.1,-.5)))*.45+pow(max(0.,.4+fine.x),4.)*.05);
    lay(o,lc,lf.a*people);
  }
  // Grass of the ridge, in front of its foot.
  float slope=smoothstep(uStone.x,uStone.x+80.*k,p.x)*(1.-uFlat),line=footAt(p.x)+slope*(wide.x*26.+mid.x*7.)*k*smoothstep(uRidge.x,uRidge.x-60.*k,p.x),ground=stone*(1.-smoothstep(uRidge.x-60.*k,uRidge.x+20.*k,p.x)*(1.-uFlat));
  if(ground>0.&&p.y>line-60.*k){
    lay(o,vec3(.0062,.0058,.005)*(1.+.4*wide.x),ground*people*smoothstep(line-3.*k,line+9.*k,p.y+wide.x*8.));
    float high=mix(23.,38.,smoothstep(uStone.x-40.*k,uStone.x+20.*k,p.x))*k; vec2 g1=grass(p,line+7.*k,6.*k,high,1.),g2=grass(p,line+27.*k,7.5*k,high*1.15,5.),g3=grass(p,line+4.*k,3.1*k,high*.55,9.);
    lay(o,vec3(.017,.016,.012)*(.4+g3.y),g3.x*ground*people); lay(o,vec3(.03,.029,.022)*(.3+1.3*g1.y)+vec3(.2,.11,.05)*g1.y*g1.y*(.16+1.3*uGold),g1.x*ground*people); lay(o,vec3(.014,.014,.011)*(.4+g2.y),g2.x*ground*people);
  }
  // Rain in the air, and what jumps off the top of the stone.
  if(uRain>0.){
    float r=streaks(p,7.*k,120.*k,1150.*k,.45,1.)*.11+streaks(p+3.,15.*k,210.*k,1550.*k,.6,5.)*.14+streaks(p+9.,37.*k,330.*k,2100.*k,.9,9.)*.17;
    float hop=0.; if(stone>.5&&p.x<uStone.x+D){float cell=9.*k,ph=uTime*3.1,i=floor(p.x/cell),h=hash(vec2(i,2.)),t=fract(ph+h),e=hash(vec2(i,floor(ph+h))); vec2 c=vec2((i+.5+(e-.5)*t*2.4)*cell,uStone.y-tall*.6-(26.*e*t-30.*t*t)*k); hop=smoothstep(1.3*k,.3*k,length(p-c))*(1.-t)*step(e,uRain);}
    lay(o,vec3(.72,.76,.82),(r*mix(.45,1.,smoothstep(0.,40.,s.text))*mix(1.,.6,body)*smoothstep(uSize.y,uSize.y-60.*k,p.y)+hop*.6)*smoothstep(-2.,10.,s.people));
  }
  return vec4(o.rgb/max(o.a,.001),o.a);
}`;
