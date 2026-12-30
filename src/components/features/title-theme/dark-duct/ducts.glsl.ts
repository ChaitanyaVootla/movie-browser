/**
 * Our own ducts, once per layout: where every ray meets them (four rays a pixel, depth and part in one number),
 * then their faces, then their metal, kept in textures. The torch only has to light them (light.glsl.ts).
 * The scene stands once in each of the first two shaders and not in the third: six copies took nine seconds to link.
 * Everything along the corridor is straight in z, so it runs into the still's own vanishing point.
 */
import { HEAD } from "./space.glsl";

/** Four looks into every pixel, and the way round a pipe's bend. */
const LOOK = `
vec2 spot(int i){vec2 s=vec2(i&1,i>>1);return (vec2(gl_FragCoord.x,uHero.y*uView.w-gl_FragCoord.y)+(s-.5)*.5+vec2(.12,-.12)*(1.-2.*s.yx))/uView.w;}
float every(float z,float period,float from){return mod(z-from+.5*period,period)-.5*period;}
// The way along a pipe that turns into the wall at depth "end": straight, then a quarter of a ring. Keeps the cross-section in xy, the way in z.
vec3 bend(vec3 p,float x,float end,float R){if(p.z<end)return p;vec2 q=vec2(p.x-x+R,p.z-end);float l=length(q);return vec3(x-R+l,p.y,end+atan(q.y,q.x)*R);}
`;

const DUCTS = `${LOOK}
float box3(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
vec2 near(vec2 a,vec2 b){return a.x<b.x?a:b;}
// A pipe with bolted flanges.
float flanged(vec3 p,vec2 c,float r,float period,float from){vec2 q=p.xy-c;float l=length(q),z=every(p.z,period,from),d=l-r;
 float pair=abs(abs(z)-.0062)-.0052;d=min(d,length(max(vec2(l-r-.0125,pair),0.))+min(max(l-r-.0125,pair),0.)-.0012);
 float n=9.,a=atan(q.y,q.x),s=6.2832/n;a=mod(a+.5*s,s)-.5*s;vec2 b=l*vec2(cos(a),sin(a))-vec2(r+.0068,0);
 d=min(d,max(max(abs(b.x)*.866+abs(b.y)*.5,abs(b.y))-.0036,abs(z)-.0162));
 // The weld beside it.
 float w=abs(abs(z)-.034);return min(d,length(vec2(l-r,w))-.0024);}
const vec3 VALVE=vec3(-.79,-.335,.735);
const vec3 STEM=vec3(.6018,.1204,-.7895);
vec2 map(vec3 p){
 // 1 wall panels
 float z=every(p.z,.205,.03),y=p.y+.105;
 vec2 d=vec2(p.x+1.,1.);
 d.x=min(d.x,box3(vec3(p.x+1.,y,z),vec3(.011,.098,.093),.006));
 d.x=min(d.x,box3(vec3(p.x+1.,p.y-.13,z),vec3(.009,.11,.095),.006));
 d.x=min(d.x,box3(vec3(p.x+1.,p.y+.42,z),vec3(.013,.19,.09),.006));
 // 2 the two big pipes overhead, 3 the cold line under them
 d=near(d,vec2(flanged(p,vec2(-.905,.125),.05,.31,.115),2.));
 d=near(d,vec2(length(p.xy-vec2(-.955,.034))-.0215,3.));
 // 4 thin conduits with their saddles
 float s=max(abs(every(p.z,.205,.155))-.006,box3(vec3(p.x+.985,p.y+.234,0.),vec3(.014,.034,1.),.004));
 float t=min(min(length(p.xy-vec2(-.982,-.217)),length(p.xy-vec2(-.982,-.234))),length(p.xy-vec2(-.982,-.251)))-.0066;
 d=near(d,vec2(min(s,t),4.));
 // 5 the ribbed hose, sagging between its hangers
 vec3 b=bend(p,-.90,1.16,.07);float sag=.010*cos(b.z*6.2832/.41),rib=abs(fract(b.z/.0135)-.5)*2.,hose=length(b.xy-vec2(-.90,-.318+sag));
 float clip=abs(every(b.z,.41,.205));
 d=near(d,vec2(min((hose-.036-.0042*sqrt(max(0.,1.-rib*rib)))*.8,max(hose-.0435,clip-.0085)),5.));
 // 6 the rusty main
 b=bend(p,-.865,1.22,.09);d=near(d,vec2(flanged(b,vec2(-.865,-.437),.055,.37,.19),6.));
 // 7 pipes low on the wall
 d=near(d,vec2(min(length(p.xy-vec2(-.815,-.58))-.04,flanged(bend(p,-.74,1.36,.12),vec2(-.74,-.735),.062,.47,.3)),7.));
 // 8 the frame that stands between the still and our side
 vec3 q=p-vec3(-.925,0,.8225);float hy=every(p.y,.128,-.02);
 float f=box3(q,vec3(.082,9.,.0215),.004),hole=length(vec2(q.x+.004,hy))-.036;
 f=max(f,-hole);f=min(f,length(vec2(hole,abs(q.z)-.0215))-.0042);
 f=min(f,box3(q-vec3(.082,0,0),vec3(.0055,9.,.04),.0035));
 f=min(f,length(vec3(q.x+.052*sign(q.x),abs(hy)-.055,(q.z+.0225)*1.4))-.0062);
 // Bolts along its inner face, and a riser strapped on behind it.
 f=min(f,length(vec3((q.x-.0875)*.9,abs(every(p.y,.064,.01))*1.,abs(q.z)-.0245))-.0068);
 float up=length(p.xz-vec2(-.806,.884));f=min(f,up-.0165);f=min(f,max(up-.0215,abs(abs(every(p.y,.33,-.09))-.012)-.0055));
 f=min(f,max(box3(vec3(p.x+.823,every(p.y,.33,-.09),p.z-.872),vec3(.02,.0045,.016),.001),-up+.012));
 d=near(d,vec2(f,8.));
 // 9 the relief valve on its riser
 vec3 v=p-VALVE;float r=length(v.xz);
 float a=max(r-.0165,v.y-.115);
 a=min(a,length(v*vec3(1.,.86,1.))-.034);
 a=min(a,max(r-.0275,abs(abs(v.y)-.047)-.0055));
 float h=clamp(dot(v,STEM),0.,.074);a=min(a,length(v-STEM*h)-mix(.017,.007,smoothstep(.028,.05,h)));
 vec3 e=v-vec3(0,.115,0);vec3 to=vec3(.045,.032,-.012);float k=clamp(dot(e,to)/dot(to,to),0.,1.);a=min(a,length(e-to*k)-.0165-.005*smoothstep(.82,.9,k));
 float mouth=length(e-to*1.12)-.0135;a=max(a,-mouth);
 d=near(d,vec2(a,9.));
 // 10 the floor
 d=near(d,vec2(max(p.y+1.45,-box3(vec3(p.x+.5,p.y+1.45,every(p.z,.05,0.)),vec3(.42,.02,.016),.004)),10.));
 return d;}
`;

export const MARCH_FRAG = `${HEAD}${DUCTS}
out vec4 o;
void main(){vec4 all=vec4(0);
 for(int i=ZERO;i<4;i++){vec3 d=rayOf(spot(i));float l=length(d),z=.3,got=0.;
  for(int k=ZERO;k<120;k++){vec2 m=map(d*z);if(m.x<.0003){got=m.y*8.+z;break;}z+=m.x*.92/l;if(z>4.)break;}
  all[i]=got;}
 o=all;}`;

/** The bare face and how close other things are. */
export const FACE_FRAG = `${HEAD}${DUCTS}
uniform sampler2D uMeet;
out vec4 o;
void main(){vec4 hit=texelFetch(uMeet,ivec2(gl_FragCoord.xy),0);vec3 n=vec3(0),at=vec3(0);float c=0.;
 for(int k=ZERO;k<16;k++){int i=k>>2,j=k&3;float h=hit[i];if(h<8.)continue;vec3 p=rayOf(spot(i))*mod(h,8.);vec3 e=2.*vec3(float(((j+3)>>1)&1),float((j>>1)&1),float(j&1))-1.;n+=e*map(p+e*.0008).x;at+=p;c+=1.;}
 if(c<1.){o=vec4(0);return;}n=normalize(n+1e-7);at/=c;
 float ao=0.,q=1.;for(int k=ZERO+1;k<=6;k++){float h=.0085*float(k);ao+=(h-map(at+n*h).x)*q;q*=.76;}
 o=vec4(n,clamp(1.-ao*15.,0.,1.));}`;

/** uWhat: 0 face with its grain and water + depth, 1 colour + polish, 2 closeness, cover, metal, water. */
export const SKIN_FRAG = `${HEAD}${LOOK}
uniform sampler2D uMeet; uniform sampler2D uBare; uniform int uWhat; uniform vec4 uOurs; // the frame's left and right edge on screen; the still's foot, how long it fades
out vec4 o;
vec2 wrapOf(vec3 p,float id){if(id>4.5)p=id<5.5?bend(p,-.90,1.16,.07):id<6.5?bend(p,-.865,1.22,.09):p.y<-.66?bend(p,-.74,1.36,.12):p;vec2 c=id<2.5?vec2(-.905,.125):id<3.5?vec2(-.955,.034):id<4.5?vec2(-.982,-.234):id<5.5?vec2(-.90,-.318):id<6.5?vec2(-.865,-.437):p.y<-.66?vec2(-.74,-.735):vec2(-.815,-.58);
 vec2 q=p.xy-c;return vec2(p.z,atan(q.y,-q.x)*length(q));}
vec2 skin(vec3 p,float id){return id<1.5?p.zy:id<7.5?wrapOf(p,id):id<8.5?p.xy:id<9.5?vec2(atan(p.x+.79,p.z-.735)*.03,p.y):p.xz;}
// Beads of water: some cells hold one, big ones are rare.
float beads(vec2 u,float cell,float share){vec2 i=floor(u/cell),f=u/cell-i;float h=0.;for(int k=ZERO;k<4;k++){vec2 g=vec2(k&1,k>>1)+step(.5,f)-1.;vec2 r=hash22(i+g+cell*311.);float R=.16+.30*r.x*r.x;
 if(hash21(i+g+7.7)<share){vec2 c=g+.5+(r-.5)*.55-f;c.y*=.86;float m=1.-dot(c,c)/(R*R);h=max(h,sqrt(max(m,0.))*R);}}return h*cell;}
float wet(vec2 u,float id){float low=id>1.5&&id<7.5&&id!=5.?smoothstep(.02,-.05,sin(u.y/.05)*.05):.35;return clamp((fbm(u*vec2(7.,5.)+id*3.1)-.36)*2.6,0.,1.)*(.45+.55*low);}
float relief(vec3 p,float id){vec2 u=skin(p,id);float w=wet(u,id),h=0.;
 h+=beads(u,.0125,.55*w)*.55+beads(u+3.1,.0066,.6*w)*.5+beads(u+7.7,.0036,.75*w)*.45;
 h+=(fbm(u*95.)-.5)*(id<1.5?.0011:id>5.5&&id<7.5?.0016:.0006)+(fbm(u*19.+4.)-.5)*.0032;
 if(id<1.5){vec2 g=vec2(every(p.z,.0342,.0135),abs(every(p.y,.205,.098))-.089);h+=.0032*smoothstep(1.,.35,length(g)/.0048);}
 return h;}
void main(){ivec2 at=ivec2(gl_FragCoord.xy);vec4 hit=texelFetch(uMeet,at,0),bare=texelFetch(uBare,at,0);vec4 sum=vec4(0);float n=0.;
 for(int i=ZERO;i<4;i++){if(hit[i]<8.)continue;float id=floor(hit[i]/8.),z=mod(hit[i],8.);vec2 at2=spot(i);vec3 p=rayOf(at2)*z;
  // Behind the frame the still goes on by itself; only what stands free in front of it is ours.
  float still=smoothstep(uOurs.x,uOurs.y,at2.x)*(1.-smoothstep(uOurs.z-uOurs.w,uOurs.z,at2.y));
  bool free=id>7.5&&id<9.5||(id>4.5&&id<7.5&&z<1.42);
  float mine=free?1.:1.-smoothstep(.0,.35,still);
  if(mine<=0.)continue;
  if(uWhat==0){vec3 g=bare.xyz,t=normalize(abs(g.z)<.8?cross(g,vec3(0,0,1)):cross(g,vec3(0,1,0))),b=cross(g,t);float e=max(.0005,.55*z/uView.z/uView.w);
   vec3 h=vec3(0);for(int k=ZERO;k<3;k++){float r=relief(p+(k==1?t:k==2?b:vec3(0))*e,id);if(k==0)h.x=r;else if(k==1)h.y=r;else h.z=r;}
   sum+=vec4(normalize(g-t*(h.y-h.x)/e-b*(h.z-h.x)/e),z)*mine;}
  else{vec2 u=skin(p,id);float big=fbm(u*6.+id*7.),fine=fbm(u*46.+id),w=wet(u,id);
   vec3 a=vec3(.030,.034,.038);float polish=.62,run=fbm(vec2(u.x*70.,u.y*7.)+id)*.7;
   // Black enamel over grey primer over steel: worn through where hands and tools went.
   float chip=smoothstep(.60,.66,fine*.6+big*.42+.04);
   if(id<1.5){a=vec3(.046,.051,.055)*(.7+.6*big);polish=.5;}
   if(id>2.5&&id<3.5){float ice=smoothstep(.40,.58,big+.22*fine-.05);a=mix(vec3(.05,.055,.06),vec3(.50,.56,.60),ice*(.55+.45*fine));polish=mix(.66,.30,ice);chip=0.;}
   if(id>3.5&&id<4.5){a=vec3(.12,.115,.105)*(.55+.7*fine);polish=.55;}
   if(id>4.5&&id<5.5){a=vec3(.024,.026,.028);polish=.55;chip*=.25;}
   if(id>5.5&&id<7.5){a=mix(vec3(.05,.05,.05),vec3(.09,.075,.06),big);polish=.45;}
   if(id>7.5&&id<8.5){a=vec3(.034,.038,.040)*(.35+.9*big)*(.6+.8*run);polish=.46;}
   if(id>8.5&&id<9.5){a=vec3(.060,.056,.048)*(.45+.8*big);polish=.46;}
   if(id>9.5){a=vec3(.040,.042,.044)*(.5+.9*big);polish=.42;chip*=.18;}
   a=mix(a,vec3(.23,.235,.24),chip*.75);
   // Rust comes out of joints and chips and runs down.
   float joint=id>1.5&&id<2.5?every(p.z,.31,.115):id>5.5&&id<6.5?every(p.z,.37,.19):id>7.5&&id<8.5?every(p.y,.064,.01):abs(every(p.z,.205,.03))-.0975;
   float seep=smoothstep(.05,.0,abs(joint)+.05*(big-.5))*.30,pit=vn(u*210.+id);
   float rust=smoothstep(.54,.86,big*.60+run*.42+fine*.22+seep-.08+(id>5.5&&id<7.5?.13:id>8.5&&id<9.5?.10:id<1.5?-.04:0.));
   if(id>2.5&&id<3.5)rust*=.3;if(id>4.5&&id<5.5)rust*=.12;
   a=mix(a,mix(vec3(.050,.022,.013),vec3(.215,.082,.034),smoothstep(.25,.8,fine*.7+pit*.3))*(.55+.7*run),rust*.9);polish=mix(polish,.16,rust);
   polish=mix(polish,.93,w*.75);a*=mix(1.,.62,w);
   sum+=(uWhat==1?vec4(a,polish):vec4(bare.w,1.,id>2.5&&id<3.5||id>4.5&&id<5.5?.05:.35+.5*chip,w))*mine;}
  n+=mine;}
 if(n<=0.){o=vec4(0);return;}
 o=sum/n;if(uWhat==0)o.xyz=normalize(o.xyz+1e-5);if(uWhat==2)o.y=n*.25;}`;
