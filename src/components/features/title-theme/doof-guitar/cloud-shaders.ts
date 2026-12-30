/**
 * One low cloud of dust: a steep, thick front that rolls over itself, a tail that is left behind, torn into grain wherever it
 * gets thin, lit from the burning haze on the right, with its shadow on the sand. In front of legs and wheel up to the knee.
 */
import { CLOUD_FLOATS, MOST_CLOUDS } from "./clouds";
import { SHARED } from "./sand-shaders";

export const CLOUD_VERT = `${SHARED}
uniform vec4 uCloud[${CLOUD_FLOATS / 4}];
out vec2 vP;flat out vec4 vA,vB;
void main(){
 vA=uCloud[gl_InstanceID*2];vB=uCloud[gl_InstanceID*2+1];
 vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);
 vP=vec2(vA.x+(c.x*2.-1.)*vA.z*1.3,vA.y-vA.w*1.35+c.y*vA.w*1.75);
 vec2 at=vP/uBand;gl_Position=vec4(at.x*2.-1.,1.-at.y*2.,0.,1.);
}`;

export const CLOUD_FRAG = `${SHARED}
uniform sampler2D uSpeck;uniform vec4 uCloud[${CLOUD_FLOATS / 4}];uniform float uKnee;uniform vec4 uHand;
in vec2 vP;flat in vec4 vA,vB;out vec4 o;
/** What fills it, coarse to 1 px; q in px of size 1. */
float body(vec2 q){return textureLod(uNoise,q/vec2(380.,270.),.3).r*.62;}
float fine(vec2 q){return textureLod(uNoise,vec2(q.x+q.y*.45,q.y-q.x*.12)/vec2(150.,112.)+.37,.5).g;}
float mass(vec2 q){return textureLod(uNoise,q/vec2(380.,270.),1.).r*.84+.074;}
void main(){
 float S=uGround.z,W=vA.z,H=vA.w,thin=vB.y;
 vec2 d=vec2(vP.x-vA.x,vA.y-vP.y);
 float u=d.x/W,v=d.y/H;
 // The outline: highest just behind the front, low and long at the back.
 float lobe=textureLod(uNoise,vec2(d.x/(620.*S)+vB.z*7.,vB.z+vB.x*.05),3.).b-.46;
 float top=smoothstep(-1.06,-.62,u)*(1.-.58*smoothstep(-.45,1.15,u))+lobe*.75*smoothstep(-1.,-.6,u);
 // It rolls forward over its own front: turned farther and farther, twice, one hidden while the other starts again.
 float n=0.,l1=0.,l2=0.,sum=0.,relief=0.;
 vec2 hub=vec2(-.50*W,.42*H),r=d-hub;
 float spin=exp(-dot(r,r)/(H*H*.9));
 for(int i=0;i<2;i++){
  float f=fract(vB.x*.75+vB.z+float(i)*.5),g=(f-.5)*2.1*spin,c=cos(g),z=sin(g),k=1.-abs(2.*f-1.);
  vec2 q=(hub+mat2(c,-z,z,c)*r)/S+vec2(-f*26.*(1.-spin),f*9.)+vec2(vB.z*911.+float(i)*127.,vB.z*577.+floor(vB.x*.75+vB.z+float(i)*.5)*83.);
  float a=fine(q);relief+=k*(a-fine(q+vec2(3.4,2.6)));n+=k*(body(q)+a*.38-.46);l1+=k*(mass(q+vec2(9.,7.))-.46);l2+=k*(mass(q+vec2(24.,17.))-.46);sum+=k*k;
 }
 float even=1./sqrt(max(sum,.3));n*=even;relief*=even;l1*=even;l2*=even;
 vec2 at=gl_FragCoord.xy+vec2(-floor(vA.x*uRatio),0.);
 float zoom=max(1.,floor(uRatio*.5+.1));
 float grain=texelFetch(uSpeck,ivec2(floor(at/zoom)+vB.z*977.)&255,0).r,grit=texelFetch(uSpeck,ivec2(floor((at+vec2(vB.x*38.,-vB.x*9.)*uRatio)/zoom)+431.)&255,0).g;
 float open=-.16+.36*thin;
 float m0=top-v+n*(.80+.62*min(v,.75)+.7*thin)-open-.5*max(0.,v-1.),den=smoothstep(.0,.72,m0)*smoothstep(1.28,.2,u)*smoothstep(-1.2,-.82,u)*(1.-.55*thin);
 float foot=smoothstep(-.10,.10,v+n*.55+.04);
 // How much dust lies between here and the light.
 float in1=smoothstep(-.05,.8,top-v-7.*S/H+l1*1.3-open),in2=smoothstep(-.05,.8,top-v-17.*S/H+l2*1.3-open);
 float lit=exp(-1.2*in1-1.5*in2)*1.35;
 lit=clamp(.05+lit*.95+(n-l1)*.9+relief*.95+.14*v+(grain-.36)*.24,0.,1.);
 float al=den*foot*vB.w;
 // Thin dust is single grains.
 al=mix(al,smoothstep(.62*grit,.62*grit+.62,al*1.2),.55)*(.86+.28*grain);
 float m=man(vP),lift=uGround.x-vP.y,hand=smoothstep(uHand.z,uHand.z*.75,distance(vP*vec2(1.,2.6),uHand.xy*vec2(1.,2.6)));
 al*=1.-m*max(smoothstep(uKnee*.72,uKnee,lift),hand);
 float side=smoothstep(uFade.x,uFade.y+70.*S,vP.x);
 al=min(al*.90,.80)*side;
 vec3 c=mix(vec3(.42,.285,.165),vec3(1.08,.92,.63),lit);
 // Its shadow falls to the left, away from the haze.
 vec2 e=vec2((d.x+.16*W)/(W*1.02),(d.y+.05*H)/(H*.20));
 float shade=exp(-dot(e,e)*1.5)*.52*(1.-thin)*vB.w*(1.-m)*smoothstep(1.,-5.,lift)*smoothstep(1.28,.85,abs(u))*side;
 vec4 fire=uCloud[${MOST_CLOUDS * 2}];float bolt=uCloud[${MOST_CLOUDS * 2 + 1}].x;
 float lamp=fire.z/(1.+pow(distance(vP,fire.xy)/fire.w,2.));
 c+=c*(vec3(1.,.45,.12)*lamp*.9+vec3(.62,.9,1.)*bolt*.2);
 o=vec4(c*al+vec3(.13,.075,.04)*shade*(1.-al),al+shade*(1.-al));
}`;
