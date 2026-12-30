/** Edge of Tomorrow: a second of blast as high-speed photography: fire and dust as a real volume, wet clods and splinters, sand, and the still's own beach (GLSL). */
import { FRAG, OWN_UNIT } from "../ring-mail/gl";

export const GRAIN = OWN_UNIT;
export const CLOUD = OWN_UNIT + 1;
/** The side of the noise block. */
export const BLOCK = 64;
/** The eye, in reaches of the blast. */
const EYE = "3.2";

/** One slice of a block of noise that repeats: billows, and soft noise. */
export const NOISE_FRAG = `${FRAG}
uniform float uSlice;
vec3 hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
void main(){
  vec3 p=vec3(gl_FragCoord.xy,uSlice+.5)/${BLOCK}.; float bill=0.,soft_=0.,w=.56;
  for(int o=uZero;o<3;o++){
    float n=o==0?4.:o==1?8.:16.; vec3 q=p*n,id=floor(q),f=q-id; float best=1.; float sum=0.;
    for(int k=uZero;k<27;k++){
      vec3 g=vec3(float(k%3),float((k/3)%3),float(k/9))-1.,h=hash3(mod(id+g,n)+float(o)*19.7+1.); vec3 d=g+h-f; best=min(best,dot(d,d));
      vec3 e=max(vec3(0.),1.-abs(g-f+.5-.5)); e=e*e*(3.-2.*e); sum+=h.x*e.x*e.y*e.z;
    }
    bill+=w*(1.-sqrt(best)); soft_+=w*sum; w*=.55;
  }
  outColor=vec4(clamp(bill*.98,0.,1.),clamp(soft_*.98,0.,1.),0.,1.);
}`;

const LAMP = `
const vec3 KEY=vec3(.55,.74,.39),SKY=vec3(.19,.25,.31),SUN=vec3(1.42,1.44,1.46);
/** Hot gas: dark red, orange, nearly white. */
vec3 fire(float h){return vec3(1.,.10,.012)*smoothstep(0.,.35,h)*.8+vec3(1.,.36,.05)*smoothstep(.2,.7,h)*2.+vec3(1.,.78,.38)*smoothstep(.55,1.,h)*3.4;}
`;

/** uBlast: foot x, y (css px), reach (css px), how far it has grown. uWhen: tau, rain, near, throw. */
export const DUST_FRAG = `${FRAG.replace("precision highp float;", "precision highp float; precision highp sampler3D;")}
uniform sampler3D uGrain; uniform vec4 uBlast,uWhen; uniform vec2 uLook; uniform float uPx2,uSteps;
${LAMP}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uPx2,uArea.w-gl_FragCoord.y/uPx2),s=(p-uBlast.xy)/uBlast.z; s.y=-s.y;
  vec3 o=vec3(0.,.42,${EYE}),d=normalize(vec3(s.x,s.y-.42,-${EYE})); float cy=cos(uLook.x),sy=sin(uLook.x),cx=cos(uLook.y),sx=sin(uLook.y);
  o.y-=.42; o.yz=mat2(cx,sx,-sx,cx)*o.yz; d.yz=mat2(cx,sx,-sx,cx)*d.yz; o.y+=.42; o.xz=mat2(cy,sy,-sy,cy)*o.xz; d.xz=mat2(cy,sy,-sy,cy)*d.xz;
  float g=uBlast.w,tau=uWhen.x,R=1.30*g; vec3 c0=vec3(0.,.46*g,0.),oc=o-c0; float b=dot(oc,d),disc=b*b-dot(oc,oc)+R*R;
  vec3 seed=fract(vec3(.137,.731,.417)*uWhen.w); vec4 sum=vec4(0.);
  if(disc>0.&&g>.01){
    float t0=-b-sqrt(disc),dt=2.*sqrt(disc)/uSteps,t=t0+dt*(.2+.6*hash(gl_FragCoord.xy+7.)),late=max(0.,tau-1.);
    float hot=exp(-max(0.,tau-.25)*.42)*(1.-smoothstep(0.,.5,uWhen.y)),thin=late*.30+uWhen.y*.9;
    for(int i=uZero;i<96;i++){
      if(float(i)>=uSteps||sum.a>.985) break;
      vec3 x=o+d*t; t+=dt; float D=0.,S=0.,r0=0.,bill=0.,fine=0.,up=0.,thread=0.;
      for(int j=uZero;j<3;j++){
        if(j>0&&D<.012) break;
        vec3 y=(x+KEY*(j==0?0.:j==1?.055:.20)*g)/g; y.y+=.13*late*late*(.4+length(y.xz)); float r=length(y); vec3 e=y/max(r,.001);
        // Jets: how far it is thrown this way. Near the fire it boils, farther out it is torn into curtains.
        float jet=textureLod(uGrain,e*.40+seed,0.).g,boil=textureLod(uGrain,y*.62+seed.zxy-vec3(0.,tau*.05,0.),0.).r,far_=smoothstep(.25,.85,r);
        float lift=smoothstep(-.03,.62,e.y+.25*(jet-.5)),L=mix(.27,.47,lift)+.78*smoothstep(.40,.72,jet)*mix(.40,1.,lift);L*=mix(.60,1.10,smoothstep(-.75,.45,e.x));
        float tear=textureLod(uGrain,e*1.15+seed.yzx+r*.16,0.).r,small=j==0?textureLod(uGrain,y*2.3+seed,0.).r:.5,dust_=j==0?textureLod(uGrain,mix(y*5.6,e*3.6+r*.35+seed,smoothstep(.3,.7,r)),0.).g:.5;
        float v=(L-r)/L*1.05+(boil-.50)*mix(1.9,1.0,far_)+(tear-.52)*2.4*far_+(small-.47)*.95+(dust_-.5)*mix(.42,1.5,far_)-.10-thin;
        v=clamp(v*(j==0?6.:2.1),0.,1.)*smoothstep(-.02,.05,y.y+.05*boil);
        // Out there it is only a veil.
        v*=mix(1.,.42,smoothstep(.45,1.15,r));
        if(j==0){D=v;r0=r;bill=boil*.55+small*.45;fine=dust_;up=e.y;thread=tear;}else S+=v*(j==1?1.5:1.1);
      }
      if(D>.004){
        float a=1.-exp(-D*dt/g*26.),core=max(0.,1.-r0*1.55);
        vec3 sand=mix(vec3(.024,.018,.013),vec3(.255,.202,.146),clamp(bill*1.7+fine*.7-.95+.22*smoothstep(.3,.9,r0),0.,1.));
        vec3 c=sand*(SUN*1.9*exp(-S*2.1)+SKY*.62*(.30+.70*smoothstep(-.1,.9,up))*(.35+.65*smoothstep(.1,.7,r0)));
        // Lit from inside, and where it breaks open one looks into it.
        c+=sand*vec3(1.,.34,.075)*5.2*hot*exp(-r0*4.2)*(.5+bill);
        float open_=core*1.75+(.56-bill)*2.8-.55; c+=fire(clamp(open_,0.,1.)*min(1.,hot*1.1))*hot*1.5;
        sum+=vec4(c*a,a)*(1.-sum.a);
      }
    }
  }
  sum*=1.-smoothstep(1.5,2.3,uWhen.y);
  outColor=vec4(sqrt(sum.rgb/(1.+sum.rgb)),sum.a);
}`;

/** The still, and to its left the same battle under smoke; the light of the fire on ground and mist. uFire: x, y, how far, how bright. */
export const BEACH_FRAG = `${FRAG}
uniform vec4 uLand,uFire; uniform float uPxl,uHorizon;
float fold(float t,float w){return w-abs(mod(t,2.*w)-w);}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uPxl+uArea.x,uArea.y+uArea.w-gl_FragCoord.y/uPxl),q=(p-uStillAt.xy)/uStillAt.zw; float out_=max(0.,-q.x),away=smoothstep(.17,-.05,q.x);
  vec4 big=relief(p*vec2(.7,1.)+30.,620.),mid=relief(p*vec2(.8,1.2),250.),fine=relief(p*vec2(.8,1.3)+90.,90.);
  float land=smoothstep(uHorizon-12.,uHorizon+10.,p.y+4.*mid.x);
  vec2 at=uStillAt.xy+uStillAt.zw*vec2(q.x>0.?q.x:fold(out_*.8,.26),clamp(q.y,0.,.985));
  vec3 c=stillAt(at,mix(.4,mix(44.,9.,land),smoothstep(.055,-.004,q.x)));
  // Smoke of the whole coast stands before the sky there.
  vec3 smoke=mix(vec3(.030,.038,.046),vec3(.115,.135,.150),smoothstep(-.5,.8,big.x+.55*mid.x+.28*fine.x+.5*mid.z))*mix(1.25,.70,clamp(p.y/uSize.y,0.,1.));
  c=mix(c,smoke,away*mix(smoothstep(0.,.24,out_)*.55+.40,.55,land)); c*=mix(1.,.62,smoothstep(.05,.50,out_));
  // Wet ground mirrors the fire.
  vec2 w=p-uFire.xy; float d=length(w*vec2(1.,1.25)),wet=land*(.35+.65*smoothstep(-.1,.7,fine.x+.6*mid.x));
  c+=vec3(1.,.34,.08)*uFire.w*(exp(-d/(uFire.z*.42))*.16+wet*exp(-abs(w.x)/(uFire.z*.40))*.42);
  c*=mix(.36,1.,smoothstep(-16.,130.,roomAt(p).x));
  float a=1.-smoothstep(uLand.x,uLand.y,p.x);
  if(uPhone>.5){
    float u=(p.y-uStillAt.y)/uStillAt.w; vec3 under=mix(stillAt(uStillAt.xy+uStillAt.zw*vec2(.04+fold(p.x/uSize.x*.4,.25),.86),26.)*.35,smoke*.55,.6)*mix(.5,1.,smoothstep(-10.,60.,roomAt(p).x));
    c=mix(stillAt(p,.5),under+vec3(1.,.34,.08)*uFire.w*exp(-d/(uFire.z*.42))*.10,smoothstep(.80,1.04,u)); a=smoothstep(uLand.z,uLand.w,p.y);
  }
  outColor=show(c,a);
}`;

export const SMOKE_FRAG = `${FRAG}
uniform sampler2D uCloud; uniform float uPxl;
void main(){
  vec2 p=vec2(gl_FragCoord.x/uPxl+uArea.x,uArea.y+uArea.w-gl_FragCoord.y/uPxl),near=roomAt(p); vec4 c=texture(uCloud,vec2(p.x,uSize.y-p.y)/uSize);
  vec3 e=c.rgb*c.rgb,l=e/max(1.-e,.02); vec3 sky=stillAt(p,3.); float a=c.a*mix(smoothstep(.14,.34,dot(sky,vec3(.3,.5,.2)))*smoothstep(-12.,-5.,near.y),1.,max(smoothstep(-5.,0.,near.y),uPhone*smoothstep(.72,.98,(p.y-uStillAt.y)/uStillAt.w)));
  // Fine sand in it that the small picture cannot hold.
  l*=(1.+.18*(noise(p*.8)-.5)*c.a)*(1.-.42*uPhone*smoothstep(.6,1.,(p.y-uStillAt.y)/uStillAt.w));
  float calm=mix(.34,1.,smoothstep(-14.,120.,near.x)); l=l/max(c.a,.001)*calm;
  l=l/(1.+.22*l); outColor=show(l,a*mix(.80,1.,calm));
}`;

const THROW = `#version 300 es
precision highp float; precision highp int;
uniform vec4 uArea,uBlast,uWhen; uniform vec2 uLook; uniform float uRate;
/** Where something thrown is, in reaches: the same for every tau, so time runs both ways. */
vec3 flown(vec4 go,float heavy,float tau){
  float s=(1.-exp(-1.15*tau))/.6834; vec3 p=go.xyz*s; p.y-=.16*heavy*(tau*tau-1.*tau)+.05*heavy*tau; p.y-=1.5*uWhen.y*uWhen.y; p.z+=uWhen.z*max(0.,go.z+.35)*1.35*smoothstep(.1,1.,tau); return p;}
vec3 turned(vec3 p){float cy=cos(uLook.x),sy=sin(uLook.x),cx=cos(uLook.y),sx=sin(uLook.y); p.xz=mat2(cy,-sy,sy,cy)*p.xz; p.y-=.42; p.yz=mat2(cx,-sx,sx,cx)*p.yz; p.y+=.42; return p;}
vec3 seen(vec3 p){float k=${EYE}/max(.35,${EYE}-p.z);return vec3(uBlast.xy+vec2(p.x*k,-(.42+(p.y-.42)*k))*uBlast.z,k);}
`;
const CLIP = "vec4 clip(vec2 q){vec2 c=(q-uArea.xy)/uArea.zw*2.-1.;return vec4(c.x,-c.y,0.,1.);}\n";

/** Clods and splinters. aGo: way and size (css px at the foot's depth); aIs: seed, how drawn out, weight, blur. */
export const CLOD_VERT = `${THROW}${CLIP}
layout(location=0) in vec4 aGo; layout(location=1) in vec4 aIs;
out vec2 vQ; out vec3 vAt; flat out mat3 vTurn; flat out vec4 vIs; flat out vec2 vHow;
void main(){
  vec2 u=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; float tau=uWhen.x; vec3 p=flown(aGo,aIs.z,tau); float down=step(p.y,0.); p.y=max(p.y,.004);
  vec3 w=turned(p),s=seen(w); float r=aGo.w*s.z*(1.+aIs.w*.5),spin=(aIs.x*17.+3.)*.35*(down>.5?1.4:tau)+aIs.x*40.;
  vec3 ax=normalize(fract(vec3(3.17,7.31,5.93)*aIs.x*9.)-.5+.001); float c=cos(spin),n=sin(spin);
  vTurn=mat3(c)+(1.-c)*mat3(ax*ax.x,ax*ax.y,ax*ax.z)+n*mat3(0.,ax.z,-ax.y,-ax.z,0.,ax.x,ax.y,-ax.x,0.);
  float shown=smoothstep(.04,.14,length(p))*(1.-smoothstep(2.6,3.4,tau)*down)*(1.-smoothstep(1.6,2.3,uWhen.y));
  vQ=u*1.5; vAt=vec3(s.xy+vQ*r,p.y); vIs=aIs; vHow=vec2(shown,r); gl_Position=clip(shown>.002?vAt.xy:vec2(-900.));
}`;
export const CLOD_FRAG = `${FRAG}
in vec2 vQ; in vec3 vAt; flat in mat3 vTurn; flat in vec4 vIs; flat in vec2 vHow; uniform vec4 uFire;
${LAMP}
void main(){
  // A stone cut by a dozen planes, drawn out to a splinter; how much of it a ray meets makes its edge, sharp or blurred.
  vec3 size=vec3(1.,mix(1.,.24,vIs.y),mix(.85,.30,vIs.y)),o=vTurn*vec3(vQ*1.12,4.)/size,d=vTurn*vec3(0.,0.,-1.)/size,n=vec3(0.,0.,1.); float in_=-1e3,ex=1e3;
  for(int i=uZero;i<19;i++){
    float k=float(i)+vIs.x*60.; vec3 m=normalize(vec3(hash(vec2(k,1.)),hash(vec2(k,2.)),hash(vec2(k,3.)))-.5); float far_=.70+.26*hash(vec2(k,4.))+.16*vIs.y,e=dot(m,d),t=(far_-dot(m,o))/(abs(e)<1e-4?1e-4:e);
    if(e<0.){if(t>in_){in_=t;n=m;}} else ex=min(ex,t);
  }
  vec3 mid=o+d*(in_+ex)*.5; float thick=ex-in_-(.30+.42*relief(mid.xy*44.+mid.z*25.+vIs.x*700.,60.).x)*(1.-.6*vIs.w),blur=vIs.w,a=smoothstep(-1.2,1.2,thick/max(fwidth(thick),.02))*vHow.x*smoothstep(1.5,1.25,max(abs(vQ.x),abs(vQ.y))); vec2 lie=vec2(cos(vIs.x*40.),sin(vIs.x*40.)),bq=vec2(dot(vQ,lie),dot(vQ,vec2(-lie.y,lie.x))*mix(1.05,1.9,vIs.y)); float soft_=step(.01,blur),ro=length(bq)+.20*sin(atan(bq.y,bq.x)*3.+vIs.x*30.)+.09*sin(atan(bq.y,bq.x)*5.+vIs.x*70.); a=mix(a,smoothstep(1.28,1.28-1.05*min(1.,blur+.25),ro)*vHow.x*.94,soft_); if(a<.004) discard;
  vec3 at=o+d*in_; n=normalize(n/size); vec4 r1=relief(at.xy*38.+at.z*21.+vIs.x*300.,60.),r2=relief(at.yz*90.+vIs.x*90.,60.);
  n=normalize(n+(vec3(r1.y,r1.z,r2.y)*.75+vec3(r2.z,r2.y,r1.y)*.45)*(1.-blur)); n=normalize(n*vTurn); if(n.z<0.) n.z=-n.z;
  n=normalize(mix(n,vec3(vQ.x*.8,-vQ.y*.8,.62),soft_)); r1*=1.-soft_; r2*=1.-soft_;
  vec3 wood=mix(vec3(.10,.062,.034),vec3(.24,.165,.10),.5+.5*r1.x),earth=mix(vec3(.016,.012,.010),vec3(.095,.070,.050),clamp(.45+.45*r1.x+.3*r2.x,0.,1.)),base=mix(earth,wood,step(.5,vIs.y))*mix(1.,.55,soft_);
  vec3 way=vec3(uFire.x-vAt.x,-(uFire.y-vAt.y),-uFire.z*.10); float far2=length(way)/uFire.z; way/=max(length(way),1.);
  vec3 c=base*(SUN*max(dot(n,KEY),0.)*1.15+SKY*(.5+.5*n.y)*1.3);
  c+=base*vec3(1.,.36,.08)*uFire.w*8.*max(0.,dot(n,way)*.75+.25)*exp(-far2*1.9);
  c+=vec3(1.,.42,.12)*uFire.w*pow(1.-max(n.z,0.),2.)*max(0.,dot(n.xy,way.xy))*exp(-far2*1.8)*1.5;
  c+=(SUN*.55*pow(max(dot(n,normalize(KEY+vec3(0.,0.,1.))),0.),34.)+vec3(1.,.42,.12)*uFire.w*1.4*pow(max(dot(n,normalize(way+vec3(0.,0.,1.))),0.),20.)*exp(-far2*1.6))*(.4+.6*smoothstep(-.2,.5,r2.x))*(1.-soft_);
  vec2 near=roomAt(vAt.xy); a*=smoothstep(-5.,0.,near.y)*mix(.30,1.,smoothstep(-6.,46.,near.x));
  outColor=show(c,a);
}`;

/** Sand and sparks. aGo: way, size; aIs: seed, glow, weight. */
export const SAND_VERT = `${THROW}${CLIP}
layout(location=0) in vec4 aGo; layout(location=1) in vec4 aIs; out vec2 vQ; out vec2 vP; flat out vec4 vIs;
void main(){
  vec2 u=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; float tau=uWhen.x; vec3 p=flown(aGo,aIs.z,tau),was=flown(aGo,aIs.z,max(0.,tau-.012)); float down=step(p.y,.0);
  vec3 s=seen(turned(p)),b=seen(turned(was)); vec2 v=s.xy-b.xy; float l=length(v),fast=clamp(abs(uRate)*.5+uWhen.y*2.,0.,3.); v=l>.001?v/l:vec2(0.,1.); if(uWhen.y>.02) v=vec2(0.,1.);
  float r=min(aGo.w*s.z,3.4),shown=smoothstep(.05,.2,length(p))*(1.-down)*(1.-smoothstep(1.7,2.3,uWhen.y));
  vQ=u; vP=s.xy+(v*u.x*(1.+fast*3.+aIs.y*1.2)+vec2(-v.y,v.x)*u.y)*r; vIs=vec4(aIs.xy,shown,r); gl_Position=clip(shown>.002?vP:vec2(-900.));
}`;
export const SAND_FRAG = `${FRAG}
in vec2 vQ; in vec2 vP; flat in vec4 vIs; uniform vec4 uFire;
${LAMP}
void main(){
  float d=length(vQ),a=smoothstep(1.,max(.05,1.-2.2/max(vIs.w,.5)),d)*vIs.z*min(1.,vIs.w*1.1); vec2 near=roomAt(vP); a*=smoothstep(-5.,0.,near.y)*mix(.25,1.,smoothstep(-6.,40.,near.x)); if(a<.004) discard;
  vec3 way=vec3(uFire.x-vP.x,uFire.y-vP.y,0.)/uFire.z; float f=exp(-length(way)*2.1)*uFire.w;
  vec3 c=mix(vec3(.050,.038,.028),vec3(.30,.24,.175),fract(vIs.x*7.3))*(SKY*1.2+SUN*(.35+.65*smoothstep(.5,-.6,vQ.y+vQ.x*.4))+vec3(1.,.36,.08)*f*6.);
  c=mix(c,fire(.35+.65*(1.-d))*1.1*min(1.,uFire.w*1.2),vIs.y); outColor=show(c,a);
}`;

export const TITLE_VERT = `#version 300 es
precision highp float; uniform vec4 uArea,uInk; out vec2 vP;
void main(){vec2 u=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vP=mix(uInk.xy-4.,uInk.xy+uInk.zw+4.,u); vec2 c=(vP-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.);}`;
/** The letters stand in its light: warm on every edge that looks to the fire. */
export const TITLE_FRAG = `${FRAG}
in vec2 vP; uniform vec4 uFire;
void main(){
  vec4 c=logoAt(vP); if(c.a<.004) discard; vec3 col=c.rgb/max(c.a,.001);
  vec2 way=uFire.xy-vP; float d=length(way)/uFire.z; way=normalize(way); float e=inkAt(vP); vec2 g=vec2(inkAt(vP+vec2(1.5,0.))-inkAt(vP-vec2(1.5,0.)),inkAt(vP+vec2(0.,1.5))-inkAt(vP-vec2(0.,1.5)))/3.;
  float edge=smoothstep(-5.,-.5,e)*max(0.,dot(g,way)),f=uFire.w*exp(-d*1.15);
  col*=mix(vec3(1.),vec3(1.22,.88,.62),min(1.,f*.9)); col+=vec3(1.,.40,.10)*(edge*1.5+.10)*f*(.25+col);
  outColor=show(col,c.a);
}`;
