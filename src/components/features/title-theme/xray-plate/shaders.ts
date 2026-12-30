/** X-ray plate: light boxes, the films on them, the letters. Lengths in css px of the hero, light linear. */
import { DROPS, FLUSHES } from "./films";
import { REACH } from "./vessels";

export const MAIN_FRAG = `#version 300 es
precision highp float; precision highp int;
out vec4 outColor;
uniform sampler2D uChest,uHead,uHand,uVessels,uLogo,uRoom;
uniform vec2 uSize,uFoot; uniform float uPx,uHeight,uPower,uTime; uniform vec4 uInk;
uniform vec4 uBox[3],uFilm[4],uPose[4];             // left top right bottom; middle and half size; tilt, lift
uniform vec3 uDrop[${DROPS}]; uniform float uFlush[${FLUSHES}]; uniform vec4 uLife; // how much alive, breath, beat, seconds
const vec3 COLD=vec3(.90,.965,1.);
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float box(vec2 p,vec2 h,float r){vec2 d=abs(p)-h+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
vec3 screen(vec3 c){c=max(c,0.); c=c/(1.+max(c-.6,0.)*.55); return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
/** Film: black lets nothing through, clear film is a little blue. */
vec3 base(float t){return t*mix(vec3(.42,.70,1.06),vec3(.95,.99,1.),smoothstep(.02,.62,t));}

/** Where on film i a point is, -1..1, and how far outside its edge in px. */
vec3 onFilm(vec2 p,vec4 f,vec4 pose){vec2 d=p-f.xy; float c=cos(pose.x),s=sin(pose.x); d=vec2(c*d.x+s*d.y,-s*d.x+c*d.y)/(1.+.035*pose.y); return vec3(d/f.zw,box(d,f.zw,7.));}
/** Contrast medium: how full a vessel is that it reaches at time t (0..1). */
float full(float t){float v=0.; for(int i=0;i<${FLUSHES};i++){float f=uFlush[i]*.62; v=max(v,smoothstep(t-.01,t+.07,f)*(1.-smoothstep(t+.45,t+1.15,f)));} return v;}

/** The step of the small copies that fits a film of this half width. */
float sharp(sampler2D t,float halfWide){return max(0.,log2(float(textureSize(t,0).x)/(2.*halfWide*uPx)));}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uHeight-gl_FragCoord.y)/uPx; vec2 room=texture(uRoom,p/uSize).rg;
  vec2 iq=abs(p-uInk.xy-uInk.zw*.5)-uInk.zw*.5; float nearInk=length(max(iq,0.));
  // The boxes: opal glass with two tubes behind it, a steel frame, a rail with rollers on top.
  float inside=0.,glow=0.,frame=0.; vec3 metal=vec3(0.); vec3 light=vec3(0.);
  for(int i=0;i<3;i++){
    vec4 b=uBox[i]; if(b.z<=b.x) continue; vec2 h=(b.zw-b.xy)*.5,c=(b.xy+b.zw)*.5,d=p-c; float e=box(d,h,5.),in_=smoothstep(.6,-.6,e+9.);
    float v=d.y/h.y; float tube=.80+.26*exp(-pow((abs(v)-.52)/.26,2.)); light+=in_*COLD*tube*(1.-.30*pow(min(1.,abs(d.x)/h.x),6.))*1.12; inside=max(inside,in_);
    float f=smoothstep(.6,-.6,e)*(1.-in_); float lip=smoothstep(-9.,-5.5,e),out_=smoothstep(-2.4,-.4,e); vec3 m=vec3(.016,.019,.023)*(1.+.25*noise(p*.6))+COLD*uPower*(.34*(1.-lip)+.022*out_); metal=mix(metal,m,f); frame=max(frame,f);
    glow+=(exp(-max(e,0.)/20.)*.045+exp(-max(e,0.)/80.)*.012)*step(0.,e);
  }
  vec3 c=light*uPower; float letter=0.,cover=0.;
  vec2 q=(p-uInk.xy)/uInk.zw; float onLogo=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); letter=texture(uLogo,clamp(q,0.,1.)).a*onLogo;
  vec2 q2=clamp(q,-.04,1.04); float halo=textureLod(uLogo,clamp(q2,0.,1.),4.2).a*smoothstep(26.,0.,nearInk);
  float calm=mix(.30,1.,smoothstep(2.,74.,min(nearInk,room.x))),flow=0.;
  // The vessels: a little quieter at the title, only a hint behind tagline, chips and ratings.
  float reach=uFoot.y>.5?.55:1.,ease=mix(.30,1.,smoothstep(2.,74.*reach,nearInk)),quiet=mix(mix(.07,.18,uLife.x),1.,smoothstep(5.,64.*reach,room.x));
  for(int i=0;i<4;i++){
    vec4 f=uFilm[i]; if(f.x<-999.) continue; vec4 pose=uPose[i]; vec3 a=onFilm(p,f,pose);
    // Its shadow on what lies below: only when it is lifted.
    if(pose.y>.01){vec3 sh=onFilm(p-vec2(-5.,12.)*pose.y,f,pose); c*=1.-.42*pose.y*smoothstep(16.*pose.y+1.,-10.,sh.z)*step(0.,a.z);}
    float in_=smoothstep(.55,-.55,a.z); if(in_<=0.) continue; vec2 l=a.xy; float t,blur=.0+1.6*pose.y; vec3 tint=vec3(0.);
    if(i==0){
      float unit=max(f.z/1.1,f.w/1.02); vec2 b=l*f.zw/unit;
      // Alive: the ribs rise, the lungs get wide, the heart beats.
      b.x/=1.+.055*uLife.y*smoothstep(-1.,.5,b.y); b.y+=uLife.y*.05*(.4+abs(b.x))*smoothstep(1.,-.2,b.y); vec2 hc=b-vec2(.12,.44); b+=hc*.17*uLife.z*exp(-dot(hc,hc)/.11);
      vec2 uv=b/vec2(${REACH.x.toFixed(2)},${REACH.y.toFixed(2)})*.5+.5; vec2 m=texture(uChest,uv).rg; vec4 v=texture(uVessels,uv); float has=v.a,when=has>.02?v.r/has:1.,vein=has>.02?v.g/has:0.,mark=v.b;
      float drop=0.; for(int k=0;k<${DROPS};k++){vec3 g=uDrop[k]; if(g.z<=0.) continue; vec2 d=p-g.xy; drop=max(drop,g.z*exp(-dot(d,d)/mix(7200.,2300.,g.z)));}
      float fl=full(when); flow=max(fl,smoothstep(.05,.62,drop)); has*=1.-mark;
      t=.012+m.g*m.g*.42+m.r*.62*(.42+.58*m.r)+has*.012; t*=calm; float filled=has*flow*quiet; t=mix(t,max(t,mix(.66,.05,uLife.x)*mix(.30,1.,ease)),filled);
      t=max(t,.75*mark); tint=mix(vec3(1.05,.07,.03),vec3(.07,.33,1.15),vein)*filled*uLife.x*mix(.32,1.,ease); t+=.05*drop*calm;
      t*=smoothstep(uSize.y+2.,uSize.y-46.,p.y);
    } else if(i==1){
      vec2 uv=l*.5+.5; float m=textureLod(uHead,uv,sharp(uHead,f.z)+blur*.5).r; vec2 g=uv*vec2(3.,5.),id=floor(g); vec2 at=fract(g)-.5; t=.030+m*m*1.05+m*.06;
      // Held up it shows where the thoughts are.
      float hot=max(pose.y,uLife.x),n=id.x+id.y*3.; for(int k=0;k<2;k++){vec2 s=vec2(hash(vec2(n,float(k)))-.5,hash(vec2(n+20.,float(k)))-.5)*.46; float b=exp(-dot(at-s,at-s)/.0065)*(.55+.45*sin(uTime*3.2-n*.7+float(k)*2.)); tint+=mix(vec3(1.,.13,.02),vec3(1.,.72,.12),b)*b*hot*step(.12,m)*.95;}
      t*=mix(calm,1.,.0)*1.; t*=mix(.45,1.,smoothstep(0.,40.,room.x));
    } else if(i==3){
      // One slice, large.
      float k=f.w/f.z*.98; vec2 uv=(vec2(1.5,1.5)+l*vec2(.52,.52*k)*.96)/vec2(3.,5.); float m=textureLod(uHead,uv,sharp(uHead,f.z*2.9)+blur*.7).r*smoothstep(.505,.49,abs(l.x*.5))*smoothstep(.5,.47,abs(l.y*k*.5)); t=.028+m*m*1.0+m*.06;
      vec2 at=l*vec2(1.,k); float n=.55+.45*sin(uTime*2.6); for(int j=0;j<3;j++){vec2 s=vec2(hash(vec2(float(j),4.))-.5,hash(vec2(float(j),9.))-.5)*1.05; float b=exp(-dot(at-s,at-s)/.034); tint+=mix(vec3(1.,.13,.02),vec3(1.,.72,.12),b*n)*b*max(pose.y,uLife.x)*n*step(.12,m)*.9;}
      float ruler=step(.86,l.x)*step(l.x,.86+.045*(1.+step(fract(l.y*2.+.01),.03)))*step(abs(l.y),.72)*step(fract(l.y*10.+.05),.12); t=max(t,.55*ruler);
    } else {
      vec2 b=l; float up=max(0.,.55-b.y)/1.5; b.x+=.16*sin(uLife.w*7.5)*uLife.x*up*up*1.6; vec2 uv=b*.5+.5; vec2 m=textureLod(uHand,uv,sharp(uHand,f.z)+blur*.5).rg; t=.020+m.g*m.g*.95+m.r*.62*(.5+.5*m.r); t*=mix(.45,1.,smoothstep(0.,40.,room.x));
    }
    // Film is a sheet: its rim catches the light, a clear strip with the date on top, a soft shine when it moves.
    float rim=smoothstep(-2.4,-.6,a.z); vec3 film=base(clamp(t,0.,1.));
    // Held up, a film gets light from the whole room and not only through the one below.
    vec3 behind=max(c,COLD*uPower*.70*pose.y); c=mix(c,behind*(film+rim*.20*COLD)+tint*tint*(.25+.75*uPower)*.95,in_);
    float shine=exp(-pow((l.x*.7+l.y*.35-1.4+2.8*fract(pose.x*2.+.5))*2.6,2.)); c+=COLD*in_*shine*.016*min(1.,pose.y+abs(pose.x)*3.); cover=max(cover,in_);
  }
  // The rail holds the films.
  float rail=0.; for(int i=0;i<3;i++){vec4 b=uBox[i]; if(b.z<=b.x||b.y<-10.) continue; float y=p.y-b.y-15.,in_=step(b.x+8.,p.x)*step(p.x,b.z-8.); c*=1.-.6*in_*smoothstep(12.,4.,y)*step(6.,y); float r=smoothstep(7.,6.,abs(y))*in_; float n=y/7.; vec3 steel=vec3(.10,.11,.12)*(1.1-n)+COLD*(.75*exp(-pow((n+.42)/.13,2.))+.16*exp(-pow((n-.72)/.18,2.)))*mix(.5,1.,uPower)*(.8+.2*noise(vec2(p.x*.02,p.y*3.))); c=mix(c,steel,r); rail=max(rail,r);}
  c=mix(c,metal,frame*(1.-inside));
  // The letters let all the light through, like bone; fine sponge in them, a hard bright rim.
  vec2 e=vec2(1.2)/uInk.zw; float inner=min(min(texture(uLogo,clamp(q+vec2(e.x,0.),0.,1.)).a,texture(uLogo,clamp(q-vec2(e.x,0.),0.,1.)).a),min(texture(uLogo,clamp(q+vec2(0.,e.y),0.,1.)).a,texture(uLogo,clamp(q-vec2(0.,e.y),0.,1.)).a));
  float sponge=noise(p*.55)*noise(p*1.2+7.)*2.; vec3 white=COLD*mix(1.05,.92+.12*sponge,inner)*mix(.66,1.,uPower)*(1.+.12*uLife.z); vec3 hal=COLD*halo*.085*mix(.4,1.,uPower)*(1.+1.2*uLife.z);
  float a=max(inside,frame); c+=hal*step(.001,a); 
  float man=smoothstep(-1.5,4.,room.y); if(uFoot.y>.5) man=mix(man,1.,smoothstep(uFoot.x-34.,uFoot.x+6.,p.y)); a*=man; vec3 v=screen(c)+(hash(gl_FragCoord.xy)-.5)/255.;
  a*=smoothstep(uSize.y,uSize.y-12.,p.y); vec3 out_=clamp(v,0.,1.)*a+(1.-a)*screen(COLD*glow*uPower*smoothstep(4.,110.,room.y)+hal*.8);
  out_=mix(out_,screen(white),letter); outColor=vec4(out_,max(a,letter));
}`;
