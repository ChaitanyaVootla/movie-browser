/** One look at the violin through a real lens: every draw is one sample (other point of the lens, other point of the lamp); two dozen of them make the picture. */
import { TILE } from "../kit/surface/bake";
import { FRAG } from "../ring-mail/gl";

export const VIOLIN_HEAD = `${FRAG}
uniform vec3 uFrom, uRight, uUp, uAway; // our eye on the violin (mm), and the page's right, up, away there
uniform vec3 uEye;                       // the point of the page we look at, focal length (css px)
/** The still, carried on to the left by another piece of the same wall, darker and less sharp. */
vec3 wallAt(vec2 p){
  float x=uStillAt.x,w=uStillAt.z,near=smoothstep(x+w*.02,x+w*.2,p.x),soft=2.+22.*(1.-smoothstep(x-.35*w,x+.1*w,p.x));
  vec2 b=vec2(p.x+w*.64,p.y); b.x=mix(b.x,2.*x+w*1.28-b.x,step(b.x,x+w*.64));
  vec3 on=stillAt(p,.6),off=textureLod(uStill,clamp((b-uStillAt.xy)/uStillAt.zw,.01,.99),log2(max(1.,soft))).rgb*mix(.10,.62,smoothstep(x-.55*w,x+.12*w,p.x));
  return mix(off,on,near);
}
`;

export const BAKE_FRAG = `${VIOLIN_HEAD}
uniform vec2 uLens, uShift; // where on the lens (mm), where in the pixel (device px)
uniform vec3 uKey;          // towards the lamp
uniform float uFocus, uPx, uSeed;
uniform vec2 uTable;        // the table under it (32 mm lower): how far it goes to the right and away (mm)
vec4 rl(vec2 u,float lod){vec4 t=textureLod(uRelief,u,lod);return vec4((t.r*2.-1.)/1.3,t.gb*2.-1.,t.a);}
/** Millimetres to the edge of the top, positive on the wood. */
float rim(vec2 q){
  float y=q.y>0.?q.y*mix(.52,.80,smoothstep(-10.,80.,q.x)):-q.y,W=mix(84.,104.,smoothstep(-130.,72.,q.x)); vec2 p=vec2(q.x-clamp(q.x,-130.,72.),y);
  float l=length(p/vec2(54.,W))+1e-4,a=(1.-l)*length(p)/l,b=length(vec2(q.x+8.,y-101.))-46.,k=clamp(.5+.5*(b-a)/7.,0.,1.);
  return mix(b,a,k)-7.*k*(1.-k);
}
float arch(float d){float t=clamp(d/50.,0.,1.);return 13.*t*t*(3.-2.*t)-1.3*exp(-(d-7.)*(d-7.)/14.)-.35*pow(clamp(2.2-d,0.,3.),2.);}
/** Millimetres to the f-hole, negative in it. */
float fhole(vec2 q){
  vec2 p=vec2(q.x+4.,abs(q.y)-2.);
  float d=min(length(p-vec2(-28.5,23.5))-3.3,length(p-vec2(29.5,58.))-4.2);
  vec2 a=vec2(-27.,38.4),b=vec2(27.,43.6),v=p-a,w=b-a; float t=clamp(dot(v,w)/dot(w,w),0.,1.),bow=1.7*sin(t*6.283);
  d=min(d,length(v-w*t-vec2(0.,bow))-mix(1.6,3.5,sin(t*3.1416)));
  vec2 u=p-vec2(-27.,30.4); float r=length(u),k=clamp((atan(u.y,-u.x)+1.57)/3.1416,0.,1.); d=min(d,abs(r-8.)-mix(.9,1.8,k)+step(0.,u.x)*9.);
  u=p-vec2(27.,51.4); r=length(u); k=clamp((atan(-u.y,u.x)+1.57)/3.1416,0.,1.); d=min(d,abs(r-7.8)-mix(1.1,1.8,k)+step(u.x,0.)*9.);
  return min(d,max(abs(p.x)-1.5+abs(p.y-41.)*.18,abs(p.y-41.)-5.));
}
/** The bridge from the front: y across, z from its feet up; negative in the wood. */
float bridge(vec2 p){
  float y=abs(p.x),z=p.y,w=21.5-7.3*smoothstep(3.,8.5,z)+5.6*smoothstep(12.,17.5,z)-2.6*smoothstep(24.,34.,z);
  float d=max(max(y-w,z-34.6+p.x*p.x/74.),.4-z);
  d=max(d,(1.-length(vec2(p.x/12.,z/7.6)))*7.);
  d=max(d,3.7-length(vec2(y-15.4,z-12.6)));
  d=max(d,2.6-length(vec2(y-2.1,z-20.5))); d=max(d,1.9-length(vec2(y,z-17.2)));
  return max(d,1.25-length(vec2(y-9.6,z-22.8)));
}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uArea.w*uPx-gl_FragCoord.y)+uShift,p=px/uPx+uArea.xy,e=(p-uEye.xy)/uEye.z;
  vec3 aim=uFrom+(uAway+uRight*e.x-uUp*e.y)*uFocus,ro=uFrom+uRight*uLens.x+uUp*uLens.y,rd=normalize(aim-ro),L=uKey;
  float dice=hash(gl_FragCoord.xy+uSeed);
  // The top: a low hill; six steps find it, two more its slope.
  float z=6.,t=0.,d=0.,H=0.,Hx=0.,Hy=0.; vec3 P=ro;
  for(int i=ZERO;i<8;i++){
    if(i<6){t=(z-ro.z)/rd.z;P=ro+rd*t;}
    float g=rim(P.xy+(i==6?vec2(.8,0.):i==7?vec2(0.,.8):vec2(0.))),h=arch(g);
    if(i<5) z=mix(z,h,.92); else if(i==5){H=h;d=g;} else if(i==6) Hx=h; else Hy=h;
  }
  vec3 N=normalize(vec3(-(Hx-H)/.8,-(Hy-H)/.8,1.));
  float mm=t/(uEye.z*uPx),lod=log2(max(mm*${TILE}.,.01));
  bool wood=d>0.;
  vec2 q=P.xy;
  // What stands on it, for three rays: ours, the one to the lamp, the one the varnish throws back.
  vec4 near=vec4(1e4,0.,0.,0.); vec3 hitP=vec3(0.),hitN=vec3(0.,0.,1.); float shade=1.,back=0.,backAt=0.; int what=0;
  vec3 mirror=reflect(rd,N);
  for(int r=ZERO;r<3;r++){
    vec3 o=r==0?ro:P+N*.12,v=r==0?rd:r==1?L:mirror; float best=r==0&&wood?t:900.; int kind=0; vec3 n=vec3(0.,0.,1.);
    // Fingerboard and tailpiece.
    for(int k=ZERO;k<2;k++){
      float tilt=k==0?.034:-.13; vec3 c=k==0?vec3(-197.,0.,34.9):vec3(88.,0.,24.),b=k==0?vec3(140.,20.5,2.7):vec3(35.,18.-5.*step(o.x+v.x*30.,62.),2.4);
      vec3 oo=o-c; oo.z-=(o.x-c.x)*tilt; vec3 vv=v; vv.z-=v.x*tilt; vec3 m=1./(vv+vec3(1e-5)),nn=m*oo,kk=abs(m)*b,t1=-nn-kk,t2=-nn+kk;
      float a=max(max(t1.x,t1.y),t1.z),f=min(min(t2.x,t2.y),t2.z);
      if(a<f&&a>.01&&a<best){best=a;kind=1;n=-sign(vv)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz);float yy=(oo.y+vv.y*a)/b.y;if(n.z>.5)n=normalize(vec3(0.,yy*.42,1.));}
    }
    // The bridge: a thin board, cut into slices.
    float th=1.6;
    for(int k=ZERO;k<11;k++){
      float x=(k<2?-th:mix(-th,th,(float(k)-2.+dice)/9.))*sign(v.x),s=(x-o.x)/v.x; vec3 h=o+v*s; float zz=h.z-12.6;
      if(k==0) th=mix(2.4,.75,clamp(zz/34.,0.,1.));
      else if(s>.01&&s<best&&abs(h.y)<23.&&zz<36.&&zz>0.){float g=bridge(vec2(h.y,zz)); if(g<0.){best=s;kind=2;n=k<2?normalize(vec3(-sign(v.x),0.,.07)):normalize(vec3(-sign(v.x)*.15,h.y*.055,.75));}}
    }
    if(r==0){near.x=best;what=kind;hitP=o+v*best;hitN=n;} else if(r==1) shade=kind>0?0.:1.; else {back=float(kind);backAt=best;}
  }
  vec3 warm=vec3(1.,.83,.57),c; float isWood=0.;
  vec3 V=-rd;
  if(what==1){
    // Ebony, worn dull where fingers were.
    float w=rl(hitP.xy/46.,lod-5.).x; vec3 R=reflect(rd,hitN); float nv=max(0.,dot(hitN,V)),fr=.045+.6*pow(1.-nv,5.);
    c=vec3(.017,.0125,.0095)*(1.+w*.4+.35*noise(vec2(hitP.x*.05,hitP.y*3.)))*(.5+max(0.,dot(hitN,L)))+warm*pow(max(0.,dot(normalize(hitN+vec3(0.,.02*w,0.)),normalize(L+V))),26.)*.10+roomOf(vec3(dot(R,uRight),-dot(R,uUp),-dot(R,uAway)),5.)*fr*.38;
  } else if(what==2){
    float zz=hitP.z-12.6,fleck=smoothstep(.55,.9,noise(vec2(hitP.y*1.1,zz*4.2)))*step(.5,abs(hitN.x)),old=rl(hitP.yz/30.,lod-4.).x;
    float ao=smoothstep(-1.,9.,zz)*.55+.45,li=max(0.,dot(hitN,L));
    c=mix(vec3(.50,.33,.155),vec3(.30,.165,.065),clamp(.32+.4*old+.5*fleck,0.,1.));
    c=mix(c,vec3(.62,.56,.46),smoothstep(27.,35.,zz)*.45); c*=mix(.62,1.,smoothstep(-.35,.35,old+.25*noise(hitP.yz*.9)))*mix(.6,1.,smoothstep(0.,1.8,-bridge(vec2(hitP.y,zz))));
    c*=(.30*step(.5,abs(hitN.x))+.12+1.3*li*(.7+.3*noise(hitP.yz*.35)))*ao*warm*mix(.42,1.,max(step(.5,abs(hitN.x)),smoothstep(11.,14.,abs(hitP.y)))); c+=warm*pow(max(0.,dot(hitN,normalize(L+V))),24.)*.07;
  } else if(!wood){
    // Under it an old table, before the wall of his room.
    vec3 T=ro+rd*((-32.-ro.z)/min(rd.z,-.02)); float X=dot(T.xy,uRight.xy),Y=dot(T.xy,vec2(-uRight.y,uRight.x)),edge=rd.z<-.03?min(uTable.x-X,Y+uTable.y):-1.,out_=rim(T.xy),sun=smoothstep(3.,-9.,rim(T.xy+L.xy/L.z*32.));
    // The rib: the wall of maple between top and back, where we see it.
    float hit=0.,g0=0.,gx=0.; vec3 S=vec3(0.),at=S; for(int k=ZERO;k<13;k++){
      if(k<11) at=ro+rd*((-32.*(float(k)+dice*.8)/11.-ro.z)/min(rd.z,-.02)); else if(hit<.5) break; else at=S+(k==11?vec3(1.,0.,0.):vec3(0.,1.,0.));
      float g=rim(at.xy); if(k<11){if(hit<.5&&g>2.6){hit=1.;S=at;g0=g;}} else if(k==11) gx=g-g0; else {vec3 m=normalize(vec3(-gx,-(g-g0),0.)); hit=2.;
        float u=dot(S.xy,vec2(-m.y,m.x)),fl=sin(u*.62+2.*noise(vec2(u*.07,S.z*.05)))*.5+.5,nv=max(0.,dot(m,V)); vec3 R=reflect(rd,m); vec4 r2=rl(vec2(u,S.z)/50.,lod-5.6);
        c=mix(vec3(.17,.045,.012),vec3(.46,.17,.040),clamp(.25+.5*fl+.35*r2.x,0.,1.))*(vec3(.070,.066,.060)+warm*max(0.,dot(m,L))*.8+warm*.05*smoothstep(-32.,0.,S.z))*mix(.35,1.,smoothstep(0.,-7.,S.z))+roomOf(vec3(dot(R,uRight),-dot(R,uUp),-dot(R,uAway)),5.)*(.05+.7*pow(1.-nv,5.))*vec3(.9,.75,.5); c*=mix(.25,1.,smoothstep(-32.,-24.,S.z)); isWood=.5;}
    }
    if(hit<1.5)
    if(edge>0.){
      vec4 oak=rl(vec2(X*.0022,Y*.016)+.3,3.),wear=rl(T.xy/150.,2.); float open=smoothstep(-6.,60.,-out_),nv=max(0.,-rd.z),slit=smoothstep(.0,1.2,abs(fract(Y/74.+.31)-.5)*74.);
      c=mix(vec3(.040,.027,.017),vec3(.120,.082,.050),clamp(.45+.5*oak.x+.35*wear.x,0.,1.))*mix(.35,1.,slit)*(vec3(.10,.11,.09)*open+warm*L.z*.62*sun);
      c+=vec3(.105,.110,.085)*pow(1.-nv,2.5)*open*(.55+.45*wear.x)*.8; c*=1.+1.4*smoothstep(3.,.4,edge); c*=smoothstep(0.,.5,edge); isWood=.5;
    } else c=wallAt(p);
  } else {
    // The f-hole has the thickness of the board: a ray that goes in comes out on its side or ends in the dark.
    float g0=9.,side=0.,in_=0.,deep=0.;
    for(int k=ZERO;k<7;k++){float s=float(k)*.62;vec2 a=q+rd.xy/abs(rd.z)*s;float g=abs(abs(a.y)-41.)<24.&&abs(a.x+4.)<44.?fhole(a):9.;if(k==0){g0=g;in_=step(g,0.);}else if(in_>.5&&side<.5&&g>0.){side=1.;deep=s;}}
    float wob=noise(vec2(q.y*.05,q.x*.018))*7.+noise(q*vec2(.05,.17))*2.6,fl=sin((q.x+wob)*.60)*.62+sin((q.x*1.33+wob*1.8)*.37+2.)*.38;
    fl*=.45+.75*noise(q*.021+4.);
    vec4 big=rl(q/210.,lod-7.7),mid=rl(q/62.+.37,lod-5.95),fine=rl(q/17.+.11,lod-4.1),scr=rl(q*vec2(.0035,.062)+.2,lod-3.5);
    // Fibres rise and dip: the stripes change sides with light and eye.
    vec3 F=normalize(vec3(1.,.12*fl,.34*fl)); float th=dot(F,L)*.55+dot(F,V); float silk=exp(-pow(th-.18,2.)*7.);
    float yr=q.y+.8*noise(q*vec2(.03,.2)),years=.5+.5*sin(yr*3.4+2.*sin(yr*.41)),grain=mix(1.,.80+.24*years*years,smoothstep(.5,.12,mm))*(.90+.2*noise(vec2(q.x*.35,q.y*5.)));
    float worn=smoothstep(.12,.62,big.x*.7+mid.x*.38+.5*smoothstep(9.,1.,d)+.42*smoothstep(34.,12.,length((q-vec2(-14.,34.))*vec2(.6,1.))));
    vec3 body=mix(vec3(.205,.052,.012),vec3(.60,.235,.052),clamp(.34+.30*fl+.32*mid.x+.2*big.x,0.,1.));
    body=mix(body,vec3(.56,.335,.145),worn*.62)*grain;
    float plate=mix(1.,smoothstep(.0,.55,fine.w),(1.-worn)*smoothstep(.5,.1,mm)*(.35+.65*smoothstep(-.2,.5,mid.x)));
    body*=mix(.5,1.,plate);
    body*=1.-.55*smoothstep(.42,.75,scr.x)*(1.-worn);
    // Purfling: black, light, black; the channel before it.
    float pf=abs(d-4.4),aa=mm*.8+.05; body=mix(body,vec3(.02,.012,.008),smoothstep(.62+aa,.62-aa,pf)*smoothstep(.16-aa,.16+aa,pf));
    body=mix(body,vec3(.05,.02,.008),.6*smoothstep(2.6,0.,d));
    // The saddle, where the gut goes over the edge.
    body=mix(body,vec3(.018,.014,.011),smoothstep(15.6,15.,abs(q.y))*smoothstep(118.4,119.,q.x));
    // Rosin lies white under the strings before the bridge.
    float ros=smoothstep(25.,8.,abs(q.y))*smoothstep(-64.,-12.,q.x)*step(q.x,-1.)*(.45+.6*noise(q*.32)+.5*fine.x);
    body=mix(body,vec3(.62,.57,.48),clamp(ros,0.,1.)*.42);
    vec3 n=normalize(N+vec3(mid.yz*.030+fine.yz*.028*(1.-worn),0.));
    float li=max(0.,dot(n,L))*shade,rough=clamp(worn*.7+ros*.6,0.,.85),nv=max(0.,dot(n,V)),fr=(.04+.8*pow(1.-nv,5.))*(1.-rough);
    vec3 R=reflect(rd,n),room=roomOf(vec3(dot(R,uRight),-dot(R,uUp),-dot(R,uAway)),4.5+rough*2.)*vec3(1.75,1.35,.88);
    room=mix(room,back>1.5?vec3(.20,.12,.055):vec3(.006),step(.5,back)*smoothstep(60.,14.,backAt)*.92);
    c=body*(vec3(.075,.07,.066)*(.5+.5*N.z)+warm*li*(.62+1.25*silk))+room*fr+warm*shade*(1.-rough)*(pow(max(0.,dot(n,normalize(L+V))),140.)*.75+pow(max(0.,dot(n,normalize(L+V))),16.)*.022);
    // Dark where the feet stand.
    c*=1.-.6*exp(-length(vec2(q.x,max(0.,abs(abs(q.y)-16.5)-5.)))*.42);
    if(g0<9.){
      vec3 cut=mix(vec3(.30,.165,.07),vec3(.05,.022,.01),smoothstep(0.,3.8,deep))*(.10+.75*shade*max(0.,dot(normalize(vec3(.3,.8,.2)),L)+.35))*warm;
      vec3 dark=vec3(.0035,.0022,.0014)+vec3(.030,.012,.004)*smoothstep(26.,0.,length(q-vec2(6.,30.)));
      c=mix(c,mix(dark,cut,side),in_); c*=mix(.45,1.,smoothstep(0.,1.1,abs(g0)+in_*4.)); c+=warm*.045*(1.-in_)*exp(-pow((g0-.8)*2.2,2.))*shade*(.3+noise(q*.6));
    }
    isWood=1.-in_;
  }
  // 1 = its wood, a half = another solid thing, 0 = the room.
  outColor=vec4(min(c,vec3(6.)),what>0?max(isWood,.5):isWood);
}`;
