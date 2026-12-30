/**
 * The snow's shaders. FIELD lights a height field from behind with the still's own light and the two men's shadows on it;
 * that is worth drawing only where the snow has changed, so it goes into a plate. SCENE lays the plate down in every
 * frame and adds what moves on it: crystals that turn with the eye, and snow that the wind drives over the ground.
 */

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec2 uSize;
uniform vec4 uPhoto;
uniform float uDpr;
`;

/** The light in the air of the still, by where on the screen it is: cold blue between the men, red and white along the blades. */
export const AIR = `
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
uniform vec4 uRed;
uniform vec4 uWhite;
vec3 airLight(vec2 px){
  vec2 u=(px-uPhoto.xy)/uPhoto.zw;
  vec2 a=vec2(uPhoto.z/uPhoto.w,1.);
  vec2 d=(u-vec2(.6,.5))*vec2(1.25,1.);
  float blue=exp(-dot(d,d)*4.2);
  float red=seg(u*a,uRed.xy*a,uRed.zw*a);
  float white=seg(u*a,uWhite.xy*a,uWhite.zw*a);
  return vec3(.055,.105,.22)+vec3(.2,.46,.9)*blue*.95+vec3(1.,.17,.3)*(exp(-red*8.)*.9+exp(-red*2.6)*.16)+vec3(.72,.85,1.)*exp(-white*10.)*.8;
}
`;

export const FIELD_VERT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uSnow;
uniform vec2 uSize;
uniform ivec2 uGrid;
uniform vec4 uGround;
uniform float uX0;
out vec3 vP;
void main(){
  ivec2 c=ivec2(gl_VertexID%uGrid.x,gl_VertexID/uGrid.x);
  float h=texelFetch(uSnow,c,0).r,w=float(c.y)*uGround.w;
  vP=vec3(uX0+float(c.x)*uGround.w,w,h);
  float y=uGround.x+uGround.y*exp(-w/uGround.z)-h;
  gl_Position=vec4(vP.x/uSize.x*2.-1.,1.-y/uSize.y*2.,0,1);
}`;

export const FIELD_FRAG = `${HEAD}${AIR}
uniform sampler2D uSnow;
uniform sampler2D uMen;
uniform sampler2D uGrain;
uniform ivec2 uGrid;
uniform vec4 uGround;
uniform float uX0;
uniform float uS;
uniform vec2 uLight;
uniform vec4 uRows[7];
uniform vec4 uCalm;
uniform float uKiss;
in vec3 vP;
out vec4 o;
vec2 snow(vec2 p){return texture(uSnow,(vec2(p.x-uX0,p.y)/uGround.w+.5)/vec2(uGrid)).rg;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 hash3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
/* Slopes of the fine relief: the further away, the smaller, two sizes fading into each other. */
vec4 relief(vec2 p,float oct,vec2 size){
  float k=floor(oct),m=oct-k;
  vec4 a=texture(uGrain,p*exp2(k)/size),b=texture(uGrain,p*exp2(k+1.)/size+.37);
  return mix(a,b,m)-.5;
}
void main(){
  vec2 px=vec2(gl_FragCoord.x,0.)/uDpr;px.y=uSize.y-gl_FragCoord.y/uDpr;
  float d0=uGround.z,e=uGround.w;
  vec2 q=vP.xy;
  float far=exp(-q.y/d0),deep=q.y/(d0*1.079);
  vec2 here=snow(q);
  float h=here.x,rough=smoothstep(.05,.9,here.y);
  float hl=snow(q-vec2(e,0)).x,hr=snow(q+vec2(e,0)).x,hn=snow(q-vec2(0,e)).x,hf=snow(q+vec2(0,e)).x;
  vec2 slope=vec2(hr-hl,hf-hn)/(2.*e)+vec2(0.,h/d0);
  float oct=q.y/d0*1.4427;
  // On a steep face the height counts as way too, else the grain would be drawn out over it.
  vec2 t=vec2(q.x,q.y+h*2.2);
  vec4 r1=relief(t,oct,vec2(230.,190.)*uS),r2=relief(t+71.,oct,vec2(1300.,620.)*uS),r3=relief(t.yx+vec2(13.,57.),oct,vec2(520.,470.)*uS);
  // Seen more from above, on narrow screens, long low slopes would look like water.
  float soft=mix(.38,1.,min(1.,uKiss));
  slope+=r1.xy*mix(.2,.34,rough)+r2.xy*vec2(.3,.34)*(1.-.5*rough)*soft+r3.xy*mix(.05,.3,rough);
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));

  // Straight space: the light hangs behind the men, so their shadows reach out over the snow towards us.
  vec3 P=vec3((q.x-uLight.x)/far,h/far,d0/far);
  float zf=d0*3.12,zl=zf*1.62,sl=d0/zl,sf=d0/zf;
  vec3 L=vec3(0.,uGround.y+(uGround.x-uLight.y)/sl,zl),V=L-P;
  float dist=length(V);
  vec3 l=V/dist;
  float k=clamp((zf-P.z)/(zl-P.z),0.,1.);
  vec3 Q=mix(P,L,k);
  vec2 man=(vec2(uLight.x+Q.x*sf,uGround.x+(uGround.y-Q.y)*sf)-uPhoto.xy)/uPhoto.zw;
  float lod=1.6+3.*k;
  float men=(textureLod(uMen,man,lod).r+textureLod(uMen,man+vec2(.012+.03*k,0.),lod).r+textureLod(uMen,man-vec2(.012+.03*k,0.),lod).r)/3.;

  // What the snow itself keeps the light from, and hollows.
  vec2 dir=normalize(l.xz);
  float up=l.y/length(l.xz),shut=0.,g=2.5*uS;
  for(int i=0;i<9;i++){
    float over=snow(q+dir*g).x-h-up*g;
    shut=max(shut,over/(1.2+.16*g));
    g=g*1.45+1.;
  }
  float lit=1.-smoothstep(0.,1.1,shut);
  float a1=9.*uS,near=snow(q+vec2(a1,0)).x+snow(q-vec2(a1,0)).x+snow(q+vec2(0,a1)).x+snow(q-vec2(0,a1)).x;
  float hollow=clamp((near*.25-h)/(7.*uS),-1.,1.);
  float ao=1.-.68*max(hollow,0.)+.12*max(-hollow,0.);

  // Where snow was moved: the floor lies in blue shade and the rims catch the sky, also where no light falls.
  float a2=25.*uS*(.45+.55*far),wide=snow(q+vec2(a2,0)).x+snow(q-vec2(a2,0)).x+snow(q+vec2(0,a2)).x+snow(q-vec2(0,a2)).x;
  float bowl=clamp((wide*.25-h)/(7.*uS),-1.,1.)*rough;
  ao*=1.-.7*max(bowl,0.)+1.1*max(-bowl,0.);

  vec3 v=normalize(vec3((uLight.x-q.x)*.35,uGround.y-h,-d0));
  float nl=dot(n,l),wrap=max(0.,(nl+.22)/1.22);
  float through=pow(max(dot(-v,l),0.),5.);
  vec3 half1=normalize(l+v);
  float edge=pow(1.-max(dot(n,v),0.),3.);
  float sheen=pow(max(dot(n,half1),0.),18.)*(.25+.9*edge);
  float side=(q.x-uLight.x)/uSize.x;
  float power=3.7/(1.+dist*dist/(zf*zf*.5))*exp(-side*side*3.6)*(1.-.97*smoothstep(.03,.6,men));
  vec3 blue=vec3(.36,.63,1.);
  // The cold sky on the side of the light gives the shade its form.
  float sky=max(0.,dot(n,normalize(vec3(.8*clamp((uLight.x-q.x)/(.22*uSize.x),-1.,1.),.42,-.12))));
  vec3 col=vec3(.009,.027,.088)*ao*(.34+3.1*sky*sky);
  col+=blue*power*lit*ao*(wrap*1.15+sheen*1.5+.35*through*max(-hollow,0.));
  // Light that has gone through the snow: never black in the shade near a bright place.
  col+=vec3(.03,.1,.3)*power*(.1+.36*(1.-lit))*ao;

  // The blades: close, coloured, only where a slope looks at them.
  vec3 R=vec3((uPhoto.x+.53*uPhoto.z-uLight.x)/sf,uGround.y+(uGround.x-uPhoto.y-.2*uPhoto.w)/sf,zf*.93)-P;
  float rd=length(R),rl=max(0.,dot(n,R/rd)+.12);
  float reach=1./(1.+rd*rd/(zf*zf*.16));
  col+=vec3(1.5,.2,.68)*uKiss*rl*rl*reach*reach*(.1+.9*lit)*ao*ao*(1.-.9*men);
  vec3 W=vec3((uPhoto.x+.55*uPhoto.z-uLight.x)/sf,uGround.y+(uGround.x-uPhoto.y-.38*uPhoto.w)/sf,zf*.95)-P;
  float wd=length(W);
  col+=vec3(.62,.8,1.)*max(0.,dot(n,W/wd))*.5/(1.+wd*wd/(zf*zf*.12))*lit*ao*(1.-.95*men);

  col*=mix(vec3(1),vec3(.72,.9,1.15),max(bowl,0.));
  // Grain.
  col*=1.+.16*r1.b;

  // Far away the same blue haze hangs over the snow as between the men.
  vec3 haze=airLight(vec2(q.x,uPhoto.y+.7*uPhoto.w));
  col=mix(col,haze*haze*.62*(1.-.8*men),smoothstep(.72,1.02,deep)*.5*smoothstep(uLight.x-uPhoto.z*.55,uLight.x-uPhoto.z*.2,q.x));

  // Quiet behind the words.
  float quiet=1.;
  for(int i=0;i<7;i++){
    vec2 away=max(abs(px-uRows[i].xy)-uRows[i].zw,0.);
    quiet=min(quiet,smoothstep(-.1,1.,length(away/vec2(1.6,1.))/uCalm.x));
  }
  // A furrow shows there as well.
  col*=mix(uCalm.y,1.,max(quiet,.8*rough));
  col=1.-exp(-col*1.55);
  col=pow(col,vec3(.4545));
  col+=(hash(gl_FragCoord.xy)-.5)*.012;
  float alpha=1.-smoothstep(uCalm.z,uCalm.w,px.y);
  col*=alpha;
  o=vec4(col*alpha,alpha);
}`;

export const PLATE_VERT = `#version 300 es
layout(location=0) in vec2 aCorner;
void main(){gl_Position=vec4(aCorner,0,1);}`;

export const SCENE_FRAG = `${HEAD}
uniform sampler2D uPlate;
uniform sampler2D uGrain;
uniform vec4 uGround;
/* the drift beside the title: from x, to x, how high; scale of everything */
uniform vec4 uDrift;
/* strength of the wind, its way, time */
uniform vec3 uWind;
uniform vec2 uEye;
out vec4 o;
vec3 hash3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
void main(){
  vec4 c=texelFetch(uPlate,ivec2(gl_FragCoord.xy),0);
  if(c.a<.004)discard;
  float light=dot(c.rgb,vec3(.25,.45,.3));
  vec2 px=vec2(gl_FragCoord.x,0.)/uDpr;px.y=uSize.y-gl_FragCoord.y/uDpr;
  if(uWind.x>.01){
    // Thin torn streamers of single grains, low over the ground.
    float s=uDrift.w,y=px.y+uDrift.z*(1.-smoothstep(uDrift.x,uDrift.y,px.x));
    vec2 q=vec2(px.x,-uGround.z*log(max((y-uGround.x)/uGround.y,.2)));
    float t1=texture(uGrain,vec2(q.x-uWind.y,q.y*3.1+uWind.z*.2)/vec2(1500.,1250.)/s).b,t2=texture(uGrain,vec2(q.x-uWind.y*1.35,q.y*3.4)/vec2(690.,330.)/s+.31).b;
    float stream=smoothstep(.5,.78,t1*.62+t2*.46)*uWind.x;
    float grains=smoothstep(.35,.85,texture(uGrain,vec2(q.x-uWind.y*1.9,q.y*4.+uWind.z)/vec2(300.,250.)/s).b);
    c.rgb+=(c.rgb*.62+vec3(.02,.035,.06)*c.a)*stream*(.3+1.1*grains);
  }
  // Single crystals throw the light at us, others as soon as the eye moves.
  float cell=max(1.5,1.35*uDpr);
  vec2 id=floor(gl_FragCoord.xy/cell);
  vec3 r=hash3(id+.5);
  if(r.z>.86){
    float turn=6.2832*(r.x*9.+uEye.x*(.6+1.3*r.y)+uEye.y*(.4+1.1*fract(r.x*17.)));
    vec2 off=(gl_FragCoord.xy/cell-id-.5)*2.;
    float spark=pow(.5+.5*cos(turn),34.)*(1.-smoothstep(.35,1.05,length(off)));
    c.rgb+=spark*(vec3(.86,.95,1.)*smoothstep(.2,.62,light)*(.45+.75*fract(r.y*7.))+vec3(.05,.07,.12)*c.a);
  }
  o=vec4(min(c.rgb,c.a),c.a);
}`;
