/** Dust in the light: sharp specks, only there while the light passes through them. No buffers: each finds its own way from its number and the time. */
import { CAMERA, GAP, HEAD } from "./glsl";

export const MOTES = 230;

export const MOTE_VERTEX = `${HEAD}
uniform float uTime,uGust;
${CAMERA.replace("vec2 here(){return vec2(gl_FragCoord.x,uSize.y*uCam.w-gl_FragCoord.y)/uCam.w;}", "")}${GAP}
out vec2 vAt;flat out float vLit;flat out float vPx;
float h(float n){return fract(sin(n*91.3458+3.1)*47453.5453);}
void main(){
  float i=float(gl_InstanceID);
  vec3 r=vec3(h(i),h(i+311.),h(i+733.)),s=vec3(h(i+57.),h(i+97.),h(i+193.));
  float life=fract(r.y+uTime*(.018+.03*s.x)+uGust*(.05+.1*s.y));
  vec3 q=uCore.xyz+vec3((r.x-.5)*2.1,life*1.05-.06,(r.z-.42)*1.35);
  q.x+=.05*sin(uTime*(.3+.5*s.y)+i)+.02*sin(uTime*1.3+i*2.);
  q.z+=.05*cos(uTime*(.25+.4*s.z)+i*1.7);
  q.y+=.018*sin(uTime*(.6+s.x)+i*3.);
  vec3 d=q-uCore.xyz;
  // Lumps of dust turn and flash.
  float turn=.55+.45*sin(uTime*(1.1+2.4*s.z)+i*5.);
  float lit=uBeam.w*beam(q)/(dot(d,d)*2.2+.16)*turn*turn*S(0.,.08,life)*S(1.,.7,life);
  vec2 p=onPage(q);
  float k=FAR/(FAR-(q.y*SN+q.z*CS));
  float px=(.55+1.05*s.x*s.x*s.x)*k*max(1.,uCam.z/420.)*uCam.w;
  vPx=px;vLit=min(1.5,lit*.62);
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vAt=c*(px+1.);
  vec2 at=(p*uCam.w+vAt)/(uSize*uCam.w);
  gl_Position=vLit<.012?vec4(3.,3.,0.,1.):vec4(at.x*2.-1.,1.-at.y*2.,0.,1.);
}`;

export const MOTE_FRAGMENT = `${HEAD}
in vec2 vAt;flat in float vLit;flat in float vPx;out vec4 o;
void main(){float a=S(vPx+.6,vPx-.5,length(vAt));o=vec4(vec3(1.,.82,.50)*a*vLit,0.);}`;
