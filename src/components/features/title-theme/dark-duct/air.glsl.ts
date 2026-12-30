/** The air: one coarse sheet of moving steam and mist, and what the torch makes of it in depth. */
import { HALL, HEAD, TORCH } from "./space.glsl";

/** Speed (css px/s), steam, mist. One step: carried along, pushed by jets, a hand and its own curl, then a little less squeezed. */
export const AIR_FRAG = `${HEAD}
uniform sampler2D uAir; uniform float uDt; uniform vec4 uJet[3]; uniform vec4 uJetGo[3]; uniform vec4 uHand; uniform vec4 uHandGo;
out vec4 o;
float wisps(vec2 p){return smoothstep(.34,.78,fbm(p*vec2(.0058,.0082)+uHero.z*vec2(.012,-.004)));}
void main(){vec2 px=1./vec2(textureSize(uAir,0)),uv=gl_FragCoord.xy*px,p=vec2(uv.x,1.-uv.y)*uHero.xy;
 vec4 h=texture(uAir,uv);vec2 back=(p-h.xy*uDt)/uHero.xy;vec4 s=texture(uAir,vec2(back.x,1.-back.y));
 vec4 l=texture(uAir,uv-vec2(px.x,0)),r=texture(uAir,uv+vec2(px.x,0)),t=texture(uAir,uv+vec2(0,px.y)),b=texture(uAir,uv-vec2(0,px.y));
 // Less squeezed: pushes back where the flow runs together.
 vec4 lt=texture(uAir,uv+px*vec2(-1,1)),rt=texture(uAir,uv+px),lb=texture(uAir,uv-px),rb=texture(uAir,uv+px*vec2(1,-1));
 vec2 press=vec2(l.x+r.x-2.*h.x+.25*(rb.y+lt.y-lb.y-rt.y),t.y+b.y-2.*h.y+.25*(rb.x+lt.x-lb.x-rt.x));
 s.xy+=press*.21;
 float e=9.;vec2 q=p*.021+uHero.z*vec2(.31,-.23);
 vec2 curl=vec2(vn(q+vec2(0,.12))-vn(q-vec2(0,.12)),vn(q-vec2(.12,0))-vn(q+vec2(.12,0)));
 vec2 q2=p*.058-uHero.z*vec2(.7,.5);curl+=.8*vec2(vn(q2+vec2(0,.12))-vn(q2-vec2(0,.12)),vn(q2-vec2(.12,0))-vn(q2+vec2(.12,0)));
 s.xy+=curl*uDt*(2600.*min(s.z,.6)+30.);s.y-=uDt*min(s.z,1.)*150.;
 s.xy*=exp(-uDt*(1.5+length(s.xy)*.0022));s.z*=exp(-uDt*(.62+.5*smoothstep(.3,.0,s.z)));
 s.w+=(wisps(p)-s.w)*(1.-exp(-uDt*.28));
 for(int i=ZERO;i<3;i++){vec4 j=uJet[i];if(uJetGo[i].x<=0.)continue;vec2 v=p-j.xy,d=j.zw;float a=dot(v,d),c=dot(v,vec2(-d.y,d.x));float w=uJetGo[i].y*(1.+.16*max(a,0.)/uJetGo[i].y);
  float k=smoothstep(-4.,2.,a)*smoothstep(uJetGo[i].z*(.75+.5*vn(vec2(c*.12,uHero.z*9.))),uJetGo[i].z*.08,a)*exp(-c*c/(w*w))*uJetGo[i].x;float puff=.62+.5*vn(vec2(a*.05-uHero.z*31.,float(i)*9.+c*.09));
  s.xy=mix(s.xy,d*uJetGo[i].w*(.75+.5*puff),min(k*1.4,1.));s.z=max(s.z,k*puff*1.15);}
 vec2 hv=p-uHand.xy;float hk=exp(-dot(hv,hv)/(uHand.w*uHand.w))*uHand.z;s.xy=mix(s.xy,uHandGo.xy,min(hk,1.));s.w*=1.-.5*min(1.,hk*uHandGo.z);
 vec2 edge=smoothstep(vec2(0),vec2(.03,.05),uv)*smoothstep(vec2(0),vec2(.03,.05),1.-uv);s.xyz*=mix(.9,1.,edge.x*edge.y);
 o=vec4(clamp(s.xy,-1600.,1600.),clamp(s.z,0.,1.6),clamp(s.w,0.,1.3));}`;

/** Light scattered on the way (rgb) and how much the steam covers (a). */
export const HAZE_FRAG = `${HEAD}${HALL}${TORCH}
uniform sampler2D uAir; uniform sampler2D uFace; uniform sampler2D uMore; uniform vec4 uGlow; uniform vec4 uPhoto;
out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/vec2(uGlow.zw),p=vec2(uv.x,1.-uv.y)*uHero.xy;vec3 d=rayOf(p),face;float end=hall(d,face);
 if(texture(uMore,uv).y>.5)end=min(end,texture(uFace,uv).w);
 end=min(end,2.3);
 vec4 air=texture(uAir,uv);
 // The beam: along the look from the hand to the wall, thin wisps of mist in it.
 vec3 beam=vec3(0);float z0=.16,n=22.;
 for(int i=ZERO;i<22;i++){float k=(float(i)+.5)/n,z=mix(z0,end,k*k*.6+k*.4);float dz=(end-z0)*(1.2*k+.4)/n;vec3 P=d*z;float t=torch(P);
  if(t<.002)continue;vec2 u=p*.0052*(.6+z)+vec2(z*3.1,-z*1.7)+uHero.z*vec2(.020,.011);float m=.12+1.7*pow(smoothstep(.30,.80,vn(u)*.55+vn(u*2.3+4.)*.3+vn(u*5.1-z*9.)*.15),1.6);beam+=t*m*dz*smoothstep(.22,.62,z);}
 beam*=WARM*vec3(.90,.98,1.10)*uBeam.z*(.35+.95*air.w);
 // Steam: a loose sheet between us and the wall, lit by whatever there is.
 vec2 w=air.xy*.012;float fine=fbm(p*.021-w+uHero.z*vec2(-.3,.45)),finer=vn(p*.085-w*3.+uHero.z*vec2(-.5,1.3));
 float thick=air.z*(.18+1.35*fine+.55*(finer-.5));thick=smoothstep(.07,1.10,thick);float zs=min(.66,end*.96);vec3 S=d*zs;
 float cover=1.-exp(-thick*3.1);float up=clamp(.5+(texture(uAir,uv+vec2(.012,.03)).z-air.z)*-.9,.15,1.);
 vec3 lit=WARM*torch(S)*1.15+COLD*uBeam.w*(.045+.16*up)+AMBER*uGlow.x*.05;
 float away=length((p-uView.xy)/uPhoto.zw);
 vec3 cold=COLD*uBeam.w*.055*air.w*smoothstep(.75,.0,away);
 o=vec4(beam+cold*(1.-cover)+lit*cover,cover*.86);}`;
