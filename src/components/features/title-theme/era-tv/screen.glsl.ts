import { TUBE_GLSL } from "./sets";

/** The live glass: our small picture through a bad aerial, an old tube and a window's reflection. One plane, nothing marched. */
export const SCREEN_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uShift; uniform mat3 uRot; uniform float uCam, uZoom;
uniform vec3 uTube; uniform vec2 uHalf; uniform float uBow, uCorner;
uniform sampler2D uPic;
uniform float uT, uSeed, uTear, uTearY, uNoise, uRoll, uWarm, uLuma, uColour, uLine;
uniform vec3 uHex;
out vec4 outColor;
${TUBE_GLSL}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hexa(vec2 p){p=abs(p);return max(p.x*.866+p.y*.5,p.y);}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y)*2./uZoom-uShift;
  vec3 ro=uRot*vec3(0,0,uCam), rd=uRot*vec3(uv,-uCam);
  vec2 q=(ro+rd*((uTube.z-ro.z)/rd.z)).xy-uTube.xy;
  float px=2./(min(uRes.x,uRes.y)*uZoom), d=tubeSd(q,uHalf,uBow,uCorner), mask=smoothstep(px,-px,d);
  if(mask<=0.){outColor=vec4(0);return;}
  vec2 c=q/uHalf;
  // The glass is a bulge: straight lines bow out towards its edge.
  vec2 s=c*(.925+.075*dot(c,c));
  float row=floor((s.y+1.)*29.), beat=floor(uT*22.)+uSeed;
  float near=exp(-pow((s.y-uTearY)*2.1,2.)), torn=uTear*(.22+.78*near);
  float kick=hash(vec2(row,beat)); kick=(kick-.5)*step(.42,hash(vec2(row,beat+7.)));
  float band=step(.70,hash(vec2(floor((s.y+1.)*7.+uT*3.),floor(uT*9.)+uSeed)))*(hash(vec2(floor(uT*9.),4.))-.5);
  float slip=torn*(kick*1.15+band*.55+.10*sin(s.y*9.+uT*21.));
  slip+=.006*sin(s.y*3.+uT*1.7)+.05*uNoise*(hash(vec2(row,beat+3.))-.5);
  vec2 at=s; at.x+=slip;
  float y=at.y*.5+.5+uRoll, bar=fract(y); at.y=bar;
  vec2 t=vec2(at.x*.5+.5,1.-at.y);
  float split=.0035+.05*torn*(.35+abs(kick)*2.);
  vec3 pic=vec3(texture(uPic,t+vec2(split,0)).r,texture(uPic,t).g,texture(uPic,t-vec2(split,0)).b);
  // A ghost, from the wave that came round by the hill.
  pic=mix(pic,texture(uPic,t-vec2(.035,0)).rgb,.14);
  float grey=dot(pic,vec3(.3,.59,.11));
  // Black and white stays so until the picture breaks: then red leaks in.
  pic=mix(mix(vec3(grey)*vec3(.90,.98,1.07),pic,min(1.,torn*1.1)*step(.001,uTear)),pic,uColour);
  float gap=(smoothstep(.045,.0,bar)+smoothstep(.955,1.,bar))*step(.0001,abs(fract(uRoll+.5)-.5));
  pic*=1.-.92*gap;
  vec2 cell=floor(gl_FragCoord.xy/max(1.,uLine*.34)*vec2(.7,1.));
  float snow=hash(cell+vec2(beat*17.3,beat*5.1)); snow*=snow;
  float amount=clamp(uNoise+torn*.42*step(.55,hash(vec2(row,beat+11.))),0.,1.);
  pic=mix(pic,vec3(snow)*vec3(.93,1.,1.08)*1.05,amount);
  pic+=(snow-.33)*.045;
  // What is under the picture: the red hexagon, seen through the torn lines.
  if(uHex.z>.001){
    vec2 h=(q/uHalf.y-uHex.xy)+vec2(slip*.10,0);
    float r=hexa(h), a=0.;
    for(int i=0;i<2;i++){float R=.66-.24*float(i);a+=(smoothstep(.042,.016,abs(r-R))+.32*smoothstep(.16,.0,abs(r-R)))*(1.-.35*float(i));}
    a+=.14*smoothstep(.68,.58,r);
    float through=.68+.32*step(.35,hash(vec2(row,beat+23.)));
    pic=mix(pic,pic*vec3(.42,.07,.10),uHex.z*.9*smoothstep(.95,.62,r));
    pic+=vec3(1.25,.10,.16)*a*uHex.z*through+vec3(1.,.75,.8)*smoothstep(.020,.004,abs(r-.66))*uHex.z*through;
  }
  // The tube: lines, a soft fall towards the edge, warming up from a bright bar.
  float lines=.86+.14*cos(gl_FragCoord.y*6.2832/uLine);
  float edge=smoothstep(.0,-.13,d);
  float open=smoothstep(uWarm*1.15+.02,uWarm*1.15-.10,abs(c.y)*.95+.05);
  float hot=(1.-uWarm)*smoothstep(.10+uWarm*.7,.0,abs(c.y))*step(.001,uWarm);
  pic=(pic*1.12+.035)*lines*(.42+.58*edge)*uLuma*mix(open,1.,step(1.,uWarm))+hot*vec3(.8,.92,1.);
  vec3 col=pow(max(pic,0.),vec3(.94))+vec3(.012,.017,.016);
  // On the glass: a window up to the right, the dark of the room, a thin lit rim.
  vec2 w=(c-vec2(.50,.52))*mat2(1.,.12,-.16,1.); w-=.16*c*dot(c,c);
  float pane=smoothstep(.02,-.02,max(abs(w.x)-.17,abs(w.y)-.20))*smoothstep(.0,.022,abs(w.x))*smoothstep(.0,.022,abs(w.y));
  col+=vec3(.95,.92,.74)*pane*.15*(1.-.4*c.y+.2*c.x);
  col+=vec3(.75,.78,.62)*.055*smoothstep(-.045,-.004,d)*smoothstep(-.5,1.2,c.x+c.y);
  col+=vec3(.5,.55,.45)*.035*smoothstep(-1.,1.4,c.x+c.y*1.3);
  outColor=vec4(clamp(col,0.,1.)*mask,mask);
}`;
