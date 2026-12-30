/** What is lifted: the letters as thick slabs cut from the logo's own shapes, stones, and water in the air. */
export const MAX_SLABS = 18;
export const SLICES = 16;

const VIEW = `
uniform vec4 uView;uniform float uFlip,uMirror;
void place(vec2 p){vec2 q=(p-uView.xy)/uView.zw*2.-1.;gl_Position=vec4(q.x,q.y*uFlip,0,1);}`;
const HEAD = `#version 300 es
precision highp float;precision highp sampler2D;`;

/** Whoever stands in the picture stands in front. */
const OCCLUDE = `
uniform sampler2D uMask;uniform vec4 uPic;uniform float uHide;
float behind(vec2 p){vec2 q=(p-uPic.xy)*uPic.zw;if(uHide<.5||q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 1.;return 1.-smoothstep(.25,.75,texture(uMask,q).r);}`;

/** Light of the still: a low sun on the right, dusk above, dark water below. y points down. */
const DUSK = `
const vec3 SUN=vec3(.80,-.30,.52);const vec3 GOLD=vec3(1.,.72,.50);const vec3 SKY=vec3(.30,.35,.56);`;

export const SLAB_VERT = `${HEAD}
uniform vec4 uSlab[${MAX_SLABS * 4}];uniform int uFirst;uniform float uPad;${VIEW}
out vec2 vUv;out vec2 vP;flat out vec4 vD;flat out vec3 vX;flat out vec3 vY;flat out vec3 vZ;out float vF;flat out float vSide,vT;
void main(){
  int i=gl_InstanceID/${SLICES}+uFirst,s=gl_InstanceID%${SLICES};
  vec4 A=uSlab[i*4],B=uSlab[i*4+1],C=uSlab[i*4+2],D=uSlab[i*4+3];
  vec2 q=vec2(ivec2(gl_VertexID==1||gl_VertexID==4||gl_VertexID==5,gl_VertexID==2||gl_VertexID==3||gl_VertexID==5))*2.-1.;
  vec3 c=cos(C.xyz),n=sin(C.xyz);
  mat3 yaw=mat3(c.x,0,-n.x, 0,1,0, n.x,0,c.x),pit=mat3(1,0,0, 0,c.y,n.y, 0,-n.y,c.y),rol=mat3(c.z,n.z,0, -n.z,c.z,0, 0,0,1);
  mat3 R=rol*yaw*pit;
  float f=float(s)/${(SLICES - 1).toFixed(1)};
  float T=C.w;
  // Cut into sheets one behind the other; seen from the side it is cut the other way, so that it never falls apart. The nearest is drawn last.
  bool side=abs(R[2].z)<.5;
  if((side?R[0].z:R[2].z)<0.)f=1.-f;
  vec3 at=side?vec3((f*2.-1.)*(A.z-uPad),q.y*A.w,q.x*.5*T):vec3(q*A.zw,(f-.5)*T);
  vec3 w=R*at-vec3(0,0,.5*T);
  float P=1000.;
  vec2 p=A.xy+w.xy*P/(P-w.z);
  vP=p;if(uMirror>.5)p.y=2.*D.x-p.y;
  vUv=mix(B.xy,B.zw,at.xy/A.zw*.5+.5);vD=D;vX=R[0];vY=R[1];vZ=R[2];vF=at.z/T+.5;vSide=side?1.:0.;vT=T;
  place(p);
}`;

export const SLAB_FRAG = `${HEAD}
uniform sampler2D uAtlas;${OCCLUDE}${DUSK}
in vec2 vUv;in vec2 vP;flat in vec4 vD;flat in vec3 vX;flat in vec3 vY;flat in vec3 vZ;in float vF;flat in float vSide,vT;out vec4 o;
void main(){
  vec4 t=texture(uAtlas,vUv);
  float a=t.a*smoothstep(vD.x+.7,vD.x-.7,vP.y)*vD.w;
  if(vD.z>.5)a*=behind(vP);
  if(a<.004)discard;
  vec3 col;float N=vZ.z;
  // The face towards us; from the side, the outermost bit of every sheet belongs to it.
  float skin=vSide>.5?2.6/vT:.001;
  if(N>0.?vF>1.-skin:vF<skin){
    // A face: exactly the logo's white when it looks at us, gold when it turns to the sun, dusk when it turns away.
    vec3 n=N<0.?-vZ:vZ;
    col=t.rgb/max(t.a,.01)*(1.-(1.-n.z)*.85);
    col=mix(col,col*vec3(1.,.93,.86),clamp(n.x*1.6,0.,1.));
    col=mix(col,col*vec3(.60,.65,.80),clamp(-n.x*1.7,0.,1.));
    col=mix(col,col*vec3(.66,.72,.90),clamp(n.y*1.3,0.,.7));
    float sweep=(vUv.x*3.+vUv.y)-n.x*4.5;
    col+=GOLD*.10*exp(-sweep*sweep*3.)*min(1.,abs(n.x)*6.);
    // Water still running off the lower half.
    float low=smoothstep(26.,0.,vD.x-vP.y+18.);
    col*=1.-.22*vD.y*low;
  }else{
    vec2 e=vec2(2.2)/vec2(textureSize(uAtlas,0));
    vec2 g=vec2(textureLod(uAtlas,vUv+vec2(e.x,0),1.).a-textureLod(uAtlas,vUv-vec2(e.x,0),1.).a,textureLod(uAtlas,vUv+vec2(0,e.y),1.).a-textureLod(uAtlas,vUv-vec2(0,e.y),1.).a);
    vec3 n=normalize(-vX*g.x-vY*g.y+vZ*1e-4);
    col=vec3(.085,.095,.145)+vec3(1.,.80,.64)*.50*pow(max(dot(n,normalize(SUN)),0.),1.3)+SKY*.62*max(-n.y,0.)+vec3(.05,.07,.13)*max(n.y,0.);
    // Thinner light towards the back, a bright arris where it meets the face.
    float d=N<0.?1.-vF:vF;
    col*=.50+.50*d;col+=vec3(.22,.21,.22)*smoothstep(.86,.95,d);
  }
  o=vec4(col*a,a);
}`;

export const THING_ATTRIBUTES = ["aWhere", "aTurn", "aLook"] as const;
export const THING_VERT = `${HEAD}
in vec4 aWhere,aTurn,aLook;${VIEW}
out vec2 vQ;out vec2 vP;flat out vec4 vW;flat out vec4 vT;flat out vec4 vL;
void main(){
  vec2 q=vec2(ivec2(gl_VertexID==1||gl_VertexID==4||gl_VertexID==5,gl_VertexID==2||gl_VertexID==3||gl_VertexID==5))*2.-1.;
  q*=1.2+1.2/max(aWhere.z,1.);
  vec2 s=q*aWhere.z;
  if(aWhere.w>.5&&aLook.x>1.001){vec2 d=vec2(cos(aLook.y),sin(aLook.y));float k=aLook.x;vec2 l=vec2(s.x*k,s.y/sqrt(k));s=vec2(d.x*l.x-d.y*l.y,d.y*l.x+d.x*l.y);}
  vec2 p=aWhere.xy+s;
  vQ=q;vP=p;vW=aWhere;vT=aTurn;vL=aLook;
  if(uMirror>.5)p.y=2.*aLook.w-p.y;
  place(p);
}`;

export const THING_FRAG = `${HEAD}
uniform sampler2D uSky;uniform float uTime;${OCCLUDE}${DUSK}
in vec2 vQ;in vec2 vP;flat in vec4 vW;flat in vec4 vT;flat in vec4 vL;out vec4 o;
float hash(vec3 p){p=fract(p*.3183+vec3(.1,.7,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
// The left half of the still, blurred: its own dusk, upside down in a drop as in any lens.
vec3 sky(vec2 d,float lod){vec3 c=textureLod(uSky,clamp(vec2(.33,.47)+d*vec2(.27,.40),.02,.98),lod).rgb;return c*c;}
void main(){
  float px=1./max(vW.z,.5),seed=vT.w;
  vec2 p=vQ;
  if(vW.w<.5){
    // A stone from the flat: an uneven, flattened body, wet, dark, with a paler vein in some.
    vec3 c=cos(vT.xyz),s=sin(vT.xyz);
    mat3 R=mat3(c.y,0,-s.y,0,1,0,s.y,0,c.y)*mat3(1,0,0,0,c.x,s.x,0,-s.x,c.x)*mat3(c.z,s.z,0,-s.z,c.z,0,0,0,1);
    vec3 S=vec3(1.,.60+.22*seed,.80+.15*fract(seed*7.));
    float an=atan(p.y,p.x);
    p/=1.+.055*sin(an*3.+seed*30.)+.035*sin(an*5.+seed*70.);
    vec3 ro=(vec3(p,2.)*R)/S,rd=(vec3(0,0,-1)*R)/S;
    float A=dot(rd,rd),B=dot(ro,rd),h=B*B-A*(dot(ro,ro)-1.);
    float rim=sqrt(max(dot(ro,ro)-B*B/A,0.));
    float a=smoothstep(1.+px*.7,1.-px*.7,rim);
    if(a<.01)discard;
    vec3 l=ro+rd*((-B-sqrt(max(h,0.)))/A);
    vec3 q=l*2.1+seed*40.;float e=.18;
    float n0=noise(q)+.5*noise(q*2.7);
    vec3 bump=vec3(noise(q+vec3(e,0,0))+.5*noise((q+vec3(e,0,0))*2.7),noise(q+vec3(0,e,0))+.5*noise((q+vec3(0,e,0))*2.7),noise(q+vec3(0,0,e))+.5*noise((q+vec3(0,0,e))*2.7))-n0;
    vec3 n=normalize(R*(normalize(l/S)-bump*.75));
    vec3 base=mix(vec3(.050,.052,.064),vec3(.15,.125,.11),fract(seed*5.3))*(.55+.75*n0);
    float vein=smoothstep(.05,.0,abs(dot(l,normalize(vec3(.4,.8,.45)))-.25+.16*(n0-.7)));
    base=mix(base,vec3(.42,.40,.41),vein*step(.62,fract(seed*3.1))*.7);
    vec3 L=normalize(SUN);float d=max(dot(n,L),0.),wet=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),46.);
    vec3 col=base*(vec3(1.,.80,.64)*2.5*d+SKY*1.7*(.5-.5*n.y)+vec3(.05,.06,.10))+vec3(1.,.86,.74)*wet*.5+SKY*.30*pow(1.-max(n.z,0.),3.)*(.6-.4*n.y);
    a*=vL.z*smoothstep(vL.w+.8,vL.w-.8,vP.y)*behind(vP);
    o=vec4(col*a,a);return;
  }
  // Water in the air: a lens with the dusk upside down in it.
  float big=smoothstep(9.,24.,vW.z),an=atan(p.y,p.x),t=uTime;
  p/=1.+big*(.045*sin(2.*an+t*5.1+seed*9.)+.030*sin(3.*an-t*6.7)+.016*sin(5.*an+t*9.3));
  float r2=dot(p,p),len=sqrt(r2),a=smoothstep(1.+px*.8,1.-px*.8,len);
  if(a<.01)discard;
  float z=sqrt(max(1.-r2,0.));
  vec2 roll=big*.10*vec2(sin(p.y*5.+t*3.1),cos(p.x*4.4-t*2.7));
  float lod=mix(3.4,1.2,big);
  vec3 col=sky(-(p+roll)*(.45+.75*r2),lod)*(.75+.55*smoothstep(.9,-.6,p.y));
  float rim=pow(1.-z,1.9);
  col=mix(col,sky(p*1.1,3.)*1.35+.03,clamp(rim*.95+.04,0.,1.));
  col*=1.-.5*smoothstep(.70,.90,len)*(1.-smoothstep(.90,1.,len));
  vec2 g=p-vec2(.40,-.46),b=p-vec2(-.36,.44);
  float glint=exp(-dot(g,g)*mix(26.,60.,big))*(.85+1.05*big);
  col+=GOLD*exp(-dot(b,b)*5.)*mix(.26,.42,big)+vec3(1.,.94,.86)*glint;
  // The hanging sheet catches the sun here and there.
  float tw=pow(.5+.5*sin(t*(2.+3.*seed)+seed*60.),30.)*step(big,.01);
  col+=vec3(1.,.88,.74)*tw*.7;
  float body=mix(clamp(.42+.75*rim+glint*.6+tw+.30*smoothstep(.2,1.,p.y),0.,1.),.80+.20*rim,big);
  a*=vL.z*body*behind(vP)*smoothstep(vL.w+1.5,vL.w-.5,vP.y);
  o=vec4(sqrt(max(col,0.))*a,a);
}`;
