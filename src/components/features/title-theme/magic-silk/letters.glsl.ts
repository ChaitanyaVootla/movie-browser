/** The title's letters on their boards, and the light that comes out of the boards when one goes through. */

export const LETTER_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uSheet;
layout(location=0) in vec4 aBox;
layout(location=1) in vec4 aSrc;
layout(location=2) in vec4 aMore;
out vec2 vUV;out vec2 vP;out vec4 vMore;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);
  vP=aBox.xy+c*aBox.zw;vUV=aSrc.xy+c*aSrc.zw;vMore=aMore;
  vec2 q=(vP-uSheet.xy)/uSheet.zw;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);
}`;

export const LETTER_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uTitle,uShade;
uniform vec4 uSheet;
uniform float uCap,uDeep,uDpr;
in vec2 vUV;in vec2 vP;in vec4 vMore;
out vec4 o;
float over(vec2 p){return texture(uShade,(p-uSheet.xy)/uSheet.zw).r*200.;}
void main(){
  float a=texture(uTitle,vUV).a*clamp((vMore.x-vP.y)*uDpr+.5,0.,1.);
  if(a<.004)discard;
  float k=uCap/80.,dark=0.;
  // The silk before it takes some of its light, softly: a letter beside the hem never looks cut.
  for(int i=1;i<=4;i++){
    float d=float(i*i)*1.35*k+1.;
    vec2 at=vP+vec2(-.66,-.60)*d,side=vec2(.7,-.7)*(1.5+d*.3);
    float z=(over(at)*2.+over(at+side)+over(at-side))*.25;
    dark=max(dark,smoothstep(0.,16.*k+d*.8,z-uDeep*.4-d*.55)*(1.-float(i-1)*.3));
  }
  float up=clamp((vMore.x-vP.y)/uCap,0.,1.);
  vec3 col=mix(vec3(.945,.925,.91),vec3(1.,.985,.965),smoothstep(0.,.75,up));
  col*=mix(vec3(1.),vec3(.76,.68,.67),dark);
  // Warm from below while the boards are open.
  col=mix(col,vec3(1.,.80,.55),vMore.y*exp(-up*4.5)*.6);
  col*=1.-.62*vMore.w;
  o=vec4(col*a,a)*vMore.z;
}`;

export const GLOW_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uSheet,uSlit;
out vec2 vQ;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vQ=c*vec2(uSlit.z*.5+uSlit.w*1.2,uSlit.w);
  vec2 q=(uSlit.xy+vQ-uSheet.xy)/uSheet.zw;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);
}`;
export const GLOW_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uSlit;uniform float uGlow;in vec2 vQ;out vec4 o;
void main(){
  float x=max(0.,abs(vQ.x)-uSlit.z*.5);
  float line=exp(-vQ.y*vQ.y*1.4)*smoothstep(2.,0.,x);
  float halo=exp(-length(vec2(x,vQ.y*(vQ.y<0.?1.:1.9)))*4.6/uSlit.w)*smoothstep(1.,.55,length(vec2(x/(uSlit.w*1.2),vQ.y/uSlit.w)));
  vec3 c=(line*vec3(1.,.82,.58)+halo*vec3(.42,.2,.075))*uGlow;
  o=vec4(c,0.);
}`;

/** The heights of everything that stands, for the silk to lie on. */
export const SHAPE_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uZone;
layout(location=0) in vec4 aBox;
layout(location=1) in vec4 aSrc;
layout(location=2) in vec4 aMore;
out vec2 vUV;out float vY;out vec2 vDeep;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1),p=aBox.xy+c*aBox.zw;
  vUV=aSrc.xy+c*aSrc.zw;vY=p.y;vDeep=aMore.xy;
  gl_Position=vec4((p-uZone.xy)/uZone.zw*2.-1.,0,1);
}`;
export const SHAPE_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uRow;
in vec2 vUV;in float vY;in vec2 vDeep;
out vec4 o;
void main(){if(vY>vDeep.y)discard;o=vec4(texture(uRow,vUV).r*vDeep.x,0,0,1);}`;
