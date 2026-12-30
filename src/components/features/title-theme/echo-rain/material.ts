import { BOXES, RING, TANK, WIRES } from "./city";

export const WAVES = 6;
/** How fast sound runs here, per second. */
export const SPEED = 2.7;

const f = (n: number) => (Number.isInteger(n) ? `${n}.` : `${n}`);
const N = BOXES.length;

/**
 * A black city that shows only what is heard: each ray of sight meets a house, the tank or a wire, and how bright its
 * lines are is a question of when the last wave came by there, in all three dimensions. Nothing else gives light.
 */
export const MATERIAL = `
const vec4 BOX[${N}]=vec4[${N}](${BOXES.map((b) => `vec4(${[b.x0, b.x1, b.z0, b.z1].map(f).join(",")})`).join(",")});
const float TOP[${N}]=float[${N}](${BOXES.map((b) => f(b.top)).join(",")});

/** Which ring of his has a point, and how far that is from whole. */
float ringOf(float d){return (sqrt(max(${RING.b * RING.b}+4.*${RING.c}*(d-${RING.a}),0.))-${RING.b})/(2.*${RING.c})-uPhase;}

/** What sound does to a thing at P: x the glow that fades behind a wave, y the front itself. */
vec2 heard(vec3 P){
  float d=length(P-uEar.xyz)*uEar.w,t=ringOf(d),age=ceil(t)-t,on=smoothstep(uReach,uReach-.14,d)/(1.+.5*d);
  vec2 g=vec2(exp(-age*2.3)*1.35+.07,exp(-age*24.))*on;
  g.x+=uPour*1.15;
  for(int i=ZERO;i<${WAVES};i++){
    float r=length(P-uWave[i].xyz),a=uWave[i].w-r/${f(SPEED)}; if(uPow[i]<.002||a<0.) continue;
    g+=uPow[i]/(1.+.22*r)*vec2(exp(-a/1.05),1.3*exp(-a*${f(SPEED)}/.05));
  }
  vec3 h=P-uHere.xyz; g.x+=uHere.w*exp(-dot(h,h)/.11);
  return g;
}
float line(float d,float w){return smoothstep(w+.75,w-.45,d);}

vec4 material(Surface s){
  vec2 p=s.p; float K=uCalm.w;
  vec3 rd=vec3((p.x-uCam.x)/uCam.z+1e-5,(uCam.y-p.y)/uCam.z+1e-5,1.),n=vec3(0);
  float z=1e4; int hit=-1;
  for(int i=ZERO;i<${N};i++){
    vec4 b=BOX[i]; vec3 a=vec3(b.x,-9.,b.z)/rd,e=vec3(b.y,TOP[i],b.w)/rd,mn=min(a,e),mx=max(a,e);
    float from=max(mn.x,max(mn.y,mn.z)); if(from>.2&&from<min(mx.x,min(mx.y,mx.z))&&from<z){z=from;hit=i;n=step(vec3(from-1e-5),mn);}
  }
  // The tank: a barrel and its hat.
  vec2 C=vec2(${f(TANK.x)},${f(TANK.z)}); float R=${f(TANK.r)},a2=rd.x*rd.x+1.,b2=-dot(rd.xz,C),c2=dot(C,C)-R*R,di=b2*b2-a2*c2,rimT=0.; int part=0;
  if(di>0.){float t=(-b2-sqrt(di))/a2,y=rd.y*t; if(t<z&&y>${f(TANK.y0)}&&y<${f(TANK.y1)}){z=t;part=1;rimT=sqrt(di/a2)/R;}}
  {float k=R*1.14/(${f(TANK.top)}-${f(TANK.y1)}),ya=${f(TANK.top)},A2=a2-k*k*rd.y*rd.y,B2=b2+k*k*ya*rd.y,D2=B2*B2-A2*(dot(C,C)-k*k*ya*ya);
   if(D2>0.){float t=(-B2-sqrt(D2))/A2,y=rd.y*t; if(t>0.&&t<z&&y>${f(TANK.y1)}&&y<ya){z=t;part=2;rimT=sqrt(D2)*8.;}}}
  vec3 P=rd*z,c=vec3(0),ember=vec3(1.,.085,.028),hot=vec3(1.,.5,.24); float px=z/uCam.z,e=0.,body=0.,soft=0.;
  if(part>0){
    float an=atan(P.x-C.x,C.y-P.z),st=abs(fract(an*3.2)-.5)/3.2*R/px*max(rimT,.2),y=P.y;
    e=max(line(rimT*R/px*.5,1.),part==1?.42*line(.5*R/3.2/px*rimT-st,.6):.5*line(abs(fract(an*1.6)-.5)*R/px,.6));
    if(part==1) for(int i=ZERO;i<4;i++) e=max(e,line(abs(y-mix(${f(TANK.y0)},${f(TANK.y1)},float(i)/3.))/px,.8));
    else e=max(e,line((y-${f(TANK.y1)})/px,1.1));
    body=.5+.5*sin(an);
  } else if(hit>=0){
    vec4 b=BOX[hit]; float top=TOP[hit],h0=hash(vec2(hit,3.)); vec2 q,fw,cell; float wide;
    if(n.y>.5){
      // A roof: its edge, the parapet inside it, and the rain that splashes there.
      q=vec2(P.x-b.x,P.z-b.z); vec2 size=vec2(b.y-b.x,b.w-b.z); fw=vec2(px,px/max(abs(rd.y),.03));
      vec2 m=min(q,size-q),l=m/fw; e=line(min(l.x,l.y),1.1); soft=exp(-min(l.x,l.y)/(6.*K)); vec2 l2=abs(m-.045)/fw;
      if(min(m.x,m.y)>.03) e=max(e,.6*line(min(l2.x+step(m.y,.045)*99.,l2.y+step(m.x,.045)*99.),.7));
      vec2 g=q/.085,id=floor(g); vec2 at=.25+.5*vec2(hash(id+h0),hash(id+7.+h0)); float ph=fract(hash(id+3.)+uTime*.9),r=length((g-id-at)*.085/fw);
      e=max(e,.75*(1.-ph)*line(abs(r-ph*8.*K),.55)*step(.35,hash(id+11.))); body=.35;
    } else {
      if(n.z>.5){q=vec2(P.x-b.x,top-P.y);wide=b.y-b.x;fw=vec2(px);body=.3;}
      else{q=vec2(P.z-b.z,top-P.y);wide=b.w-b.z;fw=vec2(px/max(abs(rd.x),.03),px);body=1.;}
      float el=min(min(q.x,wide-q.x)/fw.x,q.y/fw.y); soft=exp(-el/(7.*K)); e=max(line(min(q.x,wide-q.x)/fw.x,.9),line(q.y/fw.y,1.2)); e=max(e,.6*line(abs(q.y-.05)/fw.y,.6));
      float bays=max(2.,floor(wide/(.1+.03*h0)+.5)),bay=wide/bays,storey=.125; vec2 g=vec2(q.x/bay,(q.y-.085)/storey),id=floor(g),fr=g-id;
      float seen=smoothstep(4.,10.,min(bay/fw.x,storey/fw.y))*step(0.,g.y);
      bool stairs=(hit==0&&n.x>.5||hit==1&&n.z>.5)&&id.x>=1.&&id.x<=2.;
      vec2 dw=(abs(fr-.5)-vec2(.25,.3))*vec2(bay,storey)/fw; float wd=max(dw.x,dw.y),there=step(.12,hash(id+h0*9.));
      e=max(e,seen*there*(.62*line(abs(wd),.6)+.3*line(abs(fr.y-.5)*storey/fw.y,.4)*step(wd,0.)+.1*step(wd,0.)*step(.72,hash(id+4.))));
      if(stairs){
        // A fire escape: platforms with rails, and the steps between them.
        float u=(g.x-1.)/2.,v=fr.y,w2=2.*bay,up=mod(id.y,2.)<.5?u:1.-u;
        float pl=line(abs(v-.93)*storey/fw.y,1.),ra=line(abs(v-.62)*storey/fw.y,.5)+.6*line(abs(fract(u*9.)-.5)*w2/9./fw.x,.3)*step(.62,v)*step(v,.93);
        float sl=abs((v+.07-mix(.05,1.,clamp((up-.12)/.76,0.,1.)))*storey)/fw.y*.75,di2=line(sl,.8)*step(.12,up)*step(up,.88);
        e=max(e*.55,seen*max(pl,max(.7*ra,di2)));
      }
    }
    // Where drops strike: points on all that stands in the rain.
    float lod=exp2(floor(log2(max(fw.y,fw.x)*15.*K))); vec2 g=q/lod+vec2(0.,hash(vec2(floor(q.x/lod),h0))),id=floor(g); float r=length((g-id-.08-.84*vec2(hash(id+1.),hash(id+2.)))*lod/fw);
    e=max(e*(.62+.38*noise(q/lod*1.4)),line(r,.75*K)*smoothstep(.55,1.,hash(id+floor(uTime*5.+hash(id)*9.)*.37)));
  }
  // Legs, masts, wires.
  float zw=z; float ew=0.;
  for(int i=ZERO;i<${WIRES.length};i++){
    vec4 w=uWire[i]; vec2 d=w.zw-w.xy; float k=clamp(dot(p-w.xy,d)/dot(d,d),0.,1.),zi=1./mix(uWireZ[i].x,uWireZ[i].y,k); if(zi>z+.02) continue;
    float l=line(length(p-w.xy-d*k),.62*K); if(l>ew){ew=l;zw=zi;}
  }
  if(ew>e){e=ew;P=rd*zw;z=zw;}
  if(e+body>0.){vec2 g=heard(P); float fog=exp(-.085*z); c+=fog*(ember*(e*g.x*1.5+soft*g.x*.2+body*(g.x*.10+g.y*.14)*(.55+.9*noise(p/(26.*K))))+hot*e*(g.y*1.7+.13*min(g.x,1.25)*min(g.x,1.25)));}
  // The rain between: one sees it where a wave goes through.
  for(int l=ZERO;l<3;l++){
    float zl=l==0?.75:l==1?1.35:2.3; if(zl>z) continue;
    vec2 q=vec2(p.x+(p.y-uCam.y)*.07,p.y)/(vec2(13.,104.)*K/sqrt(zl)); float col=floor(q.x),h=hash(vec2(col,float(l)+2.)); q.y-=uTime*(3.4+1.6*h)+h*17.;
    float row=floor(q.y),k=hash(vec2(col+3.,row+float(l)*9.)); vec2 fr=vec2(q.x-col,q.y-row);
    float drop=smoothstep(.10*sqrt(zl)+.03,.0,abs(fr.x-.2-.6*k))*smoothstep(0.,.35,fr.y)*smoothstep(.62,.45,fr.y)*step(1.-.34-.4*uPour,hash(vec2(col+row*7.,float(l))));
    vec2 g=heard(rd*zl); c+=drop*(ember*(g.x*.42+uPour*.35)+hot*(g.y*.7+uPour*.12))*(1.2-.25*float(l));
  }
  // His rings, as they stand in the still.
  float d=length(rd-uEar.xyz)*uEar.w,t=ringOf(d),off=(t-floor(t+.5))*(${RING.b}+2.*${RING.c}*(t+uPhase))*uEnd.w,mine=smoothstep(uEnd.z+130.*K,uEnd.z,p.x);
  float grain=noise(p/(5.*K)),rl=smoothstep(3.6*K,2.*K,abs(off)-1.4*K*(grain-.5))*step(.5,t+uPhase)*smoothstep(uReach,uReach-.1,d);
  c+=mine*smoothstep(1.32,.5,d)*rl*mix(vec3(.62,.045,.045),vec3(1.,.62,.42),smoothstep(.25,.8,noise(p/(70.*K)+3.)))*(.5+.5*grain)*.8;
  c+=mine*vec3(.12,.006,.008)*exp(-max(off,-off*4.)*.02/K)*smoothstep(1.2,.4,d)*.4*smoothstep(uReach,uReach-.1,d);
  c+=vec3(.125,.004,.012)*exp(-max(uEnd.y-p.x,0.)/(150.*K))*(.6+.6*noise(p/(38.*K)))*(1.-uPhone)*(.35+.65*smoothstep(0.,2.,uReach));
  // One large quiet darkness for the texts.
  float low=smoothstep(uCalm.x,uCalm.y,p.y)*mix(smoothstep(uCalm.z*1.5,uCalm.z,p.x),1.,uPhone);
  c*=1.-(.74+.12*uPour)*low; c*=mix(.42,1.,smoothstep(-6.,46.,s.text));
  float di3=max(s.ink,0.)/K; c*=1.-(.5*exp(-di3/8.)+.34*exp(-di3*di3/900.));
  // The title stands in the same rain: drops burst on its upper edges, a wave runs round its rim.
  vec2 gi=heard(vec3(rd.xy,1.)); vec4 ink=logoAt(p); float above=smoothstep(2.,-2.,inkAt(p+vec2(0.,6.*K)))*(1.-ink.a),edge=smoothstep(3.4*K,0.,abs(s.ink));
  vec2 g=p/(5.*K),id=floor(g); float sp=line(length((g-id-.2-.6*vec2(hash(id+2.),hash(id+6.)))*5.*K),.75*K)*step(.55,hash(id+floor(uTime*7.+hash(id)*5.)*.31));
  c+=above*sp*mix(ember,hot,.6)*(.5+.8*min(gi.x+gi.y,1.4));
  vec3 lit_=vec3(.93,.885,.86)*(.9+.1*min(gi.x*1.4,1.))+edge*(ember*.34*min(gi.x,1.)+hot*.5*min(gi.y,1.));
  c=mix(c,min(lit_,vec3(1.04)),ink.a);
  float fade=max(smoothstep(uEnd.x,uEnd.y,p.x)*max(smoothstep(0.,46.*K,s.people),uPhone*smoothstep(uInk.y-30.,uInk.y+14.,p.y)),ink.a); fade*=mix(1.,max(smoothstep(uInk.y-110.,uInk.y-20.,p.y),ink.a),uPhone);
  float A=max(clamp(max(c.r,max(c.g,c.b))*1.5,0.,1.),ink.a);
  return vec4(c/max(A,1e-3),A*fade);
}`;
