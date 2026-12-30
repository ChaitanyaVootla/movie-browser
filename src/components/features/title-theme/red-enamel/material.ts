import { MOST_RUNS, MOST_SPLATS } from "./paint";

/**
 * Thick red enamel over yellow enamel letters. The red is one soft union of splats and runs, worked out with its slope
 * (x distance, yz which way it grows, w how wide it is there), so its edge and its gloss are sharp at every size.
 */
export const MATERIAL = `
vec4 join(vec4 a,vec4 b,float k){float h=clamp(.5+.5*(b.x-a.x)/k,0.,1.);vec4 m=mix(b,a,h);m.x-=k*h*(1.-h);return m;}
vec4 ball(vec2 p,vec2 c,float r){vec2 d=p-c;float l=max(length(d),.001);return vec4(l-r,d/l,r);}
/** From a to b, r0 thick at a and r1 at b. */
vec4 rod(vec2 p,vec2 a,vec2 b,float r0,float r1){vec2 e=b-a;float t=clamp(dot(p-a,e)/max(dot(e,e),.01),0.,1.);vec2 d=p-a-e*t;float l=max(length(d),.001),r=mix(r0,r1,t);return vec4(l-r,d/l,r);}
vec4 splat(vec4 o,vec2 p,vec4 s,float open){
  vec2 d=p-s.xy; float l=length(d),R=s.z*open; if(l>R*3.3+20.) return o;
  o=join(o,ball(p,s.xy+vec2(.05,-.03)*R,R*.58),R*.12);
  float N=21.,a=atan(d.y,d.x)/6.2831853*N,j0=floor(a);
  for(int m=ZERO;m<3;m++){
    float j=mod(j0+float(m)-1.,N),h=hash(vec2(j,s.w)),h2=hash(vec2(j+40.,s.w)),h3=hash(vec2(j+80.,s.w));
    float w=(j+.5+.7*(h2-.5))*6.2831853/N; vec2 u=vec2(cos(w),sin(w));
    float reach=R*(.66+.2*h2+1.05*h*h*h*h);
    // A tongue that gets thin, with a small bead at its end; beyond it what tore off, long in its way.
    o=join(o,rod(p,s.xy+u*R*.44,s.xy+u*reach,R*(.1+.07*h3),R*(.012+.022*h2)),R*.16);
    o=join(o,ball(p,s.xy+u*reach,R*(.026+.05*h3*h3)),R*.05);
    float off=reach+R*(.12+.5*h3);
    if(h2>.3) o=join(o,rod(p,s.xy+u*off,s.xy+u*(off+R*(.05+.26*h2*h)),R*(.008+.012*h),R*(.014+.05*h3*h2)),1.);
    if(h>.35) o=join(o,ball(p,s.xy+u*(off+R*(.3+.8*h2))+vec2(-u.y,u.x)*R*.09,R*(.01+.026*h3)),1.);
  }
  return o;
}
vec4 red(vec2 p){
  vec4 o=vec4(400.,0.,0.,10.);
  for(int i=ZERO;i<${MOST_SPLATS};i++) if(uSplat[i].z>0.) o=splat(o,p,uSplat[i],uOpen[i]);
  for(int i=ZERO;i<${MOST_RUNS};i++){
    vec4 r=uRun[i]; if(r.w<=0.||abs(p.x-r.x)>r.w*3.+14.||p.y<r.y-r.w*3.||p.y>r.z+r.w*4.) continue;
    float s=r.x*.37,x=r.x+(sin(p.y*.031+s)+.6*sin(p.y*.077+s*2.))*r.w*.2;
    float long_=max(r.z-r.y,.01),t=clamp((p.y-r.y)/long_,0.,1.),w=r.w*mix(.86,.52,smoothstep(0.,.5,t))*(1.+.12*sin(p.y*.05+s*5.));
    vec4 trail=vec4(length(vec2(p.x-x,max(0.,max(r.y-p.y,p.y-r.z))))-w,sign(p.x-x)*step(0.,1.),0.,w);
    trail.y=clamp((p.x-x)/max(1.,w*.35),-1.,1.);
    o=join(o,trail,7.);
    // The thick end: a drop, longer above than below.
    vec2 d=p-vec2(x,r.z); d.y*=d.y<0.?.5:1.; float l=max(length(d),.001);
    o=join(o,vec4(l-r.w,d/l,r.w),6.);
  }
  return o;
}
/** What a wet surface sees: a tall cold window on the left, a lamp above, fire low on the right, the dark. */
vec3 around(vec3 n,float hard){
  vec3 r=reflect(vec3(0,0,-1),n); float e=mix(.2,.035,hard);
  float tall=smoothstep(-.8-e,-.8+e,r.x)*smoothstep(-.5+e,-.5-e,r.x)*smoothstep(-.8-e,-.6,r.y)*smoothstep(.62+e,.5-e,r.y);
  vec2 w=r.xy-vec2(-.1,-.72); float lamp=smoothstep(.17+e,.17-e,length(w*vec2(.55,1.)));
  float fire=smoothstep(.3,.62,r.x)*smoothstep(.97,.75,r.x)*smoothstep(-.4,.15,r.y);
  return vec3(.9,.95,1.)*(tall*.75+lamp*.85)+vec3(1.,.3,.05)*fire*.5+vec3(.035,.04,.055)*smoothstep(.1,-.9,r.y);
}
vec4 material(Surface s){
  vec2 p=s.p-uJolt; vec4 big=relief(p,520.),fine=relief(p+40.,130.);
  // The ground: the still's own rock, without the page's fade, and beyond its edge its darkness.
  float inStill=smoothstep(uStillAt.x-10.,uStillAt.x+160.,s.p.x);
  vec3 c=mix(still(vec2(max(s.p.x,uStillAt.x+30.),s.p.y),46.)*.8+vec3(.0012,.0025,.004),still(s.p,1.),inStill);
  float low=smoothstep(uSize.y,uSize.y-110.,s.p.y);
  // The letters: thick yellow enamel, a rounded edge, the logo's own black behind.
  vec4 logo=logoAt(p); float ink=inkAt(p);
  vec2 slopeInk=vec2(inkAt(p+vec2(3,0))-inkAt(p-vec2(3,0)),inkAt(p+vec2(0,3))-inkAt(p-vec2(0,3)))/6.;
  float unit=uInk.z/500.,round1=smoothstep(-7.*unit,-1.*unit,ink)*smoothstep(3.,-1.,ink);
  float yellow=logo.a*smoothstep(.12,.4,logo.r);
  vec3 nl=normalOf(slopeInk*round1*1.25*yellow+big.yz*2.2);
  float near=smoothstep(26.,0.,ink); c*=1.-.55*near*(1.-logo.a);
  vec3 body=logo.rgb/max(logo.a,.05);
  float gleam=exp(-pow((p.x+.45*p.y-uGleam.x)/(34.*unit),2.))*uGleam.y;
  vec3 letter=body*(.8+.28*max(0.,dot(nl,uSun))/uSun.z)+yellow*(around(nl,.85)*.7+vec3(1.,.97,.85)*gleam*1.2);
  c=mix(c,letter,logo.a);
  // The red.
  float mark=clamp(-s.press/9.,0.,1.),lip=max(s.press,0.);
  vec4 r=red(p+big.yz*20.*vec2(1.,.4)); 
  float front=uFlood+(noise(vec2(p.x/74.,3.))-.5)*170.+(noise(vec2(p.x/27.,9.))-.5)*70.-smoothstep(uEnd-190.,uEnd,p.x)*900.;
  if(uFlood>-150.){float w=(noise(vec2(p.x/74.+.02,3.))-noise(vec2(p.x/74.-.02,3.)))*-1.5; r=join(r,vec4(p.y-front,normalize(vec2(w*8.,1.)),13.),22.);}
  // Wiped off, a roll of it before the blade.
  float blade=p.x+.3*p.y-uWipe; r.x=max(r.x,-blade+0.); 
  float swept=step(-300.,uWipe),roll=blade-13.,wide=11.+7.*noise(vec2(p.y/34.,uWipe/70.));
  if(swept>.5&&abs(roll)<wide+5.){vec4 b=vec4(abs(roll)-wide,sign(roll)*.96*smoothstep(0.,4.,abs(roll)),.28,13.); r=vec4(max(r.x,b.x-3.),b.yzw);}
  if(blade<-2.) r.x=max(r.x,-blade);
  r.x+=mark*30.-lip*1.4+fine.x*.6;
  float T=clamp(r.w*.95,2.,15.),k=clamp(1.+r.x/T,0.,1.),cover=inside(r.x);
  // A finger leaves streaks of it, along its way, on whatever is there.
  vec2 way=length(s.stroke)>.05?normalize(s.stroke):vec2(1,0); float along=dot(s.p,way),side=dot(s.p,vec2(-way.y,way.x));
  float hair=noise(vec2(side*.42,along*.012))*.65+noise(vec2(side*1.1+7.,along*.03))*.35;
  float film=smoothstep(.04,.4,mark)*smoothstep(.12,.62,hair+.55*mark-.12)*(1.-cover)*step(-4.,blade);
  film*=.35+.65*smoothstep(.1,.75,noise(vec2(side*.16+3.,along*.02))+.5*mark);
  // The blade leaves thin lines for a moment.
  film=max(film,swept*(1.-cover)*step(blade,0.)*smoothstep(-150.,0.,blade)*smoothstep(.55,.8,noise(vec2((p.y-.3*p.x)/6.,3.))+.35*smoothstep(-50.,0.,blade)));
  c*=1.-.6*(1.-cover)*smoothstep(11.,-1.,r.x+dot(r.yz,uSun.xy)*7.); // its shadow
  // A glaze: scarlet where the yellow lies under it, dark where there is none, so the title can be read through it.
  float deep=1.-k*k;
  vec3 pigment=mix(vec3(.3,.002,.01),vec3(.17,.0,.008),deep)+c*vec3(.86,.075,.05)*mix(1.,.72,deep);
  c=mix(c,mix(c*vec3(.75,.03,.02),vec3(.36,.003,.008),.55),film*.92);
  c+=film*around(normalOf(vec2(-way.y,way.x)*(hair-.5)*2.6),.6)*.1;
  // A thick coat lies in long soft folds, not in grain.
  vec2 fp=vec2(p.x/210.+p.y/640.,p.y/330.); float f0=noise(fp);
  vec2 fold=vec2(noise(fp+vec2(.06,0.))-f0,noise(fp+vec2(0.,.06))-f0)*2.1;
  float fat=smoothstep(1.2,5.,r.w*uView.z);
  vec3 n=normalOf(r.yz*k*k*2.1+fold*deep*smoothstep(8.,40.,-r.x)+slopeInk*round1*.62+s.slope*.5);
  float sun=max(0.,dot(n,uSun));
  vec3 wet=pigment*(.26+.95*sun)+around(n,.45+.5*fat)*mix(.35,1.,fat)*mix(1.,.45,round1)+vec3(1.,.2,.05)*pow(k,3.)*max(0.,dot(n.xy,vec2(.7,.5)))*.35;
  c=mix(c,wet,cover);
  c*=mix(mix(.34,1.,smoothstep(0.,80.,s.text)),1.,logo.a*(1.-cover));
  c*=mix(low*low,1.,logo.a);
  float show=1.-smoothstep(uEnd-250.,uEnd-60.,s.p.x+big.x*30.);
  show*=mix(1.,smoothstep(uInk.y-80.,uInk.y-10.,s.p.y),uPhone);
  float a=max(show*uPage,max(max(cover,film),logo.a));
  return vec4(c,a*mix(smoothstep(4.,22.,s.people),1.,max(logo.a,uPhone)));
}`;
