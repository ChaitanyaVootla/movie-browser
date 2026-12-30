/** The Channel in front of the man in the picture: air, water, stones and the letters in one look-up pass, the towers of the bombs, and soft edges. */
import { VERT } from "../ring-mail/gl";
import { SEA_HEAD } from "./maps.glsl";

const DAY = `
/** Light of the day here: little on the left, the still's fog on the right. */
float bright(float x){return smoothstep(uWide.x-.05*uWide.y,uEnd.x+30.,x);}
vec3 day(float x){return mix(vec3(.085,.155,.185),vec3(.300,.500,.590),bright(x));}
`;

export const SEA_FRAG = `${SEA_HEAD}
uniform vec4 uFrame;     // left and top on the hero, px a css px, height in px
uniform vec4 uSmokeAt;
uniform vec4 uFire[3];
uniform vec3 uEdge, uFoam, uTop; // uTop: where the sea begins to cover the still from above (phone, tablet)
uniform vec2 uShade, uJolt, uMap;
uniform float uSplash;
uniform sampler2D uHigh, uStones, uSmoke;
${DAY}
vec4 tex(vec2 u,vec2 a,vec2 b){vec4 t=textureGrad(uRelief,u,a,b);return vec4((t.r*2.-1.)/1.3,t.gb*2.-1.,t.a);}
void lay(inout vec4 o,vec3 c,float a){a=clamp(a,0.,1.);o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
/** The still, and to the left of it its own fog going on, softer and darker with every step. The plane that its edge cuts through is left out. */
vec3 fog(vec2 p,float blur){
  float L=uStillAt.x,far=max(0.,L-p.x),W=uStillAt.z; vec2 m=vec2(p.x<L?L+far*.62:p.x,min(p.y,uStillAt.y+.60*uStillAt.w));
  float cut=smoothstep(.105,.065,(m.x-L)/W)*smoothstep(.27,.20,(p.y-uStillAt.y)/uStillAt.w)*(1.-uPhone); m.x=mix(m.x,L+.115*W+(m.x-L)*.25,cut);
  vec3 c=stillAt(m,blur+far*.34+cut*22.); float b=bright(p.x);
  return c*mix(vec3(.13,.17,.19),vec3(1.),b*b*(3.-2.*b))*(1.+(hash(floor(gl_FragCoord.xy/uFrame.z))-.5)*.10*clamp(far*.1+cut,0.,1.));
}
void main(){
  vec2 p0=uFrame.xy+vec2(gl_FragCoord.x,uFrame.w-gl_FragCoord.y)/uFrame.z,p=p0-uJolt*vec2(1.,.45);
  float hy=uCam.y,F=uCam.z,foot=uCam.w,s=(p.y-hy)/F,k=(p.x-uCam.x)/F,u=F/450.,zL=F/(foot-hy),col=(p.x-uWide.x)/uWide.y;
  vec3 D=day(p.x);
  // Along the ray: first the step in which it goes under, then halves of it.
  float za=clamp(.40/max(s,.01),.64,3.6),v=vOf(za),end=vOf(min(1.30/max(s,.0383),34.)),st=(end-v)/42.,on=0.,past=0.,gap=99.;
  if(s<-.36) past=1.;
  for(int i=ZERO;i<52;i++){
    if(past>.5) break;
    float h=max(textureLod(uHigh,vec2(col,v),0.).r,textureLod(uStones,vec2(col,v),0.).r)*2.5-.75; float zv=zAt(v); bool under=1.-s*zv<h; if(zv>zL) gap=min(gap,(1.-s*zv-h)*F/zv);
    if(on<.5){if(under){on=1.;st*=-.5;} else if(v>end+.004) past=1.;} else st=abs(st)*.5*(under?-1.:1.);
    v+=st;
  }
  float z=on>.5?zAt(v):250.,ground=on; if(s>.0383&&on<.5){z=1./s;ground=1.;v=vOf(z);}
  vec2 g=vec2(k*z,z),e=1.5/uMap; vec4 w=textureLod(uHigh,vec2(col,v),0.); vec2 rock=textureLod(uStones,vec2(col,v),0.).rg;
  float H=w.r*2.5-.75,rh=rock.r*2.5-.75,dry=smoothstep(-.004,.010,rh-H); vec2 pick=vec2(1.-dry,dry);
  // Slope of what lies on top, across and away.
  vec4 n4=vec4(dot(pick,vec2(textureLod(uHigh,vec2(col+e.x,v),0.).r,textureLod(uStones,vec2(col+e.x,v),0.).r)),dot(pick,vec2(textureLod(uHigh,vec2(col-e.x,v),0.).r,textureLod(uStones,vec2(col-e.x,v),0.).r)),
    dot(pick,vec2(textureLod(uHigh,vec2(col,v+e.y),0.).r,textureLod(uStones,vec2(col,v+e.y),0.).r)),dot(pick,vec2(textureLod(uHigh,vec2(col,v-e.y),0.).r,textureLod(uStones,vec2(col,v-e.y),0.).r)))*2.5;
  vec2 dh; dh.x=(n4.x-n4.y)/(2.*e.x*uWide.y*z/F); dh.y=(n4.z-n4.w)/(2.*e.y*RANGE*.6931*z)-k*dh.x; dh=clamp(dh,-5.,5.);
  // Grain of the ground, sharp in every distance.
  float dy=max(p.y-hy,1.),kk=dy/(F*.66); vec2 gx=vec2(z/F,0.)/uFrame.z,gy=vec2(-k*z,-min(z,12.))/max(dy,3.)/uFrame.z*.42;
  vec4 w1=tex(g*vec2(.33,.42)+uSea*vec2(.01,.05)*(1.-dry),gx*.33,gy*.42),w2=tex(g*vec2(1.05,1.3)+uSea*vec2(-.03,.09)*(1.-dry),gx*1.05,gy*1.3),w3=tex(g*vec2(3.3,3.9)+uSea*vec2(.05,.05)*(1.-dry),gx*3.3,gy*3.9),r3=tex(g*9.,gx*9.,gy*9.);
  float rough=mix(1.,.35,smoothstep(8.,24.,z)),face=smoothstep(.35,1.4,length(dh))*(1.-dry);
  vec3 n=normalize(vec3(-dh.x-(w1.y*.24+w2.y*.17+w3.y*.10)*rough*(1.-dry)-dry*(w3.y*.32+r3.y*.36),1.,-dh.y-(w1.z*.20+w2.z*.13+w3.z*.06)*rough*(1.-dry)-dry*(w3.z*.32+r3.z*.36))),
    eye=normalize(vec3(k,-s,1.)),r=reflect(eye,n); if(dot(n,eye)>-.03) r=reflect(eye,normalize(n-eye*(dot(n,eye)+.03)));
  float cosv=clamp(-dot(n,eye),0.,1.),fr=.025+.975*pow(1.-cosv,5.);
  // One look into the air: behind everything, or what the water mirrors.
  vec2 q=vec2(uCam.x+F*r.x/max(r.z,.12),hy-F*max(r.y,.004)/max(r.z,.12)); q=vec2(clamp(mix(p.x,q.x,.55),-60.,uSize.x),max(q.y,-60.)); q=mix(p,q,ground);
  float soft=mix(20.*smoothstep(hy-60.*u,hy-6.*u,p.y)*(1.-smoothstep(uEnd.x-60.,uEnd.x+60.,p.x)),16.,ground);
  vec3 air=fog(q,soft); vec2 su=(q-uSmokeAt.xy)/uSmokeAt.zw; vec4 sm=textureLod(uSmoke,vec2(su.x,1.-su.y),0.)*step(0.,su.x)*step(su.x,1.)*step(0.,su.y)*step(su.y,1.)*(1.-uPhone); 
  vec3 hot=vec3(0.); for(int i=ZERO;i<3;i++){vec4 f=uFire[i]; vec2 d=(q-f.xy)/f.z; d.y*=d.y>0.?2.2:1.15; float l=length(d*vec2(.62,1.))*(1.+.35*w3.x*ground); hot+=f.w*(vec3(.42,.095,.065)*exp(-l*1.7)*.5+vec3(1.,.36,.20)*exp(-l*l*9.)*.8);}
  air+=hot*.55; air=air*(1.-sm.a)+sm.rgb*sm.rgb; air+=hot*.45*(1.-.6*sm.a);
  vec3 mir=mix(vec3(.012,.022,.027)+D*.05,air,smoothstep(-.05,.35,r.z)),c=air;
  float near=1.,lace=0.,white=0.,al=0.;
  vec4 logo=logoAt(p-vec2(0.,uJolt.y*.55));
  if(ground>.5){
    // The letters stand in it: broken up in the ripples.
    vec4 lg=logoAt(vec2(p.x+n.x*F*.10*(1.+kk),2.*foot-p.y+(n.z*46.-dh.y*8.)*(.5+kk)))*step(foot,p.y)*exp(-(p.y-foot)/(uInk.w*.95)); mir=mix(mir,vec3(.50,.62,.67),lg.a*.5*(1.-dry));
    // Water: dark below, green glass where the light comes through the thin top of a wave.
    vec3 water=vec3(.0045,.0145,.0180)+D*vec3(.035,.115,.135)+D*vec3(.10,.62,.66)*w.b*(.75+.6*w2.x+.5*w1.x);
    water=mix(water,mir,clamp(fr*mix(1.,.62,face)+.03,0.,1.));
    // Stones: black, wet, only their backs catch the fog they lie before.
    float wet=smoothstep(.30,.0,rh-max(H,-.25))*.5+.5,back=max(dot(n,normalize(vec3(.25,.55,.80))),0.),top=pow(max(r.z,0.),3.)*smoothstep(-.1,.5,r.y);
    vec3 stone=(vec3(.0030,.0050,.0060)+D*vec3(.020,.032,.036)*back*(.6+.8*rock.g+.9*w3.x+.6*r3.x))*(1.-.35*wet)+D*(.030+.42*pow(1.-cosv,3.))*top*(.35+.65*wet)*(1.+1.2*r3.x+.8*w3.x);
    stone+=D*.55*pow(back,14.)*wet*smoothstep(-.1,.7,r3.x+w3.x*.6)*.35;
    // Foam: a web that every wave stretches, streaks where it runs off, thick white where a wave falls.
    vec2 f1=vec2(.42,.34),f2=vec2(1.1,.95),f3=vec2(2.9,2.6),gs=g-vec2(0.,uEdge.x*.9)+w1.xy*.05+uSeed;
    vec4 l1=tex(gs*f1,gx*f1,gy*f1),l2=tex(gs*f2+.37,gx*f2,gy*f2),l3=tex(gs*f3+.11,gx*f3,gy*f3),ru=tex(vec2(gs.x*.78+l1.x*.05,gs.y*.13+l1.y*.04),gx*.78,gy*.13);
    float cover=w.a*2.,run=.5+.75*ru.x+.25*l3.x,web=mix((1.-l1.w)*.62+(1.-l2.w)*.44+(1.-l3.w)*.10+.24*l1.x+.14*l2.x,.06+run+.22*l1.x+.18*l2.x,clamp(.60+1.1*l1.x,0.,1.));
    lace=smoothstep(1.02-cover,1.36-cover,web)*(1.-dry);
    vec2 fg=vec2(g.x,H*1.25+g.y*.30+uSea*.16); float fl=log2(512.*z/F)-.6; vec4 b1=rl(fg*vec2(.46,.24)+.2,fl-1.3),b2=rl(fg*vec2(1.55,.46)+b1.x*.05,fl+.3),b3=rl(fg*vec2(5.2,1.15)+b2.x*.04,fl+1.8);
    float strand=b1.x*.62+b2.x*.50+(b2.w-.5)*.22+b3.x*.24; white=smoothstep(-.10,.34,(w.g-.5)*2.5+strand*.62)*step(.12,w.g)*(1.-dry);
    float puffy=clamp(.5+.5*dot(normalize(vec3(-(b1.y*1.1+b2.y*1.5+b3.y*1.1),b1.z*1.1+b2.z*1.5+b3.z*1.1,.62)),normalize(vec3(.62,.66,.30))),0.,1.),
      flat2=(.66+.30*(run-.5)+.16*l1.x)+.58*dot(normalize(vec3(-(l2.yz*.9+l3.yz*.8+r3.yz*.4),1.)),normalize(vec3(.5,.6,.6)));
    c=water*(1.-.40*smoothstep(1.-cover,1.3-cover,web+.10*l2.y)*(1.-lace));
    c=mix(c,D*flat2*mix(1.10,.80,face),lace*.88);
    c=mix(c,D*mix(.34,1.55,smoothstep(.10,1.05,puffy+.26*b2.x+.22*b3.x)),white*.96);
    c=mix(c,stone,dry);
    // Where water touches stone there is a thin bright line of it.
    c=mix(c,D*.85*flat2,smoothstep(.030,.004,abs(rh-H-.006))*smoothstep(-.3,.5,l3.x+l2.x)*clamp(cover*1.1,.0,.75)*smoothstep(5.2,4.2,z));
    // Fog takes the distance; it is the still's own.
    float mist=1.-exp(-pow(z/mix(16.,8.5,smoothstep(uEnd.x-260.,uEnd.x-20.,p.x)),1.6)); c=mix(c,fog(p,26.)+hot*.10,mist);
  }
  vec4 o=vec4(c,1.);
  // The wind tears spray off the crest.
  if(ground<.5||z>zL*1.5){vec4 sp=rl(vec2(p.x*.0031/u+uSea*.05,p.y*.0085/u-uSea*.02),1.),sf=rl(vec2(p.x*.012/u+uSea*.12,p.y*.018/u),0.); lay(o,D*1.05,exp(-max(gap,0.)/(9.*u))*smoothstep(-.45,.9,sp.x+.7*sf.x)*.60*smoothstep(uEnd.x+60.,uEnd.x-80.,p.x));}
  o.rgb*=1.-uShade.y*(.38+.62*exp(-pow((p.y-uShade.x+w1.x*20.)/(115.*u),2.)));
  // The letters, up to their knees in it. What is nearer than they are goes over them.
  float before=smoothstep(.03,-.03,z-zL),ink=inkAt(p),up2=clamp((foot-p.y)/uInk.w,0.,1.); al=smoothstep(.05,.95,logo.a)*(1.-before);
  lay(o,vec3(.003,.007,.009),(1.-al)*.55*smoothstep(uInk.w*.60,0.,ink)*(1.-before)*step(p.y,foot+1.));
  float low=smoothstep(.34,.05,up2+w2.x*.10+.06*w1.x);
  lay(o,mix(vec3(.86,.93,.96)*mix(.82,1.,up2),vec3(.36,.47,.52),low*.75),al);
  lay(o,mix(vec3(.55,.68,.73),D,.25),smoothstep(.05,.95,logo.a)*before*(1.-dry)*smoothstep(.10,.6,w.b)*.62*smoothstep(foot+1.,foot-9.*u,p.y));
  // Water that climbs at them.
  float ry=(foot-p.y)/u; vec4 sa=rl(vec2(p.x*.0085/u,p.y*.0030/u+uSea*.10),.5),sb=rl(vec2(p.x*.024/u+sa.x*.05,p.y*.0105/u+uSea*.34),0.),sc=rl(vec2(p.x*.075/u,p.y*.042/u+uSea*1.1),0.);
  float reach=uSplash*(34.+30.*sa.x),jump=smoothstep(-.05,.55,(reach-ry)/34.+sa.x*.35+sb.x*.62+sc.x*.40-.18)*smoothstep(-13.-6.*sb.x,-3.,ry)*smoothstep(0.,.25,uSplash)*exp(-max(ink-4.*u,0.)/(26.*u));
  lay(o,D*(1.02+.75*sb.x+.55*sc.x+.35*sb.y),jump*mix(.88,.50,smoothstep(8.,40.,ry)));
  float collar=smoothstep(4.2*u,.4,abs(p.y-foot+1.)+sb.x*4.)*smoothstep(9.,-1.,ink)*(1.-before); lay(o,D*(1.10+.5*sb.x),collar*.85);
  // Texts: one soft evening over the shore under them.
  vec2 room=roomAt(p0); vec3 x=o.rgb*mix(1.,mix(.34,1.,smoothstep(0.,150.*u,room.x)),smoothstep(0.,26.*u,p.y-foot-4.)*(1.-al));
  // To the right the picture itself, first our water over it, then nothing of ours.
  float rd=p.x-uEnd.x-uEnd.y*max(0.,p.y-uEnd.z)+(w1.x*30.+w2.x*16.)*u*smoothstep(uEnd.z-30.,uEnd.z+20.,p.y),a=smoothstep(uEnd.w*.5,-uEnd.w*.5,rd);
  a=clamp(a+(lace*.55+white*.5)*smoothstep(12.,7.,z)*a*(1.-a)*2.2,0.,1.);
  if(uTop.z>.5){
    float own=smoothstep(uStillAt.x+.02*uStillAt.z,uStillAt.x+.09*uStillAt.z,p.x),rest=1.-smoothstep(uStillAt.x+.27*uStillAt.z,uStillAt.x+.40*uStillAt.z,p.x);
    x=mix(fog(p0,0.)*step(p0.y,uStillAt.y+.6*uStillAt.w)+stillAt(p0,0.)*step(uStillAt.y+.6*uStillAt.w,p0.y),x,mix(1.,a,own)); a=max(rest,al);
  } else a*=smoothstep(uTop.x-uTop.y,uTop.x+uTop.y,on>.5?p.y+uTop.y*.3:p.y);
  a=max(a*smoothstep(4.,46.,room.y),al);
  gl_FragDepth=clamp(al>.5&&z>zL?zL/40.:ground>.5?z/40.:.98,0.,.99);
  outColor=show(x,a);
}`;

export const TOWER_VERT = `${VERT}
uniform vec4 uCam,uCol; uniform float uTall; uniform vec2 uJolt;
out vec2 vAt;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vAt=vec2(mix(-2.3,2.3,q.x),mix(-.75,3.6,q.y));
  float k=uCam.z/uCol.y*uTall; vec2 p=vec2(uCol.x+vAt.x*k,uCam.y+uCam.z/uCol.y-vAt.y*k)+uJolt*vec2(1.,.45),c=(p-uArea.xy)/uArea.zw*2.-1.;
  gl_Position=vec4(c.x,-c.y,uCol.y*.94/40.*2.-1.,1.);
}`;

/** A bomb at the water's edge: a tower of white water round a core of dark ground, torn at the top; it stands, comes down in heavy curtains and leaves spray in the wind. */
export const TOWER_FRAG = `${SEA_HEAD}
uniform vec4 uCol;       // x, distance, age, seed
in vec2 vAt;
${DAY}
void lay(inout vec4 o,vec3 c,float a){a=clamp(a,0.,1.);o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
void main(){
  float t=uCol.z,seed=uCol.w; vec2 v=vAt,p=vec2(uCol.x+vAt.x*uCam.z/uCol.y,0.); v.x-=.05*t*max(v.y,0.);
  float up=1.-pow(1.-min(t/.66,1.),2.6),fallen=max(t-.85,0.),high=3.25*up-1.25*fallen*fallen,ang=v.x/(max(v.y,0.)*.42+.5);
  float n1=noise(vec2(ang*4.2+seed*9.,seed)),n2=noise(vec2(ang*12.+seed*31.,seed)),n3=noise(vec2(ang*31.,seed*5.));
  float top=high*(.50+.34*n1+.24*n2+.14*n3)*(1.-1.05*ang*ang),wide=(.25+.22*sqrt(min(t,1.4)))*(.84+.34*clamp(v.y/2.4,0.,1.)+.70*exp(-max(v.y,0.)*3.6)),x=v.x/max(wide,.05),run=2.5*up-.9*fallen*fallen;
  vec4 a=rl(vec2(v.x*.26+seed,v.y*.15-run*.13),1.6),b=rl(vec2(v.x*.62+seed*3.+a.x*.08,v.y*.33-run*.30),1.),c2=rl(vec2(v.x*1.7+seed+b.x*.10,v.y*.90-run*.80),0.),d2=rl(vec2(v.x*4.6+b.x*.2,v.y*2.6-run*1.9),0.);
  vec4 e2=rl(vec2(v.x*11.+c2.x*.2,v.y*5.2-run*3.2),0.); float torn=a.x*.78+b.x*.52+c2.x*.40+d2.x*.34+e2.x*.26,gone=smoothstep(1.05,2.6,t);
  float body=smoothstep(-.10,.72,min((top-v.y)*1.25,(1.-abs(x))*1.15+.05)+torn*.72-gone*1.3)*smoothstep(-.12,.04,v.y+torn*.08);
  float boil=(1.-smoothstep(.55,1.05,length(v*vec2(1.,3.1))/(.34+.62*sqrt(t))+torn*.35))*(1.-smoothstep(1.3,3.,t));
  vec2 mv=(v-vec2(.32*t,1.15*min(t,1.1)-.2*fallen))/vec2(.95+.45*t,1.45+.15*t); vec4 f=rl(v*.13+vec2(-t*.05,t*.03)+seed,1.5),f2=rl(v*.36-t*.03,.8);
  float mist=exp(-dot(mv,mv)*1.35)*smoothstep(.12,.8,t)*(1.-smoothstep(1.3,3.6,t))*clamp(.66+.95*f.x+.4*f2.x,0.,1.);
  float round_=clamp(.5+.42*x,0.,1.),lamp=clamp(.30+.52*round_+dot(vec3(a.y,b.y,c2.y),vec3(.80,.45,.22))-dot(vec3(a.z,b.z,c2.z),vec3(.65,.35,.16))+.22*b.x+.20*c2.x+.20*d2.x+.16*e2.x,0.,1.3);
  float core=smoothstep(.74,.22,abs(x+.12)+.42*b.x+.26*c2.x)*smoothstep(.92,.42,(v.y+.40*torn)/max(top,.2))*(1.-smoothstep(1.,2.3,t));
  vec3 L=mix(day(min(p.x+60.,uEnd.x)),vec3(.36,.54,.61),.6),c=L*mix(vec3(.20,.21,.22),vec3(1.62,1.56,1.54),lamp*lamp)*mix(vec3(.52,.50,.48),vec3(1.10),smoothstep(-.1,1.5,v.y+.5*torn));
  c=mix(c,L*vec3(.115,.102,.086)*(.35+lamp),core*.95);
  float haze=1.-exp(-uCol.y/36.),on=smoothstep(0.,.05,t)*smoothstep(2.3,1.7,abs(vAt.x))*smoothstep(3.6,3.1,v.y); c=mix(c,L*.80,haze*.55);
  vec4 o=vec4(0.); lay(o,L*mix(.80,.78,haze),mist*.66*on); lay(o,c,body*.98*on); lay(o,L*(.72+.5*b.x+.4*c2.x),boil*.96*on);
  outColor=show(o.rgb/max(o.a,.001),o.a);
}`;

/** The finished picture with its steps along dark stones and white water made smooth. */
export const EDGE_FRAG = `#version 300 es
precision highp float; uniform sampler2D uFinal; out vec4 outColor;
float l(vec4 c){return dot(c.rgb,vec3(.3,.6,.1));}
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy); vec2 n=1./vec2(textureSize(uFinal,0)),u=gl_FragCoord.xy*n; vec4 m=texelFetch(uFinal,i,0);
  float a=l(textureLod(uFinal,u+vec2(-.5,-.5)*n,0.)),b=l(textureLod(uFinal,u+vec2(.5,-.5)*n,0.)),c=l(textureLod(uFinal,u+vec2(-.5,.5)*n,0.)),d=l(textureLod(uFinal,u+vec2(.5,.5)*n,0.)),e=l(m);
  float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));
  vec2 w=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); w=clamp(w/(min(abs(w.x),abs(w.y))+max((a+b+c+d)*.03,.008)),-6.,6.)*n;
  vec4 A=.5*(textureLod(uFinal,u-w*.1667,0.)+textureLod(uFinal,u+w*.1667,0.)),B=A*.5+.25*(textureLod(uFinal,u-w*.5,0.)+textureLod(uFinal,u+w*.5,0.)); float lb=l(B);
  outColor=hi-lo<.035?m:(lb<lo||lb>hi)?A:B;
}`;
