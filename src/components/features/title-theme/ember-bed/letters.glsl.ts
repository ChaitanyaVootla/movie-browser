/** The title in this weather: cold light from above, the fire from below, snow lying on its edges and blown against its feet. */
import { FULL_VERT } from "./common.glsl";

const LETTERS_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uLogo;
uniform sampler2D uCaps;   // per column of the letters: where they begin, how high the snow lies on them, and at their feet
uniform sampler2D uNoise;
uniform vec4 uBox;         // canvas in css px, pixel ratio, scale of the letters
uniform vec4 uInk;         // the letters in it
uniform vec4 uFire;        // the fire: place in the canvas, how bright, how far it reaches
uniform vec2 uCoals;       // the coals' own light; how deep the feet stand in snow (0 where there is none)
out vec4 o;
float ink(vec2 q,float lod){vec2 u=(q-uInk.xy)/uInk.zw;return u.x<0.||u.y<0.||u.x>1.||u.y>1.?0.:textureLod(uLogo,u,lod).a;}
vec2 fall(vec2 q,float d,float lod){return vec2(ink(q+vec2(d,0),lod)-ink(q-vec2(d,0),lod),ink(q+vec2(0,d),lod)-ink(q-vec2(0,d),lod));}
vec3 warm(float f){return f*mix(vec3(1.,.30,.07),vec3(1.05,.56,.20),smoothstep(.0,.6,f));}
void main(){
  vec2 q=vec2(gl_FragCoord.x,uBox.y*uBox.z-gl_FragCoord.y)/uBox.z,u=(q-uInk.xy)/uInk.zw;
  float k=uBox.w,a=ink(q,0.);
  vec2 d=(uFire.xy-q)/uFire.w;float r=length(d);
  float reach=uFire.z/(1.+r*r*2.6+r*r*r*r*4.);
  vec4 col=vec4(0.);
  if(a>.01){
    vec2 slope=fall(q,1.1*k,0.)*.6+fall(q,2.6*k,1.4)*.8+fall(q,5.*k,2.4)*.5;
    float grain=texture(uNoise,q/vec2(90.,70.)).b-.5;
    vec3 n=normalize(vec3(-slope+grain*.16,.62));
    float sky=max(0.,dot(n,normalize(vec3(.45,-.7,.55))));
    // Never darker than this: the name is read in the dark too.
    vec3 c=vec3(.235,.315,.41)*(.72+.95*sky)*(1.-.18*u.y);
    float on=max(0.,dot(n,normalize(vec3(d/max(r,.001)*.8+vec2(0.,.25),.62))));
    c+=warm(reach*on*1.5)*vec3(.95,.92,.9);
    c+=vec3(1.,.16,.025)*uCoals.x*max(0.,.25+n.y)*.5/(1.+r*r*9.);
    // Rime: the edge catches what light there is.
    c+=vec3(.10,.14,.18)*smoothstep(.25,.8,-slope.y);
    c=pow(1.-exp(-c*1.7),vec3(1./2.2));
    col=vec4(c*a,a);
  }
  // Snow on the edges: one height a column, its top rounded, a little of it hanging over.
  if(u.x>0.&&u.x<1.){
    vec4 cap=texture(uCaps,vec2(u.x,.5));
    float top=cap.r*255./4.+uInk.y-8.,high=cap.g*255./16.;
    float edge=top-high+(texture(uNoise,q/vec2(38.,30.)).b-.5)*min(1.6,high*.7)*k;
    float s=smoothstep(-.7,.5,q.y-edge)*(1.-smoothstep(.2,1.5,q.y-top-.4*high))*smoothstep(.25,1.,high);
    float lit=clamp((top-q.y)/max(high,1.),0.,1.);
    vec3 c=vec3(.235,.32,.42)*(.60+1.5*lit)+warm(reach*(.95-.55*lit))*.95;
    c=pow(1.-exp(-c*1.75),vec3(1./2.2));
    col=mix(col,vec4(c,1.),s);
  }
  // And drifted against their feet.
  if(uCoals.y>0.){
    float w=(texture(uNoise,vec2(q.x/900./k,.13)).r*.8+texture(uNoise,vec2(q.x/230./k,.57)).g*.45-.28)*uCoals.y*1.75;
    float line=uInk.y+uInk.w-w,s=smoothstep(-.6,1.1,q.y-line)*smoothstep(uInk.x-14.,uInk.x+20.,q.x)*(1.-smoothstep(uInk.x+uInk.z-22.,uInk.x+uInk.z+12.,q.x));
    s*=1.-smoothstep(uInk.y+uInk.w+1.,uInk.y+uInk.w+uCoals.y*.55+3.,q.y);
    float bump=texture(uNoise,q/vec2(120.,44.)).r-.5,rim=exp(-max(0.,q.y-line)/(2.4*k));
    vec3 c=vec3(.062,.092,.132)*(.75+bump*1.5+rim*1.15)+warm(reach*(.62+bump*.8+.3*rim));
    c=pow(1.-exp(-c*1.5),vec3(1./2.2));
    col=mix(col,vec4(c,1.),s);
  }
  o=col;
}`;

export const LETTERS_PROGRAM = [FULL_VERT, LETTERS_FRAG] as const;
