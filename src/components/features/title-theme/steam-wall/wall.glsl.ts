/**
 * The picture's wall goes on towards us. Along the wall runs `u` (px at the join, growing to the left),
 * down it the courses `bv` (0 at the crest). Steam is one density with several sources, lit like the smoke in the still.
 */
export const WALL_MATERIAL = `
float crest(float d){float n=max(d,0.);return uTop.y-uTop.z*d-uTop.w*n*n;}
float along(float d,out float g){
  float D=uAcross.w,z=max(d,0.)/D; g=(uAcross.x+2.*uAcross.y*z+3.*uAcross.z*z*z)/D;
  return d<0.?uAcross.x*d/D:D*z*(uAcross.x+uAcross.y*z+uAcross.z*z*z)/D;
}
float jit(float i,float j){return (hash(vec2(i,j)+3.)-.5)*.44;}
float shift(float j){return .5*mod(j,2.)+hash(vec2(j,9.))*.34;}
/** Where the crack runs in course j: always down a joint, so it goes in steps like real masonry. */
float crackAt(float j){
  float t=uCrack.x/uWall.w+6.*(noise(vec2(j*.105,uCrack.x*.013))-noise(vec2(uCrack.y*.105,uCrack.x*.013)))+shift(j),i=floor(t+.5);
  return (i+jit(i,j)-shift(j))*uWall.w;
}
float level(float u,float a,float b,float dy,float g){return length(vec2(max(0.,abs(u-(a+b)*.5)-abs(a-b)*.5)/g,dy));}
vec3 heatOf(float h){h=max(h,0.);return vec3(2.2*h,.95*h*sqrt(h),.42*h*h);}
void lay(inout vec4 o,vec3 c,float a){o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
/** Smoke that swells in round heads: how thick (x, 0..1) and its slope (yz). The small heads rise faster than the big ones. */
vec3 smokeAt(vec2 p){
  float v=0.,w=.56,lean=1.; vec2 g=vec2(0); p/=uSmoke;
  for(int o=ZERO;o<3;o++){
    vec2 b=floor(p),sl=vec2(0); float sum=1e-4,of=float(o)*19.;
    for(int m=ZERO;m<9;m++){
      vec2 c=b+vec2(m%3-1,m/3-1),to=p-c-.5-.8*(vec2(hash(c+of),hash(c+of+57.))-.5); float e=exp(-4.5*dot(to,to)); sum+=e; sl+=e*to;
    }
    v+=w*clamp(1.+log(sum)*.6,0.,1.2); g-=lean*2.*sl/sum; p=p*2.3+vec2(3.7,uTime*.42); w*=.5; lean*=.5;
  }
  return vec3(v,g);
}
vec4 material(Surface s){
  vec2 p=s.p-uShake; float d=uTop.x-p.x,g,u=along(d,g),top=crest(d),H=uWall.x-top,k=H/uWall.y;
  float bv=(p.y-top)/H*uWall.z,rowPx=H/uWall.z; vec2 flat0=vec2(u,bv/uWall.z*uWall.y);
  vec4 wide=relief(flat0+17.,620.),soot=relief(flat0*vec2(1.,.22)+300.,300.),grit=relief(flat0*1.7+71.,110.);
  vec3 sm=smokeAt(s.p+vec2(uTime*7.,uTime*52.)); float cx=clamp((sm.x-.62)*3.,-1.,1.); vec3 sn=normalOf(sm.yz*.95);
  float mirrored=s.p.x<uSky.x?2.*uSky.x-s.p.x:s.p.x; vec3 sky=still(vec2(mirrored,s.p.y*uSky.z+uSky.y),1.5),haze=still(vec2(mirrored,s.p.y),60.);
  // One block, or a stone of the ribs that run up the wall.
  float ru=u/uRib.x+uRib.y,a=(fract(ru)-.5)*uRib.x,rib=step(abs(a),uRib.z),post=step(abs(a),uRib.z*1.3);
  float j=floor(bv),bu=u/uWall.w+shift(j),i=floor(bu);
  if(bu<i+jit(i,j)) i-=1.; else if(bu>i+1.+jit(i+1.,j)) i+=1.;
  float left=i+jit(i,j),right=i+1.+jit(i+1.,j); vec2 halfPx=vec2((right-left)*.5*uWall.w/g,rowPx*.5),q=vec2((bu-(left+right)*.5)*uWall.w/g,(fract(bv)-.5)*rowPx);
  vec2 id=vec2(i,j);
  if(rib>.5){float j2=floor(bv/1.6);id=vec2(floor(ru)+500.,j2);halfPx=vec2(uRib.z/g,rowPx*.8);q=vec2(a/g,(fract(bv/1.6)-.5)*rowPx*1.6);}
  float h=hash(id+5.),h2=hash(id+77.);
  // What hits it from the other side pushes whole blocks out.
  vec2 c0=s.p-vec2(-q.x,q.y); vec2 bd=(c0-uBulge.xy)/uBulge.z; float dome=uBulge.w*pow(max(0.,1.-dot(bd,bd)),1.5);
  float hand=max(0.,-fieldAt(c0).x)*.1,loose=clamp(dome*1.1+hand,0.,1.2);
  float e=length(max(abs(q)-halfPx+2.2*k,0.))-2.2*k+(.5+1.1*loose)*k+grit.x*1.1*k+wide.x*.5;
  float stoneIn=smoothstep(.7,-.7,e);
  vec4 t1=relief(flat0*1.35+vec2(h,h2)*700.,170.);
  vec2 out1=normalize(max(abs(q)-halfPx+3.2*k,.001))*sign(q);
  vec2 sl=vec2(h-.5,h2-.5)*vec2(.2,.16)*(1.+6.*loose)+t1.yz*3.6+wide.yz*9.+grit.yz*1.3-out1*(.75+loose)*smoothstep(-1.5*k,.1*k,e);
  sl.x=-sl.x;                                                        // u counts to the left
  sl+=-bd*1.9*dome-vec2(uRib.z*.0)+rib*vec2(.5*smoothstep(-uRib.z,uRib.z,a)-.1,0.);
  vec3 n=normalOf(sl);
  float under=max(0.,(p.y-top)/k),cap=smoothstep(uCap+1.,uCap-1.,under);
  vec3 stone=mix(vec3(.05,.03,.019),vec3(.31,.2,.125),clamp(.42+.24*(h-.5)+.42*t1.x+.42*wide.x+.14*grit.x,0.,1.));
  stone*=1.-.62*smoothstep(-.1,.65,soot.x+.35*wide.x); stone=mix(stone,vec3(.3,.22,.16)*(.7+.3*t1.x),.55*min(hand,1.)); stone*=1.+.25*rib+.35*cap;
  // Fire far to the right rakes over it; what burns behind it spills over the crest.
  stone*=mix(1.,.34,smoothstep(70.,330.,under)*(1.-uFlat));
  float side=max(0.,dot(n,normalize(vec3(.82,-.3,.42)))),down=max(0.,dot(n,normalize(vec3(.1,-.75,.55))));
  float shadow=mix(.3,1.,clamp(1.-(1.-smoothstep(uRib.z,uRib.z*3.1,a))*step(uRib.z,a),0.,1.))*mix(.42,1.,smoothstep(uCap,uCap*2.1,under)+cap);
  float near1=exp(-under/(uFlat>.5?70.:105.));
  vec3 c=stone*(vec3(1.,.56,.27)*side*side*(1.5+1.9*near1)*shadow+vec3(1.,.62,.26)*down*near1*(1.3+1.6*uGlow)+vec3(.045,.034,.032));
  float joint=1.-stoneIn; vec2 wv=s.p-uWave.xy; float ring=uWave.w*exp(-pow((length(wv)-uWave.z)/46.,2.));
  float blown=uBlow.w*smoothstep(uBlow.z,uBlow.z-190.,length(s.p-uBlow.xy)+cx*70.);
  float calm=mix(.35,1.,smoothstep(2.,46.,s.ink))*mix(.22,1.,smoothstep(0.,70.,s.text));
  c*=mix(mix(.4,.12,min(loose*2.+h*.6,1.)),1.,stoneIn); c+=heatOf((ring*.75+blown*1.1+loose*.72+uHot*.36)*mix(calm,1.,uVeil))*joint;
  c+=stone*heatOf(blown*.8+ring*.35+dome*.3)*exp(e/(6.*k))*1.2;
  // The crack in steps, white hot inside.
  float x0=crackAt(j),rows=abs(j-uCrack.y),wideC=uCrack.w*smoothstep(uCrack.z,uCrack.z-9.,rows)*(2.7*k)*(.25+1.4*h);
  float cd=min(abs(u-x0)/g,min(level(u,x0,crackAt(j-1.),fract(bv)*rowPx,g),level(u,x0,crackAt(j+1.),(1.-fract(bv))*rowPx,g)));
  float gap=smoothstep(.8,-.8,cd-wideC+grit.x*1.4)*step(.05,wideC),near2=step(.05,wideC)*uCrack.w*exp(-cd/(15.*k));
  float mineWall=smoothstep(uJoin.y,uJoin.x,s.p.x+wide.x*26.);
  // Where the wall ends the picture's own burning sky begins.
  float edge=p.y-top+post*10.*k+(t1.x*1.5+wide.x*1.5)*k,wall=clamp(edge+.5,0.,1.);
  c+=vec3(1.,.6,.2)*(.5+1.3*uGlow)*exp(-max(edge,0.)/(1.7*k))*(.6+.5*t1.x);
  float steamBack=smoothstep(.0,.9,cx+.35*uGlow-.1);
  vec3 lightS=mix(vec3(.17,.06,.022),vec3(1.05,.55,.24),pow(max(0.,dot(sn,normalize(vec3(.55,.55,.6)))),1.5));
  vec3 pic=sky; sky*=1.+.9*uGlow; sky=mix(sky,lightS*(.75+.9*uGlow),steamBack*.6);
  // At its foot stands the picture's own smoke and town, and right of the join the picture itself, not yet faded.
  float inside1=smoothstep(uSky.x,uSky.x+110.,s.p.x)*(1.-uFlat),low=smoothstep(.5,.7,(s.p.y-uSky.w)/uStillH+cx*.03)*inside1;
  vec4 o=vec4(0.); lay(o,mix(mix(sky,c,wall),mix(sky,pic,wall),max(low,1.-mineWall)),max(mineWall*mix(1.,wall,uFlat),smoothstep(uJoin.y+170.,uJoin.y+20.,s.p.x+cx*30.)*inside1));
  c=c*near2; lay(o,heatOf(.5*near2)*calm+c,near2*.55*wall*(.4+.6*calm)); lay(o,heatOf(mix(1.5,.62,smoothstep(0.,max(wideC,.1),cd)))*mix(.45,1.,calm),gap*wall);
  // Letters of iron, let into the wall: they shake with it.
  vec4 logo=logoAt(p); float ink=inkAt(p-vec2(-2.,3.)),al=smoothstep(.1,.85,logo.a);
  lay(o,vec3(0.),(1.-al)*.72*smoothstep(15.,-1.,ink)*max(mineWall,.35));
  vec3 metal=logo.rgb/max(logo.a,.3); lay(o,metal*(1.1+.25*grit.x)+metal*vec3(1.,.5,.2)*(blown*.9+.25*uGlow),al);
  // Dust runs down out of the joints with every step.
  float dust=0.;
  for(int m=ZERO;m<6;m++){
    vec4 v=uDust[m]; if(v.w<=0.) continue; vec2 r=s.p-v.xy; float fall=430.*v.z*v.z+190.*v.z,w=(7.+27.*v.z)*(.6+.6*k);
    float body=exp(-r.x*r.x/(w*w))*smoothstep(-6.,30.+90.*v.z,r.y-150.*v.z*v.z+24.*noise(vec2(r.x*.3,v.x)))*smoothstep(fall+50.,fall-60.,r.y+cx*30.);
    dust+=body*v.w*(1.-v.z)*smoothstep(-.6,.5,noise(vec2(r.x*.16,r.y*.02-v.z*7.))-.35+cx*.5);
  }
  // Steam: out of what the hand, the blows and the crack have opened, and in the end out of every joint.
  float up=0.; for(int m=ZERO;m<4;m++){float y=float(m); up+=max(0.,-fieldAt(s.p+vec2(cx*(5.+y*9.),8.+y*26.)).x)*.1*(1.-.2*y);}
  float mist=uMist*smoothstep(uSize.y*.56,uSize.y*.93,s.p.y+cx*46.)*(1.-inside1)*.8;
  float dens=min(up,1.5)*.62+near2*.75+ring*.6+dome*.35*smoothstep(.2,.9,1.-length(bd))+blown*1.75+mist;
  float puff=dens>0.?smoothstep(.1,.85,dens*(1.05+1.1*cx)):0.;
  puff*=mix(mix(.12,1.,smoothstep(0.,40.,s.ink))*mix(.2,1.,smoothstep(0.,60.,s.text)),.97,uVeil);
  float broad=noise(s.p/(uSmoke*2.1)+vec2(3.,uTime*.16)),ls=max(0.,dot(sn,normalize(vec3(.8,-.42,.2)))),bs=max(0.,dot(sn,normalize(vec3(-.1,.8,.5))));
  float ls4=ls*ls*ls*ls; vec3 steam=vec3(.135,.062,.046)+vec3(.95,.5,.3)*ls*ls*.62+vec3(1.,.88,.74)*ls4*(.6+1.1*min(blown+ring+up,1.))+vec3(1.,.36,.1)*bs*bs*(.1+.4*blown+.6*near2);
  steam*=.5+1.05*broad;
  steam*=mix(.7,1.2,clamp(s.p.x/uEnd,0.,1.));
  steam=mix(steam,haze*(.45+1.1*ls*ls),mist/max(dens,.01)*.85);
  lay(o,vec3(.5,.3,.17)*(.4+.9*ls),clamp(dust*1.7,0.,.68)*mix(.3,1.,smoothstep(0.,40.,min(s.ink,s.text))));
  lay(o,steam,puff*mix(.93,.985,uVeil));
  vec3 r=o.rgb/max(o.a,.001);  r*=mix(1.,mix(.3,1.,smoothstep(-6.,84.,s.text)),mineWall)*mix(1.,mix(.52,1.,smoothstep(0.,70.,s.ink)),(1.-al)*mineWall*(1.-uVeil));
  float foot=smoothstep(uSize.y,uSize.y-105.,s.p.y); r*=foot*foot;
  float clear=smoothstep(2.,30.,s.people)*smoothstep(1.,1.9,length((s.p-uGiant.xy)/uGiant.z));
  clear*=mix(1.,smoothstep(-70.,25.,p.y-top)*smoothstep(uLow+50.,uLow-90.,s.p.y),step(uLow,uSize.y)); clear*=max(mineWall,smoothstep(uEnd-70.,uEnd-230.,s.p.x-cx*60.)); clear*=mix(1.,smoothstep(-52.,-12.,p.y-top),uFlat); clear=max(clear,max(al,uFlat*wall));
  return vec4(r,o.a*clear);
}`;
