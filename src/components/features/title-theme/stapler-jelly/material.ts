import { TABLE } from "./table";

/** Height of the jelly, units. */
export const HIGH = 1.25;
/** How far in front of it the desk ends. */
export const FRONT = 1.42;

/**
 * The next desk of the same office, seen from its front: light wood on top, slate below, the title painted on the front.
 * On it a block of yellow jelly: rays are bent into it, look for the stapler, lose their blue on the way and come out at the
 * back, where they find desk, room and still.
 */
export const MATERIAL = `${TABLE}
#define HIGH ${HIGH.toFixed(3)}
#define FRONT ${FRONT.toFixed(3)}
/** Towards the light: tubes on the ceiling, behind it on the right. */
#define LAMP normalize(vec3(.42,1.,-.55))

/** From the wobbling jelly back to the one that stands still. */
vec3 undo(vec3 p){
  p-=uPos; p.xy=mat2(uTilt.y,-uTilt.x,uTilt.x,uTilt.y)*p.xy;
  float y=clamp(p.y/(HIGH*uSway.w),-.1,1.2),f=y*y*(1.7-.7*y),g=sin(3.1416*min(y,1.));
  p.xz-=uSway.xy*f+uWave.xy*g;
  float a=uSway.z*y,c=cos(a),s=sin(a); p.xz=mat2(c,-s,s,c)*p.xz;
  p.y/=uSway.w; p.xz*=sqrt(uSway.w)*(1.+uWave.z*(g-.45));
  return p;
}
float jelly(vec3 w){
  vec3 p=undo(w); float up=p.y/HIGH,k=1.-.15*up;
  vec3 q=abs(vec3(p.x,p.y-HIGH*.5,p.z))-vec3(1.33*k,HIGH*.5,.88*k)+.17;
  // Round corners seen from above, a soft edge on top, a little wider where it stands.
  vec2 r=q.xz-.17+.60; q.x=length(max(r,0.))+min(max(r.x,r.y),0.)-.60+.17; q.y+=.03*dot(p.xz,p.xz);
  float d=length(max(q.xy,0.))+min(max(q.x,q.y),0.)-.17-.05*exp(-max(up,0.)*14.);
  vec3 e=p-uDent.xyz; float s=length(e*vec3(1.,1.25,1.))-uDent.w,h=max(.16-abs(d+s),0.)/.16;
  if(uDent.w>.01)d=max(d,-s)+h*h*.04;
  e=p-uPoke.xyz; d+=uPoke.w*exp(-dot(e,e)*6.);
  return d*.86;
}
vec3 jellyN(vec3 p){vec3 n=vec3(0.);for(int i=ZERO;i<4;i++){vec3 e=2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.;n+=e*jelly(p+e*.03);}return normalize(n);}

float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
/** An ordinary stapler, its long side turned to us: distance, and what it is of (0 black, 1 steel, 2 rubber). */
vec2 stapler(vec3 w){
  vec3 p=(w-uStap.xyz)*.93; p.xy=mat2(uStap2.y,-uStap2.x,uStap2.x,uStap2.y)*p.xy; p.xz=mat2(.940,-.342,.342,.940)*p.xz;
  float base=box(p-vec3(-.02,-.30,0.),vec3(.98,.035,.18+.02*p.x),.03);
  float foot=box(p-vec3(.72,-.24,0.),vec3(.22,.09,.14),.05);
  float anvil=box(p-vec3(-.80,-.255,0.),vec3(.10,.018,.10),.01);
  vec3 q=p-vec3(.80,-.10,0.); q.xy=mat2(.988,.156,-.156,.988)*q.xy;     // the arm stands open a little
  float mag=box(q-vec3(-.86,.005,0.),vec3(.86,.055,.095),.012);
  float along=clamp((q.x+1.80)/1.9,0.,1.);
  float top=box(q-vec3(-.80,.125,0.),vec3(.94,.075+.035*sin(along*2.6+.35),.145-.02*(1.-along)),.065);
  float steel=min(mag,anvil),black=min(top,foot);
  float d=min(min(steel,black),base);
  return vec2(d*.95,d==base||d==steel?1.:d==foot?2.:0.);
}

/** Wood, linear: long fine grain, a few pores. */
vec3 wood(vec2 p){
  float a=textureLod(uRelief,p*vec2(.055,.8)+.3,1.).r,b=textureLod(uRelief,p*vec2(.16,2.7)+.7,1.).r;
  vec3 c=mix(vec3(.47,.275,.066),vec3(.66,.42,.125),a*.75+.2*b);
  return c*(.86+.22*smoothstep(.25,.75,b));
}
/** The office behind, out of focus: his yellow door goes on, then the wall, darker and darker. */
vec3 room(vec2 p,float blur){
  float x=p.x-uStillAt.x,w=uStillAt.z;
  vec3 near=still(vec2(max(p.x,uStillAt.x+6.),clamp(p.y,uStillAt.y+4.,uStillAt.y+uStillAt.w-4.)),step(8.,blur)*blur);
  float door=.055*w,s=blur*.7+3.;
  vec3 wood_=still(vec2(uStillAt.x+.018*w,clamp(p.y,uStillAt.y+20.,uStillAt.y+uStillAt.w*.52)),26.);
  float dark=smoothstep(-.62*w,-.02*w,x);
  vec3 wall=vec3(.105,.108,.086)*(.25+.9*dark)*(1.-.35*smoothstep(0.,uStillAt.w*.5,p.y));
  // Blinds of the next window, a frame round it.
  float win=smoothstep(-.33*w-s,-.33*w+s,x)*smoothstep(-door-.05*w+s,-door-.05*w-s,x);
  float lamella=.55+.45*sin(p.y*.72); lamella=mix(lamella,.55,smoothstep(3.,16.,blur));
  wall=mix(wall,vec3(.30,.31,.25)*lamella*(.25+.75*dark*dark),win*.8);
  wall*=1.-.75*exp(-pow((x+.33*w)/(s*1.3),2.))-.75*exp(-pow((x+door+.05*w)/(s*1.3),2.));
  vec3 c=mix(wall,wood_*(.45+.55*smoothstep(-door,0.,x)),smoothstep(-door-s,-door+s,x));
  c*=1.-.8*exp(-pow((x+door)/(s*.9+2.),2.));
  return mix(c,near,smoothstep(-5.,5.,x));
}
/** All that is not jelly, along a ray: desk, its front with the title, the room. */
vec3 scene(vec3 o,vec3 d,float blur){
  float t=o.y/max(1e-4,-d.y); vec3 P=o+d*t;
  float tf=(FRONT-o.z)/min(-1e-4,d.z); vec3 F=o+d*tf;
  bool onTop=d.y<0.&&P.z<FRONT&&P.z>-uDesk.y&&P.x<uDesk.x,onFront=o.z>FRONT&&F.y<0.&&F.x<uDesk.x;
  vec3 back=o+d*max(0.,(o.z+5.)/max(.05,-d.z)); vec2 at=project(back);
  if(onFront)at=project(F);
  vec3 c=room(at,blur);
  if(uDesk.z<.5)return onTop?still(project(P),2.+blur*.3)*uDesk.w:c*uDesk.w;
  if(onTop){
    c=wood(P.xz);
    c*=mix(.20,.80,smoothstep(-3.6,1.6,P.x))*(1.+.25*smoothstep(.0,-1.8,P.z));
    // Shadow of the jelly: yellow light, brightest where it is gathered.
    vec2 l=LAMP.xz/LAMP.y,m=P.xz-uPos.xz+l*(uPos.y+HIGH*.45)-uSway.xy*.4;
    vec2 q=abs(m)-vec2(1.12,.72); float far_=length(max(q,0.))+min(max(q.x,q.y),0.),soft=.22+uPos.y*.35;
    float sh=smoothstep(soft,-soft,far_);
    c*=mix(vec3(1.),vec3(.58,.36,.02),sh*(1.-.4*min(1.,uPos.y)));
    vec2 n=m*3.1+uSway.xy*2.5; float web=abs(2.*noise(n+3.*noise(n*.7))-1.);
    c+=vec3(1.,.62,.035)*sh*(.12+.75*exp(-web*web*22.)*smoothstep(.0,-.4,far_))*(1.-.7*min(1.,uPos.y));
    c+=vec3(.22,.135,.008)*exp(-max(far_,0.)*3.2)*(1.-min(1.,uPos.y));
    q=abs(P.xz-uPos.xz)-vec2(1.30,.88)+.2; far_=length(max(q,0.))-.2;
    
    // A plain white plate, its rim a little higher.
    vec2 w=(P.xz-uPlate.xy)/vec2(1.86,1.24); float pl=length(w),aa=.012;
    if(pl<1.12){
      c*=1.-.65*smoothstep(1.12,1.0,length(w-vec2(-.03,.05)));
      float rim=smoothstep(.76,.80,pl),lip=exp(-pow((pl-.975)/.018,2.)),slope=rim*dot(normalize(w+1e-4),vec2(.55,-.85));
      vec3 pc=vec3(.80,.80,.77)*(.60+.34*slope+.10*lip)*mix(.62,1.,smoothstep(-1.6,1.2,w.x));
      pc*=mix(vec3(1.),vec3(.80,.52,.045),sh*(1.-.5*min(1.,uPos.y)));
      pc+=vec3(1.,.64,.035)*sh*(.10+.6*exp(-web*web*22.))*(1.-.7*min(1.,uPos.y))+vec3(.30,.185,.01)*exp(-max(far_+.2,0.)*2.4)*(1.-min(1.,uPos.y));
      pc*=1.-.78*exp(-max(far_,0.)*13.)*(1.-min(1.,uPos.y*4.));
      pc*=1.-.35*exp(-pow((pl-.78)/.03,2.));
      c=mix(c,pc,smoothstep(1.+aa,1.-aa,pl));
    }
    // A pencil lies there.
    vec2 r=mat2(.93,.37,-.37,.93)*(P.xz-uPen.xy)*1.3; r.y*=.62; float pe=abs(r.y),tip=smoothstep(-.80,-1.02,r.x);
    c*=1.-.6*smoothstep(.10,.03,abs(r.y-.05))*step(abs(r.x),.98);
    if(pe<.05*(1.-tip)&&r.x>-1.02&&r.x<1.02){
      float v=r.y/.05,side=.35+.75*smoothstep(.9,-.6,v)+.5*exp(-pow((v+.35)*5.,2.));
      c=(r.x<-.96?vec3(.03):r.x<-.80?vec3(.55,.36,.18):r.x>.90?vec3(.55,.13,.11):r.x>.78?vec3(.42,.40,.32):vec3(.62,.36,.015))*side*.8;
    }
  } else if(onFront){
    vec2 p=project(F); float down=-F.y;
    c=wood(vec2(F.x,F.y*.3+4.))*(.62-.2*step(.5,fract(down*21.)))*mix(.22,.85,smoothstep(-3.6,1.6,F.x))*smoothstep(.0,.012,down);
    vec3 slate=vec3(.0125,.0155,.023)*(1.+1.3*exp(-down*1.1))*mix(.3,1.,smoothstep(uDesk.x+.1,uDesk.x-1.1,F.x+down*.3))*(.85+.3*textureLod(uRelief,p/26.,0.).r);
    slate*=mix(.45,1.,smoothstep(.16,.40,down));
    // The jelly's light falls over the edge onto it.
    vec2 g=vec2(F.x-uPos.x+.25,(F.y-uPos.y*.9)*1.25); slate+=vec3(.16,.094,.004)*exp(-dot(g,g)*.55);
    c=mix(c,slate,smoothstep(.135,.15,down));
    vec4 l=textureLod(uLogo,(p-uInk.xy-vec2(0.,uHop.x))/uInk.zw,log2(max(1.,float(textureSize(uLogo,0).x)/(uInk.z*uView.z)))+uHop.y); vec2 u=(p-uInk.xy-vec2(0.,uHop.x))/uInk.zw;
    float on=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);
    c=mix(c,vec3(.93,.93,.90),l.a*on);
  }
  return c;
}
/** What its wet skin mirrors: the tubes of an office ceiling. */
vec3 ceiling(vec3 d){
  vec2 p=d.xz/max(.05,d.y)*2.1+vec2(.35,.9),g=abs(fract(p/vec2(3.6,2.4))-.5)*vec2(3.6,2.4);
  float on=smoothstep(1.35,.85,g.x)*smoothstep(.60,.20,g.y)*smoothstep(.12,.45,d.y);
  return mix(vec3(.10,.085,.04),vec3(.20,.21,.20),smoothstep(-.1,.3,d.y))+vec3(1.,1.02,.98)*1.9*on;
}

vec4 material(Surface s){
  vec3 o=eye(),d=ray(s.p),c=vec3(0.); float a=0.;
  float seam=1.-smoothstep(uEdge.x,uEdge.y,s.p.x);
  if(uDesk.z>.5){
    c=scene(o,d,7.);
    // Low on the right the still sinks into the shade of the desk, and so do the texts.
    float low=smoothstep(uInk.y+uInk.w*.6,uInk.y+uInk.w+90.,s.p.y);
    c*=mix(1.,mix(.025,1.,smoothstep(uEdge.w-10.,uEdge.y+110.,s.p.x)*step(uEdge.w-30.,s.p.x)+step(s.p.x,uEdge.w-30.)),low);
    c*=smoothstep(uSize.y+4.,uSize.y-70.,s.p.y)*.96+.04*step(s.p.y,uSize.y);
    a=seam;
  }
  // Only near the jelly is it looked for.
  vec3 m=uPos+vec3(uSway.x*.4,HIGH*.5,uSway.y*.4)-o; float t=dot(m,d),off=length(m-d*t);
  if(off<2.25){
    t=max(0.,t-2.3); float near=9.,h=1.;
    for(int i=ZERO;i<72;i++){h=jelly(o+d*t);near=min(near,h);if(h<.0008||t>16.)break;t+=h;}
    float px=1./(uTable.z*uView.z),cover=1.-smoothstep(.0008,px*1.5+.0008,near);
    if(cover>.003){
      vec3 p=o+d*t,n=jellyN(p),r=refract(d,n,.84),q=p-n*(.02+max(0.,h)); float u=.03,hit=0.,brush=9.; vec2 st=vec2(9.,0.);
      vec3 loc=undo(p); vec2 l3=loc.xy*2.6+loc.z*1.7,uneven=vec2(noise(l3+vec2(.35,0.))-noise(l3-vec2(.35,0.)),noise(l3+vec2(0.,.35))-noise(l3-vec2(0.,.35)));
      r=normalize(r+vec3(uneven,0.)*.05);
      for(int i=ZERO;i<72;i++){
        vec3 w=q+r*u; float inside_=-jelly(w); st=stapler(w);
        if(st.x<.004){hit=1.;break;} brush=min(brush,st.x);
        if(inside_<.001){u+=inside_;break;}
        u+=max(.004,min(st.x,inside_*1.05+.003));
      }
      vec3 e=q+r*u,g; u=max(u,.02); float way=u;
      if(hit>.5){
        vec3 k=vec3(0.); for(int i=ZERO;i<4;i++){vec3 z=2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.;k+=z*stapler(e+z*.008).x;} k=normalize(k);
        float lam=max(0.,dot(k,LAMP)),sky=.5+.5*k.y,rim=pow(1.-max(0.,-dot(k,r)),3.);
        float worn=smoothstep(.55,.8,textureLod(uRelief,e.xz*.6+e.y,1.).r);
        vec3 z=reflect(r,k); float win=smoothstep(.86,.95,dot(z,normalize(vec3(.1,.9,.35))));
        g=st.y<.5?vec3(.020,.021,.024)+vec3(.05)*worn:st.y<1.5?vec3(.42,.43,.44):vec3(.03);
        g=g*(.35+.5*sky+1.3*lam)*1.3+(st.y>.5&&st.y<1.5?vec3(1.):vec3(.32))*win*1.1+rim*.12;
      } else {
        vec3 k=jellyN(e),z=refract(r,-k,1.19);
        if(dot(z,z)<.01){z=reflect(r,-k);way+=1.;}
        // Before the title it is held up by nothing: straight through, so that the letters show in it.
        z=mix(z,r,smoothstep(FRONT*.6,FRONT,uPos.z)*smoothstep(-.3,-.8,k.y));
        g=scene(e+z*.01,normalize(z),9.);
        g*=1.-.75*smoothstep(.028,.0,brush);
        // On the desk below it lies the light it has gathered.
        g+=vec3(1.1,.72,.10)*smoothstep(.08,.0,e.y-uPos.y)*.30;
      }
      vec3 v=exp(-way*vec3(.02,.13,2.1));
      g*=v;
      // Light from behind lights the jelly itself up, most in its thick edges on the far side of the lamp.
      float deep=1.-exp(-way*1.25),glow=.62+.38*smoothstep(1.2,-1.3,loc.x*.6+loc.z*.5)+.30*smoothstep(HIGH*.7,.0,loc.y)-.18*smoothstep(.9,1.35,length(loc.xz));
      g=g*mix(.62,.95,smoothstep(FRONT*.6,FRONT,uPos.z))+vec3(1.02,.67,.026)*deep*glow*(hit>.5?.27:.80)*mix(1.,.42,smoothstep(FRONT*.6,FRONT,uPos.z));
      // Bubbles: each a bright and a dark side.
      for(int i=ZERO;i<16;i++){
        float f=float(i); vec3 b=vec3(hash(vec2(f,1.))-.5,hash(vec2(f,2.)),hash(vec2(f,3.))-.5)*vec3(2.1,1.02,1.4)+vec3(0.,.12,0.);
        float y=b.y/HIGH; b.xz+=uSway.xy*y*y+uWave.xy*sin(3.1416*y); b+=uPos-q; float along=dot(b,r),rad=.016+.034*hash(vec2(f,4.))*hash(vec2(f,5.)); vec3 x=b-r*along; float l=length(x)/rad;
        if(along>0.&&along<u&&l<1.)g=mix(g,g*(.55+.5*l)+vec3(1.,.72,.12)*exp(-along*.6)*(smoothstep(.72,.95,l)*.55+.9*smoothstep(.5,.2,length(x/rad-vec3(-.35,-.4,0.)))),.9*smoothstep(1.,.86,l));
      }
      float nv=max(0.,-dot(n,d)),fr=.03+.97*pow(1.-nv,5.); vec3 rr=reflect(d,normalize(n+vec3(uneven,0.).xzy*.035));
      vec3 mir=ceiling(rr);
      g=mix(g,mir,min(.42,fr)*step(h,.0016))+mir*.010;
      g+=vec3(1.,.98,.9)*pow(max(0.,dot(rr,LAMP)),220.)*1.5;
      g=mix(g,vec3(1.)-exp(-g*1.3),smoothstep(.6,1.4,max(g.r,g.g)));
      c=mix(c*a,g,cover)/max(1e-3,mix(a,1.,cover)); a=mix(a,1.,cover);
    }
  }
  if(uDesk.z<.5){
    // Without a desk of its own: only its shadow and light on what stands there in the still.
    vec3 P=o+d*(o.y/max(1e-4,-d.y)); vec2 q=abs(P.xz-uPos.xz+vec2(.2,-.25))-vec2(1.15,.75);
    float e=length(max(q,0.))+min(max(q.x,q.y),0.),sh=.7*exp(-max(e,0.)*5.)*(1.-min(1.,uPos.y))*(1.-a);
    c=mix(vec3(.16,.09,.004),c,a/max(1e-3,a+sh)); a+=sh;
    if(uHop.z>.5){vec4 l=logoAt(s.p-vec2(0.,uHop.x)); c=mix(c*(1.-0.*l.a),vec3(.93,.93,.90),l.a*(1.-.35*step(.99,a)*step(FRONT,uPos.z))); a=max(a,l.a);}
  }
  return vec4(c,a);
}`;
