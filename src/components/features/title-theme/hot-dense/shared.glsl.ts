/** GLSL both passes share: what is kept clear, how far the universe goes, and how space is bent round the point. */
export const HEAD = `#version 300 es
precision highp float;
uniform float uTime;
#define ZERO min(int(uTime),0)
`;

export const SPACE = `
uniform vec4 uFaces[8]; uniform vec4 uText; uniform float uGap; uniform vec4 uReach; uniform vec2 uSize;
uniform vec2 uC; uniform float uUnit; uniform vec4 uStill; uniform vec4 uLogo; uniform sampler2D sFront; uniform vec2 uSole;
uniform vec4 uLens;  // bend, its width px, front radius px, blow at the front px
float faceKeep(vec2 p){float k=1.;for(int i=ZERO;i<8;i++){vec4 f=uFaces[i];if(f.z>0.)k*=smoothstep(f.z*1.02,f.z*1.7,distance(p,f.xy));}return k;}
float textAway(vec2 p){vec2 d=max(uText.xy-p,p-uText.xy-uText.zw);return length(max(d,0.))+min(max(d.x,d.y),0.);}
// Light stays low on the lines under the title, and comes back over a longer way beside them than above: a cloud must not show their box.
float textKeep(vec2 p){vec2 d=max(uText.xy-p,p-uText.xy-uText.zw);d.x=(d.x+30.)*.26;return mix(.16,1.,smoothstep(-4.,uGap*1.4,length(max(d,0.))+min(max(d.x,d.y),0.)));}
float edgeKeep(vec2 p){return smoothstep(0.,uSize.y*.13,uSize.y-p.y);}
vec2 picture(vec2 p){return (p-uStill.xy)/max(uStill.zw,vec2(1));}
float inside(vec2 u){vec2 m=step(vec2(0),u)*step(u,vec2(1));return m.x*m.y;}
// x: how much of the friends and the sofa is in front here, y: of the telescope. On phones the page fades their legs into the dark (uSole, px), and there space begins.
vec2 front(vec2 p,float lod){vec2 u=picture(p);return uStill.z<1.?vec2(0):textureLod(sFront,clamp(u,0.,1.),lod).rg*inside(u)*smoothstep(uSole.x,uSole.x+uSole.y,uStill.y+uStill.w-p.y);}
// How far the universe goes that way.
vec2 reachTo(vec2 d){return vec2(mix(uReach.x,uReach.y,smoothstep(-.35,.6,d.x)),mix(uReach.z,uReach.w,smoothstep(-.7,.7,d.y)));}
// Where the thing that is seen at p really is: space is drawn in towards the point, and pushed out by the front.
vec2 bent(vec2 p,float wide){vec2 o=p-uC;float r=max(length(o),.01);float y=uLens.y*wide;float k=uLens.x*exp(-r*r/(y*y));float x=(r-uLens.z)/(uLens.w*2.2+1.);
 float s=max(r+k-uLens.w*exp(-x*x),0.);float a=uLens.x*.0011*exp(-r/y*1.3);float c=cos(a),n=sin(a);vec2 d=o/r;return uC+vec2(c*d.x-n*d.y,n*d.x+c*d.y)*s;}
`;
