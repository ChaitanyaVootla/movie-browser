/** Light of the lamps on the title: its letters are gold leaf with a soft edge, so what faces the water takes the light, and dusk lies on the rest. */
export const MOST_LIGHTS = 6;
export const LETTERS_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uLogo;
uniform vec4 uBox;       // css width, height, pixel ratio, how large the letters are
uniform vec4 uLights[${MOST_LIGHTS}];  // x, y, z in this box; how bright
uniform float uShade;
out vec4 o;
float ink(vec2 q,float lod){return textureLod(uLogo,q/uBox.xy,lod).a;}
vec2 fall(vec2 q,float d,float lod){return vec2(ink(q+vec2(d,0),lod)-ink(q-vec2(d,0),lod),ink(q+vec2(0,d),lod)-ink(q-vec2(0,d),lod));}
void main(){
  vec2 q=vec2(gl_FragCoord.x,uBox.y*uBox.z-gl_FragCoord.y)/uBox.z;
  vec4 t=texture(uLogo,q/uBox.xy);
  if(t.a<.02){o=vec4(0);return;}
  float k=uBox.w;
  vec2 slope=fall(q,1.2*k,0.)*.55+fall(q,3.2*k,1.6)*.9+fall(q,7.*k,2.6)*.7;
  vec3 gold=pow(t.rgb/max(t.a,.01),vec3(2.2)),n=normalize(vec3(-slope,.62));
  // The leaf itself is uneven: its own brush strokes catch the light.
  float g=dot(gold,vec3(.4,.5,.1));n=normalize(n+vec3(dFdx(g),-dFdy(g),0.)*uBox.z*.9);
  // Dusk on all of it, then what the lamps give back; the hue stays gold however bright it gets.
  vec3 c=gold*mix(vec3(1),vec3(.50,.37,.27)*mix(.80,1.15,q.y/uBox.y)*(1.-.45*clamp(-n.y*1.3,0.,1.)),uShade);
  for(int i=0;i<${MOST_LIGHTS};i++){
    vec4 l=uLights[i];if(l.w<=0.)continue;
    vec3 d=vec3(l.xy-q,l.z);float r=length(d);d/=r;
    float reach=l.w*1.55/(1.+r*r/(12500.*k*k)),on=max(dot(n,d),0.);
    float shine=pow(max(dot(n,normalize(d+vec3(0,0,1))),0.),26.);
    c+=reach*((gold+.03)*vec3(2.0,1.32,.60)*on*on*(.75+.6*max(n.y,0.))+vec3(1.,.58,.20)*shine*.55);
  }
  float high=max(1.,max(c.r,c.g));
  c=mix(vec3(1.,.80,.32),c/high,.35+.65/high);
  o=vec4(pow(c,vec3(1./2.2))*t.a,t.a);
}`;
