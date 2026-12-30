/** The still itself: air pressed aside by the bullets, a sword gone from his back, flashes in the windows, light on him. */
export const RINGS = 24;

export const PICTURE_VERT = `#version 300 es
precision highp float;uniform vec4 uCrop;out vec2 vP;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);vP=mix(uCrop.xy,uCrop.zw,k)*vec2(1280.,720.);gl_Position=vec4(k.x*2.-1.,1.-k.y*2.,0.,1.);}`;

export const PICTURE_FRAG = `#version 300 es
precision highp float;in vec2 vP;out vec4 outColor;
uniform sampler2D uPhoto;uniform sampler2D uHim;
uniform vec4 uRing[${RINGS}];uniform vec2 uAxis[${RINGS}];uniform float uRings;
uniform vec4 uGrip[2];uniform vec4 uPull[2];uniform vec4 uCut[2];uniform vec4 uFlash[2];uniform float uSign;uniform vec4 uNeonBox;
vec3 photo(vec2 p){return texture(uPhoto,p/vec2(1280.,720.)).rgb;}
float band(float a,float b,float s,float x){return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));}
void main(){
 float him=texture(uHim,vP/vec2(1280.,720.)).r;vec2 p=vP,push=vec2(0);float shine=0.;
 for(int i=0;i<${RINGS};i++){if(float(i)>=uRings)break;vec4 g=uRing[i];vec2 d=vP-g.xy,u=uAxis[i];float flat_=length(u);u/=flat_;
  // A ring seen from the side: squeezed along the way the bullet flies.
  vec2 e=vec2(dot(d,u)/flat_,dot(d,vec2(-u.y,u.x)));float r=length(e);if(r>g.z*1.5)continue;
  float w=g.z*.17,k=(r-g.z)/w,s=exp(-k*k)*g.w;vec2 o=d/(length(d)+1.);push+=o*k*s*g.z*.34;shine+=s*k*dot(o,vec2(-.4,-.9));}
 // The air bends what lies behind it; his swords stay straight.
 float loose=1.;for(int i=0;i<2;i++){vec4 g=uGrip[i],l=uPull[i];vec2 d=vP-g.xy;
  loose*=1.-band(-l.x-2.,l.x+2.,4.,dot(d,vec2(-g.w,g.z)))*band(-8.,l.y+l.z+2.,6.,dot(d,g.zw))*(1.-l.w);}
 p-=push*(1.-him)*loose;
 vec3 c=photo(p);
 for(int i=0;i<2;i++){
  vec4 g=uGrip[i],l=uPull[i];if(l.z<=0.&&l.w<=0.)continue;
  vec2 n=vec2(-g.w,g.z),d=p-g.xy;float along=dot(d,g.zw),off=dot(d,n),h=l.x+3.;if(abs(off)>h+6.||along<-20.||along>l.y*2.4)continue;
  float inside=band(-h,h,1.6,off)*(1.-smoothstep(l.y-1.,l.y+8.,along))*step(-12.,along)*(1.-him);
  // Behind the grip: what lies beside it, folded over the hole.
  float w=clamp(off/h*.5+.5,0.,1.);
  vec3 a=textureLod(uPhoto,(p+n*(2.*(h-off)))/vec2(1280.,720.),2.3).rgb,b=textureLod(uPhoto,(p-n*(2.*(h+off)))/vec2(1280.,720.),2.3).rgb;
  vec3 back=i==0?mix(b,a,smoothstep(.12,.88,w)):(n.x>0.?a:b);
  c=mix(c,back,inside);
  float at=along-l.z;vec2 q=p-g.zw*l.z;
  float grip=band(-l.x,l.x,1.4,off)*(1.-smoothstep(l.y-3.,l.y+1.,at))*smoothstep(-2.,2.,at)*(1.-him)*(1.-l.w);
  float steel=band(-l.x*.42,l.x*.42,1.2,off)*step(at,0.)*step(-12.,along)*(1.-him)*(1.-l.w);
  // Dark back, a ridge, the wavy temper line, a bright edge; a brass collar where it meets the grip.
  float o=off/l.x,wave=.1+.035*sin(at*.42)+.02*sin(at*1.1+1.);
  vec3 iron=mix(vec3(.1,.15,.17),vec3(.3,.39,.42),smoothstep(-.4,-.16,o))+vec3(.34,.42,.44)*exp(-pow((o+.15)/.035,2.));
  iron=mix(iron,vec3(.62,.72,.75),smoothstep(wave-.04,wave+.04,o))+vec3(.36,.4,.4)*smoothstep(.3,.4,o);
  iron*=.62+.38*smoothstep(-70.,-8.,at);
  vec3 brass=mix(vec3(.24,.13,.05),vec3(.86,.6,.27),exp(-pow((o-.12)/.2,2.)));
  c=mix(c,mix(iron,brass,smoothstep(-15.,-13.,at)*step(abs(o),.5)),steel);
  c=mix(c,photo(q),grip);
 }
 if(uSign<.999){float o=1.-uSign;vec2 m=smoothstep(uNeonBox.xy-34.,uNeonBox.xy+10.,vP)*(1.-smoothstep(uNeonBox.zw-10.,uNeonBox.zw+34.,vP));
  float l=max(c.r,max(c.g,c.b));vec3 dead=mix(vec3(.028,.042,.05),vec3(.2,.235,.25),smoothstep(.35,1.,l))*(.55+.45*l);
  c=mix(c,dead,m.x*m.y*(1.-him)*o);
  float pink=max(c.r-c.g,0.)*him*(1.-smoothstep(620.,800.,vP.x));c=mix(c,vec3(c.g*.8+c.r*.1,c.g*.92,c.g),clamp(pink*3.,0.,.75)*o);}
 for(int i=0;i<2;i++){vec4 f=uFlash[i];if(f.w>0.){float r=length(vP-f.xy);
   float disc=smoothstep(f.z,f.z*.86,r)*(.75+.25*smoothstep(f.z*.5,f.z*.95,r));
   c+=(vec3(1.,.86,.62)*disc*1.1+vec3(1.,.6,.28)*exp(-r/(f.z*2.6))*.34)*f.w*(1.-him)+vec3(1.,.72,.4)*c*him*f.w*.5*exp(-r/420.);}
  // Sparks light the side of him that looks at them; his suit answers with its own weave.
  vec4 l=uCut[i];if(l.w>0.){vec2 d=(vP-l.xy)/l.z;float k=l.w/(1.+dot(d,d)*2.2);c+=c*vec3(1.35,.86,.44)*k*(.45+1.3*him)+vec3(.05,.024,.008)*k*him;}}
 c+=shine*(1.-him)*vec3(.06,.075,.08);
 outColor=vec4(clamp(c,0.,1.),1.);}`;
