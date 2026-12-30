/**
 * The snow bank. Its heights, and from them how each light falls on it, are worked out once, into pictures; a frame only
 * weighs them: how much sky, how much fire from the left and the right of the bed, how much glow of the coals.
 */
import { FULL_VERT, HEAD, HOLLOW_GLSL, RECT_VERT, SMOOTH_GLSL } from "./common.glsl";
import { CREST_POINTS } from "./layout";

export const MOST_ROWS = 8;

const BAKE_FRAG = `${HEAD}
uniform vec2 uCrest[${CREST_POINTS}];
uniform vec4 uRect;
uniform vec2 uSize;    // of the picture being made
uniform sampler2D uHeights;
uniform vec4 uEnd;     // where the bank ends, how softly, which picture (0 the heights, 1 the sky's light, 2 the fire's), rows of text
uniform vec4 uRows[${MOST_ROWS}];
uniform vec2 uThin;    // from here to there its edge loosens into the still
out vec4 o;
${HOLLOW_GLSL}
${SMOOTH_GLSL}
float crest(float x){
  if(x<=uCrest[0].x)return uCrest[0].y;
  for(int i=1;i<${CREST_POINTS};i++){
    vec2 a=uCrest[i-1],b=uCrest[i];
    if(x<=b.x){float t=(x-a.x)/max(1.,b.x-a.x);return mix(a.y,b.y,t*t*(3.-2.*t));}
  }
  return uCrest[${CREST_POINTS - 1}].y;
}
vec4 wide(vec2 u){return smoothly(uNoise,vec2(256.),u);}
// The ground is seen from low above: one px down the page is this much further towards us.
const float LOW=2.6;
float shape(vec2 q){
  float s=uView.w;vec2 g=vec2(q.x,(q.y-uFire.y)*LOW)/s;
  float bend=wide(g/1100.).g;
  float big=(wide(g/1900.+.21).r-.5)*46.;
  vec2 w=g+vec2(g.y*.35,bend*130.);
  // What the wind makes: long tongues lying along it, over smaller ones.
  float tongue=smoothstep(.30,.80,wide(w/vec2(1700.,560.)).r)*9.;
  float ripple=smoothstep(.45,.85,wide(w/vec2(760.,250.)+.37).g)*3.;
  float crust=(wide(g/vec2(260.,170.)).b-.5)*.9;
  float k=hollow(q);
  float rim=8.*exp(-pow((k-1.16)/.24,2.))*(.6+.8*wide(g/300.+.6).r),pit=30.*(1.-smoothstep(.52,1.06,k));
  // It melted and froze again round the fire: lumps and holes.
  float edge=smoothstep(.62,.88,k)*(1.-smoothstep(1.15,1.75,k));
  float lumps=((wide(g/vec2(230.,200.)+.3).g-.5)*8.+(wide(g/vec2(150.,130.)+.8).b-.5)*1.4)*edge;
  return (big+tongue+ripple+crust+rim-pit+lumps)*s;
}
float height(vec2 q){return texture(uHeights,(q-uRect.xy)/uRect.zw).r;}
vec3 normal(vec2 q,float d){
  float x=height(q+vec2(d,0.))-height(q-vec2(d,0.)),y=height(q+vec2(0.,d))-height(q-vec2(0.,d));
  return normalize(vec3(-x/(2.*d),-y/(2.*d*LOW),1.));
}
// How much of a light at l (page px, height) reaches this point over the snow between.
float open(vec2 q,float h,vec3 l,float soft){
  float free=1.;
  for(int i=1;i<14;i++){
    float t=float(i)/14.;t*=t;
    vec2 p=mix(q,l.xy,t);
    free=min(free,.5+(mix(h,l.z,t)-height(p))/(soft*(.12+t)*uView.w));
  }
  return smoothstep(0.,1.,free);
}
float fire(vec2 q,float h,vec3 n,vec3 l,float reach){
  vec3 d=vec3(l.x-q.x,(l.y-q.y)*LOW,l.z-h)/uView.w;float r=length(d);d/=r;
  // Snow is not a wall: light goes in and comes out beside, so the turn into shade is wide.
  float on=max(0.,(dot(n,d)+.18)/1.18);
  // Its far end dies faster than plain light would: a little orange on blue snow only makes it brown.
  float t=r/reach,f=r/(reach*3.4);
  return on/(1.+t*t+f*f*f*f*6.);
}
void main(){
  vec2 q=uRect.xy+gl_FragCoord.xy*uRect.zw/uSize,g=vec2(q.x,(q.y-uFire.y)*LOW)/uView.w;
  if(uEnd.z<.5){o=vec4(shape(q),0.,0.,1.);return;}
  float s=uView.w,top=crest(q.x)+((wide(g/520.).r-.5)*9.+(wide(g/95.).b-.5)*2.2)*s;
  float in_=q.y-top;
  float thin=smoothstep(uThin.x,uThin.y,q.x);   // it runs out over the still on the right
  float cover=smoothstep(-1.,mix(1.2,46.*s,thin),in_);
  // Snow smokes off the edge.
  cover=max(cover,.34*smoothstep(-15.*s,2.*s,in_)*smoothstep(.42,.8,wide(vec2(g.x/500.,g.y/260.)).r));
  cover*=1.-smoothstep(uEnd.x-uEnd.y,uEnd.x,q.y+(wide(g/700.).g-.5)*uEnd.y*.5);
  float h=height(q),k=hollow(q),melt=(wide(g/210.+.5).r-.5)*.34,wet=1.-smoothstep(.70,.98,k+melt),ash=1.-smoothstep(.55,.74,k+melt*.6);
  vec3 n=normal(q,1.);
  if(uEnd.z>1.5){
    // The fire's light, from the left and the right half of the bed, and the coals' from low in the hollow.
    vec3 a=vec3(uFire.x-28.*s,uFire.y-5.*s,50.*s),b=vec3(uFire.x+28.*s,uFire.y-3.*s,50.*s);
    float white=mix(1.,.34,wet)*mix(1.,.30,ash);
    float l=fire(q,h,n,a,50.)*open(q,h,a,26.),r=fire(q,h,n,b,50.)*open(q,h,b,26.);
    float low=fire(q,h,n,vec3(uFire.x,uFire.y+3.*s,2.*s),36.);
    float grain=texture(uNoise,q*uView.z/256.).a;
    float glint=step(.976,grain)*smoothstep(-.2,.5,n.x*.5-n.y)*(1.-wet)*(.35+.65*fract(grain*977.));
    o=vec4(sqrt(clamp(vec3(l,r,low)*white,0.,1.)),glint);
    return;
  }
  // A cold sky behind the storm, brighter from the upper right, as on his face.
  vec3 sky=normalize(vec3(.62,-.62,.46));
  float far=0.;
  {float free=1.;for(int i=1;i<11;i++){float t=float(i)*7.*s;vec2 p=q+vec2(sky.x,sky.y/LOW)*t;free=min(free,.5+(h+sky.z*t-height(p))/((1.5+t*.16)*s));}far=smoothstep(0.,1.,free);}
  float on=max(0.,(dot(n,sky)+.12)/1.12)*mix(.25,1.,far);
  vec3 snow=vec3(.023,.043,.080)*(.65+.5*n.z)+vec3(.150,.232,.345)*on*mix(on,1.,.25)*1.55;
  snow+=vec3(.05,.07,.09)*exp(-max(0.,in_)/(5.*s))*(1.-thin);        // the edge against the dark
  snow=mix(snow,snow*vec3(.30,.33,.38),wet);
  snow=mix(snow,vec3(.016,.016,.018)*(.5+wide(g/60.).b),ash);
  // It goes to night towards the foot, and lies dark behind every row of text.
  float night=mix(1.,.10,smoothstep(20.*s,150.*s,in_));
  for(int i=0;i<int(uEnd.w);i++){
    vec4 r=uRows[i];vec2 c=abs(q-r.xy-r.zw*.5)-r.zw*.5;
    night=min(night,mix(.34,1.,smoothstep(-2.,34.,length(max(c,0.)))));
  }
  snow*=night;
  o=vec4(sqrt(clamp(snow,0.,1.)),cover);
}`;

const BANK_FRAG = `${HEAD}
uniform sampler2D uSky;
uniform sampler2D uWarm;
uniform vec4 uRect;
uniform vec4 uLight;   // the fire on the left, on the right, the coals, the sky
uniform vec4 uRows[${MOST_ROWS}];
in vec2 vAt;
out vec4 o;
void main(){
  vec2 u=(vAt-uRect.xy)/uRect.zw;
  vec4 a=texture(uSky,u),b=texture(uWarm,u);
  vec3 cold=a.rgb*a.rgb*uLight.w,w=b.rgb*b.rgb;
  float f=w.r*uLight.x+w.g*uLight.y;
  // Bright snow goes to yellow, far snow stays red.
  vec3 c=cold+f*mix(vec3(1.,.34,.10),vec3(1.15,.50,.145),smoothstep(.0,.5,f))+w.b*uLight.z*vec3(1.,.15,.02);
  float n=fract(sin(dot(floor(vAt*uView.z),vec2(12.99,78.23)))*43758.5);
  float blink=.5+.5*sin(uTime*(1.+3.*n)+n*40.);
  c+=b.a*blink*(cold*2.2+f*vec3(1.1,.7,.4)*1.8);
  c=pow(1.-exp(-c*1.25),vec3(1./2.2))+(n-.5)/255.;
  o=vec4(c*a.a,a.a);
}`;

export const BAKE_PROGRAM = [FULL_VERT, BAKE_FRAG] as const;
export const BANK_PROGRAM = [RECT_VERT, BANK_FRAG] as const;
