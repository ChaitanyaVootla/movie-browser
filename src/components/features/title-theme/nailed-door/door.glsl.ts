/** A plank wall, a plank door in it that turns about its left edge in real perspective, the blizzard behind, boards nailed across. */
export const DOOR_MATERIAL = `
/** The kit's hash at four, and its smooth noise 0..1 at one point: the same numbers with a quarter of the code, so that the page opens faster. */
vec4 hash4(vec4 x,vec4 y){vec4 a=fract(x*.1031),b=fract(y*.1031),d=a*(b+33.33)+b*(a+33.33)+a*(a+33.33);return fract((a+b+2.*d)*(a+d));}
float grit(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 h=hash4(i.x+vec4(0.,1.,0.,1.),i.y+vec4(0.,0.,1.,1.));vec2 m=mix(h.xz,h.yw,f.x);return mix(m.x,m.y,f.y);}
/** Old rough-sawn wood; g.x along the grain, g.y across from the plank's middle (css px). x tone 0..1, y slope across, z slope along, w how dark (splits, knots). */
vec4 plank(vec2 g,float seed,float wide){
  vec2 o=vec2(seed*913.7,seed*377.3);
  // One knot in most planks: the grain flows round it.
  vec2 k=g-vec2((hash(vec2(seed,3.7))*2.-.6)*260.,(hash(vec2(seed,8.1))-.5)*wide*.5); k.x-=floor(k.x/540.+.5)*540.;
  float kr=wide*(.08+.07*hash(vec2(seed,5.3))),kd=length(k*vec2(.42,1.)),in_=exp(-kd*kd/(kr*kr*7.));
  vec4 a=relief(vec2(g.x*.06,g.y*.8)+o,310.),b=relief(vec2(g.x*.11,g.y*1.25)+o.yx,88.),c=relief(g*vec2(.55,.9)+o,190.);
  float bent=g.y+a.x*17.+b.x*1.6+sign(k.y)*in_*kr*2.2*(1.-in_*.5);
  // Every other plank was cut through the heart: long arches.
  float ax=(g.x-(hash(vec2(seed,6.6))-.3)*420.)/wide,arch=step(.5,hash(vec2(seed,2.2)));
  float ring=mix(mix(bent/6.4,(abs(bent)*1.15+ax*ax*wide*.045)/6.4,arch),kd/4.6+b.x*.9+a.x,smoothstep(.45,.8,in_)),f=fract(ring),late=smoothstep(.1,.88,f)*(1.-smoothstep(.92,1.,f));
  late=mix(.35,late,smoothstep(1.1,.3,fwidth(ring))*(.4+.6*smoothstep(-.4,.4,c.x)));
  float fibre=grit(vec2(g.x*.03,g.y*1.9)+o)*.6+grit(vec2(g.x*.09,g.y*3.4)+o)*.4;
  // The saw went across it.
  float saw=sin((g.x+g.y*.22+c.x*16.)*.71)*smoothstep(.0,.6,c.x);
  // It has dried for years: long splits along the grain, open in the middle, with a lip that catches the light, and short fine ones.
  float split=0.,lip=0.;
  vec4 cracks=hash4(vec4(seed*7.),vec4(1.3,2.3,3.3,4.3));
  for(int i=ZERO;i<3;i++){
    float h=cracks[i],x=g.x-(h*2.2-.7)*300.; x-=floor(x/620.+.5)*620.;
    float half_=(1.9-.45*float(i))*smoothstep(70.+90.*h,0.,abs(x)),d=bent-(fract(h*17.)-.5)*wide*.8+b.x*1.5;
    split=max(split,smoothstep(half_+.35,half_-.35,abs(d))*step(.12,half_)); lip+=smoothstep(3.6,.4,abs(d-half_-1.))*smoothstep(.3,1.2,half_)-smoothstep(3.6,.4,abs(d+half_+1.))*smoothstep(.3,1.2,half_);
  }
  float fine=smoothstep(.76,.86,grit(vec2(g.x*.021,bent*.95)+o.yx));
  float knot=smoothstep(kr*1.05,kr*.6,kd),star=knot*smoothstep(.12,.0,abs(sin(atan(k.y,k.x*.42)*2.5+seed*9.))-.02)*smoothstep(0.,kr*.5,kd);
  float tone=.5+.42*(fibre-.5)*2.-.36*late+.36*b.x+.5*c.x+.05*saw+.12*lip;
  return vec4(clamp(tone,0.,1.),b.z*5.+(late-.4)*.6+(fibre-.5)*1.25-lip*.75,saw*.1+c.y*5.,clamp(.94*split+.55*fine+.55*knot+.4*star,0.,1.));
}
/** Rough 0..1 from the baked relief; p in cells. For loops, where grit() costs a long compile. */
float rough(vec2 p){return clamp((textureLod(uRelief,p*.13,0.).r-.5)*1.5+.5,0.,1.);}
/** Snow in the wind: one layer of flakes, \`big\` css px a cell. */
float flakes(vec2 p,float big,float quick,float seed){
  float w=uWind.y,s=1.+w*3.2; vec2 dir=normalize(vec2(-1.,.34+.1*seed)),q=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)));
  q.x-=uWind.x*quick; q.y+=sin(q.x*.011+seed*9.)*9.;
  vec2 cell=vec2(big*1.5,big),id=floor(q/cell),f=(q/cell-id-.5)*cell; vec4 n=seed*vec4(57.,91.,13.,0.)+vec4(0.,7.,3.,0.),hs=hash4(id.x+n,id.y+n); float h=hs.x,h2=hs.y;
  f-=(vec2(h,h2)-.5)*cell*vec2(.4,.55); float r=big*(.022+.05*h2*h2);
  float d=length(vec2(f.x/s,f.y))/r; return smoothstep(1.25,.6,d)*step(.42,hs.z)/mix(1.,1.7,w);
}
/** All the snow in the air at one point: four depths out there, two in the room. One loop: it opens much faster than six calls. x cell size, y speed, z seed, w weight. */
const mat4 FAR=mat4(9.,.55,4.,.34, 17.,.8,1.,.55, 34.,1.15,2.,.85, 78.,1.7,3.,.7),NEAR=mat4(40.,1.2,5.,.75, 86.,1.7,6.,.9, 40.,1.,0.,0., 40.,1.,0.,0.);
float snowAt(vec2 p,float out_){
  float f=0.;
  for(int i=ZERO;i<4;i++){vec4 a=out_>.5?FAR[i]:NEAR[i]; f+=a.w>0.?flakes(p+a.z*37.,a.x,a.y,a.z)*a.w:0.;}
  return f;
}
/** The blizzard over the painted forest: veils that drift (v, v2) and flakes f. Colour and how much it covers. */
vec4 storm(float y,float v,float v2,float f){
  float veil=clamp(.5+.6*v+.35*v2,0.,1.);
  // Thick over the ground, where the wind lifts it.
  float a=clamp(.06+(.3+.34*uWind.y)*veil*veil+.42*smoothstep(.3,.95,veil+.25*v2)*exp(-pow((y-.68)/.15,2.))*(.5+uWind.y),0.,.86);
  vec3 c=mix(vec3(.4,.56,.86),vec3(.66,.79,1.),veil);
  float A=1.-(1.-a)*(1.-min(1.,f)); return vec4(mix(c,vec3(.86,.93,1.),min(1.,f)/max(A,.01)),A);
}
/** An iron nail's head: slope and how much of it. */
vec3 nail(vec2 v,float r){float d=length(v);return vec3(v/r*.9*step(d,r),smoothstep(r+.5,r-.5,d));}

vec4 material(Surface s){
  vec2 p=s.p+uShake; float X0=uDoor.x,X1=uDoor.y,Y0=uDoor.z,th=uDoor.w,W=X1-X0,S=uWood.w,sn=sin(th),cs=cos(th);
  // The door's inner side under this point: u from the hinge, v down.
  vec2 r=p-uEye.xy; float u=(p.x-X0)/max(.02,cs+r.x*sn/uEye.z),z=u*sn,near=1.-z/uEye.z,v=uEye.y+r.y*near;
  float onDoor=step(0.,u)*step(u,W)*step(Y0,v)*step(.02,near)*step(.02,cs+r.x*sn/uEye.z);
  // Its thick edge.
  float w=(r.x*(1.-W*sn/uEye.z)-(X0+W*cs-uEye.x))/(sn-r.x*cs/uEye.z),ve=uEye.y+r.y*(1.-(W*sn-w*cs)/uEye.z);
  float T=20.*S,onEdge=step(0.,w)*step(w,T)*step(Y0,ve)*(1.-onDoor)*step(.02,sn);
  float hole=step(X0,p.x)*step(p.x,X1)*step(Y0,p.y);
  float open=clamp((X1-uWood.x)/(60.*S),0.,1.); // how far it stands open, 1 = a hand's width
  // Which wood is it? Jamb and lintel, wall, door, its edge, a board.
  float J=36.*S,jamb=(1.-hole)*step(X0-J,p.x)*step(p.x,X1+J)*step(Y0-J*.8,p.y),lintel=jamb*step(p.y,Y0);
  vec2 g; float wide=uWood.y,seed,row,soft=0.;
  float wx=p.x-X1-J,n=floor(wx/wide); g=vec2(p.y,wx-(n+.5)*wide); row=n; seed=fract(n*.371+.43); // wall
  if(jamb>.5){ g=lintel>.5?vec2(p.x,p.y-Y0+J*.4):vec2(p.y,p.x<X0?p.x-X0+J*.5:p.x-X1-J*.5); seed=lintel>.5?.21:.67; }
  // The door: planks, battens over them, a brace, all of it one body of heights.
  float bat=0.; vec2 bq=vec2(0); float below=1e3,above=1e3;
  if(onDoor>.5){
    float m=floor(u/uWood.z); g=vec2(v,u-(m+.5)*uWood.z); wide=uWood.z; row=m; seed=fract(m*.293+.13);
    for(int i=ZERO;i<3;i++){ vec2 b=vec2(uBatten[i].x,uBatten[i].y); float e=abs(v-b.x)-b.y; if(e<0.&&b.y>1.){bat=1.;bq=vec2(u,v-b.x);wide=b.y*2.;seed=.31+.17*float(i);} else if(v>b.x) below=min(below,e); else above=min(above,e); }
    // The brace between the second and the third.
    vec2 a=vec2(26.*S,uBatten[2].x-uBatten[2].y),b=vec2(W-40.*S,uBatten[1].x+uBatten[1].y),d=normalize(b-a),q=vec2(dot(vec2(u,v)-a,d),dot(vec2(u,v)-a,vec2(-d.y,d.x)));
    if(bat<.5&&v>uBatten[1].x&&abs(q.y)<uBatten[1].y*.86){bat=1.;bq=q;wide=uBatten[1].y*1.72;seed=.83;}
    else if(v>uBatten[1].x&&q.y>0.) below=min(below,q.y-uBatten[1].y*.86);
    if(bat>.5) g=bq;
  }
  if(onEdge>.5){ g=vec2(ve,w-T*.5); wide=T; seed=.57; }
  // Boards across: the highest one here.
  float onBoard=0.,cast_=1.,end=0.; vec2 bg=vec2(0); vec4 bp=vec4(0);
  for(int i=ZERO;i<4;i++){
    vec4 b=uBoard[i],c=uPart[i]; if(b.w<.01) continue;
    float ca=cos(b.z),sa=sin(b.z); vec2 d=p-b.xy,q=vec2(ca*d.x+sa*d.y,-sa*d.x+ca*d.y)/b.w,h=vec2(c.y,18.*S);
    // Broken ones end in long splinters.
    float jag=c.x==0.?0.:(rough(vec2(q.y*.5/S,c.w*31.))*30.+rough(vec2(q.y*1.7/S,c.w*17.))*14.)*S; vec2 e=vec2(c.x>.5?q.x+h.x-jag:c.x<-.5?h.x-jag-q.x:h.x-abs(q.x),h.y-abs(q.y)+sin(q.x*.03+c.w*9.)*1.2);
    if(c.x!=0.) e.x=min(e.x,h.x-abs(q.x));
    vec2 ds=d-vec2(-5.,9.)*S*(1.+c.z*5.),qs=abs(vec2(ca*ds.x+sa*ds.y,-sa*ds.x+ca*ds.y)/b.w)-h; cast_=min(cast_,mix(.3,1.,smoothstep(-2.,(7.+c.z*24.)*S,length(max(qs,0.))+min(0.,max(qs.x,qs.y)))));
    if(min(e.x,e.y)>0.){onBoard=1.;bg=q;bp=vec4(c.w,c.x,e);cast_=1.;end=smoothstep(8.*S,0.,c.x==0.?1e3:e.x);seed=c.w;}
  }
  if(onBoard>.5){ g=bg; wide=36.*S; }
  vec4 o=plank(g,seed,wide);
  float e=wide*.5-abs(g.y); // to the plank's side
  e-=onEdge>.5?0.:(.4+1.7*grit(vec2(g.x*.045,seed*31.+step(0.,g.y)*7.))+4.6*smoothstep(.7,.92,grit(vec2(g.x*.019,seed*57.+step(0.,g.y)*3.))))*S*.8;
  vec2 slope=onBoard+bat+lintel>.5?vec2(o.z,o.y):vec2(o.y,o.z);
  float round_=smoothstep(5.5*S,0.,e)*sign(g.y)*1.35; if(onBoard+bat+lintel>.5) slope.y+=round_; else slope.x+=round_;
  float dark=mix(1.,.2,smoothstep(2.6*S,.3,e)*(1.-onBoard)*(1.-bat)); // the joints between them
  dark*=1.-.88*o.w; dark*=.66+.62*hash(vec2(row,seed*7.));
  // Battens throw a shadow; iron straps and nails.
  dark*=onDoor>.5&&bat<.5?mix(.36,1.,smoothstep(0.,15.*S,below))*mix(.7,1.,smoothstep(0.,4.,above)):1.;
  float iron=0.,rust=0.; vec2 is=vec2(0); vec4 ham=relief(p*1.7+30.,96.),ham2=relief(p+9.,38.);
  if(onDoor>.5&&onBoard<.5){
    for(int i=ZERO;i<2;i++){
      vec2 q=vec2(u,v-uBatten[i].x); float l=W*.4,taper=mix(12.,5.,clamp(q.x/l,0.,1.))*S,tip=length(q-vec2(l,0.))-9.*S,d=min(max(abs(q.y)-taper,q.x-l),tip);
      if(d<0.){iron=1.;is=vec2(0.,smoothstep(-3.6*S,-.6*S,d)*sign(q.y)*1.9);} else {dark*=mix(q.y>0.?.32:.8,1.,smoothstep(0.,9.*S,d)); rust=max(rust,smoothstep(60.*S,0.,q.y)*step(0.,q.y)*step(q.x,l)*smoothstep(.35,.75,rough(vec2(q.x*.12/S,q.y*.012/S))));}
      vec3 a=nail(vec2(mod(q.x+20.*S,l*.31)-l*.155,q.y),3.6*S); if(d<0.){is+=a.xy*a.z*1.6;}
    }
    if(bat>.5&&iron<.5){vec3 a=nail(vec2(mod(g.x,uWood.z)-uWood.z*.5,abs(g.y)-wide*.22),2.7*S); is+=a.xy*1.4; iron=a.z; vec2 t=vec2(mod(g.x,uWood.z)-uWood.z*.5,abs(g.y)-wide*.22); rust=max(rust,exp(-t.x*t.x/(5.*S*S))*smoothstep(15.*S,0.,t.y)*step(0.,t.y)*.9); dark*=mix(.45,1.,smoothstep(2.*S,6.5*S,length(t-vec2(-.6,1.6)*S)+iron*9.*S));}
    // The pull: a forged bar before the planks.
    vec2 q=vec2(u-W+34.*S,v-uBatten[1].x-uBatten[1].y-72.*S); float bar=length(vec2(q.x-6.*S*cos(clamp(q.y/(34.*S),-1.,1.)*1.57),max(0.,abs(q.y)-34.*S)))-4.6*S,foot=length(vec2(q.x,abs(q.y)-36.*S))-8.*S,h=min(bar,foot);
    if(h<0.){iron=1.;is=vec2(clamp(q.x/(7.*S),-1.,1.)*1.2,sign(q.y)*smoothstep(-3.*S,0.,foot)*.6);} else dark*=mix(.45,1.,smoothstep(0.,9.*S,length(max(vec2(abs(q.x+5.*S)-5.*S,abs(q.y-6.*S)-38.*S),0.))));
  }
  if(onBoard>.5) for(int i=ZERO;i<2;i++){
    // Two nails at each end, in as far as they were driven.
    float side=i==0?-1.:1.; vec2 q=bg-vec2(side*(bp.y==0.?uPart[0].y-22.*S:44.*S),0.); q.y=abs(q.y)-7.*S; float a=side<0.?uNails.x:uNails.y; if(bp.x>.5){a=side<0.?uNails.z:uNails.w;}
    if(a>.01){vec3 k=nail(q-vec2(0.,-(1.-a)*7.),(3.4+1.4*(1.-a))*S); is=mix(is,k.xy*1.3,k.z); iron=max(iron,k.z); dark*=mix(.5,1.,smoothstep(1.,8.*S,length(q-vec2(-2.,3.)*S*(1.+3.*(1.-a)))));}
  }
  slope=mix(slope,is+ham.yz*1.3+ham2.yz*.55,iron);
  // Colours, linear: old brown wood, grey where it is worn, pale where it broke.
  float gone=relief(g*vec2(.35,1.)+seed*300.,240.).x;
  vec3 wood=mix(vec3(.0085,.0042,.0022),vec3(.175,.088,.04),o.x*o.x*.5+o.x*.5); wood=mix(wood,vec3(.15,.125,.1),clamp(.8*smoothstep(.4,.95,o.x)*(.3+.7*hash(vec2(row,2.6)))+.35*smoothstep(.05,.5,gone)*o.x,0.,.8));
  // Its edges are worn pale.
  wood=mix(wood,vec3(.24,.165,.1)*(.5+.7*o.x),.55*smoothstep(1.2*S,2.4*S,e)*smoothstep(6.*S,2.6*S,e)*smoothstep(.35,.7,grit(vec2(g.x*.03,seed*77.))));
  wood=mix(wood,vec3(.11,.03,.008)*(.4+.8*o.x),rust*.62);
  if(onBoard>.5) wood=mix(wood*1.2+vec3(.12,.074,.036)*(.45+.9*o.x),vec3(.5,.33,.17)*(.6+.6*o.x),end);
  if(onEdge>.5) wood*=.8; if(jamb>.5) wood*=.82;
  wood=mix(wood,mix(vec3(.036,.034,.036),vec3(.085,.034,.014),smoothstep(-.35,.7,ham.x+.4*ham2.x))*(.95+.3*ham2.x),iron);
  // The title: painted on the planks with a wide brush.
  vec2 at=vec2(u,v),lq=uInk.xy+uInk.zw*.5+(at-uInkAt.xy)/uInkAt.z; vec4 logo=logoAt(mix(lq,s.p,uFree)); logo*=max(onDoor*(1.-onBoard),uFree);
  float worn=smoothstep(.97,.72,o.w)*(1.-.24*smoothstep(.62,.2,o.x)); vec3 paint=logo.rgb/max(logo.a,.02); float a=logo.a*mix(worn,1.,uFree)*(1.-iron*(1.-uFree));
  // Light: a lantern where the hand is, the storm's cold through the gap, a little of the room.
  vec3 N=normalOf(slope*1.25); vec2 lamp=uHand.xy+uLamp.xy*exp(-dot(uHand.xy,uHand.xy)/9e4); vec3 L=vec3(lamp-p,210.*S+60.); float far=length(L); L/=far;
  float warm=(.25+.9*max(0.,dot(N,L)))/(1.+far*far/(uLamp.z*uLamp.z));
  float gap=X1-p.x,cold=0.;
  if(onDoor>.5) cold=open*exp(-(W-u)/(120.*S))*(.12+2.1*max(0.,dot(N,normalize(vec3(.94,-.12,.2)))));
  if(onEdge>.5) cold=1.1+w/T;
  if(jamb>.5) cold=(p.x>X0?open*(.25+1.6*max(0.,dot(N,normalize(vec3(-.9,0.,.4))))):0.)*smoothstep(X1+J,X1,p.x);
  if(onDoor+onEdge+hole+jamb+onBoard<.5) cold=open*.34*exp(-(p.x-X1-J)/(90.*S));
  if(onBoard>.5) cold=open*.5+.3*exp(-abs(p.x-X1)/(40.*S));
  vec3 day=vec3(.46,.62,1.),glow=vec3(1.,.6,.27);
  vec3 c=wood*dark*cast_*(glow*warm*uLamp.w+day*cold*1.9+vec3(.2,.15,.11));
  c+=iron*dark*(day*.2*pow(max(0.,dot(N,normalize(vec3(.6,-.4,.7)))),9.)+glow*.5*warm*pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),16.));
  c=mix(c,paint*mix(vec3(1.),vec3(1.45,1.2,1.2),step(paint.g*3.,paint.r))*mix(.84+.3*warm+.12*(o.x-.5),.9,uFree)*mix(cast_,1.,uFree)*mix(1.,.93,smoothstep(1.5,0.,e)),a*step(uFree,.5));
  // Snow that blew in: on the battens, on the pull, in the joints beside the gap.
  vec4 dr=relief(vec2(u*.9,v*1.2)+40.,230.),dr2=relief(vec2(u,v*.8)+90.,61.); float clump=relief(vec2(u*.6+v*.3,v)+15.,210.*S).x,crumb=relief(vec2(u,v)+7.,34.*S).x; float rime=0.,ledge=0.; vec3 white=vec3(.6,.7,.88)*(.3+.75*warm*uLamp.w*vec3(1.,.8,.62)+.7*cold*day);
  if(onDoor>.5&&onBoard<.5){
    for(int i=ZERO;i<3;i++){ float hs=uSnow*S*(2.5+13.*rough(vec2(u/58.,float(i)*2.3))*rough(vec2(u/23.,float(i)*1.7+4.))+13.*exp(-(W-u)/(120.*S))),d=v-uBatten[i].x+uBatten[i].y; if(d>-hs&&d<2.5) {rime=max(rime,.97*smoothstep(-hs,-hs+1.6,d)*smoothstep(2.5,.5,d)); ledge=max(ledge,clamp((d+hs)/(13.*S),0.,1.)+.001);} }
    rime=max(rime,smoothstep(-.02,.42+.3*uPlaster,uSnow*(1.15*exp(-(W-u)/(44.*S))+.5*smoothstep(3.*S,0.,e)*exp(-(W-u)/(230.*S)))-.5+dr.x*.34+dr2.x*.3+uPlaster*(.3+.5*u/W+.26*dr.x+.15+.24*clump+.3*(o.x-.5)+.3*smoothstep(7.*S,0.,e)+.11+.16*crumb))*(1.-a*.9));
  }
  if(onBoard>.5){ float hs=3.+uSnow*3.*rough(vec2(bg.x/20.,bp.x)); rime=smoothstep(hs+1.,hs-1.,bg.y+18.*S)*.8*uSnow; }
  if(jamb>.5&&p.x>X1&&onBoard<.5) rime=smoothstep(.0,.25,uSnow*exp(-(p.x-X1)/(13.*S))*(.6+.9*p.y/uSize.y)-.35+dr.x*.3+dr2.x*.25);
  float puffy=ledge>0.?mix(1.25,.56,smoothstep(.1,1.,ledge))*(1.-1.6*dr2.y):clamp(1.-2.6*dr.y-1.4*dr2.y-1.6*dr2.z,.55,1.3);
  c=mix(c,white*puffy,rime*(1.-lintel));
  // Out there: the painted forest shows through; here is only what blows before it.
  float outside=hole*(1.-onDoor)*(1.-onEdge)*(1.-onBoard);
  // Light through the joints of door and wall, as in the picture.
  float light_=grit(onDoor>.5?vec2(row*9.7+3.,v*.011):vec2(row*5.,p.y*.0045)),gape=smoothstep(.5,.8,light_)*step(.5,row);
  float slit=onDoor*(1.-bat)*(1.-onBoard)*(1.-iron)*gape*(1.-a); c+=day*slit*(.95*smoothstep(1.6*S,.2,e)+.1*exp(-max(e,0.)/(5.*S)));
  float ws=(1.-hole)*(1.-jamb)*(1.-onBoard)*step(.3,hash(vec2(row,12.)))*smoothstep(.05,.2,light_-.38)*(smoothstep(3.6*S,1.6*S,e)+.14*exp(-max(e,0.)/(9.*S))); c+=day*ws*.6*(1.-onDoor)*(1.-onEdge)*step(uEdge.z,uSize.y);
  // Snow and light in the air of the room.
  float inside_=(1.-outside)*open,reach=exp(-max(0.,uWood.x-p.x)/((90.+330.*uWind.y)*S))*exp(-max(0.,p.x-X1)/(60.*S));
  c+=day*inside_*(.3*exp(-abs(p.x-uWood.x-10.)/(46.*S))+.05*reach)*(.75+.5*relief(p*vec2(.4,1.)+vec2(uWind.x*.5,0.),300.).x);
  float f_=snowAt(p,outside),air=f_*reach*inside_; c=mix(c,vec3(.8,.88,1.),min(.92,air)*(1.-.6*a*(1.-uWind.y)));
  // The texts lie on it; the foot goes down into the dark. In the storm the title stands free in the air.
  vec2 w1=max(abs(s.p-uWords[0].xy)-uWords[0].zw,0.),w2=max(abs(s.p-uWords[1].xy)-uWords[1].zw,0.); float words=min(length(w1*vec2(1.,1.25)),length(w2));
  float calm=mix(mix(.27,.2,outside),1.,smoothstep(0.,mix(110.,mix(130.,165.,uFree),outside)*S,words))*mix(1.,.45,smoothstep(uSize.y-90.*S,uSize.y,s.p.y)); c*=calm;
  c*=mix(1.,mix(.35,1.,smoothstep(uEdge.z-20.,uEdge.w+140.,s.p.y)),step(uEdge.z,uSize.y)*step(uEdge.x,s.p.x)*step(0.,uEdge.x));
  float shy=1.-.5*uFree*smoothstep(90.*S,-20.,s.ink); c*=shy;
  // Before the forest: veils and flakes, and the dark behind words and title.
  float full=1.;
  float v1=relief(vec2(p.x*.55+uWind.x*.62,p.y*1.5-uWind.x*.2),620.).x,v2=relief(vec2(p.x*.5+uWind.x*1.1,p.y*1.6-uWind.x*.37)+171.,260.).x;
  if(outside>.5){vec4 w=storm(p.y/uSize.y,v1,v2,f_);float f=calm*shy;full=1.-f*(1.-w.a);c=w.rgb*w.a*f/max(full,.02);}
  c=mix(c,paint*.95,logo.a*uFree); full=max(full,logo.a*uFree);
  // Into the still: its own wall goes on where this one ends.
  float cover=max(1.-smoothstep(uEdge.x,uEdge.y,s.p.x),smoothstep(uEdge.z,uEdge.w,s.p.y));
  float far_=smoothstep(uEdge.x-60.,uEdge.y,s.p.x)*step(uEdge.w,uSize.y*4.)*0.+smoothstep(uEdge.x-70.,uEdge.x+20.,s.p.x)*step(uSize.y,uEdge.z);
  c=mix(c,mix(c,still(s.p,16.),.6),far_); cover*=mix(1.,smoothstep(0.,26.,s.people),step(uSize.y,uEdge.z));
  // And its foot goes down into the page's own dark.
  float foot=smoothstep(uEnd.w,0.,uSize.y-s.p.y),whole=1.-(1.-full)*(1.-foot); c=(c*full*(1.-foot)+uEnd.rgb*foot)/max(whole,.02);
  return vec4(c,cover*whole);
}`;
