/** Under the grass: the dark of the turf, the flat stones of the way, the chimney on the hill's shoulder. */
import { COMMON, MASK } from "./common.glsl";

export const SLABS = 4;
export const GROUND_FRAGMENT = `${COMMON}${MASK}
uniform sampler2D sLine;uniform vec4 uSlabs[${SLABS}];uniform vec3 uStack;
out vec4 outColor;
vec2 lines(float x){float f=x*uDpr;int i=int(max(f,0.));return texelFetch(sLine,ivec2(min(i,textureSize(sLine,0).x-1),0),0).rg;}
vec2 cell(vec2 p){vec2 i=floor(p),b=vec2(9.);for(int k=ZERO;k<9;k++){vec2 g=i+vec2(k%3-1,k/3-1);vec2 o=texture(sNoise,g*.137+.21).ra;float d=length((g+.5+(o-.5)*.7-p)*vec2(.8,1.));if(d<b.x)b=vec2(d,b.x);else b.y=min(b.y,d);}return b;}
/** Laid stones in a wall: colour. */
vec3 rubble(vec2 p,out float gap){vec2 w=p+(texture(sNoise,p*.13).rg-.5)*.35;vec2 c=cell(w);gap=smoothstep(.02,.16,c.y-c.x);float k=texture(sNoise,floor(w)*.071).r;vec4 n=texture(sNoise,p*.21);
 vec3 s=mix(vec3(.155,.135,.105),vec3(.31,.275,.215),k)*(.55+.8*n.b*n.g*2.);return mix(vec3(.025,.022,.016),s,gap);}
float slab(vec2 k){k+=(texture(sNoise,k*.11+uSlabs[0].x*.001).rg-.5)*.34;return pow(pow(abs(k.x),3.)+pow(abs(k.y),3.),1./3.);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;vec2 q=toDoor(p);float R=uDoor.z,r=length(q);
 vec4 nz=texture(sNoise,q*.42),nf=texture(sNoise,q*1.9+.3);float crest=lines(p.x).r;
 // The right side is read at this height: same table, one row further.
 float side=texelFetch(sLine,ivec2(min(int(p.y*uDpr),textureSize(sLine,0).x-1),0),0).g;
 float hill=smoothstep(R*.03,R*.10,p.y-crest+(nf.g-.5)*R*.05)*smoothstep(-.16*R,.10*R,side-p.x+(nf.r-.5)*R*.35+(nz.g-.5)*R*.3);
 float strand=texture(sNoise,vec2(q.x*5.2+nz.g*.6,q.y*1.3+nz.r*.5)).b;
 vec3 c=mix(vec3(.0035,.012,.0025),vec3(.018,.050,.008),smoothstep(.3,.8,strand*.6+nz.r*.4));float a=hill;
 c*=mix(.35,1.,smoothstep(1.22,1.6,r));
 // The way: each stone has a worn face and, below it, its own thick edge.
 for(int i=ZERO;i<${SLABS};i++){vec4 S=uSlabs[i];if(S.z<=0.)continue;vec2 k=(p-S.xy)/S.zw;if(abs(k.x)>1.5||abs(k.y)>2.)continue;
  float th=i==0?.34:.30;float top=slab(k),low=slab(k-vec2(0,th));float px=1.4/(S.w*uDpr);
  a=max(a,smoothstep(1.35,.95,low));c*=1.-.75*smoothstep(1.35,.98,low);
  vec4 g=texture(sNoise,k*vec2(S.z,S.w*2.6)/R*.62+float(i)*.37),f=texture(sNoise,k*vec2(S.z,S.w*2.6)/R*2.3+float(i)*.11);
  vec3 stone=mix(vec3(.150,.140,.110),vec3(.345,.325,.260),clamp(g.r*.55+f.g*.55+.1*f.b-.08,0.,1.));stone*=.82+.35*f.b;
  // Worn stone: grit and dents, lit from the sun's side, the front lip polished by feet.
  vec2 kk=k*vec2(S.z,S.w*2.6)/R;vec4 m=texture(sNoise,kk*6.1+.4);float dent=f.g+.6*m.g-texture(sNoise,kk*2.3+float(i)*.11+vec2(.012,-.012)).g-.6*texture(sNoise,kk*6.1+.4+vec2(.02,-.02)).g;
  stone*=clamp(1.+2.1*dent,.45,1.7)*(.84+.42*m.b)*(1.+.55*smoothstep(.80,.97,top)*smoothstep(.0,.5,k.y));
  float crack=smoothstep(.018,.0,abs(g.g-.52))*smoothstep(.45,.6,f.r);stone*=1.-.45*crack;
  stone=mix(stone,vec3(.050,.085,.014)*(.6+.9*f.b),smoothstep(.55,.95,top+(f.g-.5)*.9)*.75);
  float lip=smoothstep(1.,.86,top)*.0+smoothstep(.80,.98,top)*step(k.y,.0)*.25;
  c=mix(c,vec3(.052,.047,.034)*(.4+.6*f.b+.5*m.g)*(1.-.5*smoothstep(.6,1.1,k.y-th)),smoothstep(1.+px,1.-px,low));
  float lit=(.50+.42*smoothstep(-.6,1.,k.x)+lip)*(i==0?mix(.62,1.25,smoothstep(-.9,.3,k.y)):1.15);
  vec3 P=vec3((p.x-uDoor.x)/R,-.92,.2+max((p.y-uDoor.y)/R-1.,0.)*2.6);
  c=mix(c,stone*(vec3(1.02,1.,.84)*lit+FIRE*fan(P,.14)*3.2+FIRE*uGlow.x*(i==0?.28*smoothstep(.5,-.9,k.y):0.)),smoothstep(1.+px,1.-px,top));}
 // The chimney, against the light.
 {vec2 s=vec2(p.x-uStack.x,uStack.y-p.y)/uStack.z;if(abs(s.x)<1.6&&s.y>-.6&&s.y<5.){float e=1.1/(uStack.z*uDpr);float gap,g2;
  float wob=(texture(sNoise,vec2(.3,s.y*.09)).r-.5)*.22;float body=smoothstep(e,-e,abs(s.x+wob)-1.+.05*s.y)*step(s.y,2.75),cap=smoothstep(e,-e,max(abs(s.x)-1.20,abs(s.y-2.86)-.17)-.05*(nf.r-.3)),pot=smoothstep(e,-e,max(abs(s.x)-.50+.05*s.y-.10*smoothstep(3.82,3.9,s.y),abs(s.y-3.5)-.55));
  float round1=sqrt(max(0.,1.-s.x*s.x*.8));vec3 w=rubble(s*vec2(2.1,2.6)+3.,gap);vec3 st=w*(vec3(.40,.45,.40)+vec3(1.25,1.12,.80)*smoothstep(.1,.95,s.x)*gap);
  st=mix(st,vec3(.045,.075,.012)*(.7+.6*nf.b),smoothstep(.50,.72,nf.g+.25*step(s.y,1.)));
  vec3 cp=mix(vec3(.19,.175,.135),vec3(.33,.30,.24),nf.b)*(vec3(.55,.58,.5)+vec3(1.1,1.,.75)*smoothstep(.2,1.15,s.x));
  vec3 pt=mix(vec3(.26,.105,.050),vec3(.40,.19,.10),nf.g)*(vec3(.42,.44,.40)+vec3(1.5,1.25,.85)*smoothstep(.05,.45,s.x))*(1.-.75*smoothstep(3.92,4.05,s.y+.0*round1));
  c=mix(c,pt,pot);c=mix(c,st,body);c=mix(c,cp,cap);a=max(a,max(body,max(cap,pot)));}}
 c*=shown(p);a*=1.-man(p);if(a<.003)discard;
 outColor=vec4(finish(c)*a,a);
}`;
