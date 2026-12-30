import { LOOPS } from "./star";

/**
 * A sun as big as a lamp in the still's own alley. The photo stays as it is: only the sun's light is added to it, and on the
 * dark left its own brick walls come out of the dark. The title is steel, lit, heated and pulled by it.
 */
export const MATERIAL = `
const vec3 FIRE=vec3(1.,.46,.13);
/** What heat t looks like, linear: 0 black, .4 red, .7 orange, 1 yellow, 1.4 white. */
vec3 glow(float t){ t=max(0.,t); return vec3(1.7*t*t/(.35+t),1.15*t*t*t/(.75+t*t*.7),.75*pow(t,5.)/(1.6+pow(t,4.))); }
/** Arches of fire on the rim: q in radii. */
float arches(vec2 q,float grain){
  float o=0.;
  for(int i=ZERO;i<${LOOPS};i++){
    vec4 l=uLoop[i]; if(l.w<.01) continue;
    vec2 e=vec2(cos(l.x),sin(l.x)),u=vec2(dot(q,vec2(-e.y,e.x)),dot(q,e)-.93);
    if(u.y<-.08||u.y>l.z*1.7||abs(u.x)>l.y*1.8+.1) continue;
    // It leans, and its threads are not quite the same arch.
    u.x-=u.y*(.35*sin(float(i)*2.4)+.12*sin(uBurn*.6+float(i)));
    vec2 k=vec2(u.x/l.y,u.y/l.z); float r=length(k),w=atan(k.y,k.x),size=min(l.y,l.z);
    float run=.55+.45*sin(w*(5.+float(i))-uBurn*3.1+grain*5.)*sin(w*2.3+uBurn*1.3+float(i));
    float thin=.02+.02*l.z;
    for(int j=ZERO;j<3;j++){
      float off=(r-1.+(float(j)-1.)*.2*k.y+grain*(.05+.1*float(j)))*size;
      o+=l.w*(j==1?1.:.5)*(.3+1.*run)*exp(-off*off/(thin*thin)*(j==1?1.:3.));
    }
    // The foot points burn brightest.
    o+=l.w*.6*exp(-dot(vec2(abs(u.x)-l.y,u.y*1.4),vec2(abs(u.x)-l.y,u.y*1.4))*240.);
  }
  return o;
}
/** The alley's brick wall comes on towards us where the photo ends: colour in rgb; its slope on the screen goes to 'bump'. */
vec3 bricks(vec2 p,out vec2 bump){
  float k=uVanish.z,deep=max(20.*k,uVanish.x-p.x); vec2 b=vec2(-10800.*k/deep,(p.y-uVanish.y)/deep*31.);
  float row=floor(b.y); b.x+=.5*mod(row,2.)+.06*hash(vec2(row,3.)); vec2 id=vec2(floor(b.x),row),f=fract(b);
  vec2 px=vec2(deep*deep/(10800.*k),deep/31.);
  vec4 rough=relief(vec2(b.x*64.,b.y*24.)*.8*k,330.*k),crumb=relief(vec2(b.x*64.,b.y*24.)*k,90.*k);
  vec2 e=min(f,1.-f)*px+crumb.x*1.6*k; float w=1.5*k+px.y*.05,own=hash(id);
  float in_=smoothstep(0.,w,min(e.x,e.y));
  bump=vec2(f.x<.5?-1.:1.,0.)*smoothstep(w*1.3,0.,e.x)*.8+vec2(0.,f.y<.5?-1.:1.)*smoothstep(w*1.3,0.,e.y)*.8;
  bump+=(rough.yz*14.+crumb.yz*5.)*k+(vec2(hash(id+7.),hash(id+13.))-.5)*.35;
  vec3 c=mix(vec3(.15,.12,.1),mix(vec3(.19,.115,.09),vec3(.33,.225,.18),own),in_)*(.75+.4*rough.x+.25*crumb.x);
  return c*mix(1.,.38,smoothstep(.6,.95,hash(id+31.)))*(.55+.75*smoothstep(-.5,.5,relief(p,760.*k).x))*mix(.62,1.,in_);
}
vec4 material(Surface s){
  float R=uStar.z,heat=uStar.w; vec2 v=s.p-uStar.xy,q=v/R; float r=length(q),lift=min(r,1.);
  vec2 dir=v/max(length(v),.5);
  // The skin of the ball: it bulges towards us and turns slowly.
  float arc=asin(lift*.985)/max(lift,.02); vec2 skin=q*arc*R;
  vec4 big=relief(skin+vec2(uBurn*5.,uBurn*1.6),R*3.1);
  vec4 cells=relief(skin+big.yz*R*.24+vec2(uBurn*7.,-uBurn*2.4),R*1.5),fine=relief(skin*1.1-big.yz*R*.16+vec2(-uBurn*4.,uBurn*5.5),R*.62);
  vec4 ray=relief(dir*R*1.5+v*.1-dir*uBurn*9.+31.,R*3.4),hair=relief(dir*R*2.4+v*.05-dir*uBurn*14.+77.,R*1.9);
  vec4 mist=relief(s.p+vec2(uBurn*6.,-uBurn*2.),900.);
  // A pull on the letters: they reach for the sun.
  float far_=length(v); vec2 from=s.p+dir*uPull*exp(-pow(far_/(R*3.1),2.))*smoothstep(0.,R*.9,far_);
  vec4 logo=logoAt(from);
  float ink=inkAt(from);

  // Its light on the photo: colour of the stone, not of the blue night.
  vec2 at=vec2(max(s.p.x,uStillAt.x+3.),s.p.y),bump; vec3 wall=bricks(s.p,bump);
  vec3 photo=still(at,0.),soft=still(at,5.);
  float reach=1./(1.+dot(q,q)*.22+pow(r,4.)*.012),lamp=uGlow*reach;
  vec3 stone=mix(vec3(dot(photo,vec3(.35,.45,.2))),photo,.35);
  vec3 L=FIRE*stone*uGlow/(1.+dot(q,q)*.085)*mix(13.,4.2,smoothstep(.02,.3,dot(soft,vec3(.4))));
  // Left of the photo the wall and the wet ground go on.
  float foot=uVanish.y+(uVanish.x-s.p.x)*.25,under=smoothstep(-3.,5.,s.p.y-foot),join=smoothstep(uStillAt.x+150.*uVanish.z,uStillAt.x+12.*uVanish.z,s.p.x);
  vec4 wet=relief(vec2((s.p.x-uVanish.x)/(s.p.y-uVanish.y+30.)*160.,9000./(s.p.y-uVanish.y+30.)*2.)*uVanish.z,300.*uVanish.z);
  vec3 near_=wall*(.42+.9*max(0.,.55-dot(bump,dir)))*mix(1.,.55,smoothstep(foot-90.*uVanish.z,foot,s.p.y));
  near_=mix(near_,vec3(.035)+vec3(.22)*smoothstep(-.1,.6,wet.x),under);
  L=mix(L,mix(FIRE,vec3(1.,.36,.08),smoothstep(1.,4.5,r))*near_*lamp*3.5,join);
  // Wet ground answers with a long bright streak below it.
  float ground=smoothstep(uFloor.x,uFloor.y,s.p.y);
  L+=FIRE*ground*lamp*exp(-pow(q.x/1.1,2.))*(.12+2.6*dot(soft,vec3(.33)))*(.6+cells.x*.5);
  // A wave of light runs over the walls.
  float ring=(length(v)-uRing.x)/max(14.,uRing.x*.2);
  L*=1.+uRing.y*3.2*exp(-ring*ring);
  float left=1.-smoothstep(uEdge.x,uEdge.y,s.p.x);
  L*=mix(1.,smoothstep(-20.,uText.y,min(s.text,ink))*.86+.14,left);
  vec3 own=mix(photo*mix(.4,1.,smoothstep(uEdge.x,uEdge.y,s.p.x)),near_*vec3(.02,.03,.08),join)*mix(1.,smoothstep(-20.,uText.y,min(s.text,ink))*.65+.35,left);

  // The air burns a little round it.
  vec3 halo=FIRE*uGlow*(.34*exp(-max(0.,r-1.)*1.15)+.05*exp(-r*.28))*(1.+mist.x*.45);
  float edge=1.+.018*hair.x+.016*fine.x;
  float out_=max(0.,r-edge);
  float corona=exp(-out_*(4.6-2.2*ray.x))*(.62+.8*ray.x+.5*hair.x);
  float fire=arches(q,fine.x)*smoothstep(-.03,.04,r-edge+.05);
  vec3 star=glow(corona*1.02*heat)*smoothstep(1.9,1.1,r)+glow(fire*1.25*heat);
  float z=sqrt(max(0.,1.-lift*lift));
  float skinHeat=.5+.3*pow(z,.7)+.3*cells.x+.2*fine.x+.42*big.x-.3*smoothstep(.12,.0,abs(big.x+.12+cells.x*.25))+.3*smoothstep(.3,.8,big.x+.4*cells.x);
  vec3 ball=glow(skinHeat*.98*heat)+FIRE*.25*pow(1.-z,3.)*heat;
  float disc=clamp((edge-r)*R*uView.z*.6+.5,0.,1.);
  vec3 sun=mix(star,ball,disc);
  // People in the photo get light, never fire.
  float clear=smoothstep(0.,12.,s.people),foot_=smoothstep(uStillAt.y+uStillAt.w,uStillAt.y+uStillAt.w-90.,s.p.y);
  vec3 add=L*mix(foot_,1.,left)+halo*mix(.25,1.,smoothstep(4.,60.,s.people))+sun*clear;
  vec3 c=own*left+add;
  float m=min(1.,max(add.r,max(add.g,add.b))),a=left+(1.-left)*m;

  // Steel letters: a round edge, blue night on one side, the sun on the other.
  float b=max(1.2,uInk.w*.075); vec2 g=vec2(inkAt(from+vec2(1.,0))-inkAt(from-vec2(1.,0)),inkAt(from+vec2(0,1.))-inkAt(from-vec2(0,1.)))*.5;
  vec3 n=normalize(vec3(g*smoothstep(-b,0.,ink)*.95,.85)),l=normalize(vec3(-v,R*1.3));
  float near=1./(1.+dot(q,q)*.16);
  vec3 steel=mix(vec3(.5,.56,.68),vec3(.86,.88,.92),smoothstep(-.7,.5,-n.y+fine.x*.1));
  vec3 letter=steel*(.62+.1*n.z)+FIRE*uGlow*near*1.35*max(0.,dot(n,l))+vec3(1.,.8,.55)*uGlow*near*1.2*pow(max(0.,dot(n,normalize(l+vec3(0,0,1)))),30.);
  // Hot iron glows; in front of the sun it stands dark.
  float hot=uHot.x+uHot.y*near*near;
  letter=mix(letter,glow(.95+.25*cells.x)*1.05+.05,clamp(hot,0.,.92));
  float behind=smoothstep(1.25,.9,r)*heat;
  letter=mix(letter,vec3(.045,.018,.012)+FIRE*.9*smoothstep(-b,0.,ink),behind);
  float dark=smoothstep(26.,0.,ink)*(1.-behind)*.45;
  c=mix(c*(1.-dark*left),letter,logo.a); a=max(a,logo.a);
  c*=smoothstep(uSize.y,uSize.y-60.,s.p.y)*left+1.-left;
  return vec4(c/max(a,.001),a*mix(1.,smoothstep(uSize.y,uSize.y-40.,s.p.y),1.-left));
}`;
