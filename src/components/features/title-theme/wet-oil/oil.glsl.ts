/**
 * Wet oil paint. Strokes lie in "lanes" that begin where the braid leaves the still and fan out over the dark side:
 * x of a lane = css px left of the still, y = css px from the middle of the braid, both at the scale of the title.
 */
export const MOST_PULSES = 6;

export const OIL_MATERIAL = `
/** Where the lanes run, and how far they have fanned out, \`t\` from the still. */
/** On a phone they run under the picture and come down from the left border. */
float across(float t){return smoothstep(.42,1.05,t*uK/uSize.x);}
float middle(float t){if(uPhone>.5) return uLane.y-.17*uStillAt.w*across(t)+3.*uK*sin(t/47.+1.); return uLane.y+uK*(-34.*smoothstep(0.,210.,t)+74.*smoothstep(190.,640.,t)+7.*sin(t/47.+1.)*smoothstep(0.,120.,t));}
float fan(float t){if(uPhone>.5) return uLane.z*(.60+.62*across(t)); return uLane.z*(.62+1.05*smoothstep(0.,430.,t));}
vec2 toLane(vec2 p){float t=(uLane.x-p.x)/uK;return vec2(t,(p.y-middle(t))/(uK*fan(t)));}
vec2 fromLane(vec2 l){return vec2(uLane.x-l.x*uK,middle(l.x)+l.y*uK*fan(l.x));}

const vec3 INDIGO=vec3(.0065,.0085,.036),VIOLET=vec3(.060,.030,.150),BLUE=vec3(.006,.115,.46),CYAN=vec3(.10,.62,.98),PINK=vec3(.70,.030,.26),ROSE=vec3(1.,.26,.50);

/** What the painter would put down here. */
vec3 pigment(vec2 l){
  vec2 p=fromLane(l);
  float n=noise(l/vec2(120.,17.)+3.),m=noise(l/vec2(64.,9.)+40.),far=max(uPhone,smoothstep(40.,300.,l.x));
  vec3 c=mix(INDIGO*1.5,VIOLET,smoothstep(.25,.8,n)*.9);
  // The braid runs on.
  float b=l.y+9.*(n-.5);
  float blue=exp(-pow(b/21.,2.)),core=exp(-pow((b-6.+16.*(m-.5))/7.,2.))*smoothstep(.25,.7,m);
  c=mix(c,BLUE,blue*.95);
  c=mix(c,CYAN,core*mix(.85,.6,far));
  // The other sister's hair beside it.
  float rose=exp(-pow((b+mix(33.,25.,uPhone))/12.,2.))*far;
  c=mix(c,PINK,rose*(.35+.65*smoothstep(.2,.6,m)));
  c=mix(c,ROSE,rose*smoothstep(.55,.85,m)*.8);
  // And once more, thinner, below.
  c=mix(c,PINK*.55+VIOLET*.4,exp(-pow((b-29.)/6.,2.))*smoothstep(.42,.75,n)*far);
  // Near the picture its own colours, drawn out of it.
  vec3 edge=still(vec2(uLane.x+10.*uK+.12*max(0.,l.x)*uK,clamp(p.y,uStillAt.y+4.,uStillAt.y+uStillAt.w-6.)),11.*uK);
  edge=mix(edge,vec3(.10,.42,1.)*dot(edge,vec3(.4,.5,.3)),.55);
  c=mix(c,edge*1.35,smoothstep(130.,0.,l.x)*uWide);
  // One calm coat where the title and the texts are.
  float quiet=smoothstep(uCalm.y-mix(34.,11.,uPhone)*uK,uCalm.y-2.*uK,p.y)*smoothstep(uCalm.x+14.*uK,uCalm.x-40.*uK,p.x);
  c=mix(c,mix(INDIGO,vec3(.013,.011,.052),n),quiet*.96);
  return c*mix(1.,.45,smoothstep(uCalm.y+150.*uK,uSize.y,p.y));
}

/** Bristles across (y) and along (x) a stroke, 0..1. */
float hairs(vec2 q,float own,float g){return .66*noise(vec2(q.x/120.+own*31.,q.y/(3.9*g)+own*17.))+.34*noise(vec2(q.x/46.+own*11.,q.y/(1.6*g)));}
/** How far into the picture strokes may reach: never over the braid and its end. */
float reach(float y){float v=(fromLane(vec2(0.,y)).y-uStillAt.y)/uStillAt.w;return mix(-58.,-10.,smoothstep(.09,.135,v)*smoothstep(.84,.76,v)*uWide);}

/** Lines of bristles that run along the angle a: how high (-.5 .. .5) and their slope across. */
vec2 combAt(vec2 p,float a){
  vec2 q=vec2(cos(a)*p.x+sin(a)*p.y,-sin(a)*p.x+cos(a)*p.y)/uK; float own=a*3.1,up=hairs(q+vec2(0,.45),own,1.1),down=hairs(q-vec2(0,.45),own,1.1);
  return vec2((up+down)*.5-.5,(up-down)/.9);
}
struct Coat{vec3 color;vec2 slope;float groove;float own;float on;};
/** One layer of strokes: \`cell\` how far apart, \`half_\` their half length and width, \`tilt\` how freely they lie. */
void coat(inout Coat o,vec2 l,vec2 cell,vec2 half_,float tilt,float share,float seed){
  float g=max(1.,.98/fan(l.x)),px=1.3/(uK*fan(l.x)*uView.z);
  vec2 at=floor(l/cell); float best=-1.,mask=0.; vec2 mid_=vec2(0),q_=vec2(0); float own_=0.,w_=1.,a_=0.;
  for(int j=ZERO-2;j<=2;j++)for(int i=ZERO-1;i<=1;i++){
    vec2 id=at+vec2(i,j); float own=hash(id+seed); if(own>share) continue;
    vec2 mid=(id+.5+.62*(vec2(hash(id+seed+7.3),hash(id+seed+19.1))-.5))*cell;
    float gate=-1e3; if(uWide<.5){if(mid.y<-37.+13.*hash(id+seed+63.)) continue;} else {if(mid.x<-.5*half_.x) continue; gate=reach(mid.y)*(.2+.8*hash(id+seed+63.));}
    float a=tilt*(hash(id+seed+31.7)-.5)*2.; vec2 d=l-mid; vec2 q=vec2(cos(a)*d.x+sin(a)*d.y,-sin(a)*d.x+cos(a)*d.y);
    q.y+=q.x*q.x*.0011*(hash(id+seed+3.9)-.5);
    float w=half_.y*(.72+.5*hash(id+seed+51.)),u=q.x/half_.x,v=q.y/w;
    if(abs(v)>1.||abs(u)>1.15) continue;
    // Strokes begin full (right) and end dry and ragged.
    float ragged=noise(vec2(q.y/(3.3*g)+own*90.,own*50.)),end=.62+.5*ragged;
    if(u>end||-u>.86+.12*ragged) continue;
    // Set down where the picture ends, each hair of the brush a little elsewhere.
    float begin=l.x-gate-9.*ragged; if(begin<0.) continue;
    float dry=hairs(q,own,g)-(u-.24)*.60; if(u>.24&&dry<0.) continue;
    float rank=hash(id+seed+77.);
    if(rank>best){best=rank;mask=smoothstep(0.,px*2.,min((1.-abs(v))*w,min((end-u)*half_.x*.25,begin)))*(u>.24?smoothstep(0.,.10,dry):1.);mid_=mid;q_=q;own_=own+hash(id+seed+5.);w_=w;a_=a;}
  }
  if(best<0.) return;
  float hs[4],e=.45; for(int i=ZERO;i<4;i++) hs[i]=hairs(q_+(i==0?vec2(0):i==1?vec2(0,e):i==2?vec2(0,-e):vec2(3.,0)),own_,g);
  float r=hs[0],dv=(hs[1]-hs[2])/(2.*e),du=(hs[3]-r)/3.;
  float v=abs(q_.y)/w_,lip=exp(-pow((v-.90)/.10,2.)),lump=noise(q_/vec2(17.,7.)+own_*9.);
  float full=smoothstep(.75,-.9,q_.x/half_.x);
  float dl=(noise((q_+vec2(0,1.))/vec2(17.,7.)+own_*9.)-lump),dk=(noise((q_+vec2(2.,0))/vec2(17.,7.)+own_*9.)-lump)/2.;
  // Slope along and across the stroke, then turned back into the lane.
  vec2 t=vec2(du*2.6+dk*7.*full,dv*2.9*g+dl*6.5*full-sign(q_.y)*lip*(v-.90)/.10*1.9*(.4+full));
  t=vec2(cos(a_)*t.x-sin(a_)*t.y,sin(a_)*t.x+cos(a_)*t.y);
  // One load of the brush carries more than one colour.
  vec3 load[2]; for(int i=ZERO;i<2;i++) load[i]=pigment(mid_+(i==0?vec2(q_.x*.35,q_.y*.45):vec2(0.,(own_>1.?1.:-1.)*half_.y*1.5)));
  vec3 c=load[0],two=load[1];
  c=mix(c,two,smoothstep(.45,.75,noise(vec2(q_.x/150.+own_*3.,q_.y/3.4+own_*41.)))*.75);
  o.color=mix(o.color,c*(.70+.60*r)*(1.+.25*lip),mask); o.slope=mix(o.slope,t,mask); o.groove=mix(o.groove,smoothstep(.46,.20,r),mask); o.own=mask>.5?own_:o.own; o.on=max(o.on,mask);
}

vec4 material(Surface s){
  // The whirl turns what lies under it.
  vec2 p=s.p,w=p-uWhirl.xy; float far=length(w)/uWhirl.w,turn=uWhirl.z*exp(-far*far*1.6);
  // It leaves the picture where it is.
  turn*=mix(1.,smoothstep(uLane.x+4.*uK,uLane.x-150.*uK,s.p.x),uWide)*mix(1.,smoothstep(-30.,70.,toLane(s.p).y),uPhone);
  p=uWhirl.xy+vec2(cos(turn)*w.x+sin(turn)*w.y,-sin(turn)*w.x+cos(turn)*w.y);
  // What the hand has smeared: dragged along, combed by its bristles.
  float near=smoothstep(2.*uK,20.*uK,s.ink); vec2 hold=p;
  vec4 mark=vec4(s.press,s.fresh,s.stroke); vec2 bank=s.slope;
  if(abs(turn)>.002&&uFieldAt.y>.5){mark=fieldAt(p); mark.zw=vec2(cos(turn)*mark.z-sin(turn)*mark.w,sin(turn)*mark.z+cos(turn)*mark.w); bank=vec2(0);}
  float along=length(mark.zw),k=clamp(-mark.x/8.,0.,1.)*min(1.,along*1.5)*mix(1.,smoothstep(3.,-6.,(s.p.x-uLane.x)/uK),uWide); vec2 dir=mark.zw/max(.05,along),back=vec2(cos(turn)*dir.x+sin(turn)*dir.y,-sin(turn)*dir.x+cos(turn)*dir.y);
  float streak=.5; vec2 comb=vec2(0);
  if(k>.01){
    // One bristle leaves one long thin line. Lines need one direction, so the way is taken in steps of 15 degrees, one runs into the next.
    float a=atan(back.y,back.x)/.2618,i=floor(a),f=smoothstep(.3,.7,a-i);
    vec2 way[2]; for(int j=ZERO;j<2;j++) way[j]=combAt(hold,(i+float(j))*.2618);
    vec2 both=mix(way[0],way[1],f)/sqrt(f*f+(1.-f)*(1.-f));
    streak=clamp(.5+both.x,0.,1.); comb=vec2(-dir.y,dir.x)*both.y;
  }
  p-=back*k*(20.+90.*streak)*uK;
  // Nothing is dragged out of the picture.
  p.x=mix(p.x,min(p.x,max(s.p.x,uLane.x-3.)),uWide);

  vec2 l=toLane(p); l.y=mix(l.y,max(l.y,min(toLane(s.p).y,-14.)),uPhone); vec2 l0=toLane(hold); mat2 J=mat2(dFdx(l0.x),-dFdy(l0.x),dFdx(l0.y),-dFdy(l0.y))*uView.z;
  // Under the strokes a thin first coat.
  Coat o=Coat(INDIGO*1.6,vec2(0),0.,0.,uWide>.5?smoothstep(-1.,1.,l.x+5.*noise(vec2(l.y/3.,1.))):smoothstep(-19.,-15.,l.y));
  // Broad ones first, then finer and freer ones. One call in a loop: written out three times it takes seconds to compile.
  for(int i=ZERO;i<3;i++){
    vec3 a=i==0?vec3(150.,25.,.10):i==1?vec3(104.,15.,.17):vec3(66.,11.,.30),b=i==0?vec3(150.,25.,1.):i==1?vec3(84.,13.,.72):vec3(46.,7.5,.42);
    coat(o,l,a.xy,b.xy,a.z,b.z,float(i)*200.);
  }
  vec2 slope=J*o.slope*1.15;
  vec3 c=o.color;
  float quiet=smoothstep(uCalm.y-30.*uK,uCalm.y,s.p.y)*smoothstep(uCalm.x+14.*uK,uCalm.x-40.*uK,s.p.x);

  // The brush in the hand has paint of its own: to the left the blue, to the right the pink.
  if(k>.01){
    float side=smoothstep(-.35,.35,dir.x),two=noise(hold/vec2(90.,60.)+4.);
    vec3 own=mix(mix(mix(INDIGO*3.,BLUE*1.15,smoothstep(.2,.55,streak)),CYAN,smoothstep(.56,.80,streak+.45*(two-.5))),mix(mix(VIOLET,PINK,smoothstep(.2,.5,streak)),ROSE,smoothstep(.60,.86,streak+.45*(two-.5))),side);
    // The brush runs dry: between its hairs the old coat shows.
    float lay=smoothstep(.20,.42,k+.62*(streak-.5))*mix(.16,1.,near),wet_=lay*smoothstep(.14,.40,streak+.42*mark.y*k);
    c=mix(c*(1.-.35*lay),own,wet_*.9);
    slope=mix(slope,comb*3.2,lay)+bank*.16*near;
    o.groove=mix(o.groove,smoothstep(.40,.12,streak),lay);
  }
  // The letters press into the wet paint: it is heaped up round them and lies in their shade.
  float ink=inkAt(s.p); vec2 out_=vec2(inkAt(s.p+vec2(1.5,0))-ink,inkAt(s.p+vec2(0,1.5))-ink)/1.5;
  float heap=exp(-pow((ink-5.*uK)/(2.6*uK),2.));
  slope-=out_*heap*(ink-5.*uK)/(2.6*uK)*1.1*step(0.,ink);
  float shade=smoothstep(7.*uK,-2.*uK,inkAt(s.p-vec2(-uSun.x,uSun.y)*-7.*uK*vec2(1.,1.)));

  vec3 n=normalOf(slope*mix(1.,.55,quiet));
  vec3 sun=normalize(vec3(.62,-.55,.62)),h=normalize(sun+vec3(0,0,1.));
  float day=max(0.,dot(n,sun));
  c*=.30+1.25*day; c*=1.-.55*shade;
  // Whatever colour comes to lie there, it is dark close to the letters.
  c*=mix(.40,1.,smoothstep(0.,mix(17.,24.,uPhone)*uK,ink));
  // Wet: a hard gleam of the lamp and a soft one of the room.
  float gleam=pow(max(0.,dot(n,h)),70.),room=pow(max(0.,dot(n,normalize(vec3(-.5,-.35,.8)))),14.);
  float lum=dot(c,vec3(.3,.5,.2));
  c+=(vec3(.62,.80,1.)*gleam*(.30+1.3*min(.5,lum))+vec3(.20,.12,.42)*room*.10)*mix(1.,.20,quiet)*mix(1.,.6,smoothstep(0.,.3,-l.x/100.));

  // Sparks run in the grooves.
  vec3 volt=vec3(.09,.50,1.);
  float gate=smoothstep(.42,.75,noise(s.p/(26.*uK)+9.)),glow=0.;
  for(int i=ZERO;i<${MOST_PULSES};i++){
    vec4 u=uPulse[i]; if(u.w<=0.) continue;
    float d=length((s.p-u.xy)*vec2(1.,1.25))+30.*uK*(noise(s.p/(40.*uK))-.5)-u.z;
    glow+=u.w*(exp(-pow(d/(15.*uK),2.))*1.5+.55*exp(-max(0.,-d)/(80.*uK))*step(d,0.)*gate);
  }
  // Some of them never go out near the braid.
  float rest_=exp(-pow((l.y-24.)/17.,2.))*exp(-pow((l.x-190.)/190.,2.))*step(.45,fract(o.own*7.7))*uCharge*1.5;
  glow+=rest_*smoothstep(.35,.75,noise(vec2(l.x/34.,o.own*40.)));
  float vein=o.groove*o.groove;
  c+=(volt*vein*1.25+vec3(.40,.80,1.)*pow(o.groove,9.)*.6+volt*.05)*min(1.6,glow)*mix(1.,.38,quiet);

  // The still, as far as the paint has not reached.
  vec3 view=still(s.p,1.);
  vec3 all=mix(view,c,o.on);
  float cover=max(o.on,mix(smoothstep(uStillAt.y+.42*uStillAt.w,uStillAt.y+.62*uStillAt.w,s.p.y),smoothstep(uLane.x+300.*uK,uLane.x+170.*uK,s.p.x),uWide));
  float calm=smoothstep(2.*uK,60.*uK,s.text);
  all*=mix(.42,1.,calm);
  // The letters.
  vec4 word=logoAt(s.p); vec3 metal=word.rgb/max(word.a,.02);
  metal=metal*1.55+volt*.35*min(1.,glow)*smoothstep(-6.*uK,0.,ink);
  all=mix(all,metal,word.a); cover=max(cover,word.a);
  all*=mix(smoothstep(uSize.y,uSize.y-60.*uK,s.p.y),1.,word.a);
  return vec4(all,cover*max(uPhone,smoothstep(0.,5.,s.people)));
}`;
