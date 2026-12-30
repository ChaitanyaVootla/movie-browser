/** The light, in linear energy on float targets: tight lines, a bloom chain, a haze that remembers, one composite. */

const HEAD = `#version 300 es
precision highp float;
`;
export const FULL_VERT = `${HEAD}out vec2 vUv;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0,1);}`;

/** One quad per line piece. */
export const SEG_VERT = `${HEAD}layout(location=0) in vec4 aP;
layout(location=1) in vec4 aW;
layout(location=2) in vec3 aX;
uniform vec2 uSize;
uniform float uMin;
uniform vec3 uShow; // gain, head (distance shown up to), softness
uniform vec3 uPulse; // at, half length, gain
out vec4 vL; // along, across, length, sigma
out vec3 vG; // gain, hue, depth
out vec2 vP;
void main(){
  vec2 d=aP.zw-aP.xy; float len=max(length(d),.001); d/=len;
  vec2 n=vec2(-d.y,d.x);
  float right=float(gl_VertexID&1), up=float(gl_VertexID>>1);
  float raw=mix(aW.x,aW.y,right), w=max(raw,uMin), r=max(max(aW.x,aW.y),uMin)*2.4;
  float t=mix(-r,len+r,right), h=mix(-r,r,up);
  vP=aP.xy+d*t+n*h;
  vL=vec4(t,h,len,w);
  float s=aX.z, z=(s-uPulse.x)/uPulse.y;
  float g=mix(aW.z,aW.w,right)*min(1.,raw/uMin)*uShow.x*(1.-smoothstep(uShow.y-uShow.z,uShow.y,s))*(1.+uPulse.z*exp(-z*z));
  vG=vec3(g,aX.x,aX.y);
  gl_Position=vec4(vP/uSize*vec2(2,-2)+vec2(-1,1),0,1);
}`;
/** A gaussian line; the ends of neighbours add up to exactly one line, so joints do not show. */
export const SEG_FRAG = `${HEAD}in vec4 vL; in vec3 vG; in vec2 vP; out vec4 o;
uniform sampler2D uLogo; uniform vec4 uLogoBox;
float cum(float x){x=clamp(x/2.3,-1.,1.);return x*(1.5-.5*x*x);}
void main(){
  float w=vL.w, a=.5*(cum((vL.z-vL.x)/w)+cum(vL.x/w));
  float g=vG.x*a*exp(-vL.y*vL.y/(w*w));
  if(vG.z>.01){
    vec2 q=(vP-uLogoBox.xy)/uLogoBox.zw;
    if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.) g*=1.-vG.z*smoothstep(.2,.8,texture(uLogo,q).a);
  }
  o=vG.y>1.5?vec4(0,0,g,0):vec4(g*(1.-vG.y),g*vG.y,0,0);
}`;

/** His body: a painted sprite, turned along the way he runs. */
export const BODY_VERT = `${HEAD}uniform vec2 uSize; uniform vec4 uAt; uniform vec4 uAxes; out vec2 vUv; out vec2 vP;
void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vUv=c;
  vec2 q=(c-uAt.zw);vP=uAt.xy+q.x*uAxes.xy+q.y*uAxes.zw;
  gl_Position=vec4(vP/uSize*vec2(2,-2)+vec2(-1,1),0,1);}`;
export const BODY_FRAG = `${HEAD}in vec2 vUv; in vec2 vP; out vec4 o;
uniform sampler2D uTex; uniform sampler2D uLogo; uniform vec4 uLogoBox; uniform vec4 uHow; uniform vec3 uAs; // alpha, depth, cover only, light | yellow suit, words' top and right
void main(){
  vec4 t=texture(uTex,vUv)*uHow.x*(1.-smoothstep(uAs.y-2.,uAs.y+6.,vP.y)*(1.-smoothstep(uAs.z-30.,uAs.z,vP.x)));
  t.rgb=mix(t.rgb,vec3(t.r,t.r*.74+t.g*.2,t.b*.6),uAs.x);
  vec2 q=(vP-uLogoBox.xy)/uLogoBox.zw;
  if(uHow.y>.01&&q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.) t*=1.-uHow.y*smoothstep(.2,.8,texture(uLogo,q).a);
  o=uHow.z>.5?vec4(0,0,0,t.a*(1.-uHow.y)):vec4(t.rgb*uHow.w,t.a);
}`;

export const DOWN_FRAG = `${HEAD}in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx;
void main(){vec2 h=uPx;o=(texture(uTex,vUv)*4.+texture(uTex,vUv+h)+texture(uTex,vUv-h)+texture(uTex,vUv+vec2(h.x,-h.y))+texture(uTex,vUv-vec2(h.x,-h.y)))*.125;}`;
export const UP_FRAG = `${HEAD}in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uK;
void main(){vec2 h=uPx;
  vec4 s=texture(uTex,vUv+vec2(-h.x*2.,0))+texture(uTex,vUv+vec2(h.x*2.,0))+texture(uTex,vUv+vec2(0,h.y*2.))+texture(uTex,vUv-vec2(0,h.y*2.));
  s+=2.*(texture(uTex,vUv+h)+texture(uTex,vUv-h)+texture(uTex,vUv+vec2(h.x,-h.y))+texture(uTex,vUv-vec2(h.x,-h.y)));
  o=s*uK/12.;}`;

/** What the eye keeps of the light: it fades, curls, and is pulled along behind him. */
export const HAZE_FRAG = `${HEAD}in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform sampler2D uIn; uniform vec2 uSize;
uniform vec4 uWind; uniform vec4 uStep; // his x y, velocity | dt, keep, feed, time
void main(){
  vec2 p=vec2(vUv.x,1.-vUv.y)*uSize, d=p-uWind.xy;
  float near=exp(-dot(d,d)/(uSize.y*uSize.y*.014));
  vec2 curl=vec2(sin(p.y*.031+uStep.w*1.7)+.6*sin(p.y*.077-uStep.w),cos(p.x*.027-uStep.w*1.3)+.6*cos(p.x*.061+uStep.w))*vec2(16,6)-vec2(0,5);
  vec2 v=curl+uWind.zw*near*.32;
  vec2 q=(p-v*uStep.x)/uSize;
  o=texture(uTex,vec2(q.x,1.-q.y))*uStep.y+texture(uIn,vUv)*uStep.z;
}`;

export const COMPOSITE_FRAG = `${HEAD}in vec2 vUv; out vec4 o;
uniform sampler2D uE,uB,uW,uH,uLogo,uPic;
uniform vec2 uSize; uniform vec4 uLogoBox,uPicBox,uEar; // ear: x y r flash
uniform vec4 uTone; // glow, letters' own light, dim, haze
uniform vec3 uAlso; // picture light, smear, time
uniform vec4 uFace; // x y rx ry
uniform vec2 uWords; // top and right edge of the words under the title
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
const vec3 AMBER=vec3(1.,.53,.13), EMBER=vec3(1.,.30,.06), RED=vec3(1.,.075,.035);
void main(){
  vec2 p=vec2(vUv.x,1.-vUv.y)*uSize;
  float words=smoothstep(uWords.x-7.,uWords.x+4.,p.y)*(1.-smoothstep(uWords.y-30.,uWords.y,p.x));
  vec4 e=texture(uE,vUv)*(1.-.92*words),b=texture(uB,vUv),w=texture(uW,vUv),h=texture(uH,vUv);
  float glow=uTone.x;
  // smoke that only shows where there is light
  vec2 s=p*vec2(.0055,.026)+vec2(uAlso.z*.05,0)+h.xy*.6;
  float n=noise(s)*.55+noise(s*2.3+3.1)*.3+noise(s*5.1+7.7)*.15, smoke=.25+2.1*n*n;
  vec3 c=vec3(1.,.77,.36)*e.r*3.1+vec3(1.5,.2,.08)*e.g*1.5;
  c+=(AMBER*b.r*1.15+EMBER*w.r*(1.1+1.4*smoke)+RED*(b.g*1.2+w.g*1.6*smoke))*glow;
  c+=(EMBER*(h.r*.5+h.b*.2)+RED*(h.g*1.4+h.b*.6))*smoke*uTone.w*(1.-.6*words);
  float cover=min(1.,e.a);
  c*=1.-.6*cover;
  float a=uTone.z;
  vec2 u=vec2(10.)/uSize;
  vec4 dx=texture(uW,vUv+vec2(u.x,0))-texture(uW,vUv-vec2(u.x,0)),dy=texture(uW,vUv-vec2(0,u.y))-texture(uW,vUv+vec2(0,u.y));
  vec2 G=vec2(dx.r+dx.b,dy.r+dy.b); G/=length(G)+.004;
  // the title's metal, lit by whatever passes
  vec2 q=(p-uLogoBox.xy)/uLogoBox.zw;
  if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){
    vec4 L=texture(uLogo,q);
    vec2 t=1.5/uLogoBox.zw;
    vec2 N=vec2(textureLod(uLogo,q-vec2(t.x,0),1.).a-textureLod(uLogo,q+vec2(t.x,0),1.).a,textureLod(uLogo,q-vec2(0,t.y),1.).a-textureLod(uLogo,q+vec2(0,t.y),1.).a);
    float edge=max(0.,-dot(N,G)), I=b.r*.75+w.r*2.4+w.b*2.2+h.r*.14, R=b.g*.8+w.g*1.7+h.g*.2;
    float sat=(max(L.r,max(L.g,L.b))-min(L.r,min(L.g,L.b)))/max(.001,max(L.r,max(L.g,L.b)));
    vec3 lit=L.rgb*(vec3(1.,.66,.30)*I*(.55+2.2*edge)+vec3(1.,.13,.06)*R);
    lit+=L.rgb*sat*(I*1.2);
    c+=lit*(1.-cover)*1.25;
    a=1.-(1.-a)*(1.-L.a*(1.-uTone.y)*(1.-sat));
  }
  // the photograph: his suit and mask take the light, and at the end the speed itself
  vec2 k=(p-uPicBox.xy)/uPicBox.zw;
  if(k.x>0.&&k.y>0.&&k.x<1.&&k.y<1.){
    float open=smoothstep(.1,.36,k.x)*(1.-smoothstep(.82,1.,k.y));
    vec2 de=p-uEar.xy;
    float r2=dot(de,de)/(uEar.z*uEar.z);
    float flash=uEar.w*(1.6/(1.+r2*.16)+.5/(1.+r2*.018));
    vec3 pic=texture(uPic,k).rgb;
    vec2 t=1.4/uPicBox.zw; const vec3 Y=vec3(.4,.4,.2);
    vec2 N=vec2(dot(texture(uPic,k-vec2(t.x,0)).rgb-texture(uPic,k+vec2(t.x,0)).rgb,Y),dot(texture(uPic,k-vec2(0,t.y)).rgb-texture(uPic,k+vec2(0,t.y)).rgb,Y));
    float rim=min(1.6,max(0.,-dot(N,normalize(G-de/(length(de)+1.)*uEar.w*.5+1e-4)))*7.), near=w.r+w.b*.7;
    vec2 fc=(p-uFace.xy)/uFace.zw; float skin=1.-smoothstep(.7,1.5,length(fc)); rim*=1.-skin; flash*=1.-.45*skin;
    c+=(pic*pic+pic*rim*.55+.02*vec3(1.,.4,.25)*rim)*(vec3(1.,.7,.42)*(flash*2.6+near*3.4*uAlso.x)+vec3(1.,.3,.2)*w.g*3.*uAlso.x)*open;
    if(uAlso.y>.003){
      vec3 m=vec3(0); float tot=0.;
      float j=hash(gl_FragCoord.xy+uAlso.z);
      for(int i=0;i<12;i++){float f=float(i)+j;vec2 kk=k+vec2(f*.0115,0);float wt=1.-f/12.;m+=texture(uPic,kk).rgb*wt*step(kk.x,.6);tot+=wt;}
      float streak=.35+1.3*noise(vec2(k.x*3.,k.y*150.))*noise(vec2(k.x*2.,k.y*37.));
      c+=max(vec3(0),m/tot-pic*.8)*vec3(1.5,.75,.5)*streak*uAlso.y*open*(1.-smoothstep(.5,.6,k.x));
    }
  }
  a*=1.-cover;
  vec3 rgb=1.-exp(-c);
  rgb+=(hash(gl_FragCoord.xy)-.5)/255.;
  o=vec4(max(rgb,0.),clamp(a,0.,1.));
}`;
