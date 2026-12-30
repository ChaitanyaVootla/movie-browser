/** Painted once: the door's face. Broad oak planks under old blue-green paint, two forged straps, the brass plate, moss at the foot. */
import { NOISE } from "./noise.glsl";

/** The knob's place on the face, in door radii. */
export const KNOB = { x: -0.6, y: 0.05 } as const;
/** The face ends here. */
export const LEAF_R = 0.955;

export const LEAF_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize;uniform float uZero;uniform int uPart;
/** One output only: Windows links for the first and compiles all again, in front of everybody, at the first draw into two. */
out vec4 outColor;
${NOISE}
const float W=.300;
float joint(float i){return -1.05+i*W+(h1(vec2(i,2.))-.5)*.085;}
/** A forged strap from the hinge on the right: distance inside it (door radii). */
float strap(vec2 q,float y){q.y-=y+.016*sin(q.x*3.+y*4.);float x=q.x,t=clamp((.98-x)/1.32,0.,1.);
 float bar=min(mix(.066,.034,t)-abs(q.y),min(x+.34,1.02-x));
 // It ends in a spear with two curls.
 vec2 s=q-vec2(-.37,0);float spear=.058-(abs(s.y)*1.15+max(-s.x,s.x*1.9)*.44);float curls=.0125-abs(length(vec2(s.x-.055,abs(s.y)-.062))-.036);
 return max(max(bar,spear),curls);}
/** x = how much of a nail is here, y = its height. */
vec2 nail(vec2 q,vec2 at,float r){vec2 d=(q-at)/r;float l=max(length(d),max(abs(d.x),abs(d.y))*1.08);return vec2(smoothstep(1.08,.92,l),sqrt(max(0.,1.-l*l*.92)));}
void main(){
 vec2 q=gl_FragCoord.xy/uSize*2.-1.;float r=length(q);
 float i=floor((q.x+1.05)/W);if(q.x<joint(i))i-=1.;else if(q.x>joint(i+1.))i+=1.;
 float l0=joint(i),l1=joint(i+1.),wide=l1-l0,u=q.x-l0,j=h1(vec2(i,5.)),k=h1(vec2(i,11.)),m=h1(vec2(i,31.));
 float e=min(u,wide-u)+(vn(vec2(q.y*13.,i*3.))-.5)*.007;
 // Oak: the rings of the tree cut lengthwise, long flames down the middle of the plank, straight grain at its sides.
 float mid=(u/wide-.5+(k-.5)*.35)*2.;float wave=fb(vec2(q.x*3.+i*9.,q.y*1.1+j*20.));
 vec2 knot=vec2(l0+wide*(.30+.4*k),-.70+1.4*m);vec2 kd=(q-knot)*vec2(1.,.45);float kl=length(kd),kn=smoothstep(.034,.018,kl)*step(.45,j);
 float rings=(mid*mid*2.1+q.y*(.55+.5*j)*(j<.5?1.:-1.)+wave*1.5+.10*exp(-kl*13.)*step(.45,j)*9.)*8.5;
 float grain=pow(.5+.5*sin(rings*2.),1.6),pores=smoothstep(.52,.78,fb(vec2(q.x*210.+i*5.,q.y*7.5+j*9.))),streak=fb(vec2(q.x*60.+i*7.,q.y*1.8+j*31.)),fine=fb(q*48.),cloud=fb(q*5.+i*3.);
 float split=smoothstep(.0045,.0008,abs(u-wide*(.35+.35*m)+(fb(vec2(q.y*6.,i))-.5)*.035))*smoothstep(.62,.80,abs(q.y)+.22*fb(vec2(q.y*4.,i+3.)))*step(.35,k);
 vec3 oak=mix(vec3(.082,.038,.014),vec3(.460,.285,.140),clamp(.64-.58*grain+.70*(streak-.5)+.26*(j-.5),0.,1.));oak*=1.-.42*pores;oak=mix(oak,vec3(.40,.36,.285)*(1.-.45*grain),.46*smoothstep(.40,.75,cloud+.2*(streak-.5)));oak=mix(oak,vec3(.045,.022,.010),kn*.85);
 // Paint, brushed on in many springs: gone where hands, boots, rain and the plank's own edges wear it.
 float hand=.23*exp(-dot((q-vec2(${KNOB.x},${KNOB.y - 0.05}))*vec2(4.2,2.6),(q-vec2(${KNOB.x},${KNOB.y - 0.05}))*vec2(4.2,2.6)));
 float worn=fb(vec2(q.x*15.+i*5.,q.y*3.6+j*13.))*.50+streak*.27+pores*.07+fine*.16+hand+.20*smoothstep(-.30,-.95,q.y)+.19*smoothstep(.030,.003,e)+.20*smoothstep(.86,.955,r)+kn*.12;
 float bare=smoothstep(.560,.580,worn),rim=smoothstep(.532,.558,worn)*(1.-bare);
 float brush=fb(vec2(q.x*95.+i*7.,q.y*3.5+j*9.));
 vec3 paint=mix(vec3(.0085,.064,.066),vec3(.026,.142,.134),clamp(cloud*.85+(j-.5)*.55+.10,0.,1.));paint=mix(paint,vec3(.075,.225,.200),.42*smoothstep(.45,.80,brush));paint*=.72+.48*brush+.12*grain;
 vec3 c=mix(paint,vec3(.200,.270,.225)*(.7+.5*fine),rim*.75);c=mix(c,oak,bare);
 float film=(1.-bare)*.0060*smoothstep(.0,1.,1.-rim*.6);
 float h=.016*(j-.5)+.0062*grain*mix(.5,1.,bare)-.0060*pores*mix(.35,1.,bare)+.0035*(brush-.5)*(1.-bare)+film-.020*split-.006*kn;
 float groove=smoothstep(.0100,.0012,e),bevel=smoothstep(.030,.004,e);h-=bevel*.0115+groove*.030;
 float ao=(1.-.35*bevel)*(1.-.66*groove)*(1.-.6*split);c*=(1.-.62*groove)*(1.-.7*split);
 float grime=smoothstep(.034,.004,e)*.45+smoothstep(.52,.78,fb(q*3.+50.))*.30;c*=1.-.5*grime;
 float rough=mix(.40,.80,max(bare,grime)),metal=0.;
 // Moss climbs from the wet foot.
 float moss=smoothstep(.70,.98,fb(q*vec2(13.,7.)+4.)+.46*smoothstep(-.50,-1.,q.y)+.26*bevel*smoothstep(-.1,-.9,q.y)-.03)*smoothstep(.25,.6,fb(q*37.+8.)),tuft=fb(q*130.);
 c=mix(c,mix(vec3(.018,.042,.007),vec3(.105,.165,.026),tuft),moss*.9);h+=moss*(.006+.010*tuft);rough=mix(rough,.95,moss);
 // Iron.
 {float s=max(strap(q,.43),strap(q,-.43));float on=smoothstep(-.001,.003,s);float dents=fb(q*31.+3.),rust=smoothstep(.50,.72,fb(q*19.+60.)+.12*smoothstep(.014,.0,s));
  ao*=1.-.62*(1.-on)*smoothstep(-.040,.0,s+.006*sign(q.y));
  // Rust has run from it down the planks.
  float drip=smoothstep(.55,.8,fb(vec2(q.x*30.,q.y*1.3)))*smoothstep(.30,.0,(q.y>0.?.40:-.46)-q.y)*step(q.y,q.y>0.?.42:-.44)*step(-.42,q.x);c=mix(c,vec3(.120,.052,.017),drip*.45*(1.-on));
  vec3 iron=mix(vec3(.040,.040,.043),vec3(.090,.088,.088),dents);iron=mix(iron,vec3(.130,.055,.022),rust*.75);
  float ih=.026*smoothstep(.0,.013,s)+.007*(dents-.5);
  c=mix(c,iron,on);h=mix(h,ih,on);rough=mix(rough,mix(.42,.85,rust),on);metal=mix(metal,.85*(1.-rust),on);ao=mix(ao,.72+.28*smoothstep(0.,.02,s),on);
  float y0=q.y>0.?.43:-.43;for(int n=ZERO;n<5;n++){vec2 at=vec2(.82-float(n)*.262,0.);at.y=y0+.016*sin(at.x*3.+y0*4.);vec2 g=nail(q,at,.0235);ao*=1.-.4*(1.-g.x)*smoothstep(.042,.022,length(q-at));c=mix(c,mix(vec3(.050,.049,.050),vec3(.23,.225,.22),g.y*g.y*.6),g.x);h=mix(h,.030+.022*g.y,g.x);metal=mix(metal,.9,g.x);rough=mix(rough,.38,g.x);}}
 // The plate behind the knob: brass, green in its corners, a keyhole under the knob.
 {vec2 s=q-vec2(${KNOB.x.toFixed(3)},${(KNOB.y - 0.035).toFixed(3)});vec2 b=abs(s)-vec2(.050,.128)+.030;float d=.030-length(max(b,0.))-min(max(b.x,b.y),0.)+.007*cos(s.y*42.)*step(.05,abs(s.y));float on=smoothstep(-.001,.003,d);
  float edge=smoothstep(.0,.012,d)-.5*smoothstep(.014,.020,d);float patina=smoothstep(.46,.72,fb(q*28.)+.30*smoothstep(.022,.002,d));vec3 br=mix(vec3(.47,.29,.095),vec3(.062,.070,.040),patina*.8);
  vec2 kh=s-vec2(0,-.088);float hole=smoothstep(.003,-.002,min(length(kh)-.0125,max(abs(kh.x)-.0048-.16*max(-kh.y-.01,0.),abs(kh.y+.020)-.020)));
  ao*=1.-.55*(1.-on)*smoothstep(-.036,.0,d);c=mix(c,br*(1.-.96*hole),on);h=mix(h,.014+.010*edge-.02*hole,on);rough=mix(rough,mix(.26,.60,patina),on);metal=mix(metal,(1.-.5*patina)*(1.-hole),on);ao=mix(ao,1.,on);
  for(int n=ZERO;n<2;n++){vec2 g=nail(s,vec2(0.,n==0?.100:-.138),.0105);c=mix(c,vec3(.40,.26,.10)*(.4+.7*g.y),g.x*on);h=mix(h,.024+.010*g.y,g.x*on);}}
 vec2 g=vec2(dFdx(h),dFdy(h))*uSize*.5;vec3 n=normalize(vec3(-g*1.2,1.));
 vec4 colour=vec4(sqrt(clamp(c,0.,1.)),clamp(rough,0.,1.)),relief=vec4(n.xy*.5+.5,clamp(ao,0.,1.),metal);
 outColor=uPart==0?colour:relief;
}`;
