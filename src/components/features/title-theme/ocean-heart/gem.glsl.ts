import { GLSL_COMMON } from "../kit";
import { cutGlsl } from "./cut";

/**
 * The Heart of the Ocean, traced: light enters the blue stone, bends, bounces off the
 * real back facets, loses its red on the way and leaves again. Round it, small old
 * diamonds in worn silver. What it mirrors is the bow at sunset: the low sun off to the
 * right, the burning band over the horizon, a dusk sky that is still cold overhead.
 */
export const GEM_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform mat3 uRot; uniform float uZoom; uniform vec2 uShift; uniform float uTime; uniform float uFine; uniform float uDeep; uniform float uWake;
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
${cutGlsl()}
const float IOR=2.1;
vec3 env(vec3 d){
  float up=d.y*.5+.5;
  vec3 c=mix(vec3(.016,.010,.014),vec3(.030,.034,.062),up);
  c+=vec3(1.,.62,.30)*7.5*smoothstep(.935,.975,dot(d,vec3(.640,.420,.643)));             // the low sun
  c+=vec3(.52,.62,.92)*.9*smoothstep(.62,.98,dot(d,vec3(-.52,.55,.655)));                 // what is left of the day, overhead
  c+=vec3(.62,.72,1.)*3.0*smoothstep(.972,.988,dot(d,vec3(-.36,-.46,.81)));
  c+=vec3(1.,.52,.24)*.55*smoothstep(.45,.97,dot(d,vec3(.62,.12,.775)));                  // its glow on the haze
  c+=vec3(1.,.70,.40)*5.*smoothstep(.985,.994,dot(d,vec3(.10,.28,.955)));
  float az=atan(d.x,d.z)*4.6;float gap=.5+.5*sin(az*3.1+2.*sin(az*1.3));                    // the burning band, broken by cloud
  c+=vec3(1.,.50,.20)*2.3*gap*smoothstep(.10,.03,abs(d.y+.02))*(.45+.55*smoothstep(-.6,.7,d.x));
  return c;
}
vec3 toWorld(vec3 d){return d*uRot;}
float fres(float c,float f0){return f0+(1.-f0)*pow(1.-clamp(c,0.,1.),5.);}
// Entry into the folded stone: x = distance (or -1), yzw = facet normal in object space.
vec4 enter(vec3 ro,vec3 rd){
  vec4 best=vec4(-1.);
  for(int k=ZERO;k<2;k++){
    float s=k==0?1.:-1.,t0=0.,t1=1e5;vec3 o=vec3(s*ro.x,ro.yz),d=vec3(s*rd.x,rd.yz),n=vec3(0,0,1);
    for(int i=ZERO;i<CUTS;i++){vec4 c=CUT[i];float dn=dot(c.xyz,d),t=(c.w-dot(c.xyz,o))/dn;if(dn<0.){if(t>t0){t0=t;n=c.xyz;}}else t1=min(t1,t);}
    float tx=-o.x/d.x;if(d.x>0.)t0=max(t0,tx);else t1=min(t1,tx);
    if(t0<t1&&t0>0.&&(best.x<0.||t0<best.x))best=vec4(t0,s*n.x,n.yz);
  }
  return best;
}
vec3 stone(vec3 p,vec3 rd,vec3 n){
  float F=fres(dot(n,-rd),.125);
  float scuff=scratches(p.xy*1.1+3.)*step(.9,n.z);
  vec3 c=env(toWorld(reflect(rd,n)))*F*(1.-.35*scuff)+vec3(.05,.07,.10)*scuff*.5;
  float s=p.x<0.?-1.:1.;p.x=abs(p.x);
  vec3 d=refract(rd,n,1./IOR);d.x*=s;
  vec3 absorb=vec3(3.3,1.62,.56),thr=vec3(1.-F);
  for(int b=ZERO;b<9;b++){
    float t=1e5;vec3 m=vec3(0,0,1);bool fold=false;
    for(int i=ZERO;i<CUTS;i++){vec4 q=CUT[i];float dn=dot(q.xyz,d);if(dn>1e-4){float tt=(q.w-dot(q.xyz,p))/dn;if(tt<t){t=tt;m=q.xyz;}}}
    if(d.x<0.){float tf=-p.x/d.x;if(tf<t){t=tf;fold=true;}}
    t=max(t,0.);p+=d*t;thr*=exp(-absorb*t);
    if(fold){d.x=-d.x;s=-s;p.x=0.;continue;}
    float ci=dot(d,m);
    vec3 r=refract(d,-m,IOR);
    float R=1.;
    if(dot(r,r)>.01){
      R=fres(dot(r,m),.125);
      vec3 rr=refract(d,-m,IOR*.985),rb=refract(d,-m,IOR*1.02);                             // a little fire
      vec3 e=env(toWorld(vec3(r.x*s,r.yz)));
      e.r=mix(e.r,env(toWorld(vec3(rr.x*s,rr.yz))).r,step(.01,dot(rr,rr)));
      c+=thr*(1.-R)*e;
    }
    thr*=R;d=d-2.*ci*m;p-=m*2e-4;
  }
  return c+thr*vec3(.02,.05,.2)+vec3(.0008,.0022,.0105);                                       // never dead black: the glow of a deep blue thing
}
// One small old diamond (u = place in it, 1 = its edge), its collet and claws.
vec3 small(vec2 u,vec3 rd,float id,float turn,out float solid){
  float r=length(u),a=atan(u.y,u.x)+turn;
  vec3 back=reflect(rd,vec3(0,0,1));
  solid=smoothstep(1.34,1.30,r);
  float claw=length(vec2(r-1.02,(mod(a,1.5708)-.7854)*r));
  float old=fbm(vec3(u*2.2,id*3.1));
  if(claw<.25){vec2 g=vec2(r-1.02,(mod(a,1.5708)-.7854)*r)/.25;vec3 n=normalize(vec3(u/r*g.x+vec2(-u.y,u.x)/r*g.y,sqrt(max(0.,1.-dot(g,g)))+.15));
    return env(toWorld(reflect(rd,n)))*vec3(.8,.78,.72)*(.35+.65*old)+vec3(.030,.034,.042)*(.4+n.y*.5+n.z*.4);}
  if(r>.93){float k=(r-.93)/.4;vec3 n=normalize(vec3(u/r*mix(-.5,1.5,k),.75));
    return env(toWorld(reflect(rd,n)))*vec3(.78,.76,.70)*mix(.7,.18,old*old*2.2)+vec3(.022,.025,.032)*(.6+.6*n.y+.5*n.z)*(1.-.5*old);}
  float seg=floor(a/.7854),fa=(seg+.5)*.7854-turn,oct=r*cos(a-(seg+.5)*.7854);
  float half8=step(.5,fract(a/.7854));
  vec3 n=oct<.50?vec3(0,0,1):normalize(vec3(cos(fa+(half8-.5)*.4)*.62,sin(fa+(half8-.5)*.4)*.62,1.));
  float F=fres(dot(n,-rd),.17);
  // What comes back from its own back facets: a split mirror, different in every slice.
  float s2=floor(a/.3927);float h=hash21(vec2(s2,id));
  vec3 m1=normalize(vec3(cos(s2*.3927+.2-turn),sin(s2*.3927+.2-turn),1.5+h));
  vec3 w=reflect(rd,m1)*vec3(1,1,1);if(r<.36)w=reflect(rd,normalize(vec3(-m1.xy,2.6)));
  vec3 c=env(toWorld(reflect(rd,n)))*F*1.2+env(toWorld(normalize(w+vec3(0,0,.35))))*(.35+.5*h)+vec3(.062,.055,.058)*(.35+1.1*h);
  return c*smoothstep(.96,.86,r)*(.55+.4*hash21(vec2(id,7.)))+.004;
}
vec4 sample_(vec2 px){
  vec2 uv=(px-.5*uRes)/min(uRes.x,uRes.y)*2./uZoom-uShift;
  uv+=uDeep*.02*vec2(sin(uv.y*9.+uWake*3.),cos(uv.x*7.+uWake*2.3));
  vec3 rw=normalize(vec3(uv,-7.)),ro=uRot*vec3(0,0,7),rd=uRot*rw;
  vec4 col=vec4(0);float unit=2./(min(uRes.x,uRes.y)*uZoom);
  vec4 g=enter(ro,rd);
  // The setting is a flat band in front of the girdle, with a back plate for its thickness.
  float tz=(.055-ro.z)/rd.z;vec3 q=ro+rd*tz;
  float side=rd.z<0.?1.:-1.;
  vec2 f=vec2(abs(q.x),q.y);float best=9.;vec3 st=vec3(0);float id=0.;
  for(int i=ZERO;i<STONES;i++){float l=length(f-RING[i].xy)/RING[i].z;if(l<best){best=l;st=RING[i];id=float(i);}}
  float ringA=0.;vec3 ring=vec3(0);
  if(best<1.36){float sg=q.x<0.?-1.:1.;ring=small(vec2((f.x-st.x)*sg,f.y-st.y)/st.z,rd*side,id+(sg<0.?40.:0.),id*2.399+sg,ringA);if(side<0.)ring*=.35;}
  // bail: a worn silver loop above the cleft
  vec2 bl=q.xy-vec2(0.,.86);float bd=abs(length(bl*vec2(1.15,1.))-.115)-.032;
  float bailA=smoothstep(unit,-unit,bd);
  if(bailA>0.){vec3 n=normalize(vec3(normalize(bl)*(length(bl)-.115)/.034,.7));vec3 b=env(toWorld(reflect(rd,n)))*vec3(.8,.77,.7)+vec3(.03,.034,.042)*(.5+n.y+n.z*.4);
    if(bailA>ringA){ring=mix(ring,b,bailA);ringA=max(ringA,bailA);}}
  // back plate seen from the side
  float tb=(-.10-ro.z)/rd.z;vec3 qb=ro+rd*tb;vec2 fb=vec2(abs(qb.x),qb.y);float bb=9.;
  for(int i=ZERO;i<STONES;i++)bb=min(bb,length(fb-RING[i].xy)/RING[i].z);
  float backA=smoothstep(1.2,1.12,bb);
  col=vec4(vec3(.020,.023,.030),1.)*backA;
  if(g.x>0.&&(ringA<.5||g.x<tz)){vec3 p=ro+rd*g.x;col=vec4(stone(p,rd,g.yzw),1.);if(g.x>tz)col=mix(col,vec4(ring,1.),ringA);}
  else col=mix(col,vec4(ring,1.),ringA);
  vec3 c=col.rgb/max(col.a,1e-3);
  c=mix(c,vec3(.03,.27,.72)*dot(c,vec3(.35,.6,.45))+vec3(0.,.003,.014),uDeep*.7)*mix(1.,.7,uDeep);
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  return vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*col.a,col.a);
}
void main(){vec4 c=vec4(0);int n=uFine>.5?3:1;for(int y=0;y<n;y++)for(int x=0;x<n;x++)c+=sample_(gl_FragCoord.xy+(vec2(x,y)+.5)/float(n)-.5);outColor=c/float(n*n);}
`;
