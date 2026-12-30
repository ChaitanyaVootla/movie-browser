import { MOST_CARDS } from "./cards";

/** A wall of playing cards on a dark stage set with bulbs in it: every card turns on its upright axis, seen a little from the front. */
export const MATERIAL = `
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
/** Suits about 1 high, middle at 0: heart, diamond, spade, club. */
float heart(vec2 p){p=vec2(abs(p.x),.42-p.y)*1.06;p.y*=1.02;if(p.x+p.y>1.)return (length(p-vec2(.25,.75))-.3535534)/1.06;vec2 a=p-vec2(0,1),b=p-.5*max(p.x+p.y,0.);return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y)/1.06;}
float stem(vec2 p){p.y-=.3;return max(abs(p.x)-.05-.14*smoothstep(-.12,.2,p.y),abs(p.y)-.2);}
float suit(vec2 p,int k){
  if(k==0) return heart(p);
  if(k==1){ p=abs(p); return (p.x*1.32+p.y-.5+.34*p.x*p.y)*.6; }
  if(k==2) return min(heart(vec2(p.x,-p.y-.08)*1.04)/1.04,stem(p));
  vec2 q=vec2(abs(p.x)-.235,p.y-.07); return min(min(length(p+vec2(0,.25))-.225,length(q)-.225),min(stem(p),length(p)-.12));
}
/** Three ranks of straight strokes: ace, four, seven. */
float rank(vec2 p,int k){
  if(k==0) return min(min(seg(p,vec2(-.32,.5),vec2(0,-.5)),seg(p,vec2(.32,.5),vec2(0,-.5))),seg(p,vec2(-.2,.16),vec2(.2,.16)));
  if(k==1) return min(min(seg(p,vec2(.12,-.5),vec2(-.34,.2)),seg(p,vec2(-.34,.2),vec2(.34,.2))),seg(p,vec2(.12,-.5),vec2(.12,.5)));
  return min(seg(p,vec2(-.32,-.5),vec2(.32,-.5)),seg(p,vec2(.32,-.5),vec2(-.1,.5)));
}
float cut(float d){return clamp(.5-d*uView.z,0.,1.);}
/** The side with the pips; x across, y down from the middle, w: size of the card. */
vec3 front(vec2 x,vec2 w,float which){
  int k=int(mod(which,4.)),n=int(mod(floor(which/4.),3.));
  vec3 paper=vec3(.86,.83,.76),ink=k<2?vec3(.62,.006,.012):vec3(.006,.005,.007);
  // Both halves are the same, one upside down.
  vec2 q=x; if(q.y>0.) q=-q;
  float size=w.x*.2,d=(rank((q-vec2(-.375,-.4)*w)/(w.x*.17),n)-.13)*w.x*.17;
  d=min(d,suit((q-vec2(-.375,-.275)*w)/(w.x*.17),k)*w.x*.17);
  if(n==0){ float one=suit(x/(w.x*.52),k)*w.x*.52; d=min(d,one); }
  else {
    vec2 f=vec2(abs(q.x)-.2*w.x,q.y+.29*w.y); d=min(d,suit(f/size,k)*size);
    if(n==2){ d=min(d,suit(vec2(abs(x.x)-.2*w.x,x.y)/size,k)*size); d=min(d,suit((x+vec2(0,.145*w.y))/size,k)*size); }
  }
  return mix(paper,ink,cut(d));
}
/** Our own back: a light border, a lattice, a small sun in the middle. */
vec3 back(vec2 x,vec2 w){
  vec3 red=vec3(.3,.004,.012),pale=vec3(.8,.6,.36);
  float k=w.x/60.,edge=box(x,w*.5-4.2*k,2.5*k);
  vec2 q=vec2(x.x+x.y,x.x-x.y)/(8.5*k); vec2 c=abs(fract(q)-.5);
  float net=(.5-max(c.x,c.y))*8.5*k*.707,dots=(length(fract(q)-.5)-.17)*8.5*k*.707;
  vec3 v=mix(red*.62,red*1.5,cut(dots));
  v=mix(v,mix(red,pale,.42),cut(net-.36*k));
  float r=length(x),t=atan(x.y,x.x),sun=r-(13.+2.6*cos(t*12.))*k;
  v=mix(v,red*.55,cut(sun-1.8*k)); v=mix(v,pale,cut(abs(sun)-.55*k));
  v=mix(v,pale,cut(r-(6.4+2.4*cos(t*8.))*k)); v=mix(v,red*.6,cut(r-2.1*k));
  v=mix(v,pale,cut(abs(edge+2.2*k)-.5*k));
  return mix(v,vec3(.78,.7,.58),cut(-edge));
}
/** How much of the pixel a letter covers. Not from the distance: noise in a small logo's alpha leaves steps along its edges. */
float letter(vec2 p){
  vec2 u=(p-uInk.xy)/uInk.zw,on=step(vec2(0),u)*step(u,vec2(1));
  float a=textureLod(uLogo,u,0.).a*on.x*on.y,s=max(1.,uInk.z*uView.z/float(textureSize(uLogo,0).x));
  return clamp((a-.5)*s+.5,0.,1.);
}
vec4 material(Surface s){
  vec2 p=s.p,g=(p-uGrid.xy)/uGrid.zw,id=floor(g);
  vec4 grain=relief(p,300.),fine=relief(p*1.7+31.,170.);
  // The set behind: matt black, the picture's bulbs go on in it.
  vec2 bp=(p-uBulb.xy)/uBulb.z,bi=floor(bp); vec2 b=(bp-bi-.5)*uBulb.z;
  float n=hash(bi+3.),br=length(b-(vec2(n,hash(bi+9.))-.5)*5.)/(uBulb.z/91.),lamp=uBlaze+.32*step(.35,n);
  vec3 warm=vec3(1.,.5,.15);
  vec3 c=vec3(.0042,.0032,.0028)*(1.+.8*grain.x);
  c+=warm*lamp*(.035*exp(-br*br/900.)+.55*uBlaze*exp(-br*br/420.));
  c=mix(c,vec3(.03,.018,.01),cut(br-10.));
  c=mix(c,mix(vec3(.24,.1,.025),vec3(2.2,1.45,.7),clamp(lamp,0.,1.)*smoothstep(8.,0.,br)),cut(br-7.2));
  // Near the men the picture's own bulbs show.
  float a=smoothstep(uEdge.x+90.,uEdge.x-10.,p.x);
  if(uPhone>.5) a=smoothstep(uEdge.y-60.,uEdge.y-8.,p.y);

  float calm=max(.86*smoothstep(80.,6.,s.text),uPhone>.5?0.:.86*smoothstep(uEdge.z-6.,uEdge.z+60.,p.y)*smoothstep(uEdge.w+260.,uEdge.w-60.,p.x));
  if(id.x>=0.&&id.y>=0.&&id.x<uCols.x&&id.y<uCols.y){
    int i=int(id.y*uCols.x+id.x+.5);
    vec4 four=uCard[i/4]; int m=i-(i/4)*4; float at=m==0?four.x:m==1?four.y:m==2?four.z:four.w;
    float h=hash(id+7.3),h2=hash(id+71.);
    vec2 mid=uGrid.xy+(id+.5)*uGrid.zw,w;
    bool mine=id.x>=uTitle.x&&id.x<uTitle.z&&id.y>=uTitle.y&&id.y<uTitle.w;
    w=uGrid.zw-(mine?vec2(1.7,1.9):vec2(3.4,3.8))*uGrid.z/62.;
    float th=at*3.1415927;
    // A hand that comes near makes them lean towards it.
    vec2 near=(uHand.xy-mid)/(uGrid.w*1.5); float close=exp(-dot(near,near))*step(1.,uHand.x+uHand.y);
    th+=close*.5*clamp(near.x*1.6,-1.,1.)+uShiver*.22*sin(uTime*9.+h*6.3+id.x*.7);
    float co=cos(th),si=sin(th),D=w.x*4.,f=1.-abs(si)*w.x*.5/D;
    vec2 l=p-mid; float tilt=(h-.5)*.02*(mine?.25:1.); l=vec2(l.x+tilt*l.y,l.y-tilt*l.x);
    float den=co*f-l.x*si/D;
    float x=abs(den)<1e-3?1e4:l.x/den; float y=l.y*(1.+x*si/D)/f;
    float d=box(vec2(x,y),w*.5,w.x*.075)*max(abs(co),.02);
    // Its own shadow on the wall, further out while it stands off it.
    float lift=abs(si),sh=box((l-vec2(-2.-7.*lift,3.+8.*lift))/vec2(max(abs(co),.12),1.),w*.5,5.);
    c*=1.-.8*smoothstep(6.+9.*lift,-4.,sh)*step(.02,abs(co));
    if(abs(co)>.02){
      bool other=co<0.; vec2 on=vec2(other?-x:x,y);
      vec3 v;
      if(mine){
        // The title goes over all of its cards, on both sides: once in black on white, once in light on red.
        vec2 q=mid+on; float ink=inkAt(q),body=letter(q);
        if(!other){ v=mix(vec3(.9,.87,.8),vec3(.007,.005,.006),body); }
        else { v=back(on,w); v=mix(v,vec3(.13,.002,.006),.9*cut(ink-5.*uGrid.z/62.)); v=mix(v,vec3(1.,.72,.1),body); }
      } else if(other) v=front(on,w,uSame>=0.?uSame:floor(h*12.));
      else v=back(on,w);
      vec3 nrm=normalize(vec3((other?-si:si)+(h-.5)*.09,(h2-.5)*.07,abs(co)));
      // The lamps on the right light the wall, the far corner lies in the dark.
      vec2 to=(uLampAt.xy-p)/uLampAt.z; float reach=1./(1.+dot(to,to)*1.4);
      float face=max(0.,dot(nrm,normalize(vec3(to*vec2(.9,.7),.8))));
      float light=(mine?.62:.2)+(mine?.5:.95)*face*reach;
      float shine=pow(max(0.,dot(nrm,normalize(vec3(to*vec2(.55,.4)+(fine.yz)*.12,1.)))),46.);
      vec3 lit_=v*light*vec3(1.05,.97,.86);
      lit_+=warm*v*uBlaze*.5+vec3(1.,.8,.55)*shine*(.05+.55*lift)*reach;
      lit_*=.95+.05*fine.x; lit_*=mix(1.,.8,smoothstep(-3.,0.,d)*.6);
      // The rim of the stock catches light.
      lit_+=vec3(.5,.42,.3)*smoothstep(1.4,0.,abs(d+.7))*(.12+.5*lift)*reach;
      if(uPick.z>0.&&abs(id.x-uPick.x)+abs(id.y-uPick.y)<.5) lit_=mix(lit_,vec3(1.,.66,.12),cut(abs(d+1.6)-1.5)*uPick.z);
      if(!mine) lit_*=1.-calm*(other?1.1:1.);
      float on_=cut(d);
      c=mix(c*(1.-.6*calm),lit_,on_); a=max(a,on_);
    } else c*=1.-.6*calm;
  } else c*=1.-.6*calm;
  // On a phone the letters may stand where the picture still fades.
  a=max(a*smoothstep(-2.,26.,s.people),0.);
  if(uTitle.x>=0.&&id.x>=uTitle.x&&id.x<uTitle.z&&id.y>=uTitle.y&&id.y<uTitle.w) a=max(a,.98);
  c*=smoothstep(uSize.y,uSize.y-90.,p.y)*.9+.1;
  return vec4(c,a);
}`;
export const CARD_VECS = MOST_CARDS / 4;
