/** Paper, leaves and feathers on the wind, and the stolen letter. */
import { DAY, NOISE, TONE, VIEW } from "./view.glsl";

export const SCRAP_VS = `${VIEW}
layout(location=0) in vec2 aT; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB; layout(location=3) in vec4 aC;
out vec2 vT; out vec3 vN; out vec4 vK; uniform vec4 uHead; uniform vec4 uCalm; uniform vec4 uWords;
float near_(vec4 r){vec2 z=max(r.xy-aA.xy,aA.xy-r.xy-r.zw);return smoothstep(-6.,46.,max(z.x,z.y));}
void main(){vec2 q=vec2(aT.x*2.-1.,aT.y);float k=aA.w;vec2 size=k<.5?vec2(1.,.72):k<1.5?vec2(1.,.62):vec2(1.,.24);
 vec3 a=aB.xyz;float bend=k<.5?.55:k<1.5?.35:.22;
 float w=sin(q.x*2.1+aC.y*7.+aB.w*9.);vec3 p=vec3(q*size,bend*(w*.5+q.x*q.y*.6*(k<.5?1.:0.)));
 vec3 n=normalize(vec3(-bend*cos(q.x*2.1+aC.y*7.+aB.w*9.)*1.05,-bend*.6*q.x,1.));
 vec3 c=cos(a),s=sin(a);
 #define TURN(v) {v.yz=vec2(c.x*v.y-s.x*v.z,s.x*v.y+c.x*v.z);v.xz=vec2(c.y*v.x+s.y*v.z,-s.y*v.x+c.y*v.z);v.xy=vec2(c.z*v.x-s.z*v.y,s.z*v.x+c.z*v.y);}
 TURN(p) TURN(n)
 vec2 at=aA.xy+vec2(p.x,-p.y)*aA.z/(1.-p.z*.12);
 vT=q;vN=n;// Nothing stays before his face, and behind the words it is only a hint.
 vK=vec4(k,aB.w,aC.x*mix(.22,1.,min(near_(uCalm),near_(uWords)))*mix(1.,smoothstep(.75,1.25,length(aA.xy-uHead.xy)/uHead.z),uHead.w),0.);gl_Position=vec4((at.x-uWin.x)/uWin.z*2.-1.,1.-(at.y-uWin.y)/uWin.w*2.,-.95,1.);}`;
export const SCRAP_FS = `${VIEW}
in vec2 vT; in vec3 vN; in vec4 vK; out vec4 o; uniform vec4 uSrc;
${DAY}${TONE}${NOISE}
void main(){vec2 q=vT;float k=vK.x,al=1.;vec3 N=normalize(vN);if(N.z<0.)N=-N;vec3 c;float seed=vK.y*37.;
 if(k<.5){ // a sheet of an old newspaper: columns nobody can read
  c=vec3(.50,.455,.36)*(.85+.25*fbm(q*6.+seed));vec2 g=(q*.5+.5)*vec2(4.,1.);float col=smoothstep(.04,.10,fract(g.x))*smoothstep(.98,.90,fract(g.x));
  float head=step(.62,q.y);float line=smoothstep(.25,.6,noise(vec2(floor(g.x)*9.+fract(g.x)*14.+seed,floor(q.y*13.)*3.)))*step(.35,fract(q.y*13.));
  c*=1.-.55*mix(line*col,step(.35,noise(vec2(q.x*9.+seed,2.)))*step(.70,q.y)*step(q.y,.88),head);
  vec2 e=1.-abs(q)-.04*noise(q*8.+seed);al=smoothstep(0.,.04,min(e.x,e.y));}
 else if(k<1.5){float w=.95*sin((q.x*.5+.5)*3.1416)*(.75+.25*noise(vec2(q.x*9.+seed,1.)));al=smoothstep(0.,.12,w-abs(q.y));c=mix(vec3(.30,.13,.035),vec3(.42,.25,.06),noise(q*3.+seed));c*=1.-.4*smoothstep(.07,.02,abs(q.y));}
 else{float t=q.x*.5+.5,s=q.y;float w=smoothstep(.05,.2,t)*(.8+.2*t)*sqrt(max(0.,1.-pow(max(0.,(t-.7)/.3),2.5)));w*=s>0.?.7:1.;float slant=t*(k>2.5?46.:16.)-abs(s)*6.;
  float cut=smoothstep(.8,.95,noise(vec2(floor(slant*.3)+seed,3.)))*smoothstep(.3,1.,abs(s)/max(w,.01));al=smoothstep(0.,.14,w-abs(s)-.05*noise(vec2(slant,seed)))*(1.-cut*.8);float quill=smoothstep(.075,.02,abs(s));al=max(al,quill*step(.01,t)*step(t,.97));
  c=mix(vec3(.17,.08,.025),vec3(.62,.37,.12),smoothstep(.05,.45,t));c=mix(c,vec3(.95,.80,.52),smoothstep(.45,1.,t)*.8);c*=.65+.5*noise(vec2(slant*2.,s*3.));c*=mix(.6,1.1,smoothstep(-.8,.4,s));c=mix(c,vec3(.95,.84,.6),quill*.8);}
 vec3 lit=c*(dayOn(N)*.95+GOLD*uSrc.w*1.1);
 al*=vK.z;if(al<.01)discard;o=vec4(tone(lit)*al,al);}`;

/** The letter, wherever it is: middle, half size, turn, how much it shines. */
export const LETTER_VS = `${VIEW}
layout(location=0) in vec2 aT; uniform vec4 uAt; uniform vec4 uHow; out vec2 vT;
void main(){vec2 q=vec2(aT.x*2.-1.,aT.y);vT=vec2(aT.x,.5-aT.y*.5);float c=cos(uHow.x),s=sin(uHow.x);vec2 p=vec2(q.x*uAt.z,-q.y*uAt.w);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+uAt.xy;
 gl_Position=vec4((p.x-uWin.x)/uWin.z*2.-1.,1.-(p.y-uWin.y)/uWin.w*2.,uHow.w,1.);}`;
export const LETTER_FS = `${VIEW}
in vec2 vT; out vec4 o; uniform sampler2D sLetter; uniform vec4 uHow;
void main(){vec4 t=texture(sLetter,vT);if(t.a<.02)discard;float sweep=smoothstep(.34,.0,abs(vT.x*.7+vT.y*.5-1.3+uHow.z*1.6));vec3 c=t.rgb+t.a*vec3(1.,.82,.45)*sweep*sweep*step(.01,uHow.z)*.75;o=vec4(c,t.a)*uHow.y;}`;
