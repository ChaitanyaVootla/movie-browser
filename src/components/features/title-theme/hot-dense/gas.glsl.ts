/** Two pictures baked once: the gas (it grows by being looked at closer) and eight kinds of galaxies. */
import { GLSL_COMMON } from "../kit";
import { HEAD } from "./shared.glsl";

/** r: knots of light, g: thin shock filaments, b: soft cloud, a: dark dust. */
export const GAS_FRAGMENT = `${HEAD}
uniform vec2 uRes; out vec4 outColor;
${GLSL_COMMON}
void main(){
 vec2 q=(gl_FragCoord.xy/uRes*2.-1.)*1.25;float r=length(q);
 vec2 w=vec2(fbm(vec3(q*2.1,1.3)),fbm(vec3(q*2.1+7.,4.7)))-.48;
 vec2 u=q+w*.62;
 float puff=fbm(vec3(u*6.4,2.2));
 // Filaments: sheets of shocked gas seen edge on, thin and bright, crossing, with dark gaps between them: ridges of a
 // warped noise. Where the noise is level a ridge would swell into a flat patch, so those places are left out.
 float web=0.,amp=.62,fr=3.4,gate=1.;vec2 v=u*1.1+w*.35;
 for(int i=ZERO;i<7;i++){float z=float(i)*5.3+1.;float e=.02/fr;float n0=vnoise(vec3(v*fr,z));
  vec2 gr=vec2(vnoise(vec3((v+vec2(e,0))*fr,z)),vnoise(vec3((v+vec2(0,e))*fr,z)))-n0;float slope=length(gr)/.02;
  float n=1.-abs(2.*n0-1.);web+=amp*pow(n,13.+float(i)*1.5)*gate*smoothstep(.12,.7,slope);gate=mix(.12,1.25,n*n*n);
  v=mat2(.8,.6,-.6,.8)*v+(vec2(vnoise(vec3(v*fr*.8,31.)),vnoise(vec3(v*fr*.8,47.)))-.5)*1.1/fr;fr*=1.66;amp*=.93;}
 web*=.45+1.1*smoothstep(.3,.7,puff);
 float cloud=.62*vnoise(vec3(q*1.7+w*.9,11.))+.38*vnoise(vec3(q*3.7+w*1.1,17.));
 float knot=pow(smoothstep(.52,.80,fbm(vec3(q*4.3+w*.8,21.))),1.5)*(.45+.9*puff);
 float ragged=r+(puff-.5)*.4;
 float dust=smoothstep(.42,.72,fbm(vec3(u*4.6+3.,6.)));
 outColor=vec4(knot*smoothstep(1.1,.7,ragged),clamp(web,0.,1.)*smoothstep(1.08,.8,ragged),smoothstep(.30,.74,cloud)*smoothstep(1.2,.4,r),dust);
}`;

/** Tiles: 0 two grand arms, 1 flaky blue, 2 barred, 3 old and round, 4 edge-on with a dust lane, 5 torn, 6 tight and golden, 7 smooth lens. */
export const GALAXY_FRAGMENT = `${HEAD}
uniform vec2 uRes; out vec4 outColor;
${GLSL_COMMON}
void main(){
 vec2 g=gl_FragCoord.xy/uRes*vec2(4,2);vec2 id=floor(g);vec2 p=(fract(g)*2.-1.)*1.08;float k=id.x+id.y*4.;
 float seed=k*13.7;vec3 c=vec3(0);
 bool spiral=k<.5||k==1.||k==2.||k==5.||k==6.;
 vec2 e=p;if(k==4.)e.y*=6.5;if(k==7.)e.y*=2.1;
 vec2 w=vec2(fbm(vec3(p*3.,seed)),fbm(vec3(p*3.+9.,seed)))-.48;
 vec2 q=spiral?p+w*(k==5.?.5:.13):e;float r=length(q);float th=atan(q.y,q.x);
 float fine=fbm(vec3(p*13.,seed+2.));float knots=fbm(vec3(p*24.,seed+5.));
 vec3 oldC=vec3(1.,.80,.56),blue=vec3(.50,.68,1.),rose=vec3(1.,.36,.46);
 float bulge=exp(-r*r*(k==3.?9.:k==6.?46.:80.))*(k==3.?.75:1.1)+.30*exp(-r*(k==3.?5.:9.5));
 c+=oldC*bulge;
 if(spiral){
  float wind=k==6.?7.5:k==2.?3.4:4.4;float m=k==1.?3.:2.;float bar=k==2.?smoothstep(.16,.34,r):1.;
  float ph=m*(th+wind*log(max(r,.02)))+w.x*(k==1.?7.:2.4);
  float arm=pow(.5+.5*cos(ph),k==1.?1.6:2.6)*bar;float lane=pow(.5+.5*cos(ph+1.05),7.)*bar;
  float disc=exp(-r*2.7)*smoothstep(1.,.62,r);
  vec3 armC=mix(oldC*.9,blue,smoothstep(.08,.42,r)*(k==6.?.45:1.));
  c+=disc*(armC*(.20+arm*(.55+1.5*fine))+oldC*.22*fine);
  c+=disc*arm*smoothstep(.55,.78,knots)*mix(vec3(.8,.9,1.),rose,step(.5,fract(knots*37.)))*2.4;
  if(k==2.){vec2 b=mat2(.96,.28,-.28,.96)*p;c+=oldC*exp(-b.x*b.x*22.-b.y*b.y*300.)*.8;}
  c*=1.-.72*lane*smoothstep(.03,.12,r)*(.5+fine);
 } else if(k==4.){
  c+=mix(oldC,blue,smoothstep(.2,.8,abs(p.x)))*exp(-abs(p.x)*2.9)*exp(-e.y*e.y*3.2)*(.55+.8*fine);
  c+=oldC*exp(-dot(p*vec2(5.,7.5),p*vec2(5.,7.5)))*.8;
  c*=1.-.82*exp(-pow((p.y+.012+w.y*.03)*48.,2.))*smoothstep(.95,.5,abs(p.x));
 } else if(k==7.)c+=oldC*exp(-r*4.2)*.55;
 c*=smoothstep(1.,.78,length(p));
 c=1.-exp(-c*1.5);outColor=vec4(c,1.);
}`;
