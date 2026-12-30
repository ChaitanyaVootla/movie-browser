/** Sea tail: her body with its scales, and the fluke that lets the light through. */
import { FRAG, VERT } from "../ring-mail/gl";
import { NODES } from "./pose";
import { SEA } from "./water.glsl";

/** From tail units to the screen: the eye looks a little down on the water. */
const PLACE = `
uniform vec4 uStand; uniform float uFlip;
vec4 place(vec3 q){vec3 p=vec3(uStand.x+uStand.z*q.x,uStand.y-uFlip*uStand.z*q.y+uStand.z*q.z*.21,uStand.z*q.z);return screen(p,1./420.);}
`;

export const BODY_VERT = `${VERT}${PLACE}
layout(location=0) in vec2 aAt;
uniform vec4 uAt[${NODES}],uSide[${NODES}];
out vec3 vAt,vN,vT,vB; out vec3 vUv;
void main(){
  float f=aAt.x*${(NODES - 1).toFixed(1)};int i=int(min(floor(f),${(NODES - 2).toFixed(1)}));float t=f-float(i);
  int a=max(i-1,0),d=min(i+2,${NODES - 1});
  vec4 p0=uAt[a],p1=uAt[i],p2=uAt[i+1],p3=uAt[d];
  vec4 at=.5*(2.*p1+(p2-p0)*t+(2.*p0-5.*p1+4.*p2-p3)*t*t+(3.*p1-p0-3.*p2+p3)*t*t*t);
  vec3 go=normalize(((p2-p0)+(4.*p0-10.*p1+8.*p2-2.*p3)*t+(9.*p1-3.*p0-9.*p2+3.*p3)*t*t).xyz);
  vec4 s=mix(uSide[i],uSide[i+1],t);
  vec3 N=normalize(s.xyz-go*dot(s.xyz,go)),B=cross(N,go);
  float ang=aAt.y*6.2831853,c=cos(ang),q=sin(ang),flat_=mix(.82,.16,smoothstep(.86,1.,aAt.x));
  float slope=(p2.w-p1.w)*${(NODES - 1).toFixed(1)}/394.;
  vec3 pos=at.xyz+at.w*(c*N+flat_*q*B);
  vN=normalize(c*N+q*B/flat_-slope*go);vT=go;vB=normalize(-q*N+flat_*c*B);
  vAt=pos;vUv=vec3(aAt.y,s.w,aAt.x);
  gl_Position=place(pos);
}`;

/** The light on her: the burning gold behind, a lamp before her, the dark green sky over her. */
export const LIGHT = `
const vec3 LAMP=vec3(.50,.36,.79),BACK=vec3(.60,.16,-.78),GOLD=vec3(1.,.62,.20),WARM=vec3(1.,.80,.52);
vec3 around(vec3 r,float soft){
  float band=exp(-pow((r.y-.05)/(.20+soft*.55),2.)),back=smoothstep(.75,-.55,r.z);
  vec3 c=GOLD*band*(.05+1.25*back);
  vec3 s=textureLod(uStill,vec2(clamp(.5+r.x*.48,.02,.98),clamp(.56-r.y*.5,.02,.73)),2.5+soft*4.).rgb;
  c=c*.55+s*band*(.25+back)*.9;
  return c+vec3(.030,.066,.056)*smoothstep(-.1,1.,r.y)+vec3(.004,.009,.007);
}
float shine(vec3 n,vec3 l,float g){return pow(max(dot(n,normalize(l+vec3(0.,.05,1.))),0.),g);}
`;

/** She is never drawn over him: there she passes behind. */
const TINT = `uniform float uDim,uBefore;
float free(){return smoothstep(-1.5,3.5,roomAt(here()).y);}`;

export const BODY_FRAG = `${FRAG}${SEA}${LIGHT}${TINT}
in vec3 vAt,vN,vT,vB; in vec3 vUv;
/** One scale: how far inside its edge (e), where on it; rows overlap towards the fluke. */
vec4 scale(vec2 uv,float row){float odd=mod(row,2.)*.5;float u=uv.x-odd;float col=floor(u+.5);vec2 d=vec2(u-col,uv.y-row);
  float e=1.-(pow(abs(d.x)/.60,2.3)+pow(max(d.y,0.)/1.82,2.));return vec4(d,e,hash(vec2(mod(col+odd,24.)*7.1,row*3.7)));}
void main(){
  vec3 ng=normalize(vN),T=normalize(vT),A=normalize(vB);
  vec2 uv=vec2(vUv.x*24.,vUv.y);
  float fw=max(fwidth(uv.x),fwidth(uv.y)),keen=1.-smoothstep(.28,.75,fw);
  float row=floor(uv.y);
  vec4 a=scale(uv,row-1.),b=scale(uv,row),c0=scale(uv,row+1.);
  float over=a.z;vec4 s=a;
  if(a.z<0.){s=b;if(b.z<0.){s=c0;over=max(a.z,b.z);}}else over=-1.;
  float id=s.w;
  // The last scales sit singly on the root of the fluke.
  if(vUv.z>.925+.065*id)discard;
  float jit=fract(id*17.3)-.5,jat=fract(id*51.7)-.5;
  // Raised towards its free edge, hollow at the sides, fine rings of growth.
  float ring=sin(sqrt(max(1.-s.z,0.))*38.)*(1.-smoothstep(.03,.10,fw));
  vec3 nl=vec3(s.x*1.15+jit*.46,-(.26+(s.y-.7)*.30)+jat*.52+ring*.05,1.);
  float edge=smoothstep(.0,.10+fw,s.z);
  nl.y+=(1.-smoothstep(0.,.20,s.z))*.95;
  nl.xy*=keen*.85;
  vec3 n=normalize(ng*nl.z+A*nl.x+T*nl.y);
  // Water runs down her: a smooth coat with threads in it.
  float th=noise(vec2(vUv.x*70.+sin(vAt.y*.05)*1.3,vAt.y*.045+uFlow*2.1)),th2=noise(vec2(vUv.x*31.,vAt.y*.02+uFlow*1.3));
  vec3 nw=normalize(mix(ng,n,.42)+A*(th-.5)*.36+T*(th2-.5)*.10);
  // Where round her: her back is dark, her belly pale.
  float ang=vUv.x*6.2831853,dors=cos(ang-3.05),dn=dors+(noise(vec2(uv.x*.5,uv.y*.35))-.5)*.5+jit*.28;
  float back=smoothstep(-.10,.55,dn),belly=smoothstep(-.12,-.72,dn);
  vec3 metal=mix(vec3(.62,.43,.17),vec3(.11,.155,.070),back);metal=mix(metal,vec3(.96,.84,.70),belly);
  float red=smoothstep(.55,.95,vUv.z)+.35*smoothstep(.72,1.,fract(id*7.7));
  metal=mix(metal,vec3(.80,.27,.08),clamp(red,0.,1.)*.55*(1.-belly*.6));
  metal*=.72+.62*fract(id*93.1);
  // The free edge is thin and lets some light through; the root of the scale lies dark under the one before.
  float rim=(1.-smoothstep(.03,.26,s.z))*keen;
  float shade=over<=-.99?1.:mix(1.,.28+.72*smoothstep(.0,.44,-over),keen);
  vec3 body=mix(metal*.10,vec3(.36,.29,.205),belly*.85);
  vec3 V=vec3(0.,.05,1.),r=reflect(-V,n),rw=reflect(-V,nw);
  float hemi=.5+.5*n.y;
  vec3 col=body*(WARM*pow(max(dot(n,normalize(LAMP)),0.),1.5)*1.15+vec3(.04,.09,.075)*hemi+GOLD*max(dot(n,normalize(BACK)),0.)*1.4);
  col+=metal*around(r,.34)*(.85+.5*rim);
  col+=metal*WARM*(shine(n,normalize(LAMP),20.)*1.05+shine(n,normalize(LAMP),110.)*4.6);
  col+=metal*rim*GOLD*.16;
  col*=shade*mix(1.,.72+.28*edge,keen);
  float fr=.03+.97*pow(1.-clamp(dot(nw,V),0.,1.),4.6);
  col+=around(rw,.02)*fr*1.25;
  col+=WARM*(shine(nw,normalize(LAMP),420.)*4.2+shine(nw,normalize(LAMP),44.)*.16)*smoothstep(.30,.7,th2+.2);
  // The fires behind draw her edge.
  float brim=pow(1.-clamp(ng.z,0.,1.),2.6);col+=GOLD*(.35+metal)*brim*(.16+1.5*smoothstep(-.1,.9,dot(ng,normalize(BACK))+.45))*(.6+.8*fract(id*33.));
  // Beads that cling to her.
  vec2 bc=vec2(vUv.x*58.,vAt.y*.17),bi=floor(bc);float bh=hash(bi+floor(vUv.z*3.));vec2 bd=fract(bc)-.5-(vec2(hash(bi+3.),hash(bi+8.))-.5)*.5;
  float bead=step(.80,bh)*smoothstep(.17,.09,length(bd*vec2(1.,.8)));col+=bead*(WARM*smoothstep(.09,.02,length(bd-vec2(-.05,.05)))*1.5+around(vec3(bd.x*4.,-.2-bd.y*3.,.2),.1)*.35)*keen;
  // Under the water she goes dark and is gone.
  float h=vAt.y+sin(vAt.x*.16+uFlow*3.)*1.3+sin(vAt.x*.37-uFlow*2.)*.7;
  float sunk=smoothstep(1.,-2.,h);
  col=mix(col,col*vec3(.18,.30,.25),sunk);
  col+=(vec3(.75,.55,.28)*.8)*exp(-pow((h-.6)/1.5,2.))*(.35+.65*th);
  col*=mix(.42,1.,smoothstep(-2.,46.,h));
  float al=mix(1.,.62*exp(min(h,0.)/16.),sunk);
  al*=mix(1.,free(),uBefore);
  if(al<.02)discard;
  outColor=show(col*uDim,al*min(1.,uDim*1.6));
}`;

/** aAt: across the fluke -1..1, from its root to its edge 0..1. */
export const FLUKE_VERT = `${VERT}${PLACE}
layout(location=0) in vec2 aAt;
uniform vec3 uRoot,uAlong,uSpan; uniform vec4 uFan; // half its angle, length, curl, how it sways
uniform float uFlow,uWide;
out vec3 vAt,vN,vR; out vec2 vQ;
vec3 at(vec2 q){
  float a=abs(q.x),r=q.y;
  vec3 B=cross(uSpan,uAlong);
  // Two long lobes with a hollow between them; the rays sweep outwards.
  float open=uFan.x,phi=q.x*open*(1.10-.26*r+.24*r*r*r*r*a);
  float len=uFan.y*(.37+.63*pow(smoothstep(.0,.93,a),1.35))*(1.-.10*smoothstep(.93,1.,a))*(1.+.028*sin(q.x*19.+1.)*r+.02*sin(q.x*47.)*r);
  vec2 d=vec2(sin(phi)*len*r+q.x*uWide*(1.-r*.6),cos(phi)*len*r);
  float fold=.050*sin(q.x*13.+r*2.2+1.)+.034*sin(q.x*27.-r*3.)+.014*sin(q.x*61.+r*5.);
  float lift=uFan.z*r*r*(.45+.75*a)*uFan.y*.62+uFan.w*uFan.y*.22*sin(uFlow*2.6-r*3.1+a*2.2+q.x)*r
    +uFan.y*fold*r*r*(1.6-open*.5)+(1.25-open)*uFan.y*.22*sin(q.x*9.)*r;
  vec3 p=uRoot+uSpan*d.x+uAlong*d.y+B*lift;
  // The tips hang.
  p.y-=uFan.y*.035*r*r*a*a;
  return p;
}
void main(){
  vec2 q=aAt;vec3 p=at(q),u=at(q+vec2(.012,0.))-p,v=at(q+vec2(0.,.012))-p;
  vN=normalize(cross(u+uSpan*1e-4,v+uAlong*1e-4));vR=normalize(v+uAlong*1e-4);vAt=p;vQ=q;
  gl_Position=place(p);
}`;

export const FLUKE_FRAG = `${FRAG}${SEA}${LIGHT}${TINT}
in vec3 vAt,vN,vR; in vec2 vQ;
void main(){
  float a=abs(vQ.x),r=vQ.y,sideId=vQ.x<0.?0.:41.;
  vec3 ng=normalize(vN);if(ng.z<0.)ng=-ng;
  // Rays: twenty-four on each side, each parts twice on its way out.
  float x=a*24.+.5,ray=floor(x),f=fract(x)-.5,ri=hash(vec2(ray,sideId));
  // Seen from the side the parts lie closer than a pixel: there they are one again.
  float px=max(fwidth(x),1e-4);
  float w1=.25*smoothstep(.20+.18*ri,.80+.1*ri,r)*smoothstep(.34,.16,px),w2=.125*smoothstep(.56+.14*ri,1.,r)*smoothstep(.17,.08,px);
  float d1=abs(f)-w1,d2=abs(d1)-w2;
  float wide=mix(.20,.036,smoothstep(0.,.75,r));
  float line=(1.-smoothstep(wide*.5,wide+px,abs(d2)))*min(1.,(wide*1.5+.06)/(px*.8))*smoothstep(1.,.30,px);
  float tone=noise(vec2(x*1.3,r*9.)+sideId),mott=noise(vec2(x*.35+sideId,r*5.2))*.55+noise(vec2(x*1.1,r*15.)+sideId)*.45;
  // Its edge: soft and uneven, fine threads of rays beyond the skin, a few old tears that run in along the rays.
  float rag=.060*noise(vec2(vQ.x*8.+4.,2.))+.028*noise(vec2(vQ.x*29.,7.))+.008*noise(vec2(vQ.x*120.,3.));
  float hem=1.-rag-.012*(1.-line);
  float cut=smoothstep(hem+.003,hem-.02,r);
  float cx=vQ.x*7.+.37,ci=floor(cx),ch=hash(vec2(ci,5.)),cf=fract(cx)-.5-(ch-.5)*.5;
  float from=.56+.36*fract(ch*13.7),slit=(r-from)*(.10+.20*fract(ch*5.1))+.012*(noise(vec2(r*30.,ci))-.5);
  float torn=step(.38,ch)*smoothstep(-.004,.006+px*.06,slit-abs(cf+.16*(r-from)*sin(ci*3.)));
  float al=cut*(1.-torn);
  if(al<.02)discard;
  // Ridges along the rays catch the lamp.
  float ridge=clamp(d2/wide,-1.,1.)*line*sign(d1)*sign(f)*sign(vQ.x)*smoothstep(.40,.12,px);
  vec3 R=normalize(vR),S=normalize(cross(ng,R));
  float close=smoothstep(.62,.16,px)*smoothstep(.022,.008,fwidth(r)),joint=smoothstep(.75,1.,sin(r*150.+ri*6.))*line*close;
  vec3 n=normalize(ng+S*ridge*.6+S*(tone-.5)*.30+R*(noise(vec2(x*2.,r*40.))-.5)*.20*close);
  float root=exp(-r*6.5);
  // Light through the skin: green bronze, olive gold, red gold; darker where the skin is thick or stained.
  float w=r+(mott-.5)*.42;
  vec3 skin=mix(vec3(.20,.22,.085),vec3(.62,.47,.13),smoothstep(.08,.45,w));skin=mix(skin,vec3(.84,.19,.030),smoothstep(.48,.92,w));
  skin=mix(skin,vec3(.40,.030,.016),smoothstep(.86,1.06,w+.05*a)*.9);
  float stain=smoothstep(.47,.70,mott);
  float thick=2.4*root+line*(1.25-.35*r)+stain*(1.25-.4*r)+.42*(1.-r)+.35*noise(vec2(vQ.x*5.+9.,r*2.6));
  float bent=dot(ng,normalize(BACK)),through=.10+1.05*pow(abs(bent),2.2);
  vec3 lightT=GOLD*exp(-thick*1.35)*through*2.9;vec3 col=skin*lightT+vec3(1.,.72,.30)*pow(max(lightT.r-.55,0.),1.4)*mix(.24,.42,smoothstep(.45,.15,px));
  col+=skin*vec3(.020,.046,.040);
  vec3 V=vec3(0.,.05,1.),dark=mix(vec3(.050,.062,.026),vec3(.13,.055,.020),smoothstep(.1,.7,r));
  float cover=clamp(line*.8+root*1.4+stain*.5,0.,1.),lampN=max(dot(n,normalize(LAMP)),0.);
  col+=dark*(WARM*lampN*1.25+vec3(.05,.1,.085))*(.22+.95*cover);
  // A cold shimmer lies on the rays, as on many fish.
  col+=vec3(.10,.42,.36)*line*pow(lampN,3.)*.20*smoothstep(1.,.25,r)*(.4+tone)*(1.-joint*.6);
  // Wet.
  float fr=.04+.96*pow(1.-clamp(dot(n,V),0.,1.),4.5);
  col+=around(reflect(-V,n),.12)*fr*.8;
  col+=WARM*(shine(n,normalize(LAMP),38.)*.13+shine(n,normalize(LAMP),240.)*1.3*close*smoothstep(.42,.10,px))*(.3+1.1*tone);
  float lead=smoothstep(.955,.995,a);
  col=mix(col,dark*WARM*(.3+lampN*1.3)+GOLD*.10,lead*.8);col+=GOLD*smoothstep(.985,1.,a)*.32;
  col+=skin*GOLD*smoothstep(.03,.0,hem-r)*.35;
  float h=vAt.y;float sunk=smoothstep(1.,-2.,h);
  col=mix(col,col*vec3(.18,.30,.25),sunk);
  al*=mix(mix(mix(.90,.52,smoothstep(.55,1.,r)),.98,clamp(thick*.8,0.,1.)),.62*exp(min(h,0.)/16.),sunk)*mix(1.,free(),uBefore);
  outColor=show(col*uDim,al*min(1.,uDim*1.6));
}`;
