/** The silk: a smooth sheet through the cloth's points, lit as satin is: a deep body, broad soft sheens that run with the folds, nearly black where a fold closes. */

/** The points come in a small picture with one row of them added all round; the sheet is a B-spline through it. */
const SHEET = `
uniform sampler2D uPoints;
uniform vec2 uGrid;
uniform vec4 uSheet;
uniform float uFar;
layout(location=0) in vec2 aAt;
vec4 bs(float t){float s=1.-t;return vec4(s*s*s,3.*t*t*t-6.*t*t+4.,3.*s*s*s-6.*s*s+4.,t*t*t)/6.;}
vec4 bd(float t){float s=1.-t;return vec4(-s*s,3.*t*t-4.*t,-3.*s*s+4.*s,t*t)*.5;}
vec4 bb(float t){return vec4(1.-t,3.*t-2.,1.-3.*t,t);}
vec3 sheet(vec2 at,out vec3 du,out vec3 dv,out vec3 dd){
  vec2 g=at*(uGrid-1.);
  ivec2 c=ivec2(min(floor(g),uGrid-2.));
  vec2 f=g-vec2(c);
  vec4 bx=bs(f.x),by=bs(f.y),dx=bd(f.x),dy=bd(f.y),ex=bb(f.x),ey=bb(f.y);
  vec3 p=vec3(0);du=dv=dd=vec3(0);
  for(int j=0;j<4;j++){
    vec3 r=vec3(0),q=vec3(0),e=vec3(0);
    for(int i=0;i<4;i++){vec3 t=texelFetch(uPoints,c+ivec2(i,j),0).xyz;r+=t*bx[i];q+=t*dx[i];e+=t*ex[i];}
    p+=r*by[j];du+=q*by[j];dv+=r*dy[j];dd+=e*by[j]+r*ey[j];
  }
  return p;
}
vec4 seat(vec3 p){vec2 q=(p.xy-uSheet.xy)/uSheet.zw;return vec4(q.x*2.-1.,1.-q.y*2.,-clamp(p.z/220.,-.9,.99),1);}
`;

export const SILK_VERTEX = `#version 300 es
precision highp float;precision highp int;${SHEET}
uniform vec2 uFlat;
out vec3 vP,vN,vT;out vec2 vC;out vec2 vFold;
void main(){
  vec3 du,dv,dd;vec3 p=sheet(aAt,du,dv,dd);
  vec3 n=cross(du,dv);
  vP=p;vN=normalize(n+vec3(0,0,1e-4));vT=normalize(dv+vec3(0,1e-4,0));vC=aAt*uFlat;
  vec2 cell=uFlat/(uGrid-1.);
  vFold=vec2(dot(dd,vN)/cell.x,min(1.4,length(n)/(cell.x*cell.y)));
  gl_Position=seat(p);
}`;

export const SILK_FRAGMENT = `#version 300 es
precision highp float;precision highp int;
uniform sampler2D uRelief,uShade;
uniform vec4 uZone,uSheet;
uniform vec2 uFlat,uCells;
uniform float uDpr,uCap,uDeep;
uniform vec3 uLamp;
in vec3 vP,vN,vT;in vec2 vC;in vec2 vFold;
out vec4 o;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
// The map of the letters, smooth between its points.
float relief(vec2 p){
  vec2 s=(p-uZone.xy)/uZone.zw*uCells,i=floor(s-.5)+.5,f=s-i;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
  vec2 a=w0+w1,b=w2+w3,t0=(i-1.+w1/a)/uCells,t1=(i+1.+w3/b)/uCells;
  if(any(lessThan(s,vec2(0)))||any(greaterThan(s,uCells)))return 0.;
  return mix(mix(texture(uRelief,t1).r,texture(uRelief,vec2(t0.x,t1.y)).r,a.x),mix(texture(uRelief,vec2(t1.x,t0.y)).r,texture(uRelief,t0).r,a.x),a.y);
}
float over(vec2 p){return texture(uShade,(p-uSheet.xy)/uSheet.zw).r*200.;}
// Satin: threads lie along T, and the light is broad: soft across them, softer still along the fold.
float satin(vec3 n,vec3 t,vec3 l,float along,float across){
  vec3 h=normalize(l+vec3(0,0,1)),b=cross(n,t);
  float x=dot(h,t)/along,y=dot(h,b)/across;
  return exp(-x*x-y*y)*smoothstep(-.25,.55,dot(n,l))*smoothstep(0.,.42,n.z);
}
void main(){
  vec3 n=normalize(vN);
  bool back=n.z<0.;if(back)n=-n;
  vec3 t=normalize(vT-n*dot(vT,n));
  float k=uCap/80.;
  // The letters under it: only as a soft rise, for this is thick silk.
  float e=2.4*max(k,.6);
  float h=relief(vP.xy);
  vec2 g=vec2(relief(vP.xy+vec2(e,0))-relief(vP.xy-vec2(e,0)),relief(vP.xy+vec2(0,e))-relief(vP.xy-vec2(0,e)))/(2.*e);
  float touch=smoothstep(uDeep*1.1+4.,uDeep*.2+2.,vP.z-h)*smoothstep(.0,.25,h/uDeep)*smoothstep(.2,.7,n.z);
  vec2 slope=-n.xy/max(n.z,.12);
  slope=mix(slope,slope*.8+g*.62,touch);
  // Long, shallow folds that run with the cloth, wider than a finger.
  vec2 q=vC/k*vec2(.043,.0052);
  float c0=noise(q),c1=noise(q+vec2(.13,0));
  slope+=normalize(vec2(t.y,-t.x)+1e-4)*(c1-c0)*.62;
  n=normalize(vec3(-slope,1.));
  t=normalize(t-n*dot(t,n));
  // The hem: rolled over by hand. It takes less light than the cloth and throws a small shadow on it.
  vec2 in2=min(vC,uFlat-vC);
  float hem=min(in2.x,in2.y),roll=2.2*max(k,.62);
  float onHem=smoothstep(roll+.6,roll-.4,hem);
  float under=smoothstep(roll+3.2*max(k,.62),roll+.2,hem)*(1.-onHem);
  // Shade of what hangs before it, toward the light.
  float dark=0.;
  for(int i=1;i<=4;i++){
    float d=float(i*i)*1.25*k+1.5;
    vec2 at=vP.xy+vec2(-.64,-.62)*d,side=vec2(.7,-.7)*(1.6+d*.34);
    float z=(over(at)*2.+over(at+side)+over(at-side))*.25;
    dark=max(dark,smoothstep(0.,24.*k+3.,z-vP.z-d*.45)*(1.2-float(i)*.22));
  }
  // Deep in a fold little light arrives.
  float cave=clamp(vFold.x*2.6,-1.,1.);
  float ao=clamp(1.-.75*max(0.,cave)+.10*max(0.,-cave),.16,1.1)*(1.-.12*touch*smoothstep(.1,.8,length(g)));
  // Light of the picture: warm from the left and above, a trace of the smoke's violet from the right, foot lights from below.
  vec3 key=normalize(vec3(-.62,-.50,.60)),cold=normalize(vec3(.95,-.12,.30)),foot=normalize(vec3(-.12,.9,.40));
  float lit=1.-dark*.86;
  float dk=pow(max(0.,dot(n,key)*.85+.15),2.)*lit,dc=max(0.,dot(n,cold)),df=max(0.,dot(n,foot));
  float wide=satin(n,t,key,.95,.40)*lit,core=satin(n,t,key,.75,.26)*lit,side=satin(n,t,cold,.95,.34),low=satin(n,t,foot,.60,.45);
  // The weave: a fine grain in the sheen, and threads a little thicker here and there.
  float weave=.93+.14*hash(floor(vC*vec2(1.,.55)*max(1.,uDpr*.7)))+.16*(noise(vec2(vC.x*1.3,vC.y*.045))-.5);
  vec3 body=back?vec3(.080,.0024,.0052):vec3(.092,.0026,.0056);
  vec3 col=body*(dk*vec3(1.35,1.0,.85)+dc*vec3(.20,.18,.30)+df*vec3(.30,.22,.14)+.035)*ao;
  float gloss=(back?.45:1.)*ao*ao*weave;
  col+=gloss*(wide*vec3(.25,.0095,.0135)+core*core*vec3(.42,.094,.094)+side*vec3(.070,.0045,.0085)+low*vec3(.050,.004,.005));
  // Where it hangs in one layer a trace of light comes through.
  float single=smoothstep(.55,.95,vFold.y)*smoothstep(.45,.95,n.z)*(1.-smoothstep(0.,.3,h/uDeep));
  col+=single*vec3(.021,.0006,.0010)*(.6+.8*noise(vC/k*vec2(.02,.012)+7.));
  // The visitor's light goes along with the hand.
  if(uLamp.z>.01){
    vec3 l=normalize(vec3((uLamp.xy-vP.xy)/(uCap*1.1),.75));
    float near=exp(-dot(uLamp.xy-vP.xy,uLamp.xy-vP.xy)/(uCap*uCap*2.2))*uLamp.z;
    col+=near*gloss*(satin(n,t,l,.8,.36)*vec3(.17,.020,.022)+body*max(0.,dot(n,l))*.6);
  }
  col*=1.-.45*onHem-.34*under;
  col=1.-exp(-col*1.75);
  o=vec4(pow(max(col,0.),vec3(1./2.2)),1.);
}`;

/** How far the front of the sheet stands off the wall: for the shade it throws on itself and on the letters. */
export const SHADE_VERTEX = `#version 300 es
precision highp float;precision highp int;${SHEET}
out float vZ;
void main(){vec3 a,b,c;vec3 p=sheet(aAt,a,b,c);vZ=p.z;gl_Position=seat(p);}`;
export const SHADE_FRAGMENT = `#version 300 es
precision mediump float;in float vZ;out vec4 o;void main(){o=vec4(clamp(vZ/200.,.004,1.),0,0,1);}`;
