/** What the shaders of the field share: the state of every match, the fire's light, and where a bent match goes. */
/** The heat as it is by now: the gas is reckoned at every other picture and drifts on by itself in between. */
export const DRIFT = `
uniform sampler2D uHeat,uFlow;
uniform vec4 uLate;  // s since the gas was reckoned, over the size of its box (px), 0, 0
vec4 heatAt(vec2 uv,vec2 off){return texture(uHeat,uv+off-texture(uFlow,uv).xy*uLate.xy);}
`;

export const COMMON = `
precision highp float;
precision highp int;
uniform highp sampler2D uState;  // three texels per match, see renderer.ts
uniform sampler2D uNet;          // the fire's light on the ground
uniform sampler2D uNoise;
uniform vec4 uView;              // page width and height (px), the net's height, time
uniform vec4 uFire;              // the still's fire: place, how many matches there are, px per length at the title
`;

export const STAND = `
layout(location=0) in vec4 aSpot;  // foot (px), px per length, px of an upright length
layout(location=1) in vec4 aBody;  // length, thickness, slant, turn
layout(location=2) in vec4 aMore;  // index * 4 + kind, seed, light of the still, open to the front
vec4 state(int i,int k){int at=i*3+k;return texelFetch(uState,ivec2(at%96,at/96),0);}
float net(vec2 p){return texture(uNet,p/uView.xz).r;}
/** Height on the stick to which it is burnt black. */
float charLine(float front){return aBody.x*(1.-front*.8)-.13*smoothstep(0.,.12,front);}
/** Along the stick from the ground up, turning as it goes: where height \`to\` is (lengths, y up), and which way it points there. */
vec2 along(float ground,float to,float line,vec4 b,float fall,out vec2 dir){
  vec2 p=vec2(0.);dir=vec2(0.,1.);
  float dv=(to-ground)/8.,tall=aBody.x;
  for(int k=0;k<8;k++){
    float v=ground+dv*(float(k)+.5);
    float burnt=clamp((v-line+.03)/(tall-line+.06),0.,1.);
    float th=aBody.z+fall+b.x*(.3+.7*v)+b.y*burnt*burnt;
    dir=vec2(sin(th),cos(th));
    p+=dir*dv;
  }
  return p;
}
`;

/** A plain box on the page. */
export const AREA_VERT = `#version 300 es
precision highp float;
uniform vec4 uView;
uniform vec4 uRect;  // px
out vec2 vAt;
void main(){
  vec2 c=vec2(gl_VertexID%2,gl_VertexID/2);
  vAt=uRect.xy+c*uRect.zw;
  gl_Position=vec4(vAt.x/uView.x*2.-1.,1.-vAt.y/uView.y*2.,0.,1.);
}`;
