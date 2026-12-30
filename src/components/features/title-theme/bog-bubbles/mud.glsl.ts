/** The mud: a thick wet skin with a few broad pads that roll over each other, the domes and the letters mirrored in it, duckweed, froth at the bank. */
import { COMMON, MOST_LETTERS } from "./common.glsl";
import { MOST_SCARS } from "./play";

export const MOST_DOMES = 8;

export const MUD_FRAGMENT = `${COMMON}
uniform vec4 uScar[${MOST_SCARS}];
uniform vec2 uScarB[${MOST_SCARS}];
uniform vec4 uDome[${MOST_DOMES}];
uniform vec4 uPose[${MOST_LETTERS}];
uniform vec4 uBoxes[${MOST_LETTERS}];
uniform vec4 uAt[${MOST_LETTERS}];
uniform vec2 uFar;
uniform float uGrain;
uniform sampler2D uAtlas;
/** One pad of mud lies over the rest: its round edge runs where a slow noise passes a level, everywhere equally soft, and dies out. */
void pad(vec4 n,float level,float scale,float wide,float steep,inout vec2 slope,inout float shade){
 vec2 g=n.yz/scale;float k=max(length(g),.0004),d=(n.x-level)/k/wide,t=clamp(d,0.,1.);
 slope+=g/k*steep*(1.-t)*(1.-t)*smoothstep(-.30,.26,d);
 shade*=1.-min(steep*1.1,.62)*exp(min(d,0.)*2.6)*(1.-smoothstep(-.05,.30,d));}
/** Bubbles of froth: small round caps, crowded. */
vec4 froth(vec2 m){vec2 c=floor(m);vec4 best=vec4(0.);
 for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 o=c+vec2(i,j);vec3 h=fract(sin(vec3(dot(o,vec2(127.1,311.7)),dot(o,vec2(269.5,183.3)),dot(o,vec2(419.2,371.9))))*43758.5453);
  float r=.26+.46*h.z*h.z;vec2 e=(m-o-h.xy)/r;float up=1.-dot(e,e);if(up>best.z)best=vec4(e,up,h.z);}
 return best;}
void main(){
 vec2 q=here();
 vec2 rim=texture(uShore,(q-uArea.xy)/uArea.zw).rg;float shore=rim.r;
 if(shore<.02||q.y<uCam.y+60.){outColor=vec4(0.);return;}
 float hs=0.,w=1.;vec2 g=vec2(0.);
 for(int i=0;i<3;i++){w=(q.y-uCam.y)/(uCam.z-hs);g=vec2((q.x-uCam.x)/w,uCam.w*(1.-1./w));hs=texture(uSheet,onGrid(g)).x;}
 vec4 s=texture(uSheet,onGrid(g));
 vec2 m=(g-texture(uShift,onGrid(g)).xy)/uGrain;
 float calm=quiet(q);
 vec4 n=texture(uNoise,m/820.),n2=texture(uNoise,m/250.+.37),a=texture(uNoise,m/640.+vec2(.13,.52)),b=texture(uNoise,m/930.+vec2(.71,.24));
 float dies=smoothstep(.36,.60,texture(uNoise,m/520.+.83).x),dies2=smoothstep(.64,.42,texture(uNoise,m/600.+.21).x);
 // Broad swells, then the pads over them.
 float shade=1.;
 vec2 slope=n.yz/820.*40.+n2.yz/250.*2.6;
 pad(a,.50,640.,54.+44.*n2.x,.74*dies,slope,shade);
 pad(b,.44,930.,66.+50.*n2.x,.62*dies2,slope,shade);
 slope*=mix(.45,1.,calm);shade=mix(1.,shade,mix(.45,1.,calm));
 slope+=s.yz*1.7;
 // What a burst left: a fat ring and a flat one inside it.
 for(int i=0;i<${MOST_SCARS};i++){vec4 v=uScar[i];if(v.w<.01)continue;
  vec2 o=g-v.xy;float l=max(length(o),.01),wide=uScarB[i].x,r=l*(1.+.24*(texture(uNoise,m/300.+uScarB[i].y).x-.5));if(r>v.z+wide*3.)continue;
  float x=(r-v.z)/wide,y=(r-v.z*.46)/wide;
  slope-=o/l*v.w*(1.05*x*exp(-x*x)+.5*y*exp(-y*y));shade*=1.-.30*v.w*exp(-pow(x-1.3,2.)*1.6);}
 vec3 V=toEye(q);float sun=1.,ao=1.;
 for(int i=0;i<${MOST_DOMES};i++){vec4 d=uDome[i];if(d.w<.6)continue;
  vec2 e=g-d.xy;float le=max(length(e),.01);if(le>d.z*4.5+20.)continue;
  float st=min(1.,d.w/d.z*1.5),out1=le-d.z,wide=4.+d.z*.20;
  // It lifts the mud round its foot into one soft roll.
  float x=(out1-wide*1.25)/wide;slope-=e/le*st*.62*x*exp(-x*x);
  ao*=1.-.80*st*exp(-max(out1,0.)/(wide*.55));
  // Its shadow lies away from the lantern.
  float rho=(d.z*d.z+d.w*d.w)/(2.*d.w);vec3 oc=vec3(e.x,rho-d.w,e.y);float bq=dot(oc,KEY),cq=dot(oc,oc)-rho*rho,di=(bq*bq-cq)/(rho*rho);
  if(bq<0.)sun*=1.-.62*smoothstep(-.10,.42,di);
 }
 // The mud climbs a little where a letter stands in it.
 for(int i=0;i<${MOST_LETTERS};i++){vec4 b=uBoxes[i],t=uPose[i];if(b.y<=b.x)continue;float inMud=1.-smoothstep(2.,12.,t.y);
  vec2 o=vec2(g.x-clamp(g.x,t.x+b.x+4.,t.x+b.y-4.),g.y+(n2.x-.5)*9.);float l=max(length(o),.01);
  slope-=o/l*exp(-l/6.)*.75*inMud;ao*=1.-.62*exp(-l/9.)*inMud;}
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y)),R=reflect(-V,N);
 float deep=smoothstep(0.,-13.,s.x),steep=length(slope);
 vec3 alb=mix(MUD,vec3(.030,.036,.012),smoothstep(.42,.66,n.x))*(.75+.5*n2.x)*mix(1.,.42,deep);
 vec3 c=body(alb,N)*sun*shade;
 float F=.040+.96*pow(1.-max(dot(N,V),0.),5.);
 vec3 mirror=around(R,mix(.32,.11,smoothstep(.12,.70,steep)));
 mirror+=vec3(.80,.70,.29)*glow(R)*mix(.25,1.,sun);
 // Domes and letters stand on their heads in the wet skin in front of them.
 vec3 Rs=reflect(-V,normalize(vec3(-slope.x*.55,1.,-slope.y*.55)));
 for(int i=0;i<${MOST_DOMES};i++){vec4 d=uDome[i];if(d.w<3.)continue;
  float rho=(d.z*d.z+d.w*d.w)/(2.*d.w);vec3 oc=vec3(g.x-d.x,rho-d.w,g.y-d.y);float bq=dot(oc,Rs),di=bq*bq-dot(oc,oc)+rho*rho;
  if(di<=0.||bq>0.)continue;float t=-bq-sqrt(di);vec3 u=(oc+Rs*t)/rho;if(t<0.||t*Rs.y>d.w)continue;
  mirror=mix(mirror,body(MUD*1.8,u)+around(reflect(Rs,u),.2)*.10,.88*smoothstep(0.,.14*rho*rho,di));}
 if(g.y>0.&&Rs.z<-.05){float t=-g.y/Rs.z;vec2 hit=vec2(g.x+Rs.x*t,Rs.y*t+hs);
  if(hit.y<170.)for(int i=0;i<${MOST_LETTERS};i++){vec4 b=uBoxes[i],o=uPose[i];if(b.y<=b.x)continue;
   vec2 u=vec2((hit.x-o.x-b.x)/(b.y-b.x),(hit.y-o.y-b.z)/(b.w-b.z));
   if(abs(u.x-.5)<.6&&abs(u.y-.5)<.6){vec4 a=textureLod(uAtlas,uAt[i].xy+vec2(u.x,1.-u.y)*uAt[i].zw,2.4);mirror=mix(mirror,a.rgb*a.rgb*1.5+mirror*.35,a.a*.8*exp(-g.y/70.));}}}
 c+=mirror*F*mix(2.4,1.3,deep)*mix(.45,1.,shade);
 // Duckweed: loose patches, single leaves round them, thicker by the bank.
 float edge=1.-smoothstep(.55,.95,shore);
 float cover=(.85*smoothstep(.56,.70,texture(uNoise,m/560.+.13).x)*mix(.15,1.,calm)+.26*edge+.016)*(1.-deep);
 for(int i=0;i<${MOST_SCARS};i++)cover*=1.-min(1.,uScar[i].w*2.)*smoothstep(uScar[i].z*1.15,uScar[i].z*.8,length(g-uScar[i].xy));
 vec4 weed=texture(uWeed,m/236.);
 float has=weed.a*smoothstep(-.03,.03,cover-weed.g);
 vec3 leaf=mix(vec3(.034,.060,.009),vec3(.120,.145,.020),weed.b)*(.35+.95*weed.r);
 vec3 Nw=normalize(N+vec3(weed.b-.5,0.,weed.g-.5)*.5);
 c=mix(c,(body(leaf,Nw)*1.05+around(reflect(-V,Nw),.8)*.035)*sun,has);
 // Froth, washed up against the bank.
 float foam=smoothstep(.30,.02,abs(rim.g-.84)*3.4)*smoothstep(.50,.62,texture(uNoise,m/330.+.47).x);
 if(foam>.02){vec4 f=froth(m/4.4);if(f.w<foam){float on=smoothstep(0.,.22,f.z);vec3 Nf=normalize(vec3(f.x,.35+f.z,f.y));
  c=mix(c,body(vec3(.115,.105,.060),Nf)*.6+around(reflect(-V,Nf),.10)*(.10+.5*pow(1.-max(dot(Nf,V),0.),3.)),on*.7);}}
 c*=ao*mix(.22,1.,smoothstep(uFar.x,uFar.y,g.y));
 float lum=dot(texture(uStill,(q-uPhoto.xy)*uPhoto.zw).rgb,vec3(.33));
 vec2 on=step(vec2(0.),(q-uPhoto.xy)*uPhoto.zw);
 // Blades of the still's own bank stay in front of the mud.
 float blade=smoothstep(.075,.20,lum)*(1.-smoothstep(.60,.97,shore))*on.x*on.y;
 float cut=smoothstep(.30,.58,shore+(n2.x-.5)*.42)*(1.-blade)*ending(q);
 c*=pool(g)*mix(.085,.90,calm)*mix(.35,1.,smoothstep(.35,.9,shore))*mix(.22,1.,smoothstep(.50,.93,rim.g));
 outColor=vec4(page(c)*cut,cut);
}`;

/** A dome of skin: a slanted cap of a ball, met by the eye's ray. It thins, shines, tears and falls in. */
export const DOME_FRAGMENT = `${COMMON}
uniform vec4 uAtG;
uniform vec4 uLean;
uniform vec4 uSkin;
uniform vec4 uTear;
uniform vec4 uRing;
uniform vec4 uPose[${MOST_LETTERS}];
uniform vec4 uBoxes[${MOST_LETTERS}];
uniform vec4 uAt[${MOST_LETTERS}];
uniform vec2 uFar;
uniform sampler2D uAtlas;
float edgeAt(vec3 d,float ang,out float rag){
 vec3 t=normalize(cross(uTear.xyz,vec3(.31,.17,.93)));vec3 b=cross(uTear.xyz,t);float phi=atan(dot(d,t),dot(d,b));
 vec4 a=texture(uNoise,vec2(phi*.1592*3.+uSkin.w,ang*.16+uSkin.w*3.));vec4 c=texture(uNoise,d.xz*.42+uSkin.w*5.);
 rag=a.x*.7+c.w*.5-.6;return uTear.w*(1.+rag*1.1)+min(uTear.w,.8)*rag*.9;}
/** The skin at a point of the unit ball. */
vec3 skin(vec3 u,vec3 N,vec3 V,float s,float thin,float rim,vec2 q,vec3 P){
 vec2 dir=u.xz/max(length(u.xz),.001);
 float r0=uRing.x*s;vec2 m=uAtG.xz+dir*r0;
 vec4 n2=texture(uNoise,u.xz*.26+vec2(0.,u.y*.12-uTime*.012)+uSkin.w);
 N=normalize(N+vec3(n2.y,0.,n2.z)*.022*min(1.,uSkin.x/uAtG.w*1.4)*(1.-.55*thin));
 // The foot is thick mud that slides back down in tongues; above it the skin is drawn out, dark and clear.
 float drawn=thin*(1.-smoothstep(.50,.86,s+.42*(n2.x-.5)));
 vec3 alb=MUD*(.9+.7*n2.x)*mix(1.3,.85,drawn);
 vec4 weed=texture(uWeed,m/212.+uSkin.w);float has=weed.a*smoothstep(-.03,.03,.10*smoothstep(.25,.9,s)-weed.g);
 alb=mix(alb,mix(vec3(.040,.066,.009),vec3(.155,.175,.022),weed.b)*(.35+.95*weed.r),has);
 vec3 c=body(alb,N)*mix(.75,1.,thin);
 float nv=max(dot(N,V),0.);
 // Where the skin is thin, the lamp behind it shines through, brown like syrup.
 c+=vec3(.30,.19,.045)*thin*thin*(.10+.55*pow(1.-nv,2.2))*(.35+.65*smoothstep(-.3,.9,dot(u,LAMP)));
 vec3 R=reflect(-V,N);float F=.05+.95*pow(1.-nv,5.);
 vec3 mirror=around(R,mix(.34,.24,drawn));
 // The lantern as a tall pane of light, and its light gathered on the far side of the hollow.
 vec2 pane=vec2(dot(R,vec3(.89,.0,-.456)),R.y)-vec2(-.02,.70);
 mirror+=WARM*4.6*smoothstep(.15,.03,abs(pane.x+pane.y*.10))*smoothstep(.25,.10,abs(pane.y))*mix(.25,1.,drawn);
 c+=WARM*.085*drawn*pow(max(dot(u,normalize(vec3(.55,.30,.62))),0.),7.);
 if(uSkin.z>.5){float z=P.z;if(R.z<-.03&&z>-2.){float t=-z/R.z;vec2 hit=vec2(P.x+R.x*t,P.y+R.y*t*.72);
  for(int i=0;i<${MOST_LETTERS};i++){vec4 b=uBoxes[i],o=uPose[i];if(b.y<=b.x)continue;vec2 w=vec2((hit.x-o.x-b.x)/(b.y-b.x),(hit.y-o.y-b.z)/(b.w-b.z));
   if(abs(w.x-.5)<.55&&abs(w.y-.5)<.55){vec4 a=textureLod(uAtlas,uAt[i].xy+vec2(w.x,1.-w.y)*uAt[i].zw,1.4);mirror=mix(mirror,a.rgb*a.rgb*3.4,a.a*.92*smoothstep(.12,.75,thin));}}}}
 c+=mirror*F*mix(2.2,2.7,drawn)*(1.-has*.8);
 return c+rim*(WARM*.10+alb*1.2);}
void main(){
 vec2 q=here();
 float r=uAtG.w,H=uSkin.x,rho=(r*r+H*H)/(2.*H),dep=rho-H;
 // Into the ball's own space: undo the lean, the squeeze and the size.
 vec3 ro=vec3(uCam.x-uCam.x,uCam.z,uCam.w),rd=vec3((q.x-uCam.x)/uCam.w,-(q.y-uCam.y)/uCam.w,-1.);
 vec3 o=ro-vec3(uAtG.x,0.,uAtG.z);
 vec2 sc=vec2(1.+uLean.z,1.-uLean.z);
 vec3 O=vec3((o.x-uLean.x*o.y)/sc.x,o.y+dep,(o.z-uLean.y*o.y)/sc.y)/rho,D=vec3((rd.x-uLean.x*rd.y)/sc.x,rd.y,(rd.z-uLean.y*rd.y)/sc.y)/rho;
 float A=dot(D,D),B=dot(O,D),C=dot(O,O)-1.,disc=B*B-A*C;
 float soft=clamp(disc/max(fwidth(disc),1e-9)+.5,0.,1.);
 if(disc<=0.){outColor=vec4(0.);return;}
 float root=sqrt(disc),t=(-B-root)/A,t2=(-B+root)/A;
 vec3 V=normalize(-rd);
 vec3 P=o+rd*t;
 float top=dep/rho,a=0.;vec3 c=vec3(0.);
 float most=acos(clamp(top,-1.,1.));
 if(P.y>-.5){
  vec3 u=O+D*t;float ang=acos(clamp(dot(u,uTear.xyz),-1.,1.)),rag;float e=uTear.w>.0?edgeAt(u,ang,rag):-1.;
  float s=acos(clamp(u.y,-1.,1.))/max(most,.01);
  vec3 N=normalize(vec3(u.x/sc.x,u.y-uLean.x*u.x/sc.x-uLean.y*u.z/sc.y,u.z/sc.y));
  float open=uTear.w>0.?1.-smoothstep(e-.012,e+.012,ang):0.;
  float rim=uTear.w>0.?exp(-max(ang-e,0.)*16.)*(1.-open):0.;
  float foot=smoothstep(-.5,1.1,P.y);
  c=skin(u,N,V,s,uSkin.y*(1.-smoothstep(.72,1.04,s)*.75),rim,q,vec3(P.x+uAtG.x,P.y,P.z+uAtG.z))*mix(.42,1.,smoothstep(0.,.16*H+2.,P.y));
  a=foot*(1.-open);
 }
 if(uTear.w>0.&&a<.999){
  // Through the tear: the far wall from inside, then the dark wet floor.
  vec3 Q=o+rd*t2;vec3 u=O+D*t2;vec3 b;float ba=0.;
  if(Q.y>0.){float ang=acos(clamp(dot(u,uTear.xyz),-1.,1.)),rag;float e=edgeAt(u,ang,rag);float open=1.-smoothstep(e-.012,e+.012,ang);
   vec3 N=-normalize(u);b=body(MUD*.75,N)*.40+around(reflect(-V,N),.35)*.10+vec3(.15,.10,.025)*uSkin.y*.16*(1.-open)+exp(-max(ang-e,0.)*16.)*(1.-open)*WARM*.05;ba=1.-open;}
  else if(P.y>-.5){b=MUD*.10+around(reflect(-V,vec3(0.,1.,0.)),.2)*.05;ba=.85*(1.-smoothstep(.7,2.1,uTear.w));}
  float all=a+(1.-a)*ba;c=(c*a+b*(1.-a)*ba)/max(all,.001);a=all;
 }
 float calm=quiet(q);c/=1.+dot(c,vec3(.33))*9.*(1.-calm);
 c*=pool(uAtG.xz)*mix(.30,1.,calm)*mix(.30,1.,smoothstep(uFar.x,uFar.y,uAtG.z));
 a*=soft*ending(q);
 outColor=vec4(page(c)*a,a);
}`;
