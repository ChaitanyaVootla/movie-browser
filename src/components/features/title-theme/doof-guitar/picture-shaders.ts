/** What the storm does to the photograph: its own clouds drift, lightning and the guitar's fire light it. */
const HEAD = `#version 300 es
precision highp float;precision highp sampler2D;
out vec4 o;
`;

/** The photograph without the people, so that moving dust never drags a piece of them along (their place is empty: alpha 0). */
export const PLATE_FRAG = `${HEAD}uniform sampler2D uPhoto,uMask;uniform vec2 uRes;
void main(){vec2 uv=gl_FragCoord.xy/uRes;float free=1.-smoothstep(.0,.6,texture(uMask,uv).b);o=vec4(texture(uPhoto,uv).rgb*free,free);}`;

export const PICTURE_FRAG = `${HEAD}
uniform sampler2D uPhoto,uMask,uPlate,uNoise;
uniform vec2 uRes;uniform vec4 uView;uniform float uTime,uBlown,uGround;
uniform vec4 uFire;                                // picture px, strength, reach
uniform vec4 uBolt;                                // heart (picture px), flash, wide flash
const vec2 SIZE=vec2(1280,720);
const vec3 WARM=vec3(1.,.43,.1),COLD=vec3(.62,.9,1.);
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
// Where the people were, the colours round them flow in: from near by, else from further off.
vec3 plate(vec2 uv,float l){
 vec4 s=textureLod(uPlate,uv,l),w=textureLod(uPlate,uv,l+3.2),z=textureLod(uPlate,uv,l+5.4);
 vec3 c=mix(z.rgb/max(z.a,.02),w.rgb/max(w.a,.02),smoothstep(.08,.5,w.a));
 return mix(c,s.rgb/max(s.a,.02),smoothstep(.3,.95,s.a));
}
void main(){
 vec2 uv=uView.xy+vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes*(uView.zw-uView.xy),p=uv*SIZE;
 vec4 mk=texture(uMask,uv);float man=mk.r;
 vec3 photo=texture(uPhoto,uv).rgb;
 vec3 col=vec3(0);float a=0.;
 // --- the storm wall moves: the photo's own clouds and dust, two overlapping drifts so that nothing ever jumps back
 float sky=1.-smoothstep(uGround-46.,uGround-10.,p.y);
 float cars=smoothstep(1000.,1080.,p.x)*smoothstep(290.,350.,p.y)+smoothstep(470.,380.,p.x)*smoothstep(340.,390.,p.y);
 float w=sky*(1.-clamp(cars,0.,1.))*(1.-smoothstep(.0,.9,mk.b));
 if(w>.003){
  float low=smoothstep(330.,500.,p.y);
  vec2 n=textureLod(uNoise,p/vec2(1150.,640.)+.2,1.).rg-.5;
  vec2 dir=vec2(-1.,.0)+n*vec2(.7,1.1)-vec2(0.,.25*low);
  float ph=uBlown/mix(3300.,2300.,low),f=fract(ph),g=fract(ph+.5),reach=mix(34.,52.,low);
  vec3 A=plate((p-dir*reach*(f-.5))/SIZE,.0),B=plate((p-dir*reach*(g-.5)+vec2(7.,3.))/SIZE,.0);
  col=mix(A,B,abs(2.*f-1.))*w;a=w;
 }
 vec3 base=mix(photo,col/max(a,.001),a);
 // --- light
 vec3 haze=plate(uv,4.);
 vec2 e=4./SIZE;
 vec2 slope=vec2(textureLod(uMask,uv+vec2(e.x,0),2.6).r-textureLod(uMask,uv-vec2(e.x,0),2.6).r,textureLod(uMask,uv+vec2(0,e.y),2.6).r-textureLod(uMask,uv-vec2(0,e.y),2.6).r);
 float bump=lum(photo)-lum(textureLod(uPhoto,uv,3.).rgb);
 vec3 add=vec3(0);
 if(uBolt.w>.002){
  float d=distance(p,uBolt.xy);
  vec4 n=textureLod(uNoise,p/vec2(520.,390.)+uBolt.xy/900.,0.),m=textureLod(uNoise,p/vec2(190.,150.)+uTime*.01,0.);
  // Deep in the cloud: the near folds stay dark in front of it.
  float fold=smoothstep(.22,.78,n.r*.62+m.g*.3+lum(haze)*.5);
  float glow=uBolt.z*(exp(-d*d/26000.)*1.05+.5*exp(-d/210.))*(.12+1.25*fold)+uBolt.w*.05*fold;
  add+=COLD*glow*sky*(1.-man)*(.42+.9*lum(haze));
  vec2 to=normalize(uBolt.xy-p);
  float rim=clamp(-dot(slope,to)*2.6,0.,1.)*man;
  add+=photo*COLD*uBolt.w*(.34*(1.-sky)+.16*man)+COLD*rim*uBolt.w*.62/(1.+d/420.);
 }
 vec2 far=uFire.xy-p;float d=length(far),L=uFire.z/(1.+pow(d/uFire.w,2.));
 if(uFire.z>.002){
  vec2 to=far/max(d,1.);
  float rim=clamp(-dot(slope,to)*2.4,0.,1.)*man;
  float face=clamp(.35+dot(slope,to)*-1.6+bump*2.2,0.,1.6);
  add+=photo*WARM*L*man*face*.55+(photo*1.5+.05)*WARM*rim*L*1.7;
  // On the sand the grain catches it; the air between carries it.
  float floorL=(1.-sky)*(1.-man)*L*(.62+4.5*bump);
  add+=photo*vec3(1.1,.42,.08)*max(floorL,0.)*1.35;
  add+=(haze*.6+.05)*WARM*L*sky*(1.-man)*.62;
 }
 col+=add;
 // The photo's grain on what is new.
 col+=(texture(uNoise,p/41.+fract(uTime*7.)).a-.5)*.03*step(.01,a+lum(col));
 o=vec4(max(col,0.),a);
}`;

/** The channel of the lightning, one soft streak per piece; clouds cover some of it, the people all of it. */
export const PIECE_VERT = `#version 300 es
precision highp float;in vec4 aAt;in vec2 aTint;uniform vec4 uView;uniform float uWide;out vec2 vP;out float vL,vK;out vec2 vUv;
const vec2 SIZE=vec2(1280,720);
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float len=length(aAt.zw);vec2 d=aAt.zw/max(len,.01);float r=aTint.x*uWide;vL=len*.5/r;
 vP=vec2(c.x*(1.+vL),c.y);vK=aTint.y;vec2 p=aAt.xy+aAt.zw*.5+d*vP.x*r+vec2(-d.y,d.x)*c.y*r;vUv=p/SIZE;vec2 q=(vUv-uView.xy)/(uView.zw-uView.xy);gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);}`;
export const PIECE_FRAG = `${HEAD}in vec2 vP;in float vL,vK;in vec2 vUv;uniform sampler2D uMask,uNoise;uniform vec3 uTint;
void main(){vec2 q=vec2(max(abs(vP.x)-vL,0.),vP.y);float f=max(0.,1.-dot(q,q));
 float veil=.18+.95*smoothstep(.3,.62,textureLod(uNoise,vUv*vec2(2.2,1.5)+.3,1.).r)*(1.-smoothstep(.55,.72,vUv.y));
 o=vec4(uTint*vK*f*f*veil*(1.-texture(uMask,vUv).r),0);}`;
